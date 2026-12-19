import {cpSync,writeFileSync,readFileSync,readdirSync,lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
const dist=process.argv[2]==='dist'
const root=dist?'dist':'public'
const hashes=JSON.parse(readFileSync('assets.json','utf8'))
// Store the original 4K HDR as three byte ranges for transport. Never
// deploy individual ranges. Check the joined file before writing to public.
if(!dist){
 const sky='input/kloofendal_48d_partly_cloudy_puresky_4k.hdr'
 const bytes=Buffer.concat([0,1,2].map(i=>readFileSync('sky/sky-'+i+'.bin')))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),hashes[sky],sky)
 writeFileSync(join(root,sky),bytes)
 cpSync('mobile/maps','public/ios',{recursive:true})
 await import('../mobile/sky.mjs')
}
const files=readdirSync(root,{recursive:true}).filter(f=>{
 const st=lstatSync(join(root,f));assert(!st.isSymbolicLink(),f);return st.isFile()
})
const verify=(file,expected)=>assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),expected,file)
for(const [k,v] of Object.entries(hashes))verify(k==='src/soil.wav'?k:join(root,k),v)
for(const file of files){
 if(Object.hasOwn(hashes,file))continue
 assert(dist&&(/^(?:index\.html|bundled-licenses\.txt|assets\/index-[\w-]+\.js)$/.test(file)),file)
}
if(dist){
 const html=readFileSync('dist/index.html','utf8')
 const js=html.match(/src="\.\/(assets\/index-[\w-]+\.js)"/)?.[1]
 assert(js&&files.includes(js)&&html.includes('./credits.html')&&files.includes('bundled-licenses.txt'))
 const data=readFileSync(join(root,js),'utf8')
 for(const id of ['wait.wav','piano.m4a','arc.wav',readFileSync('src/soil.wav').toString('base64')])assert(data.includes(id),'missing sound')
}
console.log('Verified',root,files.length,'files')
