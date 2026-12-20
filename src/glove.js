import {seat} from './contact'
import * as T from 'three/webgpu'
import {vec3,float,Discard,depth,mix,Fn,If,attribute,wgslFn,normalize,positionGeometry,positionView,normalView,varying,texture,vec4,uniform,sRGBTransferEOTF} from 'three/tsl'

const V=(...a)=>new T.Vector3(...a)
// All lengths in this file are millimetres in a right handed grip frame.
// +X points toward the wrist, +Y toward the index, +Z toward the viewer.
export const radius=seat[3]
const moonShader=wgslFn(`fn stone(n:vec3f,luna:texture_2d<f32>,s:sampler)->vec3f{
 let st=vec2f(.5+atan2(n.x,n.z)/6.2831853,.5+asin(clamp(n.y,-1.,1.))/3.14159265);
 let rock=textureSampleLevel(luna,s,st,0.).rgb;
 let light=clamp(.655+(rock.r-.51)*1.12,0.,1.09)*(.79+.28*dot(n,normalize(vec3f(-.19,.18,.97))));
 return vec3f(.20,.27,.37)+vec3f(.91,.87,.8)*light;
}`)
const skinLight=wgslFn(`fn sheen(n:vec3f,p:vec3f,source:vec3f,nail:f32,ao:f32)->vec3f{
 let v=normalize(-p);
 let d=source-p;
 let a=normalize(d);
 let key=dot(n,normalize(vec3f(-.74,.62,-.08)));
 let diffuse=.53*smoothstep(-.23,.22,key)+.47*smoothstep(-.16,1.,key);
 let incidence=dot(n,a);
 let lunar=(.46*smoothstep(-.08,.22,incidence)+.54*max(0.,incidence))*.0043/(.0021+dot(d,d));
 let rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
 let h=normalize(a+v);
 let spec=pow(max(dot(n,h),0.),mix(22.,58.,nail));
 let base=mix(vec3f(.124,.050,.050),vec3f(.193,.091,.088),nail);
 let cool=vec3f(.173,.152,.221)*diffuse;
 let edge=rim*vec3f(.10,.16,.25)*smoothstep(-.44,.73,key);
 let fill=vec3f(.03,.017,.021)*smoothstep(-.6,1.,n.z);
 let bounce=vec3f(.015,.006,.004)*max(0.,-n.y);
 let falloff=1.-.60*smoothstep(.076,.33,length(d));
 return (base+cool+fill+edge+bounce)*ao*falloff+vec3f(.37,.49,.75)*lunar*(.32+.68*ao)+vec3f(.34,.34,.40)*spec*(.18+nail*.62);
}`)
export function glove(maps,data){
 const rig=new T.Group(),hand=new T.Group(),light=uniform(V())
 const distant=uniform(1),skyX=uniform(V()),skyY=uniform(V())
 const material=n=>{
   const m=new T.NodeMaterial()
   m.fragmentNode=Fn(()=>{
    // While the moon still sits behind the ridge, the three trailing
    // fingers must stay behind its sphere, including on the sky frame.
    const v=normalize(positionView),along=v.dot(light)
    const delta=light.sub(v.mul(along))
    If(distant.greaterThan(0).and(positionView.length().greaterThan(along)).and(delta.dot(delta).lessThan((radius*.001)**2)),()=>{Discard()})
    return vec4(skinLight(normalize(normalView),positionView,light,uniform(n),attribute('access','float')),positionView.length())
   })()
   return m
 }
 const mineral=new T.NodeMaterial()
 // Match the original sky projection during the exchange. Retain real
 // terrain depth testing until the sphere is clear of the summit.
 mineral.depthNode=mix(depth,.999996,distant)
 mineral.fragmentNode=Fn(()=>{
   const d=normalize(positionView).sub(normalize(light)).div(.077)
   const x=d.dot(skyX),y=d.dot(skyY)
   const n=vec3(x,y,float(1).sub(x.mul(x)).sub(y.mul(y)).max(0).sqrt())
   const normal=normalize(mix(normalize(varying(positionGeometry)),n,distant))
   return vec4(sRGBTransferEOTF(moonShader(normal,texture(maps),texture(maps))),positionView.length())
 })()
 const ball=new T.Mesh(new T.SphereGeometry(radius,96,64),mineral)
 // The baked finger poses are in J_Bip_R_Hand space. Recreate its
 // parent from arm.json without shipping the full source mesh.
 const lower=new T.Bone(),joint=new T.Bone()
 lower.name='J_Bip_R_LowerArm';joint.name='J_Bip_R_Hand'
 const elbow=V(232.3651303,-.002359892,-.385929545)
 joint.position.copy(elbow).negate()
 rig.name='Moonlift';rig.add(ball,lower);lower.add(joint);rig.scale.setScalar(.001)
 // Solve back from the requested hand frame to keep both contact points
 // fixed. The wrist is the origin of the hand, not the centre of the moon.
 const inv=new T.Quaternion(),q=new T.Quaternion(),tmp=V()
 function articulate(relative){
   joint.quaternion.copy(relative)
   inv.copy(relative).invert()
   lower.quaternion.copy(hand.quaternion).multiply(inv)
   lower.position.copy(elbow).applyQuaternion(lower.quaternion).add(hand.position)
 }
 // Interpolate an offline-baked articulated cage. Same vertices and nail
 // topology throughout. Millimetre coordinates quantised to 0.01 mm.
 let offset=0
 function take(C,n){const a=new C(data,offset,n);offset+=a.byteLength;return a}
 const parts=[0,1].map(id=>{
   const [n,size]=take(Uint32Array,2)
   const g=new T.BufferGeometry()
   g.setIndex(new T.BufferAttribute(take(Uint16Array,size),1))
   const keys=Array.from({length:6},()=>[take(Int16Array,3*n),take(Int8Array,3*n),take(Uint8Array,n)])
   const attrs=['position','normal','access'].map((key,i)=>{
     const a=new T.BufferAttribute(new Float32Array(keys[0][i].length),i===2?1:3)
     a.setUsage(T.DynamicDrawUsage);g.setAttribute(key,a);return a
   })
   const mesh=new T.Mesh(g,material(id));mesh.frustumCulled=false;joint.add(mesh)
   // Blend the existing thumb's opposition around its root. Use the
   // seated pose for the weights so skin and nail move together.
   const fore=[],blend=new Float32Array(n),smooth=T.MathUtils.smoothstep
   for(let i=0;i<n;i++){
     const x=keys[4][0][3*i]/100,y=keys[4][0][3*i+1]/100,z=keys[4][0][3*i+2]/100
     // Smooth equivalent of the original forearm weights on the subdivided
     // surface. Wrist seam at x=0, elbow side fully driven after 24 mm.
     if(!id&&x> -24)fore.push([i,smooth(x,-24,24)])
     blend[i]=smooth(-y,11,43)*smooth(z,10,24)*smooth(x,-102,-82)
   }
   return {keys,attrs,blend,fore}
 })
 const previousJoint=new T.Quaternion()
 let last=-1,previous=0
 function poseAt(value,thumb=0){
   if(last===value&&previous===thumb&&previousJoint.equals(inv))return
   previousJoint.copy(inv)
   previous=thumb
   last=value
   const j=Math.min(4,Math.floor(value)),k=value-j
   for(const {keys,attrs,blend,fore} of parts){
   for(let c=0;c<3;c++){
     const a=keys[j][c],b=keys[j+1][c],out=attrs[c].array,scale=[.01,1/127,1/255][c]
     for(let i=0;i<a.length;i++)out[i]=(a[i]+k*(b[i]-a[i]))*scale
     attrs[c].needsUpdate=true
   }
   // In the wrist frame the elbow vertices receive inverse wrist rotation.
   // Interpolate rotations, not positions, to keep the wrist cross section.
   for(const [i,w] of fore){
     q.identity().slerp(inv,w)
     for(let c=0;c<2;c++){
       const a=attrs[c].array
       tmp.fromArray(a,3*i).applyQuaternion(q).toArray(a,3*i)
     }
   }
   if(thumb!==0){
     const p=attrs[0].array,n=attrs[1].array
     for(let i=0;i<blend.length;i++){
       if(blend[i]===0)continue
       const w=thumb*blend[i],co=Math.cos(w),si=Math.sin(w),j=i*3
       const x=p[j]+4,y=p[j+1]+10,nx=n[j],ny=n[j+1]
       p[j]=co*x-si*y-4;p[j+1]=si*x+co*y-10
       n[j]=co*nx-si*ny;n[j+1]=si*nx+co*ny
     }
   }
   }
 }
 poseAt(0)
 return {rig,hand,ball,light,articulate,poseAt,distant,skyX,skyY}
}
