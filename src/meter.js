// Optional read-only QA. Copy small windows of the actual *presented* WebGPU
// texture without awaiting any GPU work on the animation thread.
export function meter(renderer){
 const {device,context}=renderer.backend
 const spots=[[112,612],[976,612],[112,684],[976,684],[336,686],[752,686],[160,48],[520,446],[582,114],[800,190],[192,240],[544,182]]
 const bytes=192*32*4,size=bytes*spots.length,free=[],pending=new Set()
 return row=>{
   const texture=context.getCurrentTexture()
   if(texture.width!==1280||texture.height!==720)return
   const blue=texture.format.startsWith('bgra')?0:2
   const b=free.pop()??device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
   const en=device.createCommandEncoder()
   for(const [i,[x,y]] of spots.entries())en.copyTextureToBuffer({texture,origin:[x,y,0]},{buffer:b,offset:bytes*i,bytesPerRow:768},[192,32,1])
   device.queue.submit([en.finish()])
   const job=b.mapAsync(GPUMapMode.READ).then(()=>{
     const u=new Uint8Array(b.getMappedRange())
     row.lum=spots.map((_,i)=>{
       let v=0
       for(let k=i*bytes;k<(i+1)*bytes;k+=4)v+=.2126*u[k+2-blue]+.7152*u[k+1]+.0722*u[k+blue]
       return Math.round(v/(bytes/4)*1000)/1000
     })
     const pix=(i,x,y)=>{const k=bytes*i+4*(y*192+x);return .2126*u[k+2-blue]+.7152*u[k+1]+.0722*u[k+blue]}
     // Additional read-only checks on the presented slope, ridge and peak.
     if(row.sec>11.45 && row.sec<12.95) {
       const off=9*bytes, cells=u.subarray(off,off+bytes*3)
       row.strips=btoa(String.fromCharCode(...cells.subarray(0,bytes))+
         String.fromCharCode(...cells.subarray(bytes,2*bytes))+
         String.fromCharCode(...cells.subarray(2*bytes)))
       row.layout=blue===0?'bgra':'rgba'
     }
     row.starPixel=+pix(6,79,22).toFixed(3)
     if(row.moon>0){
       // Horizontal chord through projected centre, clear of the summit.
       let a=96,b=95
       while(a>0&&pix(8,a-1,16)>132)a--
       while(b<191&&pix(8,b+1,16)>132)b++
       row.diameter=b-a+1
       row.center=582+(a+b+1)/2
     }
     b.unmap();free.push(b);pending.delete(job)
   })
   pending.add(job)
 }
}
