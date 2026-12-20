// Coordinates in metres along the approved camera's right and forward axes.
export const start=-20,uphill=-52,finish=144
export const verge=s=>6.14+.38*Math.sin(s*.31)+.34*Math.cos(s*.46)
export const meadowAxis=s=>.83*Math.sin(.245*s)+.44*Math.sin(.391*s)+.53*Math.sin(.104*s)
export const grid={x0:-10,z0:-64,width:160,height:1792,scale:8}
export function texel(x,s){
 return [Math.floor((x-grid.x0)*grid.scale),Math.floor((s-grid.z0)*grid.scale)]
}

// Keep the walking envelope inset from the broken turf. At the point,
// sidestepping pushes along the lip, never down the face.
const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
// Keep the old meadow axis for seeded objects and firefly positions.
// Follow the last convex bend out onto the broadest section of the spur.
export const turn=133,tip=149
export function track(s){
 const old=meadowAxis(s)
 if(s<=turn)return old
 const bend=1.47+3.13*ramp((s-134.5)/12.9)
 return old+(bend-old)*ramp((s-turn)/5.4)
}
export function trail(u,s,axis=track){
 const d=(u-axis(s))/Math.hypot(1,(axis(s+.05)-axis(s-.05))*10)
 if(s<=turn||axis===meadowAxis)return d
 // The worn surface opens into a small landing and rounds off on the grass.
 const width=1+.61*ramp((s-144.2)/3.4)
 return d/width
}
export const cap=s=>ramp((s-148.18)/1.46)
export const limit=u=>finish+4.38*ramp((u-.48)/3.37)+(tip-finish-4.38)*ramp((u-3.16)/.96)
export const rim=u=>finish+.78+5.44*ramp((u+.05)/3.32)+.17*Math.sin(u*2.63)+.09*Math.cos(5.43*u)+.52*ramp((-u-2)/3)
export function edgeMove(x,s,dx,ds){
 const scale=d=>.22+.78*ramp(d/.76)
 const moveX=dx*scale(verge(s)-Math.sign(dx)*x)
 let u=Math.max(-verge(s),Math.min(verge(s),x+moveX))
 // Resolve the sloping part of the lip by tangential projection.
 if(s>finish&&limit(u)<s){
   const slope=(limit(x+.01)-limit(x-.01))*50
   const slide=(moveX+ds*slope)/(1+slope*slope)
   u=x+Math.max(moveX,Math.min(0,slide))
   ds=Math.min(ds,limit(u)-s)
 }
 const end=limit(u),v=Math.min(end,Math.max(uphill,s+ds*scale(ds>0?end-s:s-uphill)))
 return [Math.max(-verge(v),Math.min(verge(v),u)),v]
}

// The eastern landing follows the last bend. Measure across the path in
// its local normal, before the UV widening used on the worn surface.
export function onLookout(x,s){
 const front=tip-6.65
 if(s<front||s>limit(x)||Math.abs(x)>verge(s))return false
 const tangent=(track(s+.05)-track(s-.05))*10
 const across=Math.abs(x-track(s))/Math.hypot(1,tangent)
 // Round the two approach corners. Terrain itself clips the far end.
 const radius=.86,halfWidth=2.72
 return Math.hypot(Math.max(0,across-halfWidth+radius),
                   Math.max(0,front+radius-s))<=radius+1e-8
}
