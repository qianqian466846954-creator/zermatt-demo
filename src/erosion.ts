import * as T from 'three'
import {random} from './parts'
const yieldPage=()=>new Promise(resolve=>setTimeout(resolve,0))
// A seamless breakup field. Branching cracks and the broad lower-frequency
// weather pattern use different scales so consecutive slabs age differently.
export async function decayMap(){
  const n=1024,rng=random(101027)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const ctx=canvas.getContext('2d')!
  function fracture(x:number,y:number,a:number,d:number,w:number){
    for(let i=0;i<d;i++){
      a+=(rng()-.5)*1.18
      const px=x+Math.cos(a)*(3+15*rng()),py=y+Math.sin(a)*(3+15*rng())
      ctx.lineWidth=w*(1-i/d)+.36
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(px,py);ctx.stroke()
      if(w>1.12 && rng()<.17)fracture(px,py,a+(rng()<.5?-1:1),12+rng()*8,w*.52)
      x=px;y=py
    }
  }
  for(let i=0;i<22;i++)fracture(n*rng(),n*rng(),rng()*6.28,17+33*rng(),.97+3*rng())
  const data=ctx.getImageData(0,0,n,n).data
  const arr=new Uint8Array(data.length)
  const lerp=T.MathUtils.lerp
  const sum=new Float32Array(n*n)
  for(let j=0;j<8;j++){
    if(j%2===0)await yieldPage()
    const k=4<<j,step=n/k
    const field=Float32Array.from({length:k*k},()=>rng()-.5)
    const weight=158*Math.pow(.694,j)
    for(let y=0;y<n;y++){
      const y0=Math.floor(y/step),y1=(y0+1)%k
      const v=T.MathUtils.smoothstep(y/step-y0,0,1)
      for(let x=0;x<n;x++){
        const x0=Math.floor(x/step),x1=(x0+1)%k
        const u=T.MathUtils.smoothstep(x/step-x0,0,1)
        sum[y*n+x]+=weight*lerp(lerp(field[y0*k+x0],field[y0*k+x1],u),
          lerp(field[y1*k+x0],field[y1*k+x1],u),v)
      }
    }
  }
  for(let i=0;i<sum.length;i++){
    arr[4*i]=T.MathUtils.clamp(128+sum[i],0,255)
    arr[4*i+1]=data[4*i+3]
    arr[4*i+2]=rng()*255
    arr[4*i+3]=255
  }
  const tex=new T.DataTexture(arr,n,n)
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

