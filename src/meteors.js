// Angular coordinates in a fixed meadow frame, not viewport pixels.
// East is along the camera's original horizontal right, elevation is world up.
// A perspective ray samples the same sky track at any aspect ratio.
import * as T from 'three/webgpu'
import {uniform,wgslFn,viewportSize} from 'three/tsl'

const streak=wgslFn(`fn meteorRadiance(ray:vec3f, east:vec3f, north:vec3f, head:vec4f, course:vec4f, core:f32, height:f32)->vec3f{
  let z=dot(ray,north);
  if(head.z<=0. || z<=0.){return vec3f(0.);}
  let sky=vec2f(dot(ray,east), ray.y)/z;
  let delta=sky-head.xy;
  let along=-dot(delta,course.xy);
  let lateral=abs(dot(delta,vec2f(-course.y,course.x)));
  if(lateral>.027 || along<-.027 || along>head.w+.015){return vec3f(0.);}
  let k=clamp(along/max(.00001,head.w),0.,1.);
  // Convolve the narrow core with an approximate pixel footprint at 44°.
  // This keeps the angled tip continuous without widening the whole wake.
  let edge=1.-k;
  let pixel=.80805/height;
  let intrinsic=(.00030+.00044*edge*edge)*course.z;
  let width=sqrt(intrinsic*intrinsic+.175*pixel*pixel);
  let q=lateral/width;
  let cap=mix(smoothstep(-.001,.023,along),smoothstep(-.0007,.0008,along),core);
  let taper=(1.-k*k)*(.58+.42*edge);
  let line=cap*taper;
  let filament=line*(.235*exp(-q*q)+.005*edge*exp(-q*q*.14));
  // A brief, very local peak and a soft shoulder immediately behind it.
  let r2=dot(delta,delta)/(course.z*course.z);
  let point=.231*exp(-r2*608000.)+.022*exp(-r2*129000.)+.002*exp(-r2*35000.);
  let flare=cap*.042*exp(-along*along*2900.-q*q*.57);
  let tint=mix(vec3f(.75,.86,1.),vec3f(.83,.94,1.),course.w);
  return head.z*(tint*filament+vec3f(1.,.98,.94)*(point+flare)*core);
}`)
// Two routes flank the moon. Both travel west and down.
// The low left-hand path in each shower crosses the terrain silhouette.
// [time, flight, east, up, displacement east/up, radiance, width, tint]
const cycles=[
 [
  [0,    .82,  .550,.413,-.396,-.184, 1.28,1.12,.63],
  [4.58, .76, -.066,.412,-.469,-.222, 1.10,1.02,.13],
  [10,   .70, -.128,.411,-.447,-.216, 1.02,1.03,.38],
  [10.73,.60,  .533,.409,-.372,-.176,  .81,.94,.06],
  [11.08,.73, -.086,.399,-.497,-.257, 1.22,1.05,.64],
  [11.98,.64, -.160,.405,-.428,-.202,  .87,.96,.19],
  [12.69,.78,  .519,.411,-.360,-.181, 1.15,1.07,.31]
 ],[
  [0,    .79, -.083,.411,-.459,-.227, 1.17,1.09,.24],
  [10,   .66,  .556,.411,-.380,-.184,  .98,.97,.58],
  [10.47,.74, -.109,.406,-.492,-.263, 1.14,1.06,.22],
  [11.35,.62,  .529,.411,-.362,-.181,  .86,.96,.02],
  [12.33,.76, -.060,.410,-.462,-.227, 1.09,1.03,.54]
 ]]
const sm=T.MathUtils.smoothstep
export function meteorSky(){
 const slots=Array.from({length:2},()=>({core:uniform(0),head:uniform(new T.Vector4(0,0,0,0)),course:uniform(new T.Vector4(1,0,1,0))}))
 let night=0
 function advance(dt,age){
   night=age===1 ? night+dt : 0
   for(const slot of slots)slot.head.value.z=0
   const elapsed=night-1.95
   if(elapsed<0)return
   const cycle=Math.floor(elapsed/18), local=elapsed-cycle*18
   let i=0
   for(const [start,duration,x,y,dx,dy,scale,width,hue] of cycles[cycle%cycles.length]){
     const t=local-start
     if(t<=0||t>=duration+.24)continue
     const u=Math.min(1,t/duration)
     const slot=slots[i++],dist=Math.hypot(dx,dy)
     const travel=.30*u+.70*u*u
     const burn=.12*sm(u,.01,.32)+.88*sm(u,.24,.73)
     // The wake traces only directions actually crossed. It dissipates in
     // place just after the head burns out, with no lingering stationary orb.
     const wake=1-sm(t,duration-.034,duration+.24)
     slot.core.value=1-sm(t,duration-.034,duration+.055)
     slot.head.value.set(x+travel*dx,y+travel*dy,scale*burn*wake,travel*dist)
     slot.course.value.set(dx/dist,dy/dist,width,hue)
   }
 }
 function sample(ray,east,north){
   const radiance=({head,course,core})=>streak(ray,east,north,head,course,core,viewportSize.y)
   return radiance(slots[0]).add(radiance(slots[1]))
 }
 const probe=()=>({night,heads:slots.filter(s=>s.head.value.z>0).map(s=>s.head.value.toArray())})
 return {sample,advance,probe}
}
