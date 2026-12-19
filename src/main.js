import {compact,settle} from './profile'
import {meadowSound} from './sound'
import {fireflies} from './fireflies'
import {suspendedDebris} from './lift'
import {decayMap} from './erosion'
import {meter} from './meter'
import {turfCamera} from './inspection'
import {texel} from './slope'
import * as T from 'three/webgpu'
import {landscape} from './scene'
import {turf,walking} from './steps'
import {optics} from './optics'

import {transit} from './transit'
const tip=document.querySelector('#tip'),status=document.querySelector('#status')
const enter=document.querySelector('#enter')
function fail(e){
 console.error(e);tip.classList.remove('ready','waiting');document.body.classList.remove('playing')
 status.textContent=e.message?.includes('\n')?e.message:'加载失败，请检查网络和浏览器后重试。\nCould not load. Check your connection and browser, then retry.'
 enter.hidden=false;enter.textContent='重新加载 · Retry';enter.onclick=()=>location.reload();tip.style.pointerEvents='auto'
}
async function boot(){
 if(!window.isSecureContext||!navigator.gpu)throw Error('需要支持 WebGPU 的浏览器。请用 iOS 26 或更高版本的 Safari 打开 HTTPS 试玩链接。\nWebGPU required. Use Safari on iOS 26 or later over HTTPS.')
 const renderer=new T.WebGPURenderer({canvas:document.querySelector('canvas'),powerPreference:'high-performance'})
 await renderer.init()
 if(!renderer.backend.isWebGPUBackend)throw Error('请开启硬件加速后重载。\nEnable hardware acceleration and reload.')
 renderer.outputColorSpace=T.LinearSRGBColorSpace
 renderer.onDeviceLost=()=>fail(Error('图形设备已断开，请重新加载。\nGraphics device disconnected. Please reload.'))
 const testing=new URLSearchParams(location.search).has('qa')
 const audio=meadowSound(testing)
 const grass=turf(),world=await landscape(renderer,grass.map)
 world.vegetation(-20)
 const lift=suspendedDebris(world)
 const lights=fireflies(world)
 status.textContent='正在准备日照、星空与穿梭\nPreparing sunlight, stars and the transition'
 const film=optics(renderer,world,testing,await decayMap())
 film.resize();addEventListener('resize',film.resize)
 const {cam,anchor,peak,origin,F,R,shaders}=world
 // Pre-warm all three presentation paths before the first step.
 for(const a of [0,.5,1]){
   transit.age.value=a;film.draw(0)
   if(compact)await settle(renderer)
 }
 await renderer.backend.device.queue.onSubmittedWorkDone()
 if(compact){
   status.textContent='正在准备钢琴与声音\nPreparing piano and sound'
   await audio.preparePiano()
 }
 const walk=walking(world,grass,audio)

 const samples=[]
 const measure=testing&&location.search.includes('meter')?meter(renderer):null
 if(testing)window.inspection={audio:audio.diagnostics,audioStream:audio.stream,feet:turfCamera(renderer,world),samples,probe:grass.sample,inspect:film.inspect,track:world.track,origin:origin.toArray(),forward:F.toArray(),right:R.toArray(),
    async gpuProbe(x,z){
      const device=renderer.backend.device,texture=renderer.backend.get(grass.map).texture
      const b=device.createBuffer({size:8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
      const encoder=device.createCommandEncoder()
      encoder.copyTextureToBuffer({texture,origin:[...texel(x,z),0]},{buffer:b},[1,1,1])
      device.queue.submit([encoder.finish()])
      await b.mapAsync(GPUMapMode.READ)
      const v=[...new Uint16Array(b.getMappedRange())].slice(0,3).map(T.DataUtils.fromHalfFloat)
      b.unmap();b.destroy()
      return v
    },
    gpu:renderer.backend.isWebGPUBackend,axis:anchor.toArray(),sameAxis:anchor===shaders.axis.value,
    peak:()=>peak.clone().project(cam).toArray(),source:()=>film.source.toArray()}
 let previous=performance.now(),elapsed=0
 function frame(now){
   const ms=now-previous,dt=Math.min(.068,Math.max(0,ms/1000));previous=now
   if(!document.hidden){
     elapsed+=dt
     const state=walk(dt)
     lift()
     lights.advance(elapsed,dt,transit.age.value)
     shaders.meteors.advance(dt,transit.age.value)
     film.draw(elapsed)
     if(testing){
       samples.push({...state,flies:lights.probe(),meteors:shaders.meteors.probe(),ms,wall:performance.now(),stars:transit.stars.value,skyFade:transit.skyFade.value,t:elapsed,dt,sec:transit.seconds,moon:transit.moon.value,disk:transit.field.value.z,age:transit.age.value,stage:shaders.stage.value,
         at:cam.position.toArray(),q:cam.quaternion.toArray(),passes:film.traces.slice(),bend:grass.sample(state.x+.31,state.s),triggered:transit.triggered})
       if(measure)measure(samples.at(-1))
       film.capture(samples.at(-1))
       if(samples.length>7500)samples.splice(0,1000)
     }
   }
   requestAnimationFrame(frame)
 }
 function begin(){
   enter.hidden=true;tip.classList.remove('waiting');tip.classList.add('ready')
   document.body.classList.add('playing')
   audio.enter();previous=performance.now();frame(previous)
 }
 if(matchMedia('(pointer:coarse)').matches){
   film.draw(0)
   tip.classList.add('waiting');enter.hidden=false;enter.onclick=begin
   status.textContent='横屏体验更好 · 轻点进入并开启声音\nTurn sideways for a wider view. Tap to enter with sound.'
 }else begin()
}
boot().catch(fail)
