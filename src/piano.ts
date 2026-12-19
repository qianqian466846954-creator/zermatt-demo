import {transit} from './transit'

// Private audition, Animenz / Call of Silence. One decoded buffer allows an
// immediate sample offset change without seeking a media element mid-frame.
const downbeat=109.516, lead=.006
const pianoLevel=.290
export function piano(log:(kind:string,extra?:object)=>void){
  let buffer:AudioBuffer|undefined,ctx:AudioContext|undefined,bus:GainNode|undefined
  let current:{src:AudioBufferSourceNode,level:GainNode}|undefined
  let landed=false,enabled=false,at=0,since=0,ready=false
  let intro=true
  fetch('piano.m4a').then(r=>r.arrayBuffer())
    .then(b=>new OfflineAudioContext(2,1,48000).decodeAudioData(b))
    .then(b=>{buffer=b;log('pianoReady',{duration:b.duration});sync()})
    .catch(e=>console.warn('Piano unavailable',e))
  function position(){
    if(!ctx||!ready)return at
    return at+ctx.currentTime-since
  }
  function stop(fade=0){
    if(!current||!ctx)return
    const {src,level}=current,now=ctx.currentTime
    current=undefined
    if(fade){
      level.gain.cancelAndHoldAtTime(now)
      level.gain.linearRampToValueAtTime(0,now+fade)
    }else level.disconnect()
    src.stop(now+fade)
  }
  function sync(){
    if(!ctx||!buffer||!bus||!enabled||current||ctx.state!=='running'||document.hidden)return
    const now=ctx.currentTime,offset=position()%buffer.duration
    const src=ctx.createBufferSource(),level=ctx.createGain()
    src.buffer=buffer;src.loop=true
    src.connect(level).connect(bus)
    level.gain.setValueAtTime(0,now)
    level.gain.linearRampToValueAtTime(pianoLevel,now+(intro?2.55:.004))
    src.onended=()=>{src.disconnect();level.disconnect()}
    current={src,level};since=now;at=offset;ready=true
    src.start(now,offset)
    log(intro?'pianoIntro':'pianoPlay',{offset,level:pianoLevel,when:now})
    intro=false
  }
  function start(context:AudioContext,output:GainNode){
    ctx=context;bus=output;enabled=true;sync()
  }
  function tick(){
    // This is the same frame the renderer first receives a nonzero moon.
    if(!landed&&!transit.manual&&transit.seconds>=0&&transit.moon.value>0){
      landed=true;intro=false
      stop(.005)
      since=ctx?.currentTime??0;ready=!!ctx;at=downbeat-lead
      log('moonCue',{at,moon:transit.moon.value})
    }
    sync()
  }
  function reset(){
    stop(.004);ready=false;landed=false;intro=true;at=0;sync()
  }
  function mute(){enabled=false;stop()}
  const inspect=()=>({landed,playing:!!current,position:position(),level:pianoLevel})
  return {start,tick,reset,mute,inspect}
}
