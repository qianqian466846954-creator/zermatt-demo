// Horizontal angles are measured clockwise from the original overlook.
// Apply yaw to the horizontal F/R basis only. Gravity always stays vertical.
export function look(cam,F,R,notice){
 const canvas=document.querySelector('canvas')
 const initial=cam.quaternion.clone(),aim=cam.position.clone()
 const upLimit=78*Math.PI/180
 let yaw=0,pitch=Math.PI/360,drag=null,unavailable=!canvas.requestPointerLock
 function reset(){
   drag=null;yaw=0;pitch=Math.PI/360
   cam.quaternion.copy(initial);cam.updateMatrixWorld()
 }
 function move(dx,dy,gain){
   if(directed)return
   yaw=(yaw+dx*gain)%(2*Math.PI)
   pitch=Math.max(-upLimit,Math.min(upLimit,pitch-dy*gain))
   aim.copy(cam.position).addScaledVector(F,Math.cos(yaw)).addScaledVector(R,Math.sin(yaw))
   aim.y+=Math.tan(pitch)
   cam.lookAt(aim);cam.updateMatrixWorld()
 }
 const locked=()=>document.pointerLockElement===canvas
 const fallback=()=>{unavailable=true;notice('按住鼠标左键拖动环视，松开退出')}
 canvas.addEventListener('click',e=>{
   if(locked()||unavailable||e.pointerType!=='mouse'||e.button!==0||e.shiftKey)return
   try{canvas.requestPointerLock()?.catch(fallback)}catch{fallback()}
 })
 document.addEventListener('pointerlockerror',fallback)
 document.addEventListener('keydown',e=>{if(e.code==='Escape'&&locked())document.exitPointerLock()})
 document.addEventListener('pointerlockchange',()=>{
   drag=null
   notice(locked()?'移动鼠标环视  ·  Esc 释放鼠标':'已释放鼠标  ·  点击重新进入')
 })
 document.addEventListener('mousemove',e=>{if(locked())move(e.movementX,e.movementY,Math.PI/900)})
 canvas.addEventListener('pointerdown',e=>{
   if(locked()||drag||(e.pointerType==='mouse'&&!unavailable&&!e.shiftKey))return
   canvas.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,gain:e.pointerType==='mouse'?Math.PI/900:Math.PI/Math.max(260,innerWidth*.74)}
 })
 canvas.addEventListener('pointermove',e=>{
   if(e.pointerId!==drag?.id||locked())return
   move(e.clientX-drag.x,e.clientY-drag.y,drag.gain)
   drag.x=e.clientX;drag.y=e.clientY
 })
 const release=e=>{if(e.pointerId===drag?.id)drag=null}
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release)
 window.addEventListener('blur',()=>{drag=null;if(locked())document.exitPointerLock()})
 let directed=false
 return {reset,drive(y,p){
   directed=true;drag=null;yaw=y;pitch=p
   aim.copy(cam.position).addScaledVector(F,Math.cos(yaw)).addScaledVector(R,Math.sin(yaw))
   aim.y+=Math.tan(pitch)
   cam.lookAt(aim);cam.updateMatrixWorld()
 },release(){directed=false},get yaw(){return yaw},get pitch(){return pitch}}
}
