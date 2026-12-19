// Event binding for the meadow. Nothing here advances the eclipse or camera.
import {piano} from './piano'
import {bank,type Clip} from './score'
import {transit,collapse,frontStart,sweepSeconds} from './transit'
import {random} from './parts'

// One master trim for the game and its live mix recording.
const masterGain=0.20

export function meadowSound(test:boolean){
  const button=document.querySelector<HTMLButtonElement>('#audio')!
  let ctx:AudioContext|undefined,output:GainNode|undefined
  let library:Awaited<ReturnType<typeof bank>>|undefined,muted=false
  let travelled=0,previous=-1,side=1,prevVariant=-1
  const randomStep=random(974)
  const live=new Set<AudioBufferSourceNode>()
  const events:object[]=[]
  const log=(kind:string,extra={})=>{
    if(!test)return
    if(events.length>=2000)events.shift()
    events.push({kind,wall:performance.now(),audio:ctx?.currentTime,seconds:transit.seconds,front:transit.age.value,...extra})
  }
  const music=piano(log)
  let entered=false,interacted=false
  // One phase-locked cue: rise, single impact, crossfaded tail and reversed
  // expansion. The local WAV ends at the disappearance of the shadow.
  let cue:AudioBuffer|undefined,voice:AudioBufferSourceNode|undefined
  fetch('arc.wav').then(r=>r.arrayBuffer())
    .then(bytes=>new OfflineAudioContext(2,1,44100).decodeAudioData(bytes))
    .then(b=>{cue=b;log('cueReady',{duration:b.duration})})
    .catch(e=>console.warn('Arc audio unavailable',e))
  function stopCue(reason:string){
    if(!voice)return
    voice.stop();voice.disconnect();live.delete(voice);voice=undefined
    log('cueStop',{reason})
  }
  function updateCue(t:number){
    if(transit.manual||t<0||t>=collapse){stopCue('diskGone');return}
    if(voice||!ctx||!output||!cue||muted||ctx.state!=='running'||document.hidden)return
    const source=ctx.createBufferSource()
    source.buffer=cue
    source.connect(output)
    voice=source;live.add(source)
    source.start(ctx.currentTime,t)
    log('cueStart',{offset:t})
  }
  // Prepare the small offline cache once. Only the user gesture creates
  // the live audio device. A browser without Web Audio can still play.
  let preparing=false
  function prepare(){
    if(library||preparing)return
    preparing=true
    bank().then(b=>{library=b;log('cache')}).catch(e=>{console.warn(e);preparing=false})
  }
  prepare()
  function unlock(gesture=true){
    if(muted)return
    try{
      if(!ctx){
        ctx=new AudioContext({latencyHint:'interactive'})
        output=ctx.createGain()
        output.gain.value=masterGain
        output.connect(ctx.destination)
      }
      if(gesture)interacted=true
      if(entered&&interacted&&output)music.start(ctx,output)
      if(gesture&&ctx.state!=='running')void ctx.resume().catch(console.warn)
      prepare()
    }catch{button.textContent='音效不可用'}
  }
  function enter(){
    entered=true
    // A suspended context stays silent until the first real user gesture.
    if(!document.hidden)unlock(false)
  }
  function clear(){
    stopCue(muted?'mute':'reset')
    if(ctx)for(const s of live){s.stop();s.disconnect()}
    live.clear()
  }
  function toggle(){
    muted=!muted
    if(muted){music.mute();clear()}
    else unlock()
    button.textContent=muted?'已静音':'声音开'
    button.setAttribute('aria-pressed',String(muted))
    log(muted?'muted':'unmuted')
  }
  function reset(){
    clear();music.reset();previous=-1;travelled=0;side=1;prevVariant=-1;log('reset')
  }
  button.onclick=()=>{toggle();button.blur()}
  window.addEventListener('pointerdown',e=>{if(e.target!==button)unlock()},{capture:true})
  window.addEventListener('touchend',e=>{if(e.target!==button)unlock()},{passive:true})
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
    if(e.code==='KeyM'){e.preventDefault();toggle()}
    else if(e.target!==button)unlock()
  })
  document.addEventListener('visibilitychange',()=>{
    if(!ctx){if(entered&&!document.hidden)unlock(false);return}
    if(document.hidden)void ctx.suspend()
    else if(!muted)void ctx.resume()
  })
  function play(kind:string,clip:Clip,gain=1,pan=0,rate=1,extra={}){
    if(!ctx||muted||!output||ctx.state!=='running')return
    const src=ctx.createBufferSource(),v=ctx.createGain()
    src.buffer=clip.buffer;src.playbackRate.value=rate
    const t=ctx.currentTime
    if(kind==='wind'){
      const curve=Float32Array.from({length:129},(_,i)=>clip.gain/3*Math.sin(i*Math.PI/128)**2)
      v.gain.setValueCurveAtTime(curve,t,sweepSeconds)
    }else v.gain.value=clip.gain*gain/3
    src.connect(v)
    if(pan){const p=ctx.createStereoPanner();p.pan.value=pan;v.connect(p).connect(output)}
    else v.connect(output)
    live.add(src)
    src.onended=()=>{live.delete(src);src.disconnect();v.disconnect()}
    src.start(t,clip.offset,clip.duration)
    log(kind,extra)
  }
  function tick(distance:number,speed:number,x:number,s:number){
    const t=transit.seconds
    updateCue(t)
    music.tick()
    if(library&&!transit.manual&&previous<frontStart&&t>=frontStart)play('wind',library.wind)
    previous=t
    if(distance<.00001||speed<.12)return
    // One contact per cycle of the existing vertical gait (8.2 rad/m).
    travelled+=distance
    if(travelled<Math.PI*2/8.2)return
    travelled-=Math.PI*2/8.2
    if(!library||muted)return
    let i=Math.floor(randomStep()*6)
    if(i===prevVariant)i=(i+1)%6
    prevVariant=i
    const strength=Math.min(1,Math.sqrt(speed/2.65))*(.88+.11*randomStep())
    play('dirt',library.dirt[i],strength,side*.13,.96+.075*randomStep(),{x,s,speed,variant:i})
    side=-side
  }
  const diagnostics=()=>({events,muted,piano:music.inspect(),master:output?.gain.value,cueOn:!!voice,live:live.size,cache:!!library,state:ctx?.state})
  const stream=()=>{
    if(!test||!ctx||!output)throw Error('Activate audio first')
    const mix=ctx.createMediaStreamDestination()
    output.connect(mix)
    return mix.stream
  }
  return {enter,reset,tick,diagnostics,stream,preparePiano:music.prepare}
}
