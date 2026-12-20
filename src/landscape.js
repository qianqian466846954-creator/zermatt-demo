import {compact} from './profile'
import {meteorSky} from './meteors'
import {stationLight} from './disc'
import * as T from 'three/webgpu'
import {wgslFn,Fn,positionGeometry,attribute,uniform,texture,varying,vec2,vec3,vec4,uv,cameraViewMatrix,cameraProjectionMatrix,cameraPosition,viewportSize,normalize,mix,sRGBTransferEOTF,select,float,clamp,exp,length,smoothstep} from 'three/tsl'
import * as shades from './shades.js'
import {turbulence,createEclipseSky} from './singularity'
import {transit,reveal} from './transit'

const extras=`
fn hash(p:vec2f)->f32{var h=fract(p.xyx*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
fn N(p:vec2f)->f32{
 let a=floor(p);var t=fract(p);t=t*t*(3.-2.*t);
 return mix(mix(hash(a),hash(a+vec2f(1,0)),t.x),mix(hash(a+vec2f(0,1)),hash(a+1.),t.x),t.y);
}
fn fb(p:vec2f)->f32{return .54*N(p)+.27*N(2.17*p)+.13*N(4.43*p)+.06*N(p*8.1);}
fn townUV(p:vec3f)->vec2f{return vec2f((p.x-500.)/4000.,(1000.-p.z)/4000.);}
fn weight(st:vec2f)->f32{let a=min(st,1.-st);return smoothstep(0.,.04,min(a.x,a.y));}
fn sun()->vec3f{return normalize(vec3f(.56,.76,.83));}
fn mist(col:vec3f,p:vec3f,eye:vec3f,night:f32)->vec3f{
 let d=distance(p,eye);
 let haze=1.-exp(-d*.000085*exp(-max(0.,p.y-580.)*.00041));
 let valley=(1.-smoothstep(250.,1300.,p.y))*smoothstep(300.,3700.,d);
 return mix(col,mix(vec3f(.54,.78,1.),vec3f(.113,.335,.58),night),haze*.86+valley*.14);
}
fn lighting(night:f32,vis:f32,axis:vec3f,col:vec3f,norm:vec3f,ao:f32)->vec3f{
 let n=normalize(norm);
 let ambient=vec3f(.41,.56,.69)*(.78+.22*n.y);
 let day=col*(ambient+vis*vec3f(.96,.78,.56)*max(0.,dot(n,sun())))*ao;
 let dusk=mix(col*vec3f(.26,.38,.52),vec3f(.114,.21,.36)*dot(col,vec3f(.28,.53,.19)),.42);
 return mix(day,dusk*(.66+.32*n.y+vis*max(0.,dot(n,axis))*1.87)*ao,night);
}
`
const skyColor=wgslFn(`fn gallerySky(ray:vec3f,axis:vec3f,rgt:vec3f,night:f32,stars:f32,radius:f32,skyMap:texture_2d<f32>,luna:texture_2d<f32>,samp:sampler,fwd:vec3f,halo:f32)->vec3f{
 let angle=.673;
 // The horizon offset used to clamp every elevation above 58.54 degrees
 // to one HDR row. Continue smoothly from 30 degrees to the real pole.
 var latitude=asin(clamp(ray.y+.097,-.95,.95));
 let ring=length(ray.xz);
 if(ray.y>.5){
   let span=1.04719755;
   let u=clamp(atan2(ray.y,ring)/span-.5,0.,1.);
   let lat0=asin(.597);
   let slope=span*sqrt(.75/(1.-.597*.597));
   latitude=mix(lat0,1.570796327,u*u*(3.-2.*u))+u*(1.-u)*((1.-u)*slope-u*span);
 }
 let last=1.-.5/f32(textureDimensions(skyMap).y);
 let azimuth=atan2(ray.z,select(1.,ray.x,ring>.000001));
 let tc=vec2f(.5+azimuth/6.2831853+angle,min(last,.5+latitude/3.1415926));
 let rad=textureSampleLevel(skyMap,samp,tc,0.).rgb;
 let c=smoothstep(.34,.88,rad.r/max(.002,rad.b));
 let blue=mix(vec3f(.41,.84,1.),vec3f(.04,.34,.81),smoothstep(.02,.48,ray.y));
 let cloud=mix(vec3f(.62,.76,.91),vec3f(1.,1.,.998),smoothstep(.34,1.42,rad.r));
 let day=mix(blue,cloud,c);
 let up=normalize(cross(rgt,axis))*sign(cross(rgt,axis).y);
 let p=vec2f(dot(ray-axis,rgt),dot(ray-axis,up))/(.077*max(.012,radius));
 let q=select(100.,length(p),dot(ray,axis)>0. && halo>=0.);
 // Fix the night sky to the world. The forward cube face is the original
 // 16:9, 44 degree projection, including its half-degree upward pitch.
 let u=dot(ray,rgt);
 let v=ray.y*.99996192-dot(ray,fwd)*.008726535;
 let w=dot(ray,fwd)*.99996192+ray.y*.008726535;
 var starUV=vec2f(u,-v)/max(.01,w);
 if(w<max(abs(u)*.71827,abs(v))){
   if(abs(v)>max(abs(u),abs(w))){starUV=vec2f(u,w)/abs(v)+vec2f(0.,sign(v)*4.);}
   else if(abs(u)>abs(w)){starUV=vec2f(w,-v)/abs(u)+vec2f(sign(u)*4.,0.);}
   else{starUV=vec2f(u,-v)/abs(w)+vec2f(8.,0.);}
 }
 let cell=(vec2f(.5,.28125)+starUV*.69617)*(1500./11.);
 var dark=mix(vec3f(.13,.32,.54),vec3f(.018,.043,.148),smoothstep(.03,.43,ray.y));
 let moonrise=radius;
 let glow=(exp(-q*.6)+.32*exp(-abs(q-1.)*4.))*(.12+.88*moonrise)*max(0.,halo);
 dark+=glow*vec3f(.24,.41,.54);
 let clouds=c*smoothstep(.78,2.12,q);
 dark=mix(dark,vec3f(.067,.157,.295)+vec3f(.14,.27,.38)*smoothstep(.45,2.5,rad.r)*(.36+glow),clouds*.9);
 let sparkle=hash(floor(cell));
 dark+=stars*vec3f(.67,.84,1.)*step(.952,sparkle)*exp(-dot(fract(cell)-.5,fract(cell)-.5)*280.)*(1.-clouds)*smoothstep(.95,1.8,q);
 if(q<1. && radius>0.){
   let n=vec3f(p,sqrt(1.-q*q));
   let st=vec2f(.5+atan2(n.x,n.z)/6.2831853,.5+asin(n.y)/3.14159265);
   let rock=textureSampleLevel(luna,samp,st,0.).rgb;
   let light=clamp(.655+(rock.r-.51)*1.12,0.,1.09)*(.79+.28*dot(n,normalize(vec3f(-.19,.18,.97))));
   return vec3f(.20,.27,.37)+vec3f(.91,.87,.8)*light;
 }
 return mix(day,dark,night);
}`+extras)
const shadowLookup=wgslFn(`fn sunMask(q:vec4f,t:texture_2d<f32>,bias:f32)->f32{
 let st=vec2f(q.x*.5+.5,.5-q.y*.5);
 let d=min(st,1.-st);let edge=min(d.x,d.y);
 if(edge<=0.||q.z<0.||q.z>1.){return 1.;}
 let p=st*vec2f(textureDimensions(t))-.5;
 let ix=vec2i(floor(p));let w=fract(p);
 let wx=vec4f(1.-w.x,1.,1.,w.x);
 let wy=vec4f(1.-w.y,1.,1.,w.y);
 var v=0.;
 for(var i=0;i<4;i++){for(var j=0;j<4;j++){
   let z=textureLoad(t,ix+vec2i(i-1,j-1),0).r;
   v+=wx[i]*wy[j]*smoothstep(-bias*.32,bias*.32,z-q.z+bias);
 }}
 return mix(1.,v/9.,smoothstep(.002,.025,edge));
}`)
const affected=wgslFn(`fn bend(p:vec3f,tip:f32,time:f32,start:vec3f,right:vec3f,forward:vec3f,field:texture_2d<f32>,samp:sampler)->vec3f{
 let t=tip*tip;
 let q=vec2f(dot(p-start,right),dot(p-start,forward));
 let uv=(q+vec2f(10.,64.))/vec2f(20.,224.);
 let push=textureSampleLevel(field,samp,uv,0.).xyz*select(0.,1.,all(uv>=vec2f(0.))&&all(uv<=vec2f(1.)));
 let gust=sin(q.y*1.6+q.x*.83-time*1.86)*.026+sin(q.x*3.6-time*3.35+q.y)*.014+.021;
 let dx=gust+push.x*.158;
 let dz=.016*sin(q.x*2.+q.y-time*1.8)+push.y*.158;
 return p+t*(right*dx+forward*dz-vec3f(0.,push.z*.11+abs(gust)*.12,0.));
}`)
export function shadows(size,at,dir,span,depth){
 if(compact)size=size/4
 const map=new T.RenderTarget(size,size,{type:T.FloatType,format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const cam=new T.OrthographicCamera(-span,span,span,-span,.1,depth)
 cam.coordinateSystem=T.WebGPUCoordinateSystem
 cam.position.copy(at).addScaledVector(dir,depth*.5)
 cam.lookAt(at);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 const matrix=uniform(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 const m=new T.NodeMaterial()
 m.side=T.DoubleSide
 m.fragmentNode=vec4(varying(matrix.mul(vec4(positionGeometry,1)).z),0,0,1)
 return {
  sample:pos=>shadowLookup(matrix.mul(vec4(pos,1)),texture(map.texture),float(span>100?.00017:.00055)),
  bake(renderer,...meshes){
   const scene=new T.Scene()
   for(const obj of meshes){const clone=new T.Mesh(obj.geometry,m);clone.frustumCulled=false;scene.add(clone)}
   renderer.setRenderTarget(map);renderer.setClearColor(0xffffff,1);renderer.render(scene,cam);renderer.setRenderTarget(null)
  }
 }
}
export function createMaterials({ridge,skyline,maps,right,forward,origin,anchor,far,light,moon,wideSun,wideMoon,wind}){
 const night=uniform(0),clock=uniform(0),stage=uniform(0),axis=uniform(anchor),rgt=uniform(right),fwd=uniform(forward)
 // Preserve the original forward depth throughout the starting frustum.
 // The radial floor keeps side and rear samples positive and yaw-invariant.
 const sweepAxis=uniform(forward.clone().add(new T.Vector3(0,Math.tan(Math.PI/360),0)).normalize())
 const shadowCenter=uniform(origin.clone().addScaledVector(forward,34).add(new T.Vector3(0,-7,0)))
 const meteors=meteorSky()
 const lunarAim=uniform(anchor.clone()),halo=uniform(1)
 const eclipse=createEclipseSky(turbulence(),axis,transit.field)
 // Local eclipse in the day pass. Only view distance can switch the landscape.
 const sky=new T.NodeMaterial()
 sky.depthWrite=false;sky.side=T.BackSide
 const skyClip=cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(positionGeometry,0)))
 sky.vertexNode=vec4(skyClip.xy,skyClip.w,skyClip.w)
 sky.fragmentNode=Fn(()=>{
   const ray=normalize(varying(positionGeometry))
   // Inverse mapping expands the sampled cone, so visible cloud features
   // contract towards the world anchor. At the outside edge it is identity.
   const aperture=length(ray.sub(axis))
   const time=transit.field.x
   const pull=smoothstep(.06,reveal,time).mul(smoothstep(reveal,reveal+.235,time).oneMinus())
   const falloff=smoothstep(.012,.315,aperture).oneMinus()
   const warped=normalize(ray.add(ray.sub(axis).mul(pull.mul(falloff).mul(1.02))))
   const col=skyColor(warped,lunarAim,rgt,transit.skyFade,transit.stars,transit.moon,texture(maps.hdr),texture(maps.luna),texture(maps.luna),fwd,halo)
   const linear=sRGBTransferEOTF(col)
   const disk=eclipse(ray,linear)
   const mapped=disk.div(disk.add(.43))
   // The accretion disc stays local. Dim the entire physical sky separately.
   const radius=transit.field.z
   const core=smoothstep(radius.mul(.102),radius.mul(.22).add(.001),aperture).oneMinus()
   const nebula=smoothstep(.13,.56,aperture).oneMinus().mul(smoothstep(.012,.54,radius))
   const veil=core.add(nebula.mul(core.oneMinus())).mul(smoothstep(0,.012,radius))
   // Both terrain passes must see the same disk during the overlap.
   const seed=smoothstep(1.48,1.94,time).mul(smoothstep(reveal,reveal+.04,time).oneMinus())
   const shadow=smoothstep(seed.mul(.006),seed.mul(.006).add(.00135),aperture).oneMinus().mul(seed)
   const corona=mix(linear,mapped,transit.field.y.mul(veil)).mul(shadow.oneMinus())
   const underMoon=transit.moon.greaterThan(0)
   return vec4(select(underMoon,linear,corona).add(meteors.sample(ray,rgt,fwd)),20000)
 })()
 function material(type){
   const m=new T.NodeMaterial();m.side=T.DoubleSide;m.fog=false
   let v=positionGeometry,n=attribute('normal','vec3'),tc=uv()
   if(type==='trees'){
     const tree=attribute('tree','vec4')
     v=tree.xyz.add(positionGeometry.mul(tree.w))
     n=positionGeometry.mul(5)
     tc=vec2(attribute('shade','float'),uv().x.mul(positionGeometry.y.mul(.55).add(.45)))
   }
   if(type==='blades'||type==='flowers'){
     v=affected(v,type==='blades'?uv().y:float(.96),clock,uniform(origin),rgt,fwd,texture(wind),texture(wind))
   }
   if(type==='blades'||type==='flowers'){
     // Fade into the meadow before a distant vegetation tile is retired.
     const fade=smoothstep(34,50,length(v.sub(cameraPosition)))
     v=v.sub(vec3(0,fade.mul(1.12),0))
   }
   const eye=cameraViewMatrix.mul(vec4(v,1))
   m.vertexNode=cameraProjectionMatrix.mul(eye)
   const pos=varying(v),offset=pos.sub(cameraPosition)
   const z=offset.dot(sweepAxis).max(length(offset).mul(.75))
   const town=type==='land'||type==='town',near=!town&&type!=='trees'
   const names={land:['stone','aerial','valley','summit','lit'],ground:['stone','meadow','path'],rock:['stone'],schist:['stone'],town:['lit']}[type]??[]
   const textures=names.length?',samp:sampler,'+names.map(x=>x+':texture_2d<f32>').join(','):''
   const heat=town?'let heat=textureSample(lit,samp,townUV(pos)).r*weight(townUV(pos));':''
   const shader=wgslFn('fn surface'+type+'(pos:vec3f,nrm:vec3f,tc:vec2f,eye:vec3f,axis:vec3f,rgt:vec3f,night:f32,stage:f32,vis:f32,visibilityHere:f32'+textures+')->vec3f{'+heat+shades[type]+'}'+extras)
   const args=names.length?[texture(maps[names[0]]),...names.map(x=>texture(maps[x]))]:[]
   const vis=town?far.sample(pos):float(1)
   // Keep the existing high-resolution shadows on the original walk.
   const outer=smoothstep(49,64,length(pos.sub(shadowCenter)))
   const key=near?mix(light.sample(pos),wideSun.sample(pos),outer):float(1)
   const disc=near?mix(moon.sample(pos),wideMoon.sample(pos),outer):float(1)
   const close=near?mix(key,disc,night):float(1)
   const col=shader(pos,varying(n),varying(tc),cameraPosition,axis,rgt,night,stage,vis,close,...args)
   const discVis=near?disc:type==='land'?ridge.sample(pos):skyline.sample(pos)
   const white=sRGBTransferEOTF(clamp(col,0,1))
   const shade=Fn(()=>stationLight(type,white,pos,varying(n),varying(tc),axis,rgt,fwd,uniform(origin),night,discVis))()
   m.fragmentNode=vec4(shade,z)
   return m
 }
 function lamps(points,seeds){
   const quad=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry()
   g.index=quad.index;g.attributes=quad.attributes
   g.instanceCount=points.length
   g.setAttribute('location3',new T.InstancedBufferAttribute(new Float32Array(points.flatMap(v=>v.toArray())),3))
   g.setAttribute('lamp',new T.InstancedBufferAttribute(seeds,3))
   const m=new T.NodeMaterial()
   const loc=attribute('location3','vec3'),lamp=attribute('lamp','vec3'),a=varying(lamp)
   const eye=cameraViewMatrix.mul(vec4(loc,1)),clip=cameraProjectionMatrix.mul(vec4(eye.xy,eye.z.add(1.25),1))
   const span=clamp(float(-17300).div(eye.z),4,30).mul(lamp.x.add(.72)).mul(viewportSize.x.div(1500))
   m.vertexNode=vec4(clip.xy.add(positionGeometry.xy.mul(span).mul(clip.w).mul(2).div(viewportSize)),clip.zw)
   const start=a.z.mul(.81).add(a.y.mul(.07)),strength=smoothstep(start,start.add(.12),stage).mul(night)
   const d=length(uv().sub(.5)).mul(2)
   const color=mix(vec3(1,.29,.04),vec3(1,.84,.52),a.y.mul(a.y))
   const halo=exp(d.mul(-4.9)).mul(.36).add(exp(d.mul(d).mul(-90)))
   m.fragmentNode=vec4(color.mul(color).mul(halo).mul(a.x.mul(1.25).add(.6)).mul(strength),0)
   m.transparent=true;m.depthWrite=false;m.blending=T.CustomBlending;m.blendSrc=T.OneFactor;m.blendDst=T.OneFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor
   const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;return mesh
 }
 return {lunarAim,halo,luna:maps.luna,material,sky,lamps,axis,night,stage,clock,meteors}
}
