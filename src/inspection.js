// Read-only, offscreen inspection for the blind spot below a fixed forward view.
// The player's camera, simulation and animation time are never moved or frozen.
import * as T from 'three/webgpu'
export function turfCamera(renderer,world){
 const {origin,F,R,soil,scene}=world
 const lens=new T.PerspectiveCamera(50,1,.1,3.25)
 const n=384,rt=new T.RenderTarget(n,n,{type:T.HalfFloatType,samples:4})
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d')
 const srgb=c=>Math.round(255*(c<.0031308?c*12.92:1.055*c**(1/2.4)-.055))
 return async (x,s)=>{
   lens.position.copy(origin).addScaledVector(F,s).addScaledVector(R,x)
   lens.position.y+=soil(x,s)+.16
   lens.up.copy(F)
   lens.lookAt(lens.position.clone().add(new T.Vector3(0,-1,0)))
   renderer.setRenderTarget(rt);renderer.render(scene,lens);renderer.setRenderTarget(null)
   const px=await renderer.readRenderTargetPixelsAsync(rt,0,0,n,n)
   const img=ctx.createImageData(n,n)
   for(let i=0;i<px.length;i+=4){
     for(let c=0;c<3;c++)img.data[i+c]=srgb(T.DataUtils.fromHalfFloat(px[i+c]))
     img.data[i+3]=255
   }
   ctx.putImageData(img,0,0)
   return canvas.toDataURL('image/jpeg',.96).split(',')[1]
 }
}
