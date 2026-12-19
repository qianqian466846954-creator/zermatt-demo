// World-space points in the playable meadow. One depth-tested instanced draw.
// Keep the distance channel intact for both terrain passes.
import * as T from 'three/webgpu'
import {attribute,cameraViewMatrix,cameraProjectionMatrix,positionGeometry,varying,
 viewportSize,uv,vec3,vec4,clamp,exp,mix,smoothstep,length} from 'three/tsl'
import {random} from './parts'
import {start,uphill,finish,verge,meadowAxis as track} from './slope'

const {sin,cos,PI,min,max}=Math,sm=T.MathUtils.smoothstep
function colony(){
 const rng=random(4938),list=[]
 // Finish both original banks first to preserve the colony seeds in the valley.
 for(const [lo,hi] of [[start,91],[uphill-6,start],[91,finish+8]])for(const sign of [-1,1]){
   for(let s=lo+rng()*2;s<hi;s+=3.08+rng()*2.12){
     const d=1.68+rng()**1.5*3.24,count=5+Math.floor(rng()*4)
     for(let k=0;k<count;k++){
       const z=min(hi-1.1,s+rng()*1.22-.61)
       const off=max(1.32,min(verge(z)-sign*track(z)-.4,d+rng()*.96-.48))
       list.push({cluster:sign*s,z,off,sign,alt:.29+.52*rng()**1.46,speed:.5+.47*rng(),
         a:rng()*PI*2,b:rng()*PI*2,c:rng()*PI*2,period:2.08+1.32*rng(),span:.87+.34*rng(),
         tint:rng(),power:.81+.44*rng(),lag:rng()*.8})
     }
   }
 }
 return list
}
export function fireflies({cam,scene,soil,F,R,origin,shaders}){
 const swarm=colony(),q=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry()
 g.index=q.index;g.attributes={...q.attributes};g.instanceCount=swarm.length
 const data=new T.InstancedBufferAttribute(new Float32Array(swarm.length*4),4).setUsage(T.DynamicDrawUsage)
 g.setAttribute('bug',data)
 g.setAttribute('hue',new T.InstancedBufferAttribute(Float32Array.from(swarm,o=>o.tint),1))
 const m=new T.NodeMaterial()
 const bug=attribute('bug','vec4'),hue=attribute('hue','float')
 const eye=cameraViewMatrix.mul(vec4(bug.xyz,1)),clip=cameraProjectionMatrix.mul(eye)
 const diameter=clamp(viewportSize.y.mul(.428).div(eye.z.negate()),viewportSize.y.mul(.019),viewportSize.y.mul(.076))
 m.vertexNode=vec4(clip.xy.add(positionGeometry.xy.mul(diameter).mul(clip.w).mul(2).div(viewportSize)),clip.zw)
 const light=varying(bug.w),r=length(uv().sub(.5)).mul(2)
 const color=mix(vec3(.53,1,.036),vec3(1,.87,.082),varying(hue))
 const halo=exp(r.mul(-5.35)).mul(.25).mul(smoothstep(.64,1,r).oneMinus())
 const core=exp(r.mul(r).mul(-108)).mul(1.76)
 m.fragmentNode=vec4(color.mul(halo.add(core)).mul(light).mul(shaders.night),0)
 m.depthTest=true;m.transparent=true;m.depthWrite=false;m.blending=T.CustomBlending
 m.blendSrc=m.blendDst=T.OneFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=120;scene.add(mesh)
 let night=0,fade=0,release=0
 const pos=new T.Vector3()
 function advance(t,dt,age){
   // Do not start the local fade clock until the last patch underfoot is dark.
   if(age===1){
     night+=dt
     release=0
     fade=sm(night,.14,1.58)
   }else if(age===0 || !night){
     night=fade=release=0
   }else{
     // On T, extinguish only in the night pass. R clears immediately.
     release+=dt
     fade=sm(night,.14,1.58)*(1-sm(release,0,.43))
     if(!fade)night=0
   }
   mesh.visible=fade>0
   if(!mesh.visible)return
   for(let i=0;i<swarm.length;i++){
     const o=swarm[i],{z,off,sign,a,b,c,alt,speed,period,span,power,lag}=o,v=t*speed
     const s=z+.51*sin(.87*v+a)+.16*sin(1.83*v+c)
     const u=track(s)+sign*(off+.31*sin(v+b)+.14*cos(2.13*v+a))
     const above=alt+.118*sin(1.23*v+c)+.073*cos(2.53*v+b)
     pos.copy(origin).addScaledVector(F,s).addScaledVector(R,u)
     pos.y+=soil(u,s)-1.62+above
     const d=cam.position.distanceTo(pos)
     // A brief flash, a longer soft decay, then a dim, steady glow. Each insect
     // keeps its own phase and pulse length. Drift varies the pause each cycle.
     const local=t+a+.19*sin(.89*t+b)+.067*cos(1.21*t+c)
     const phase=(local-period*Math.floor(local/period))/span
     const rise=.217+.049*o.tint
     const attack=sm(phase,0,rise)**1.24
     const decay=1-sm(phase,rise+.025,1)
     const flash=attack*decay**1.32
     const low=.058+.016*o.tint
     const pulse=low+(.92+.08*sin(.76*t+c)-low)*flash
     o.pulse=pulse
     const onset=sm(night,.14+lag,1.5+lag*.46)
     const light=power*pulse*fade*onset*sm(d,1.5,3.5)*(1-sm(d,10,17.5))
     data.setXYZW(i,pos.x,pos.y,pos.z,light)
   }
   data.needsUpdate=true
 }
 function probe(){
   const points=[]
   if(fade>0)for(let i=0;i<swarm.length;i++){
     if(data.getW(i)<=.002)continue
     pos.fromBufferAttribute(data,i)
     const depth=pos.clone().applyMatrix4(cam.matrixWorldInverse).z
     const v=pos.clone().sub(origin),s=v.dot(F),u=v.dot(R)
     pos.project(cam)
     if(depth>0||Math.abs(pos.x)>=1||Math.abs(pos.y)>=1)continue
     points.push({i,pulse:swarm[i].pulse,cluster:swarm[i].cluster,s,u,h:v.y+1.62-soil(u,s),d:-depth,x:(1+pos.x)/2,y:(1-pos.y)/2,w:data.getW(i)})
   }
   return {night,fade,points}
 }
 return {advance,probe,mesh}
}
