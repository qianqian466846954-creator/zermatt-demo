import { MathUtils, Vector4 } from 'three'
import { renderGroup, uniform } from 'three/tsl'


// Original eclipse timeline, armed by crossing the overlook on foot.
const {smoothstep}=MathUtils
export const reveal=2.003 // centre of the 5 ms HF peak in the source
export const collapse=12.25
export const sweepSeconds=3.25
export const moonSeconds=1.05
export const frontStart=collapse-.45
// Keep the stars out of the steady eclipse. Fade them up while the
// orange key recedes. Only the moon waits until the disk is gone.
const starStart=collapse-.90
const starDuration=1.68
// Preserve manual T playback.
const originalSweep=9.6/1.35

// Independent moon growth. Short C2 velocity ramps surround a faster middle.
export function moonRadius(t:number) {
 const u=MathUtils.clamp(t,0,1),edge=.084
 const x=Math.min(u,1-u),v=x/edge
 // Integral of a smoothstep velocity ramp, joined to constant velocity.
 const travel=(x<edge?edge*v*v*v*(1-.5*v):x-.5*edge)/(1-edge)
 return .42*(u<.5?travel:1-travel)+.58*MathUtils.smootherstep(u,.24,.84)
}


export const transit={
  running:false,
  triggered:false,

  seconds:-1,
  impactZ:0,
  future:false,
  manual:false,
  age:uniform(0),
  moon:uniform(0),
  stars:uniform(0),
  skyFade:uniform(0),
  // After the first crossing T can travel between times without rearming.
  travel(){
    this.future=!this.future
    this.triggered=true
    this.manual=true
  },
  // Uniform shared by the landscape, sky and lens.
  // x: seconds from crossing, y: loss of daylight, z: disk size, w: crossing Z.
  field:uniform(new Vector4(-1,0,0,0)).setGroup(renderGroup),

  restart(){
    this.future=false
    this.manual=false
    this.impactZ=0
    this.stars.value=this.skyFade.value=0
    this.moon.value=0
    this.age.value=0

    this.triggered=false
    this.seconds=-1
    this.running=true
  },
  advance(dt:number,previous:number,z:number,gate:number) {
    if(!this.triggered && this.running && previous<gate && z>=gate) {
      this.seconds=0
      this.impactZ=z
      this.triggered=true
    } else if(this.seconds>=0) {
      if(!this.manual && this.seconds<frontStart && this.seconds+dt>=frontStart)this.future=true
      this.seconds+=dt

    }
    const span=this.manual?originalSweep:sweepSeconds
    // One terrain clock drives both the two-world blend and its broken edge.
    // Use time since crossing so a long frame cannot advance either cue early.
    if(this.manual){
      this.age.value=MathUtils.clamp(this.age.value+(this.future?1:-1)*dt/span,0,1)
    }else if(this.seconds>=0){
      this.age.value=MathUtils.clamp((this.seconds-frontStart)/span,0,1)
    }
    const a=this.age.value
    // The disk still owns the sky during the first part of the terrain sweep.
    const skyTime=this.manual?a*span:a===1?span:Math.max(0,this.seconds-collapse)
    const visible=this.manual?a>0:a===1||this.seconds>=collapse
    this.moon.value=visible ? .012+.988*moonRadius(skyTime/(this.manual?2.30:moonSeconds)):0
    this.stars.value=this.manual ? smoothstep(skyTime,0,.31*originalSweep)
      : a===1 ? 1 : smoothstep(this.seconds,starStart,starStart+starDuration)
    this.skyFade.value=this.manual?MathUtils.smootherstep(a,0,.275):
      a>0?1:smoothstep(this.seconds,.47,1.3)
    // Hold the eclipse sky until the night front covers it.
    if(this.age.value===1)this.seconds=-1
    const t=this.seconds

    const night=smoothstep(t,.47,1.3)
    // The pre-hit seed belongs only to the sky. No early disc or uplight.
    const u=t-reveal
    const size=u<=0||t>=collapse?0:
      u<.205?1.085*smoothstep(u,0,.205):
      u<.41?1.085-.103*smoothstep(u,.205,.41):
      u<.63?.982+.018*smoothstep(u,.41,.63):
      1-.988*smoothstep(t,10.94,collapse)
    this.field.value.set(t,night,size,this.impactZ)
  }
}
