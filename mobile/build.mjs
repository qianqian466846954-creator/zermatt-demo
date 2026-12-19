// The production build has already completed. Reject any change to its
// deployed files. Build the phone entry in an isolated source directory.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
import {build} from 'vite'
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
const work=fs.mkdtempSync('phone-build-')
try{
  fs.cpSync('src',work+'/src',{recursive:true})
  fs.copyFileSync('index.html',work+'/index.html')
  execFileSync('git',['apply','--directory='+work,'mobile/ios.patch'])
  // Keep this older phone entry pinned to its original profile. The original models,
  // moon, credits and complete soundtrack are fetched from the parent.
  function edit(file,from,to){
    const path=work+'/'+file
    const data=fs.readFileSync(path,'utf8')
    assert(data.includes(from),file)
    fs.writeFileSync(path,data.replaceAll(from,to))
  }
  edit('index.html','./credits.html','../credits.html')
  edit('index.html','<title>采尔马特','<title>iOS 测试 · 采尔马特')
  edit('src/profile.js',"const profile=new URLSearchParams(location.search).get('ios')","const profile='1'")
  edit('src/scene.js',"'input/","'../input/")
  edit('src/sound.ts',"'arc.wav'","'../arc.wav'")
  edit('src/piano.ts',"'piano.m4a'","'../piano.m4a'")
  await build({root:work,configFile:false,base:'./',publicDir:false,build:{outDir:fs.realpathSync(root)+'/ios-test',emptyOutDir:false,sourcemap:false}})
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
}finally{
  fs.rmSync(work,{recursive:true,force:true})
}
