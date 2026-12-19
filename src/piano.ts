import {compact} from './profile'
import {transit,collapse,moonSeconds} from './transit'

// Audition 3. The downbeat lands at full moon, with no second seek.
const top=.290, pickUp=96.216, accent=109.516
const full=collapse+moonSeconds
const ease=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const mix=(t:number)=>t<1?.84*ease(t):.84+.16*ease((t-1)/2)
const rise=(t:number)=>top*(.58*mix(t)+.42*ease((t-3)/(full-3)))
type Voice={src:AudioBufferSourceNode,g:GainNode,at:number,offset:number}

export function piano(log:(kind:string,extra?:object)=>void){
 let ctx:AudioContext|undefined,bus:GainNode|undefined
 let loop:AudioBuffer|undefined,score:AudioBuffer|undefined
 let waiting:Voice|undefined,playing:Voice|undefined
 let enabled=false,landed=false,crossed=false,leaveAt=0,base=0,loopAt=0,loopPhase=0
 let allowDecode=()=>{}
 const gate=compact?new Promise<void>(ok=>{allowDecode=ok}):undefined
 async function decode(path:string,rate:number){
   const res=await fetch(path)
   if(!res.ok)throw Error(path+' '+res.status)
   const bytes=await res.arrayBuffer()
   if(gate)await gate
   return new OfflineAudioContext(2,1,rate).decodeAudioData(bytes)
 }
 const ready=Promise.all([
   decode('wait.wav',44100).then(b=>{loop=b;log('loopReady',{duration:b.duration});sync()}),
   decode('piano.m4a',48000).then(b=>{score=b;log('pianoReady',{duration:b.duration});sync()})
 ].map(p=>p.catch(e=>console.warn('Piano unavailable',e))))
 function stop(v?:Voice){
   if(!v)return
   v.g.disconnect();v.src.stop()
 }
 function voice(buf:AudioBuffer,offset:number,now:number){
   const src=ctx!.createBufferSource(),g=ctx!.createGain()
   src.buffer=buf;src.loop=true;src.connect(g).connect(bus!)
   const v={src,g,at:now,offset:offset%buf.duration}
   src.onended=()=>{
     src.disconnect();g.disconnect()
     if(waiting===v)waiting=undefined
     if(playing===v)playing=undefined
   }
   return v
 }
 // Piecewise linear sampling of the audition's cubic eases. All times are
 // absolute Web Audio times. No frame-indexed fades or deferred callbacks.
 function envelope(v:Voice,duration:number,level:(t:number)=>number){
   const param=v.g.gain,n=Math.max(1,Math.ceil(duration*60))
   param.setValueAtTime(level(0),v.at)
   for(let i=1;i<=n;i++){
     const t=duration*i/n
     param.linearRampToValueAtTime(level(t),v.at+t)
   }
 }
 function position(v:Voice,now:number){return (now-v.at+v.offset)%v.src.buffer!.duration}
 function elapsed(now:number){
   return transit.seconds>=0&&!transit.manual?transit.seconds:Math.max(0,now-leaveAt)
 }
 function sync(){
   if(!ctx||!bus||!enabled||ctx.state!=='running'||document.hidden)return
   const now=ctx.currentTime
   if(!crossed){
     if(!waiting&&loop){
       const v=waiting=voice(loop,loopPhase,now)
       loopAt=now
       envelope(v,.8,t=>top*.58*ease(t/.8))
       v.src.start(now,v.offset)
       log('waitPlay',{offset:v.offset,when:now,level:top*.58})
     }
     return
   }
   if(playing||!score)return
   const t=elapsed(now),v=playing=voice(score,pickUp+t,now)
   envelope(v,Math.max(.008,full-t),s=>rise(t+s)*(t>.02?ease(s/.008):1))
   v.src.start(now,v.offset)
   log('pianoPlay',{offset:v.offset,level:top,when:now})
 }
 function start(context:AudioContext,output:GainNode){
   ctx=context;bus=output;enabled=true;sync()
 }
 function tick(){
   const t=transit.seconds
   if(!crossed&&!transit.manual&&t>=0){
     crossed=true
     const now=ctx?.currentTime??0
     leaveAt=now-t
     const v=waiting
     base=v?v.g.gain.value:0
     if(v){
       v.g.gain.cancelScheduledValues(now)
       v.at=now
       envelope(v,3,s=>base*(1-mix(s)))
       v.src.stop(now+3)
     }
     log('handoff',{when:now,from:base,offset:pickUp,accent})
   }
   if(crossed&&!landed&&!transit.manual&&t>=full){
     landed=true;log('fullMoon',{offset:playing?position(playing,ctx!.currentTime):null})
   }
   sync()
 }
 function reset(){
   stop(waiting);stop(playing);waiting=playing=undefined
   landed=crossed=false;leaveAt=loopPhase=loopAt=base=0
   sync()
 }
 function mute(){
   enabled=false
   if(waiting&&!crossed)loopPhase=position(waiting,ctx!.currentTime)
   if(playing)leaveAt=playing.at-playing.offset+pickUp
   stop(waiting);stop(playing);waiting=playing=undefined
 }
 const inspect=()=>({landed,crossed,playing:!!(waiting||playing),level:top,
   waitGain:waiting?.g.gain.value??0,scoreGain:playing?.g.gain.value??0,
   position:playing?position(playing,ctx!.currentTime):waiting?(ctx!.currentTime-loopAt+loopPhase)%loop!.duration:0})
 return {start,tick,reset,mute,inspect,prepare(){allowDecode();return ready}}
}
