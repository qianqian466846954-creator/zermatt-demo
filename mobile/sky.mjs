import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {FloatType} from 'three'
import fs from 'node:fs'
const hdr=new HDRLoader().setDataType(FloatType)
const read=f=>hdr.parse(Uint8Array.from(fs.readFileSync(f)).buffer)
const data=read('public/input/kloofendal_48d_partly_cloudy_puresky_4k.hdr')
const n=2,w=data.width/n,h=data.height/n
const parts=[Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y '+h+' +X '+w+'\n')]
for(let y=0;y<h;y++){
 const row=Buffer.alloc(w*4)
 for(let x=0;x<w;x++){
  const rgb=[0,0,0]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=((n*y+j)*data.width+n*x+i)*4
   for(let c=0;c<3;c++)rgb[c]+=data.data[k+c]/(n*n)
  }
  const e=Math.ceil(Math.log2(Math.max(...rgb,1e-10)))
  for(let c=0;c<3;c++)row[c*w+x]=Math.round(255*rgb[c]*2**(-e))
  row[3*w+x]=e+128
 }
 parts.push(Buffer.from([2,2,w>>8,w&255]))
 for(let i=0;i<row.length;i+=128)parts.push(Buffer.from([128]),row.subarray(i,i+128))
}
fs.writeFileSync('dist/ios-test/ios/sky.hdr',Buffer.concat(parts))
const out=read('dist/ios-test/ios/sky.hdr')
console.log(out.width,out.height,out.data[0])
