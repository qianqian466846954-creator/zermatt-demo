// Adapted from norio/tokyo-platform, src/score.ts and src/audio.ts.
// Copyright (c) 2026 norio, MIT. See LICENSE. Durations here are PCM slots,
// not gameplay timestamps. Live events are dispatched by sound.ts.
import {random} from './parts'
import soilUrl from './soil.wav?inline'
import {sweepSeconds} from './transit'
const rate=32000
function noiseBuffer(ctx:OfflineAudioContext,seed:number){
  const buf=ctx.createBuffer(1,rate*6,rate),v=buf.getChannelData(0),r=random(seed)
  for(let i=0;i<v.length;i++)v[i]=r()*2-1
  return buf
}
async function passage(){
  const ctx=new OfflineAudioContext(2,rate*sweepSeconds,rate)
  const noise=noiseBuffer(ctx,39)
  // Soundscape.wind: the three original passage bands and oscillator offsets.
  for(const [f,v,frequency,drift,pan] of [[74,2.4,.19,32,0],[690,.37,.32,460,-.17],[3500,.11,.28,1980,.23]]){
    const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter()
    source.buffer=noise;source.loop=true;gain.gain.value=v
    filter.type='bandpass';filter.frequency.value=f;filter.Q.value=1.25
    const osc=ctx.createOscillator(),amp=ctx.createGain(),p=ctx.createStereoPanner()
    p.pan.value=pan;osc.frequency.value=frequency;amp.gain.value=drift
    osc.connect(amp).connect(filter.frequency);osc.start()
    source.connect(filter).connect(gain).connect(p).connect(ctx.destination)
    source.start(0,frequency*19)
  }
  return ctx.startRendering()
}
const variants=6,slot=.36
async function soles(){
  // Every surface now uses the same six field recordings. Keep the stereo
  // buffer layout so the original panning and peak calibration are unchanged.
  const ctx=new OfflineAudioContext(2,1,rate)
  const soil=await ctx.decodeAudioData(await (await fetch(soilUrl)).arrayBuffer())
  const buffer=ctx.createBuffer(2,soil.length,rate)
  const frames=Math.round(rate*slot)
  if(soil.length!==frames*variants)throw Error('Invalid soil step bank')
  for(let c=0;c<2;c++)buffer.copyToChannel(soil.getChannelData(0),c,0)
  return buffer
}
export type Clip={buffer:AudioBuffer,offset:number,duration:number,gain:number}
function slots(buffer:AudioBuffer,seconds:number,count:number,peak:number):Clip[]{
  const n=Math.round(rate*seconds)
  return Array.from({length:count},(_,i)=>{
    let m=.001
    for(let c=0;c<2;c++){
      const a=buffer.getChannelData(c)
      for(let j=i*n;j<(i+1)*n;j++)m=Math.max(m,Math.abs(a[j]))
    }
    return {buffer,offset:i*seconds,duration:seconds,gain:peak/m}
  })
}
export async function bank(){
  const [b,c]=await Promise.all([passage(),soles()])
  const [wind]=slots(b,sweepSeconds,1,.19)
  const steps=slots(c,slot,variants,.174)
  // Level the six recordings gently by energy, leaving the existing
  // per-contact variation and peak ceiling in place.
  const road=c.getChannelData(0),frames=Math.round(slot*rate)
  for(let i=0;i<variants;i++){
    let power=0
    for(let j=i*frames;j<(i+1)*frames;j++)power+=road[j]*road[j]
    steps[i].gain=Math.min(steps[i].gain,.0155/Math.sqrt(power/frames))
  }
  return {wind,dirt:steps}
}
