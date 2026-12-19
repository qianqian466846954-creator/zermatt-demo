// Adapted from norio/tokyo-platform src/lift.ts (c) 2026 norio, MIT.
// Original motion, seed, curl and flutter. See qa/origin/lift.ts and LICENSE.
import * as T from 'three'
import { NodeMaterial } from 'three/webgpu'
import {
  Fn, If, abs, uniform, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix,
  clamp, cos, distance, dot, exp, float, fract, frontFacing, instanceIndex, length, mat2,
  min, max, mix, normalize, positionGeometry, pow, select, sin, smoothstep, texture, uv,
  varyingProperty, vec2, vec3, vec4, viewportSize
} from 'three/tsl'
import { random } from './parts'
import { collapse, reveal, transit } from './transit'

// Supply the real soil height for each instance. Frame coordinates on the hill
// are right, up, forward, in metres. Only the horizontal launch map changes.
function slopeFrame(world:any){
  const {origin,R,F,anchor,soil,track}=world
  const base=uniform(origin.clone().add(new T.Vector3(0,-1.62,0)))
  const right=uniform(R),forward=uniform(F),axis=uniform(anchor)
  const home=(x:number,z:number)=>soil(x,z)
  const coord=(x:any,y:any,z:any)=>right.mul(x).add(vec3(0,y,0)).add(forward.mul(z))
  const sun=normalize(vec3(axis.dot(right),axis.y,axis.dot(forward)))
  // Staggered, one-way flights. A fixed cohort in every strip of meadow
  // avoids synchronised bursts and does not respawn when the observer moves.
  function schedule(count:number,width:number){
    const rng=random(count*59+17),slots=new Float32Array(count*2)
    for(let i=0;i<count;i++){
      const order=i%width
      // Stratify in time. Some start just below the tips before the reveal.
      const born=.15+11.54*(order+rng())/width
      const span=3.03+1.52*rng()
      slots[i*2]=born
      slots[i*2+1]=Math.min(span,(collapse-born)*(1.045+.046*rng()))
    }
    return new T.InstancedBufferAttribute(slots,2)
  }
  function clock(){
    const slot=attribute('flight','vec2')
    const age=transit.field.x.sub(slot.x)
    const q=clamp(age.div(slot.y),0,1)
    const strength=smoothstep(reveal,reveal+.21,transit.field.x)
      .mul(smoothstep(collapse-.15,collapse,transit.field.x).oneMinus())
      .mul(smoothstep(11.24,11.74,slot.x).oneMinus())
      .mul(smoothstep(.925,1,q).oneMinus())
    return {age,q,strength}
  }
  function stream(p:any,soilY:any,phase:any,q:any) {
    const arc=sin(q.mul(Math.PI)).mul(q)
    const wing=sin(phase.mul(.55).add(q.mul(4.1))).mul(arc).mul(2.7)
    const root=coord(p.x.add(wing),soilY.add(p.y).add(arc.mul(2.25)),p.z)
    const reach=q.mul(q)
    // Positive, accelerating travel even when the camera walks past the roots.
    const range=reach.mul(float(9).add(reach.mul(16))).add(reach.mul(reach).mul(q).mul(23).div(float(1.043).sub(q)))
    const pt=base.add(root).add(axis.mul(range))
    // Steer the distant part of each arc into the same sightline as the disk.
    // Keep its physical depth; do not translate roots when the walker moves.
    const ray=pt.sub(cameraPosition)
    const z=dot(ray,axis)
    const focus=smoothstep(.56,.98,q).mul(smoothstep(9,58,z))
    return pt.sub(ray.sub(axis.mul(z)).mul(focus))
  }
  const edge=(pt:any)=>{
    const rim=transit.field.z.mul(.036).add(.012)
    const r=length(normalize(pt.sub(cameraPosition)).sub(axis))
    return smoothstep(rim,rim.mul(1.85),r).mul(mix(.14,1,smoothstep(.023,.115,r)))
  }
  return {home,track,stream,sun,coord,edge,schedule,clock}
}

function tickets(hill:any) {
  const plane=new T.PlaneGeometry(1,.5,10,2)
  const geometry=new T.InstancedBufferGeometry()
  geometry.index=plane.index
  geometry.attributes=plane.attributes
  const rng=random(172446)
  const count=1728
  const a=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    const x=(i%2?1:-1)*(1.39+1.83*rng())
    const z=((i*37)%count+rng())/count*104-52.5
    a.set([x,z,rng(),rng()],i*4)
  }
  a.set([2.38,9.46,.78,.95],0)
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(a,4))
  geometry.instanceCount=count
  const floor=new Float32Array(count)
  for(let i=0;i<count;i++){
    const z=-15+(a[4*i+1]+52.5)*.78
    const x=a[4*i]*1.41+hill.track(z)*.69
    a[4*i]=x;a[4*i+1]=z;floor[i]=hill.home(x,z)
  }
  geometry.setAttribute('flight',hill.schedule(count,53))
  geometry.setAttribute('soil',new T.InstancedBufferAttribute(floor,1))
  const vBotany=varyingProperty('vec2','vBotany')
  const vTicketUV=varyingProperty('vec2','vTicketUV')
  const vLighting=varyingProperty('vec3','vTicketLighting')
  const rot=(a:any)=>{
    const s=sin(a),c=cos(a)
    return mat2(c,s,s.negate(),c)
  }
  const mat=new NodeMaterial()
  mat.side=T.DoubleSide
  mat.fog=false
  mat.vertexNode=Fn(()=>{
    const seed=attribute('seed','vec4')
    const petal=seed.w.greaterThan(.67)
    vBotany.assign(seed.zw)
    const tr=transit.field
    const flight=hill.clock()
    const t=flight.age.mul(1.38)
    const rise=smoothstep(0,float(1.83).add(seed.z.mul(1.7)),t)
    const fall=max(0,tr.x.sub(collapse))
    const phase=seed.z.mul(161).add(t.mul(float(.45).add(seed.w.mul(.8))))
    const height=rise.mul(float(.36).add(seed.z.mul(2.29)).add(sin(phase).mul(.175)))
    const lift=max(0,height.sub(fall.mul(fall).mul(2.98))).toVar()
    const free=rise.mul(smoothstep(0,.96,fall).oneMinus())
    const center=vec3(
      seed.x.add(free.mul(sin(phase).mul(.22).add(cos(phase.mul(1.87)).mul(.13)))),
      lift.add(.013),
      seed.y.add(free.mul(cos(phase).mul(.54).sub(t.mul(.275))))
    ).toVar()
    // One ticket pauses on an updraft in the opening aisle. Its path
    // stays in world space if the viewer walks past it.
    const drift=tr.x.sub(5.12)
    If(instanceIndex.equal(0),()=>{
      center.x.assign(seed.x.add(sin(drift.mul(1.08)).mul(.286)))
      center.y.assign(float(.014).add(max(0,float(1.49).add(sin(drift.mul(.67)).mul(.45)).mul(smoothstep(0,1.46,t)).sub(fall.mul(fall).mul(2.98)))))
      center.z.assign(seed.y.sub(drift.mul(.117)).sub(max(0,drift.sub(.97)).mul(.43)))
      lift.assign(center.y.sub(.014))
    })
    const fade=smoothstep(0,.53,t).mul(flight.strength).mul(smoothstep(.24,1.16,fall).oneMinus())
      .mul(smoothstep(.25,.69,distance(cameraPosition,center)))
    // Cylindrical bending across the long edge, with a light torsion
    // through the paper as it turns. Flatten on contact with the deck.
    const loose=smoothstep(0,.15,lift)
    const curve=loose.mul(sin(phase.mul(3)).mul(.34).add(.21))
    // Taper the two sides into petals or narrow blades before the original torsion.
    const petalEdge=pow(max(0,sin(uv().x.mul(Math.PI))),.36).mul(uv().x.mul(.99).add(.41))
    const bladeEdge=uv().x.mul(.89).oneMinus().mul(.27)
    const p=vec3(
      positionGeometry.x.sub(select(petal,pow(uv().x,4).mul(float(.125).sub(abs(positionGeometry.y).mul(.53))),0)),
      positionGeometry.y.mul(select(petal,petalEdge,bladeEdge)).add(positionGeometry.x.mul(positionGeometry.x).mul(.16)),
      curve.mul(positionGeometry.x).mul(positionGeometry.x).add(positionGeometry.x.mul(positionGeometry.y).mul(loose).mul(.078))
    ).toVar()
    const n=vec3(
      curve.mul(positionGeometry.x).mul(-2),
      positionGeometry.x.mul(loose).mul(-.078),
      1
    ).toVar()
    const spin=rot(phase.mul(3).add(seed.w.mul(7))).toVar()
    const roll=rot(float(-1.57).add(loose.mul(float(1.37).add(sin(phase.mul(1.81)).mul(1.23))))).toVar()
    const yaw=rot(phase.add(seed.z.mul(32))).toVar()
    If(instanceIndex.equal(0),()=>{
      spin.assign(rot(float(.26).add(drift.mul(.55))))
      roll.assign(rot(float(-1.57).add(loose.mul(float(1.42).add(sin(drift.mul(3.7)).mul(.29))))))
      yaw.assign(rot(float(.15).add(drift.mul(.53)).add(max(0,drift.sub(.85)).mul(1.47))))
    })
    p.xy.assign(spin.mul(p.xy)); n.xy.assign(spin.mul(n.xy))
    p.yz.assign(roll.mul(p.yz)); n.yz.assign(roll.mul(n.yz))
    p.xz.assign(yaw.mul(p.xz)); n.xz.assign(yaw.mul(n.xz))
    const reach=hill.stream(center,attribute('soil','float'),phase,flight.q)
    const size=hill.edge(reach).mul(1.27).mul(float(.103).add(seed.w.mul(.088))).mul(fade)
      .mul(smoothstep(.88,3.25,distance(reach,cameraPosition)))
      .mul(smoothstep(0,.10,lift))
    const world=reach.add(hill.coord(p.x,p.y,p.z).mul(size))
    const sun=hill.sun
    const warm=pow(abs(dot(normalize(n),sun)),2)
    vLighting.assign(vec3(.145,.287,.364).add(vec3(1.41,.51,.109).mul(warm).mul(tr.z)).mul(mix(.4,1,loose)))
    vTicketUV.assign(uv())
    return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(world,1)))
  })()
  mat.fragmentNode=Fn(()=>{
    const edge=smoothstep(.18,.49,abs(vTicketUV.y.sub(.5)))
    const grain=sin(vTicketUV.x.mul(17).add(vBotany.x.mul(55))).mul(.065).add(.935)
    const petal=mix(vec3(.83,.41,.73),vec3(.98,.94,.87),vBotany.x)
    const blade=mix(vec3(.21,.29,.06),vec3(.82,.61,.14),vBotany.x)
    const ink=select(vBotany.y.greaterThan(.67),petal,blade).mul(grain)
    const vein=select(frontFacing,float(.155),float(.097)).add(edge.mul(1.22))
    return vec4(ink.mul(vLighting).mul(vein),1)
  })()
  return new T.Mesh(geometry,mat)
}

function embers(hill:any) {
  const count=9600
  const rng=random(516)
  const dots=new Float32Array(count*3)
  for(let i=0;i<count;i++) dots.set([(i%2?1:-1)*(1.1+4.85*rng()),rng(),rng()*82-15],i*3)
  const plane=new T.PlaneGeometry(1,1)
  const geo=new T.InstancedBufferGeometry()
  geo.index=plane.index
  geo.attributes={position:plane.attributes.position,uv:plane.attributes.uv}
  const floor=new Float32Array(count)
  for(let i=0;i<count;i++){
    const x=dots[3*i],s=dots[3*i+2]
    // Compress the station's high outer rows to the width of this meadow.
    const u=x+hill.track(s)*.75
    dots[3*i]=u*.55
    floor[i]=hill.home(u,s)
  }
  geo.setAttribute('flight',hill.schedule(count,127))
  geo.setAttribute('soil',new T.InstancedBufferAttribute(floor,1))
  geo.setAttribute('origin',new T.InstancedBufferAttribute(dots,3))
  geo.instanceCount=count

  const vBright=varyingProperty('float','vEmberBright')
  const vSlant=varyingProperty('float','vEmberSlant')
  const mat=new NodeMaterial()
  mat.transparent=true
  mat.blending=T.AdditiveBlending
  mat.depthWrite=false
  mat.fog=false
  mat.vertexNode=Fn(()=>{
    const origin=attribute('origin','vec3')
    const tr=transit.field
    const sec=tr.x
    const id=float(instanceIndex)
    const phase=id.mul(2.413)
    const air=smoothstep(3.9,4.6,abs(origin.x))
    const flight=hill.clock()
    const age=flight.age.mul(1.52)
    const v=clamp(age.mul(.19),0,1)
    const rush=smoothstep(10.93,12.93,sec).mul(smoothstep(.03,.55,flight.q))
    const k=v.mul(v).mul(float(3).sub(v.mul(2))).add(rush)
    const y=origin.y.mul(float(3.6).add(air.mul(15))).mul(k)
    const p=vec3(origin.x,y,origin.z).add(k.mul(vec3(
      sin(phase.add(age)).mul(.43).add(rush.mul(2.1)),
      cos(phase.add(age.mul(.81))).mul(.26),
      sin(phase.add(age.mul(.65))).mul(.53).sub(age.mul(.232)).sub(rush.mul(4))
    )))
    const location=hill.stream(vec3(p.x.div(.55),p.y,p.z),attribute('soil','float'),phase,flight.q)
    const d=distance(location,cameraPosition)
    const rhythm=float(.61).add(sin(id.mul(.98).add(sec.mul(1.22))).mul(.39))
    const b0=tr.y.mul(flight.strength).mul(smoothstep(58,238,d).oneMinus()).mul(smoothstep(2.4,6,d)).mul(smoothstep(.018,.38,y.add(flight.q.mul(flight.q).mul(4))))
    vBright.assign(b0.mul(.49).mul(hill.edge(location)).mul(rhythm).mul(rhythm).mul(float(1.14).add(origin.y.mul(5.2))))
    vSlant.assign(float(1).sub(rush.mul(.79)).mul(.63))
    const pointSize=clamp(origin.y.mul(37).add(7).div(max(d,.2)),3.1,12).mul(1.93)
    const clip=cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(location,1)))
    const angle=phase.add(age.mul(2.1))
    const offset=mat2(cos(angle),sin(angle),sin(angle).negate(),cos(angle)).mul(positionGeometry.xy).mul(pointSize).mul(2).div(viewportSize).mul(clip.w)
    return vec4(clip.xy.add(offset),clip.z,clip.w)
  })()
  mat.fragmentNode=Fn(()=>{
    const p=uv().sub(.5)
    const r=length(p)
    const a=length(p.mul(vec2(1,vSlant)))
    const core=smoothstep(.011,.129,a).oneMinus()
    const spark=mix(vec3(.61,.36,.06),vec3(1,.5,.22),fract(vBright.mul(.21))).mul(exp(r.mul(-8)).mul(.045).add(core.mul(1.83)))
    return vec4(spark,vBright.mul(smoothstep(.33,.5,r).oneMinus()))
  })()
  return new T.Mesh(geo,mat)
}

export function suspendedDebris(world:any) {
  const hill=slopeFrame(world),scene=world.scene
  const group=new T.Group()
  for(const o of [tickets(hill),embers(hill)]){
    o.frustumCulled=false
    group.add(o)
  }
  scene.add(group)
  return ()=>group.visible=transit.seconds>reveal && transit.seconds<collapse
}
