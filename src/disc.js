// norio / tokyo-platform, MIT, (c) 2026 norio.
// StationLightingModel.finish(), materials.ts 184–205, minus the fluorescent tubes.
// Supply the reflected-light inputs from Zermatt's custom terrain materials.
import {cameraPosition,abs,clamp,dot,exp,float,If,max,mix,normalize,pow,sin,smoothstep,vec3} from 'three/tsl'
import {transit,reveal} from './transit'
export function stationLight(type,day,pos,normal,uv,axis,right,forward,origin,era,visibility){
  const outgoingLight=day.toVar()
  const relative=pos.sub(origin)
  const positionWorld=vec3(dot(relative,right),relative.y,dot(relative,forward))
  const facing=type==='ground'?vec3(normal.x,abs(normal.y),normal.z):type==='rock'?normal.negate():normal
  const n=normalize(facing)
  const incidence=dot(n,axis)
  const blade=type==='blades'||type==='flowers'
  const tip=blade?pow(uv.y,2.7):float(0)
  const scatter=tip.mul(abs(incidence).mul(.76).add(.24))
  const lambert=max(0,incidence)
  const diffuseColor=day.mul(.84).add(.016)
  const directDiffuse=diffuseColor.mul(lambert).mul(3.35).add(vec3(2.55,1.8,.42).mul(scatter)).mul(visibility)
  const half=normalize(axis.add(normalize(cameraPosition.sub(pos))))
  const gloss=pow(max(0,dot(half,n)),type==='town'?9:6).mul(lambert)
  const directSpecular=vec3(gloss.mul(type==='land'?.79:type==='town'?4.5:.52).add(lambert.mul(type==='town'?.53:type==='land'?.15:.045))).mul(visibility)
  const reflectedLight={directDiffuse,directSpecular,indirectDiffuse:day.mul(.87),indirectSpecular:vec3(.016,.028,.044)}
    const t=transit.field.x
    If(t.greaterThanEqual(0).and(era.lessThan(.5)),()=>{
      const atStation=positionWorld
      const delay=clamp(atStation.z.sub(transit.field.w).mul(.021),-.53,.61)
      // Keep the pre-front world in eclipse until its local night blend arrives.
      // Only the orange key and the extra bounce follow the shrinking disk.
      const night=smoothstep(.46,1,t.sub(delay))
      const corona=transit.field.z
      const surge=exp(abs(t.sub(reveal+.21).sub(delay.mul(.75))).mul(-9))
      const key=reflectedLight.directDiffuse.add(reflectedLight.directSpecular)
      const bounce=reflectedLight.indirectDiffuse.add(reflectedLight.indirectSpecular)
      const shade=bounce.mul(vec3(.036,.119,.211)).mul(float(.53).add(corona.mul(.62))).toVar()
      const phase=sin(t.mul(3.04).add(atStation.z.mul(.23)))
      shade.addAssign(key.mul(vec3(.26,.088,.028).mul(corona).mul(float(1).add(phase.mul(.071))).add(vec3(.012,.035,.058))))
      // "day" already includes the approved sun and ambient diffuse contributions.
      const lit=mix(day,shade,night)
      outgoingLight.assign(lit.add(surge.mul(key.mul(vec3(1.4,.96,.72)).add(diffuseColor.rgb.mul(vec3(.63,.45,.26))))))
    })
  return outgoingLight
}
