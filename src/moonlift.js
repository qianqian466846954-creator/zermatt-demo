import * as T from 'three/webgpu'
import {transit} from './transit'
import {onLookout} from './slope'
import {glove,radius} from './glove'
import {seat} from './contact'
const V=(...a)=>new T.Vector3(...a)
const ease=T.MathUtils.smootherstep,lerp=T.MathUtils.lerp
const up=V(0,1,0),D=radius*.001/.077
// Integrate velocity on each side of its peak. The peak need not be
// halfway through a gesture. Broader strokes use a wider shoulder.
// Both sides meet at the same speed, with neither extrapolation nor bounce.
function stroke(t,start,peak,end,width=0){
 if(t<=start)return 0
 if(t>=end)return 1
 const forward=t<=peak
 const span=forward?peak-start:end-peak
 const u=(forward?t-start:end-t)/span
 const soft=u*u*u*(1-.5*u)
 const broad=u*u*(1-u/3)
 const part=span*lerp(soft,broad,width)/((end-start)*(.5+width/6))
 return forward?part:1-part
}
const pinch=1.465,release=5.335,extraLook=2.55
export function moonlift(world,view){
 const {scene,cam,anchor,shaders,F,R}=world
 const {rig,ball,hand,articulate,poseAt,light,distant,skyX,skyY}=glove(shaders.luna,world.grip)
 const sky=shaders.lunarAim.value,halo=shaders.halo
 scene.add(rig)
 const side=V().crossVectors(anchor,up).normalize(),high=V().crossVectors(side,anchor)
 const ray=V(),basis=new T.Matrix4()
 let active=false,spent=false,time=0,stable=0,turn=0,y0=0,p0=0
 const pan=d=>Math.atan2(d.dot(R),d.dot(F))
 const tilt=d=>Math.asin(d.y)
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
 const target=pan(anchor)+.067
 function reset(){
   active=spent=false;time=stable=turn=0
   rig.visible=false;ball.visible=false;sky.copy(anchor);halo.value=1;view.release()
 }
 reset()
 function step(dt,x,s,px,ps){
   const ready=transit.age.value===1&&transit.seconds<0&&transit.moon.value===1
   stable=ready?stable+dt:0
   if(!spent&&stable>=.65&&onLookout(x,s)&&!onLookout(px,ps)){
     active=spent=true;y0=view.yaw;p0=view.pitch
     turn=.69+1.76*Math.hypot(wrap(target-y0),tilt(anchor)-p0)/Math.PI
   }
   if(!active)return {active,finished:spent,time}
   time+=dt
   const t=time-turn,back=t-extraLook
   // Overlap the turn with the approach. Let the index land first, then
   // close the thumb. On release the thumb lets go first and the wrist
   // is already moving out of the way before the fingers fully open.
   const reach=stroke(t,-.24,.263,.85)-stroke(back,5.65,6.075,6.62,.34)
   const flip=stroke(t,.46,.75,1.14,.55)-stroke(back,5.66,6.025,6.34,.64)
   const grip=stroke(t,.845,1.125,1.385,.63)-stroke(back,5.415,5.675,5.985,.67)
   const thumb=4.3*stroke(t,.82,1.036,1.184,.48)*(1-stroke(t,1.18,1.357,pinch,.52))
      +4.8*stroke(back,release,5.462,5.65,.53)*(1-stroke(back,5.64,5.842,6.03,.55))
   const lift=stroke(t,1.51,1.839,2.155,.51)-stroke(back,4.765,4.948,5.265,.21)
   const take=stroke(t,2.035,2.462,3.09,.80)-stroke(back,3.955,4.484,4.89,.91)
   // Carry the rotation through the end of the approach. Roll leads,
   // then tilt catches up. Offset the two reversals, with no static pose.
   const turnHand=stroke(t,1.925,2.423,3.055,.91)-stroke(back,3.91,4.42,4.99,.88)
   // Settle into the first look. The forearm turns towards the viewer
   // before the wrist flexes, then settles back before the return.
   const inspect=stroke(t,2.24,2.71,2.942,.72)-1.16*stroke(t,2.82,3.036,3.37,.5)
      -.51*stroke(t,3.05,4.66,6.49,.92)+.67*stroke(back,3.86,4.335,4.885,.55)
   const tiltBack=stroke(t,2.42,2.82,3.13,.54)-1.35*stroke(t,2.93,3.19,3.65,.49)
      -.32*stroke(t,3.22,5.48,6.61,.83)
      +.67*stroke(back,4.03,4.43,4.925,.65)
   const roll=stroke(t,3.87,4.51,5.22,.55)-stroke(t,5.81,6.27,6.79,.53)
   const curl=stroke(t,4.064,4.72,5.41,.5)-stroke(t,5.945,6.34,6.83,.6)
   const arc=4*take*(1-take)
   const h=lerp(.081*lift,.11,take)+.056*arc
   const v=lerp(.105*lift,-.339,take)+.018*arc
   ray.copy(anchor).addScaledVector(side,h).addScaledVector(high,v).normalize()
   const blend=ease(time,0,turn)
   view.drive(y0+wrap(pan(ray)+.067-y0)*blend,lerp(p0,tilt(ray)-.067-.017*take,blend))
   const carried=t>=pinch&&back<release
   sky.copy(anchor);halo.value=carried?-1:1-ease(t,1.15,pinch)+ease(back,release,5.71)
   rig.visible=reach>0||carried;ball.visible=carried
   const depth=lerp(D,.31,take)
   rig.position.copy(cam.position).addScaledVector(ray,depth)
   basis.lookAt(cam.position,rig.position,up)
   rig.quaternion.setFromRotationMatrix(basis)
   distant.value=1-ease(lift,.8,1)
   skyX.value.copy(R).transformDirection(cam.matrixWorldInverse)
   skyY.value.crossVectors(R,anchor).normalize().transformDirection(cam.matrixWorldInverse)
   light.value.copy(rig.position).applyMatrix4(cam.matrixWorldInverse)
   const angle=Math.PI/180
   const rot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x*angle,y*angle,z*angle,'ZYX'))
   const grasp=rot(5,-25,-50)
   hand.quaternion.copy(rot(76,-18,-69)).slerp(rot(10,-17,-69),flip).slerp(grasp,grip)
   hand.quaternion.slerp(rot(-138+inspect*7,-10+tiltBack*3,-42+tiltBack*4),turnHand)
   // Pivot about the index contact normal, keeping the pad planted while
   // the wrist follows through. Both exchanges occur at neutral rotation.
   const pivot=4.0*(stroke(t,1.125,pinch,1.805)-.5*stroke(t,.835,1.025,1.185)
     -.5*stroke(t,1.82,2.033,2.24))+
     4.2*(.5*stroke(back,4.64,4.836,4.99)-stroke(back,4.99,release,5.68)
     +.5*stroke(back,5.677,5.87,6.043))
   hand.quaternion.multiply(new T.Quaternion().setFromAxisAngle(V(-25.25,26.35,-2.29).normalize(),pivot*angle))
   // Stagger pronation, deviation and flexion. The wrist leads into the
   // pinch, trails the inward sweep, then unloads as the fingers let go.
   const wave=(u,a,b,c,d,e,f)=>stroke(u,a,b,c,.47)-stroke(u,d,e,f,.52)
   const rise=wave(t,-.23,.12,.43,.34,.57,.85)
   const reachTurn=wave(t,.32,.68,1.08,1.04,1.46,1.95)
   const catchUp=wave(t,1.15,1.71,2.28,2.31,2.70,3.25)
   const read=wave(t,2.42,3.04,3.83,3.96,4.55,5.35)
   const offer=wave(back,3.78,4.21,4.77,4.88,5.29,5.67)
   const relax=wave(back,4.98,5.54,5.81,5.76,6.11,6.47)
   const drop=wave(back,5.71,6.04,6.32,6.31,6.53,6.85)
   const wristRot=(x,y,z)=>rot(x*1.08,y*1.08,z*1.08)
   const relative=wristRot(
     5*rise-10*reachTurn-9*catchUp+4*read+8*roll+10*offer-4*relax,
     -11*rise+3*reachTurn-9*catchUp-6*read+9*curl-9*offer-3*relax+4*drop,
     -10*rise+12*reachTurn+13*catchUp+10*read-13*curl+14*offer+10*relax-9*drop)
   // Free hand poses rotate about the wrist. In contact keep the original
   // seat constraint, with a small transfer about the wrist on the second look.
   const free=wave(t,-.21,.24,.45,.43,.66,.92)
   const loose=wave(back,5.56,5.94,6.2,6.18,6.43,6.71)
   hand.quaternion.multiply(rot(3*free-4*loose,5*free-4*loose,-7*free-7*loose))
   if(roll>0||curl>0){
     const lever=V(...seat.slice(0,3))
     const base=lever.clone().applyQuaternion(hand.quaternion)
     hand.quaternion.multiply(rot(23*roll,-7*curl,-13*curl))
     lever.applyQuaternion(hand.quaternion).sub(base).multiplyScalar(.31)
     rig.position.add(lever.multiplyScalar(.001).applyQuaternion(rig.quaternion))
     light.value.copy(rig.position).applyMatrix4(cam.matrixWorldInverse)
   }
   // Carry the seated moon a little more palm-up. The same local motion
   // on the grip and wrist cancels out of the lower arm orientation.
   if(t>pinch&&t<3.09){
     const cradle=wave(t,1.66,2.055,2.41,2.29,2.65,3.09)
     const supinate=rot(-9*cradle,0,-4*cradle)
     relative.multiply(supinate)
     hand.quaternion.multiply(supinate)
   }
   const wrist=V(-seat[0],-seat[1],-seat[2]).applyQuaternion(hand.quaternion)
   hand.position.set(98,-185,20).lerp(V(125,-118,19),flip).lerp(wrist,grip)
   hand.position.x+=22*flip*(1-flip)
   hand.position.addScaledVector(V(39,38,-20),grip*(1-grip))
   hand.position.addScaledVector(V(159,-230,20),1-reach)
   ball.quaternion.copy(hand.quaternion).multiply(grasp.invert())
   articulate(relative)
   poseAt(2*flip+(4-2*flip)*grip+turnHand,thumb*angle)
   if(back>=6.88){
     active=false;rig.visible=false;view.release();sky.copy(anchor);halo.value=1
   }
   return {active,finished:!active,time,t,reach,flip,grip,thumb,pivot,lift,take,carried,
     sky:halo.value>=0,halo:halo.value,depth,inspect}
 }
 return {step,reset,get active(){return active}}
}
