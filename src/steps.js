import {moonlift} from './moonlift'
import {look} from './look'
import {start,tip,edgeMove,verge,texel,grid} from './slope'
import * as T from 'three/webgpu'
import {transit} from './transit'
// Signed, world-aligned displacement and compression, one sample per 12.5 cm.
// One simulation step per frame for BOTH eras. RGBA16F is filterable on WebGPU.
export function turf(){
 const {width,height}=grid,values=new Float32Array(width*height*4)
 const pixels=new Uint16Array(values.length),map=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.HalfFloatType)
 map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 const pending=new Set()
 function stamp(dt,x,z){
  const ix=(x-grid.x0)*8-.5,iz=(z-grid.z0)*8-.5
  for(let y=Math.floor(iz)-7;y<iz+8;y++)for(let u=Math.floor(ix)-7;u<ix+8;u++){
   const dx=(u-ix)/8,dz=(y-iz)/8,r=Math.hypot(dx,dz)
   if(r>.83||u<0||u>=width||y<0||y>=height)continue
   const i=4*(y*width+u),strength=1-T.MathUtils.smoothstep(r,.12,.83),f=1-Math.exp(-dt*21)
   values[i]+=(dx/Math.max(r,.1)*strength-values[i])*f
   values[i+1]+=(dz/Math.max(r,.1)*strength-values[i+1])*f
   values[i+2]+=(strength-values[i+2])*f
   pending.add(i)
  }
  const relax=Math.exp(-dt*3.65)
  for(const i of pending){
   for(let c=0;c<3;c++)pixels[i+c]=T.DataUtils.toHalfFloat(values[i+c]*=relax)
   if(values[i+2]<.0008){pending.delete(i);pixels.fill(0,i,i+4);values.fill(0,i,i+4)}
  }
  map.needsUpdate=true
 }
 function sample(x,z){const [i,j]=texel(x,z),k=4*(j*width+i);return [...values.slice(k,k+3)]}
 return {map,stamp,sample,reset(){pending.clear();values.fill(0);pixels.fill(0);map.needsUpdate=true}}
}
export function walking(scene,grass,audio){
 const {cam,soil,origin,F,R}=scene
 const keys=new Set(),hud=document.querySelector('#hud'),note=document.querySelector('#note')
 const mobile=matchMedia('(pointer:coarse)').matches
 const era=document.querySelector('#era')
 const guide=mobile?'长按方向键移动  ·  拖动画面环视':'点击环视  ·  Esc 释放  ·  M 静音  ·  WASD 移动  ·  Shift 快走  ·  R 复位'
 const hint=msg=>{note.textContent=msg;hud.classList.add('on')}
 let x=0,s=start,phase=0,bob=0,height=0,showed=false,hide=0
 const view=look(cam,F,R,msg=>{hint(msg);hide=2.3})
 const egg=moonlift(scene,view)
 // Low-pass terrain roughness, not player position. Release cannot coast over the line.
 function ground(x,s){
   let a=0
   for(const i of [-.151,0,.151])for(const j of [-.151,0,.151])a+=soil(x+i,s+j)
   return a/9
 }
 // Survey once, independent of player input. Use the same smoothed contact
 // surface as walking, not the distance accumulated by a particular player.
 function survey(){
   const segments=Math.ceil((tip-start)/.05),ds=(tip-start)/segments
   const metres=new Float64Array(segments+1)
   let u=0,h=ground(0,start)
   for(let i=1;i<=segments;i++){
     const z=start+i*ds
     // Ease from the exact spawn position to the worn centre over 1 m.
     const next=scene.track(z)*T.MathUtils.smoothstep(z-start,0,1)
     const y=ground(next,z)
     metres[i]=metres[i-1]+Math.hypot(ds,next-u,y-h)
     u=next;h=y
   }
   // Fixed world line, calibrated from the 8 s sample of a normal downhill walk.
   const gate=-4.60
   const k=Math.floor((gate-start)/ds)
   const gateMetres=T.MathUtils.lerp(metres[k],metres[k+1],(gate-start)/ds-k)
   return {length:metres[segments],gate,gateMetres}
 }
 const route=survey()
 function reset(){
   keys.clear();x=phase=bob=0;s=start;height=ground(x,s)
   egg.reset();audio.reset();view.reset();grass.reset();transit.restart();showed=false;hide=0;hint(guide)
 }
 function press(k){
   if(k==='KeyR'){reset();return}
   if(egg.active)return
   if(k==='KeyH'){hud.classList.toggle('on');return}
   if(k==='KeyT'&&transit.triggered&&transit.seconds<0){transit.travel();return}
   keys.add(k)
 }
 const watched=/^(Key[WASDRHT]|ShiftLeft|ShiftRight|Arrow(Up|Down|Left|Right))$/
 document.querySelector('#restart').onclick=()=>press('KeyR')
 era.onclick=()=>press('KeyT')
 addEventListener('keydown',e=>{if(!watched.test(e.code)||e.metaKey||e.ctrlKey||e.altKey)return;e.preventDefault();if(!e.repeat)press(e.code)})
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>keys.clear())
 document.addEventListener('visibilitychange',()=>keys.clear())
 for(const b of document.querySelectorAll('[data-key]')){
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.key)}
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(b.dataset.key)
 }
 const down=(a,b)=>Number(keys.has(a)||keys.has(b))
 reset()
 return function advance(dt){
   const prev=s,left=x
   const strafe=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
   const stride=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')
   const a=Math.cos(view.yaw),b=Math.sin(view.yaw)
   const f=stride*a-strafe*b,u=strafe*a+stride*b
   const step=egg.active?0:dt*(down('ShiftLeft','ShiftRight')?3.35:1.94)/Math.max(1,Math.hypot(u,f))
   ;[x,s]=edgeMove(x,s,u*step,f*step)
   const side=verge(s)
   const distance=Math.hypot(x-left,s-prev)
   if(distance){hud.classList.remove('on');phase+=distance*8.2}
   height=ground(x,s)
   scene.vegetation(s)
   bob=T.MathUtils.damp(bob,distance?.009*Math.sin(phase):0,distance?25:10,dt)
   cam.position.copy(origin).addScaledVector(F,s).addScaledVector(R,x)
   cam.position.y+=height+bob
   cam.updateMatrixWorld()
   grass.stamp(dt,x,s)
   transit.advance(dt,prev,s,route.gate)
   const was=egg.active
   const cinematic=egg.step(dt,x,s,left,prev)
   if(egg.active||was){keys.clear();hud.classList.remove('on')}
   const available=!egg.active&&transit.triggered&&transit.seconds<0
   if(era.disabled===available)era.disabled=!available
   audio.tick(distance,distance/Math.max(.0001,dt),x,s)
   if(!egg.active&&transit.age.value===1&&!showed&&!distance){showed=true;hint(mobile?'已解锁「切换昼夜」':'T 切换昼夜   ·   R 重走山坡');hide=3.5}
   if(hide>0&&(hide-=dt)<=0)hud.classList.remove('on')
   return {egg:cinematic,x,s,route,yaw:view.yaw,pitch:view.pitch,bob,eye:1.62+height+bob-soil(x,s),trail:scene.track(s),side,pace:distance/Math.max(.0001,dt)}
 }
}
