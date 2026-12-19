// Adapted from norio/tokyo-platform src/optics.ts (MIT).
import {compact} from './profile'
import * as T from 'three/webgpu'
import {Fn,If,float,max,exp,abs,length,smoothstep,sRGBTransferOETF,texture,uniform,uv,vec2,vec3,vec4} from 'three/tsl'
import {transit,reveal} from './transit'
import {createTimeFrontTSL} from './chronology'
export function optics(renderer,world,testing,erosion){
 const {scene,cam,anchor,shaders,bulbs}=world
 const target=(depthBuffer=true)=>new T.RenderTarget(1,1,{type:T.HalfFloatType,depthBuffer,samples:depthBuffer&&!compact?4:0})
 const frame=target(),present=target(false),ruins=target(false)
 const px=uniform(new T.Vector2()),source=uniform(new T.Vector2())
 function quad(node){
   const m=new T.NodeMaterial();m.depthTest=m.depthWrite=false;m.fragmentNode=node
   return new T.QuadMesh(m)
 }
 const rtUV=u=>vec2(u.x,u.y.oneMinus())
 const hdr=texture(frame.texture)
 const lensField=uniform(new T.Vector4())
 // norio optics.ts 467–479. Opening beat only. Use the projected disc axis.
 const film=quad(Fn(()=>{
   const st=rtUV(uv()),delta=st.sub(source)
   const d=length(delta.mul(vec2(px.y.div(px.x),1)))
   const gravity=smoothstep(.07,.255,d).oneMinus().mul(lensField.z)
   const u=st.sub(delta.mul(gravity).mul(.017)).toVar()
   const ca=delta.mul(gravity).mul(.003).toVar()
   const lens=st.mul(2).sub(1),pulse=float(0).toVar(),transitU=lensField
   If(transitU.x.greaterThan(0),()=>{
      const age=transitU.x.sub(reveal)
      const radial=u.sub(source)
      const r=length(radial.mul(vec2(px.y.div(px.x),1)))
      // A broader front crosses the ridges and then the village. Limit the
      // peripheral offset so the valley moves without tearing the corners.
      const wave=r.sub(age.mul(1.65)).mul(6.6)
      pulse.assign(smoothstep(-.001,.012,age).mul(exp(max(0,age).mul(-6.8))))
      const shell=exp(abs(wave).negate()).mul(smoothstep(0,.06,age)).mul(smoothstep(.58,.91,age).oneMinus())
      u.addAssign(radial.mul(shell).mul(.105).div(max(1,r.mul(1.94))).add(lens.mul(pulse).mul(.011)).sub(lens.mul(transitU.z).mul(.008)))
      ca.addAssign(radial.mul(shell).mul(.010).add(lens.mul(pulse).mul(.003)))
   })
   const center=hdr.sample(rtUV(u)).level(0)
   const rgb=vec3(hdr.sample(rtUV(u.add(ca))).level(0).r,center.g,hdr.sample(rtUV(u.sub(ca))).level(0).b)
   return vec4(rgb,center.a)
 })())
 const front=(at,debug=false)=>createTimeFrontTSL(rtUV(at),rtUV,present.texture,ruins.texture,erosion,transit.age,shaders.clock,debug)
 const crossing=quad(front(uv()))
 const output=testing?new T.RenderTarget(1,1,{type:T.FloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}):null
 const diagnostic=testing?quad(front(uv(),true)):null
 // Synchronous frame index, asynchronous readback. Integer pixel centres of
 // the full-resolution viewport, with identical depth and TSL expressions.
 const profile=testing&&location.search.includes('field')
 const grid=profile?new T.RenderTarget(160,120,{type:T.FloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}):null
 // Match the final viewport derivatives for both mipmapped erosion samples.
 const sample=profile?quad(texture(output.texture,uv().add(px.mul(.5))).level(0)):null
 const dayOut=quad(vec4(sRGBTransferOETF(texture(present.texture,uv()).rgb),1))
 const nightOut=quad(vec4(sRGBTransferOETF(texture(ruins.texture,uv()).rgb),1))
 const still=new T.Vector4(-1,0,0,0)
 const traces=[]
 const projected=new T.Vector3()
 function projectDisc(){
   projected.copy(anchor).transformDirection(cam.matrixWorldInverse)
   if(projected.z>=-.04){source.value.set(-10,-10);return}
   projected.applyMatrix4(cam.projectionMatrix)
   source.value.set(.5+.5*projected.x,.5+.5*projected.y)
 }
 function renderWorld(night){
   shaders.night.value=night?1:0
   bulbs.visible=night
   lensField.value.copy(source.value.x===-10||night&&transit.field.value.z<=0?still:transit.field.value)
   renderer.setRenderTarget(frame);renderer.render(scene,cam)
   renderer.setRenderTarget(night?ruins:present);film.render(renderer)
   traces.push([night,shaders.clock.value,cam.position.x,cam.position.y,cam.position.z])
 }
 return {
   resize(){
     const w=innerWidth,h=innerHeight,scale=Math.min(devicePixelRatio,compact?1.35:1.5,Math.sqrt((compact?720000:1850000)/(w*h)))
     cam.aspect=w/h;cam.fov=44;cam.updateProjectionMatrix()
     const a=Math.round(w*scale),b=Math.round(h*scale)
     renderer.setSize(a,b,false);px.value.set(1/a,1/b)
     for(const rt of [frame,present,ruins])rt.setSize(a,b)
     if(output)output.setSize(a,b)
     projectDisc()
   },
   draw(t){
     projectDisc()
     shaders.clock.value=t
     const age=transit.age.value
     shaders.stage.value=transit.manual?age:T.MathUtils.smoothstep(age,.025,.94)
     traces.length=0
     if(age<1)renderWorld(false)
     if(age>0)renderWorld(true)
     renderer.setRenderTarget(null)
     ;(age===0?dayOut:age===1?nightOut:crossing).render(renderer)
   },
   capture(row){
     if(!grid||row.age<=0||row.age>=1)return
     renderer.setRenderTarget(output);diagnostic.render(renderer)
     renderer.setRenderTarget(grid);sample.render(renderer);renderer.setRenderTarget(null)
     renderer.readRenderTargetPixelsAsync(grid,0,0,160,120).then(data=>{
        const pts=[]
        for(let j=0;j<120;j++)for(let i=0;i<160;i++){
           const x=8*i+4,y=6*j+3,k=(j*160+i)*4,d=data[k]
           if((j===6&&i===4)||(row.age<.19&&x>623&&x<658&&y>=149&&y<=176)||
              (row.age>.2&&row.age<.47&&x>=534&&x<=655&&y>=451&&y<=507)||
              (row.age>.55&&x>=144&&x<318&&((y>=592&&y<645)||y===711)))
              pts.push([x,y,d,data[k+1],data[k+2],data[k+3]*1280])
        }
        row.pixels=pts
     })
   },
   // Read-only inspection at the exact frame currently displayed.
   async inspect(){
     if(!output||transit.age.value<=0||transit.age.value>=1)return null
     const width=output.width,height=output.height,age=transit.age.value
     renderer.setRenderTarget(output);diagnostic.render(renderer);renderer.setRenderTarget(null)
     const data=await renderer.readRenderTargetPixelsAsync(output,0,0,width,height)
     const probes=[]
     for(let y=0;y<height;y+=6)for(let x=0;x<width;x+=8){
       const k=(x+y*width)*4
       probes.push([x,y,data[k],data[k+1]])
     }
     return {probes,age,width,height}
   },
   source:source.value,traces
 }
}
