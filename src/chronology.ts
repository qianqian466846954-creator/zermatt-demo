import type * as T from 'three'
import {
  Fn, abs, exp, float, log2, max, min, mix, sRGBTransferOETF, smoothstep,
  texture, vec2, vec3, vec4
} from 'three/tsl'

// norio/tokyo-platform 66be307, src/chronology.ts, MIT. Original in qa/origin.
// The signed distance is now measured along the Zermatt depth sweep. Do not
// collapse everything beyond the first few metres into a single plateau.
function arrival(terrain:any){
  const d=log2(max(terrain,1))
  return float(.91)
    .sub(smoothstep(1.3,5.9,d).mul(.28))
    .sub(smoothstep(4.8,11.6,d).mul(.31))
    .sub(smoothstep(9.6,13.27,d).mul(.232))
}

export function createTimeFrontTSL(
  st:any,
  rtUV:(u:any)=>any,
  present:T.Texture,
  ruins:T.Texture,
  erosion:T.Texture,
  age:any,
  time:any,
  diagnostics=false
){
  return Fn(()=>{
    const a=texture(present,rtUV(st))
    const b=texture(ruins,rtUV(st))
    const q=st.sub(.5)
    const u=q.mul(vec2(1.78,1))
    const terrain=max(0,min(a.a,b.a))
    const center=arrival(terrain)
    const local=texture(erosion,u.mul(.59).add(vec2(time.mul(.04),time.mul(.012)))).r
    const edge=texture(erosion,u.mul(2.8).sub(vec2(time.mul(.02),time.mul(.1)))).r
    // Carry the two moving erosion fields on the same local time coordinate
    // as the terrain blend. No screen radius in arrival, no sky wash.
    const surface=smoothstep(11200,13100,terrain).oneMinus()
    const ends=smoothstep(0,.065,min(age,age.oneMinus()))
    const irregular=local.sub(.5).mul(.22).add(edge.sub(.5).mul(.085))
    const x=age.sub(center).mul(.145/.088).sub(irregular.mul(ends).mul(surface))
    const f=smoothstep(-.145,.145,x)
    const gate=surface.mul(ends)
    const glow=exp(abs(x).mul(-16)).mul(gate)
    const rim=exp(abs(x).mul(-66)).mul(gate)
    const shift=vec2(.5).sub(st).mul(glow.mul(.041).add(rim.mul(.018))).mul(local.add(.8))
    if(diagnostics)return vec4(terrain,f,glow,shift.x)
    const before=texture(present,rtUV(st.add(shift))).rgb
    const after=texture(ruins,rtUV(st.sub(shift))).rgb
    const c=mix(before,after,f).toVar()
    c.r.assign(mix(c.r,a.r,glow.mul(.43).mul(f.oneMinus())))
    c.b.assign(mix(c.b,b.b,glow.mul(.43).mul(f)))
    c.addAssign(vec3(1,.68,.27).mul(glow.mul(.41).add(rim.mul(.51))).mul(float(.22).add(edge.mul(.8))))
    const srgb:any=sRGBTransferOETF(max(c,vec3(0)))
    return vec4(srgb,1)
  })()
}
