// The production build has already completed. Reject any change to its
// deployed files. Restore the verified phone entry from ee846cc.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const original=json('mobile/production.json')
const root='dist',dest=root+'/ios-test'
function verify(dir,manifest){
  for(const [file,sha] of Object.entries(manifest)){
    const actual=createHash('sha256').update(fs.readFileSync(dir+'/'+file)).digest('hex')
    assert.equal(actual,sha,file)
  }
}
function verifyRoot(){
  verify(root,original)
  const names=fs.readdirSync(root,{recursive:true}).filter(f=>!f.startsWith('ios-test/')&&fs.statSync(root+'/'+f).isFile())
  assert.deepEqual(names.sort(),Object.keys(original).sort())
  console.log('Production checksums matched:',names.length)
}
verifyRoot()
assert(!fs.existsSync(dest))
// Keep the fallback independent of later production code changes.
fs.mkdirSync(dest+'/assets',{recursive:true})
for(const f of ['index.html','assets/index-CA6YS3-u.js']){
  fs.writeFileSync(dest+'/'+f,gunzipSync(fs.readFileSync('mobile/pinned/'+f+'.gz')))
}
fs.cpSync('dist/ios',dest+'/ios',{recursive:true})
const mobile=json('mobile/maps.json')
verify(dest,mobile)
const outputs=fs.readdirSync(dest,{recursive:true}).filter(f=>fs.statSync(dest+'/'+f).isFile())
assert.deepEqual(outputs.sort(),Object.keys(mobile).sort())
console.log('Pinned ios-test checksums matched:', outputs.length)
const html=fs.readFileSync(dest+'/index.html','utf8')
const js=html.match(/src="\.\/(assets\/index-[\w-]+\.js)"/)?.[1]
const data=fs.readFileSync(dest+'/'+js,'utf8')
for(const id of ['../arc.wav','../piano.m4a','../input/Zermatt-Town-Buildings.glb','../input/Zermatt-Matterhorn-Terrain.glb','ios/sky.hdr'])assert(data.includes(id),id)
verifyRoot()
