import {compact,settle} from './profile'
import {start,uphill,finish,verge,track,rim,trail,meadowAxis,turn,cap as pathCap} from './slope'
import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {createMaterials,shadows} from './landscape'
export async function landscape(renderer,wind) {
const W=16,H=9,opts={}
const loader=new GLTFLoader(), texLoader=new T.TextureLoader()
const detail=compact?'ios/':'input/'
const [grip,earth,town,hdr,moon,stone,meadow,path]=await Promise.all([
 fetch('luna.bin').then(r=>r.arrayBuffer()),loader.loadAsync('input/Zermatt-Matterhorn-Terrain.glb'),loader.loadAsync('input/Zermatt-Town-Buildings.glb'),
 new HDRLoader().loadAsync(compact?'ios/sky.hdr':'input/kloofendal_48d_partly_cloudy_puresky_4k.hdr'),...['moon.png','rock_boulder_dry.jpg','aerial_grass_rock.jpg','rocky_terrain_02.jpg'].map(s=>texLoader.loadAsync((s==='moon.png'?'input/':detail)+s))])
const meshes=g=>{let a=[];g.scene.traverse(m=>{if(m.isMesh)a.push(m)});return a}
const [terrain]=meshes(earth),[roof,walls]=meshes(town), aerial=terrain.material.map
const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,W/H,.18,24500)
const {sin,cos,PI,exp,sqrt,min,max,floor,abs,pow,atan2,hypot}=Math
const V=(...v)=>new T.Vector3(...v),sat=x=>min(1,max(0,x)),lerp=(x,y,a)=>x+(y-x)*a,sm=(a,b,x)=>{let s=sat((x-a)/(b-a));return s*s*(3-2*s)}
const spacing=5727.62646484375/128, heights=terrain.geometry.attributes.position.array
function h(x,z){
 let a=min(255.999,max(0,x/spacing+128)),b=min(255.999,max(0,z/spacing+128))
 let i=floor(a),j=floor(b), k=(i+j*257)*3+1
 return lerp(lerp(heights[k],heights[k+3],a-i),lerp(heights[k+771],heights[k+774],a-i),b-j)
}
const peak=V(-3624.51,2878.14,3490.27)
function framing({x=5000,z=-2600,fov=46,pitch=-2,offset=0}){
 cam.fov=fov;cam.updateProjectionMatrix()
 cam.position.set(x,h(x,z)+1.62,z)
 const yaw=atan2(x-peak.x,peak.z-z)+offset*PI/180
 const forward=V(-sin(yaw),0,cos(yaw)),right=V(-cos(yaw),0,-sin(yaw))
 cam.lookAt(cam.position.clone().add(forward).add(V(0,Math.tan(pitch*PI/180),0)))
 cam.updateMatrixWorld()
 console.log('camera',x,cam.position.y,z,'peak',peak.clone().project(cam).toArray().map(x=>x.toFixed(2)).join('/'))
 return {forward,right}
}
const cameraSpec={x:4410,z:-2210,fov:44,pitch:.5,offset:0,...opts.camera}
const {forward:F,right:R}=framing(cameraSpec),base=cam.position.clone()
cam.position.y+=5
cam.updateMatrixWorld()
const [valley,summit]=await Promise.all(['valley','summit'].map(k=>texLoader.loadAsync(compact&&k==='valley'?'ios/valley.png':detail+k+'.jpg')))
const heat=document.createElement('canvas');heat.width=heat.height=1536
const ctx=heat.getContext('2d'),lit=new T.CanvasTexture(heat)
for(const t of [valley,summit,moon,hdr,stone,path,meadow,aerial]){t.colorSpace=T.NoColorSpace;t.anisotropy=4;t.wrapS=T.RepeatWrapping;t.wrapT=T.RepeatWrapping;t.needsUpdate=true}
const seedRand=a=>()=>((a=Math.imul(a,1664525)+1013904223>>>0)/4294967296)
let rand=seedRand(742)
const ns=Float32Array.from({length:65536},()=>rand())
const lookup=(x,y)=>ns[(x&255)+256*(y&255)]
const noise=(x,y)=>{let i=floor(x),j=floor(y),a=sm(0,1,x-i),b=sm(0,1,y-j);return lerp(lerp(lookup(i,j),lookup(i+1,j),a),lerp(lookup(i,j+1),lookup(i+1,j+1),a),b)}

const origin=cam.position.clone()
// Freeze the approved world direction once. The player may move, the sky cannot drift.
const anchor=peak.clone().sub(origin).normalize().addScaledVector(R,.041).add(V(0,.012,0)).normalize()
const sun=V(.56,.76,.83).normalize()
const far=shadows(4096,V(3190,200,-1160),sun,1840,7000)
const center=origin.clone().addScaledVector(F,34).add(V(0,-7,0))
const light=shadows(4096,center,sun,68,164),shadeMoon=shadows(4096,center,anchor,68,164)
// The town needs higher spatial resolution than the distant ridgelines.
const ridge=shadows(3072,V(395,1210,690),anchor,6300,17800)
const skyline=shadows(4096,V(3110,220,-1290),anchor,1750,8500)
const mid=origin.clone().addScaledVector(F,45).add(V(0,-9,0))
const wideSun=shadows(3072,mid,sun,129,320),wideMoon=shadows(3072,mid,anchor,129,320)
const shaders=createMaterials({ridge,skyline,maps:{luna:moon,stone,path,meadow,valley,summit,hdr,aerial,lit},origin,anchor,right:R,forward:F,far,light,wideSun,wideMoon,moon:shadeMoon,wind})
const {material}=shaders
const dome=new T.Mesh(new T.SphereGeometry(20000,48,24),shaders.sky)
dome.frustumCulled=false;dome.renderOrder=99;scene.add(dome)
terrain.material=material('land');scene.add(terrain)
const townMat=material('town')
const lights=[]
for(let m of [roof,walls]){
 const g=m.geometry,p=g.attributes.position,uv=new T.BufferAttribute(new Float32Array(p.count*2),2),idx=[]
 for(let i=0;i<p.count;i+=3){
 let a=V().fromBufferAttribute(p,i),b=V().fromBufferAttribute(p,i+1),c=V().fromBufferAttribute(p,i+2),q=a.clone().add(b).add(c).multiplyScalar(1/3)
 if(q.distanceTo(cam.position)<480)continue
 let tint=lookup(floor(q.x/19),floor(q.z/19))
 for(let j=i;j<i+3;j++){uv.setXY(j,tint,m===roof?1:0);idx.push(j)}
 if(m===walls&&rand()<.165&&a.sub(b).cross(c.sub(b)).length()>14)lights.push(q)
 }
 g.setAttribute('uv',uv);g.setIndex(idx);m.material=townMat;scene.add(m)
}
ctx.fillStyle='black';ctx.fillRect(0,0,1536,1536);ctx.globalCompositeOperation='lighter'
for(let q of lights){
 const x=(q.x-500)*.384,y=(q.z+3000)*.384,r=(.5+rand())*15
 const grad=ctx.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,'rgba(255,255,255,.29)');grad.addColorStop(.4,'rgba(255,255,255,.091)');grad.addColorStop(1,'rgba(255,255,255,0)')
 ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r)
}

const bulbs=shaders.lamps(lights,Float32Array.from({length:lights.length*3},()=>rand()))
scene.add(bulbs)
far.bake(renderer,terrain,roof,walls)
ridge.bake(renderer,terrain)
skyline.bake(renderer,terrain,roof,walls)
if(compact)await settle(renderer)
const raster=document.createElement('canvas')
raster.width=raster.height=1024
const rc=raster.getContext('2d')
rc.drawImage(valley.image,0,0,1024,1024)
const colors=rc.getImageData(0,0,1024,1024).data
function forest(){
 const coords=[],tints=[]
 for(let i=0;i<512000;i++){
   const x=550+rand()*3870,z=-2900+rand()*3800
   const j=4*(floor((x-500)*.256)+floor((z+3000)*.256)*1024)
   const g=colors[j+1]/255,y=h(x,z)
   const dist=hypot(x-base.x,z-base.z),side=(x-base.x)*R.x+(z-base.z)*R.z
   if((x-base.x)*F.x+(z-base.z)*F.z<dist*.76||dist<155||y>1000||y<204)continue
   if(g>.36||colors[j+1]<colors[j]+1||colors[j+1]<colors[j+2]+3||rand()>sm(.37,.18,g)*sm(1000,600,y))continue
   let ht=(7+rand()*14)*sm(1180,650,y);if(dist<420)ht*=.46
   const tint=rand()
   // Keep the coarse forest stand beyond the extended lookout lip.
   if(dist>181)coords.push([x,y-2,z,ht,tint])
 }
 // Small uneven copses on the side ravines and uphill meadow. Share the
 // existing instanced forest geometry, keep the original valley cone clear.
 const scrub=seedRand(62052)
 for(let i=0;i<17400;i++){
   const u=(scrub()-.5)*1030,s=-616+scrub()*890,r=hypot(u,s)
   if(r<90||s>r*.70||r>590)continue
   const x=base.x+R.x*u+F.x*s,z=base.z+R.z*u+F.z*s
   const y=h(x,z),group=noise(x*.018,z*.022)*.66+noise(x*.058,z*.06)*.34
   if(group<.53||scrub()>sm(.53,.72,group)*sm(90,177,r)||y>750)continue
   const height=(4+8*scrub())*(.54+.46*sm(90,321,r))
   coords.push([x,y-1.2,z,height,scrub()])
 }
 const a=[],b=[]
 for(let k=0;k<8;k++){
   const alpha=2*PI*k/8
   for(let l=0;l<4;l++){
     const radius=.164*(1-.168*l)*(.67+rand()*.34)
     const y=.08+l*.17+rand()*.035
     a.push(0,.47+l*.18,0,cos(alpha)*radius,y,sin(alpha)*radius,cos(alpha+.79)*radius,y-.04,sin(alpha+.79)*radius)
     b.push(.95,1,.45,0,.62,.13)
   }
 }
 function addTrees(coords,a,b){
 const geom=new T.InstancedBufferGeometry()
 geom.instanceCount=coords.length
 geom.setAttribute('position',new T.Float32BufferAttribute(a,3))
 geom.setAttribute('uv',new T.Float32BufferAttribute(b,2))
 geom.setAttribute('tree',new T.InstancedBufferAttribute(new Float32Array(coords.flatMap(v=>v.slice(0,4))),4))
 geom.setAttribute('shade',new T.InstancedBufferAttribute(new Float32Array(coords.map(v=>v[4])),1))
 const mesh=new T.Mesh(geom,material('trees'));mesh.frustumCulled=false;scene.add(mesh)
 
 }
 addTrees(coords,a,b)
 const sprig=seedRand(12)
 const leaves=[],greens=[]
 for(let j=0;j<50;j++){
   let h=.14+.833*(j/50),w=(1.-h)*.24*(.68+sprig()*.65)+.005
   let r=2.4*j,drop=.02+w*(.23+sprig()*.42)
   for(let m=0;m<3;m++){
     let u=r+.14*(m-1),l=w*(1-.22*Math.abs(m-1)),y=h-drop*(.62+sprig()*.72)
     if(compact&&j%3){sprig();continue}
     leaves.push(0,h+.046,0,cos(u-.19)*l*.46,y,sin(u-.19)*l*.46,cos(u)*l,y+.006,sin(u)*l)
     greens.push(.24,0,.6,0,.87+sprig()*.24,0)
   }
 }
 addTrees(coords.filter(([x,y,z])=>hypot(x-base.x,z-base.z)<720),leaves,greens)
 console.log('conifers',coords.length)
}
forest()
const area=new T.Group();scene.add(area)
const world=(u,s,y)=>[base.x+u*R.x+s*F.x,origin.y-1.62+y,base.z+u*R.z+s*F.z]


// Height of the actual GLB triangle (NE/SW diagonal), in local path units.
function relief(u,s){
 const x=(base.x+u*R.x+s*F.x)/spacing+128,z=(base.z+u*R.z+s*F.z)/spacing+128
 const i=floor(x),j=floor(z),a=x-i,b=z-j,k=(j*257+i)*3+1
 return (a+b<=1 ? (1-a-b)*heights[k]+a*heights[k+3]+b*heights[k+771] :
   (a+b-1)*heights[k+774]+(1-b)*heights[k+3]+(1-a)*heights[k+771])-origin.y+1.62
}
function soil(u,s){
 const pathD=abs(trail(u,s)),rise=sm(.37,1.16,pathD)
 const bank=abs(u)-verge(s)
 const terrainY=relief(u,s)
 const upper=sm(20,47,-s),lower=sm(84,136,s)
 const crest=max(-s+uphill,s-finish)
 let y=-.191*s-.064*u+.38*sin(.124*s)+.16*sin(.289*s)
 y+=.095*sin(u*.82+s*.27)+.072*cos(u*1.34-s*.39)
 // Follow the local DEM grade on the new shoulders, easing out the
 // original raised bench. Retain clearance over the coarse triangles.
 y+=upper*(relief(0,s)+2.35+.191*s)
 y+=lower*(relief(0,s)+5.8+.191*s)
 y+=rise*(.055+.13*(noise(u*.73,s*.78)-.45)+.016*noise(u*2,s*2))
 y+=.012*(noise(u*3,s*3)-.5)+.014*noise(u*1.2,s*1.5)
 // A rounded meadow gives way to a broken buttress on the valley side.
 const cap=sm(127,140,s)
 const d=s-rim(u)
 const hill=noise(u*.29,s*.21)
 y=lerp(y,-30.21-.048*(s-141)-.031*u+.13*sin(.9*u+.27*s)+.14*hill+.048*noise(u*2,s*2),cap)
 y+=sm(-.63,2.6,bank)*(.29+.98*hill)* (1-cap)
 y+=sm(-.62,3.1,-52-s)*(.7+.72*hill)
 y=max(y,terrainY+.24)
 const shoulder=max(0,bank-.85)
 const mound=max(0,1.9+1.2*sin(s*.25)+1.55*noise(u*.061,s*.103)-.08*shoulder)
 const bed=terrainY+.18+(.48+1.2*hill+.48*noise(u*1.3,s*.47))*mound*.37
 const drop=sm(-.04,1.28+.86*hill,d+.13*(noise(u*3,s*4)-.5))
 const lowerBed=terrainY+.32+.77*hill+.2*sin(.71*u+s*.31)
 const rolled=lerp(y,bed,sm(0,18+6*hill,shoulder))
 const lip=lerp(y,lowerBed,max(drop,sm(7.12,10.4+hill,abs(u))))
 let z=lerp(rolled,lip,cap)
 z=lerp(z,bed,max(sm(4,12,-52-s),sm(152,160,s)))
 const hem=max(sm(26,51,abs(u)),sm(16,43,crest))
 return lerp(z,terrainY-.28,hem)
}
// Contact is sampled on the exact two triangles rendered for each 12.5 cm cell.
const cols=240,rows=1792,heightsGrid=new Float32Array((cols+1)*(rows+1))
function contact(u,s){
 const a=(u+15)*8,b=(s+64)*8,i=floor(a),j=floor(b),x=a-i,y=b-j
 const k=j*(cols+1)+i,h=heightsGrid,w=cols+1
 return x>=y ? h[k]*(1-x)+h[k+1]*(x-y)+h[k+w+1]*y :
                h[k]*(1-y)+h[k+w]*(y-x)+h[k+w+1]*x
}
function build(pts,uv,idx,m){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 if(idx)geo.setIndex(idx)
 geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,m);area.add(mesh);return mesh
}
function bench(){
 const pts=[],uv=[],idx=[]
 const size=cols
 for(let j=0;j<=rows;j++)for(let i=0;i<=size;i++){
   let u=i/8-15,s=j/8-64
   const y=soil(u,s)
   heightsGrid[j*(size+1)+i]=y
   pts.push(...world(u,s,y));uv.push(trail(u,s),s)
   const k=j*(size+1)+i
   if(i&&j)idx.push(k-size-2,k-size-1,k,k-size-2,k,k-1)
 }

 build(pts,uv,idx,material('ground'))
}
bench()
// The surrounding meadow uses a coarser grid with matching 12.5 cm border
// vertices. Keep the long slopes continuous outside the interaction field.
function skirt(){
 const pts=[],uv=[],idx=[]
 const axis=(a,b)=>{const out=[],outerStep=compact?1:.5
  for(let x=a-37;x<a;x+=outerStep)out.push(x)
  for(let x=a;x<=b;x+=.125)out.push(x)
  for(let x=b+outerStep;x<=b+37;x+=outerStep)out.push(x)
  return out}
 const X=axis(-15,15),S=axis(-64,160),w=X.length
 const index=new Int32Array(w*S.length)
 for(let j=0;j<S.length;j++)for(let i=0;i<w;i++){
   const u=X[i],s=S[j]
   if(abs(u)<15&&s> -64&&s<160)continue
   const k=j*w+i
   index[k]=pts.length/3
   pts.push(...world(u,s,soil(u,s)));uv.push(20,s)
   if(i&&j&&(u<=-15||u>15||s<=-64||s>160))idx.push(index[k-w-1],index[k-w],index[k],index[k-w-1],index[k],index[k-1])
 }
 build(pts,uv,idx,material('ground'))
}
skirt()
const jitter=(n=1)=>(rand()*2-1)*n
function rocks(extra=false){
 const pts=[],uv=[],idx=[]
 const stones=[]
 if(!extra){
 for(let k=0;k<5100;k++){
   const s=-22+rand()*113,u=jitter(7.6)
   const w=.009+rand()**4*(abs(trail(u,s))<.65?.055:.098)
   stones.push([u,s,w,w*(.26+rand()*.45)])
 }
 }else{
   for(const [lo,hi] of [[uphill-5,-22],[91,finish+5]]){
     for(let k=0;k<(hi-lo)*46;k++){
       const s=lo+rand()*(hi-lo),u=jitter(7.6)
       const w=.009+rand()**4*(abs(trail(u,s))<.65?.055:.098)
       stones.push([u,s,w,w*(.26+rand()*.45)])
     }
   }
   for(let k=0;k<245;k++){
     const center=-61+rand()*220,side=rand()<.5?-1:1
     const x=side*(3.1+rand()**.7*21)
     const r=.09+rand()**2*.79
     for(let j=0;j<3+rand()*6;j++){
       const u=x+jitter(.54+r*1.17),s=center+jitter(.83+1.83*r)
       if(abs(trail(u,s,meadowAxis))<1.2||s>rim(u)-.34&&abs(u)<10)continue
       const w=r*(.34+rand()*.64)*(abs(u)<6.8?.41:1)
       stones.push([u,s,w,w*(.32+rand()*.61)])
     }
   }
 }
 const forms=(compact?[0,0,1,2]:[0,1,3,7]).map(n=>new T.IcosahedronGeometry(1,n).getAttribute('position'))
 for(let [u,s,w,h] of stones){
   if(s>rim(u)-.11&&s<rim(u)+2.52)continue
   const obj=forms[w>.53?3:w>.15?2:w>.06?1:0],a=rand()*PI,c=cos(a),sn=sin(a)
   const zScale=.62+rand()*.48,shear=jitter(.44),slope=jitter(.33),tint=rand()
   const y=soil(u,s)-h*.19
   const offset=rand()*45
   // Reject large stones only after consuming their original seed sequence.
   if(s>turn&&w>.07&&abs(trail(u,s))<1.08+w)continue
   for(let i=0;i<obj.count;i++){
     let x=obj.getX(i),z=obj.getZ(i),v=obj.getY(i)
     const dis=.84+noise(x*2.3+offset,v*1.7+z*2.7)*.32
     v=(min(.79,max(-.88,v))+slope*x)*dis
     x=(x+v*shear)*dis;z*=dis*zScale
     pts.push(...world(u+w*(c*x-sn*z),s+w*(sn*x+c*z),y+h*v))
     uv.push(tint,v)
   }
 }

 build(pts,uv,null,material('rock'))
}
rocks()
const patches=[]
const grassMaterial=material("blades"),petalMaterial=material("flowers")
function alpine(lo,hi){
 const xyz=[],uv=[],idx=[],flowers=[],petal=[]
 function vertex(u,s,y,green,t){xyz.push(...world(u,s,y));uv.push(green,t)}
 for(let k=0;k<5650;k++){
   let s=lo+rand()*(hi-lo),u=jitter(8.35)
   if(abs(u)>verge(s)+1.96||s>rim(u)-.12)continue
   const d=abs(trail(u,s))+max(pathCap(s),sm(-uphill-2,-uphill+1,-s)), border=sm(.47,.88,d+.22*(noise(u*5,s*5)-.5))
   if(rand()>.034+.95*border)continue
   let patch=noise(u*1.65,s*1.87)
   if(patch<.18&&rand()<.83)continue
   const size=(.086+rand()*.166)*(.8+.53*noise(u*.69,s*.81))*(1-.52*sm(-.82,0,s-rim(u)))*(.54+patch)*(.46+.54*border)
   const tint=.66*noise(u*.83,s*.93)+.24*patch+jitter(.15)
   const blades=8+floor(rand()*6)
   for(let j=0;j<blades;j++){
     let a=rand()*2*PI,dr=rand()*.091,du=sin(a),ds=cos(a)
     const x=u+du*dr,z=s+ds*dr,y=contact(x,z)-.01
     const lng=size*(.65+rand()*.79),width=(.003+rand()**2*.008)*(.72+patch*.43)
     const b=rand()*PI,bx=cos(b)*width*(compact?1.46:1),bz=sin(b)*width*(compact?1.46:1)
     const bend=(.12+rand()*.79)*lng,dx=du*bend+.17*lng,dz=ds*bend
     const shade=tint+jitter(.12)
     // Keep tuft coordinates, flowers and random sequences identical.
     if(compact&&j%2)continue
     let i=xyz.length/3
     vertex(x-bx,z-bz,y,shade,0);vertex(x+bx,z+bz,y,shade,0)
     vertex(x+dx*.26-bx*.72,z+dz*.26-bz*.72,y+lng*.54,shade,.56)
     vertex(x+dx*.26+bx*.72,z+dz*.26+bz*.72,y+lng*.54,shade,.56)
     vertex(x+dx,z+dz,y+lng*(1.-bend*.7),shade,1)
     idx.push(i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+4)
   }
   if(rand()<.033&&border>.8){
     const h=size*1.23+.059,y=soil(u,s)+h,r=.014+rand()*.019
     const col=rand()<.55?.15:noise(u,s)
     let i=xyz.length/3
     vertex(u-.003,s,y-h-.01,.6,.15);vertex(u+.003,s,y-h-.01,.6,.15)
     vertex(u+.054,s,y,.8,.95);vertex(u+.047,s,y,.8,.95)
     idx.push(i,i+1,i+2,i+2,i+3,i)
     for(let k=0;k<7;k++){
       const t=2*PI*k/7
       for(let [angle,dist,up] of [[0,0,0],[t-.32,1,.46],[t,.99,.72],[0,0,0],[t,.99,.72],[t+.32,1,.4]]){
        flowers.push(...world(u+.05+cos(angle)*dist*r,s+sin(angle)*dist*r,y+up*r))
        petal.push(col,dist)
       }
     }
   }
 }
 const grass=build(xyz,uv,idx,grassMaterial),bloom=build(flowers,petal,null,petalMaterial)
 patches.push({lo,hi,grass,bloom})
}
for(let s=-22;s<90;s+=8){
 alpine(s,s+8)
 if(compact&&s%32===10)await new Promise(resolve=>setTimeout(resolve,0))
}
// The old tiles are seeded first, including their flowers.
rand=seedRand(3671)
rocks(true)
for(let s=-62;s< -22;s+=8)alpine(s,s+8)
for(let s=90;s<154;s+=8)alpine(s,s+8)
// Bedrock columns grow out of the same section as the grass. Longitudinal
// joints break up the face, with short ledges and sloping bedding planes.
function outcrop(){
 const pts=[],uv=[]
 const rng=seedRand(16601),j=a=>(rng()*2-1)*a
 const polygon=(u,s,y,r,h,tint,shape)=>{
   const a=rng()*.65+.13,skew=j(.19),lean=j(.28),zLean=.18+j(.2)
   const layers=[],n=7,delta=Array.from({length:n},()=>j(.2))
   for(const [level,width] of [[0,.86],[.06,1],[.48,1.1],[.81,1.01],[.97,.92],[1,.72]]){
     const ring=[]
     for(let k=0;k<n;k++){
       const b=a+2*PI*k/n
       const w=r*(width+delta[k]+j(.057))
       const dx=cos(b)*w,dz=sin(b)*w*shape
       const Y=y+dx*skew+.09*dz+(level-1)*h+j(min(h*.018,.068))
       ring.push([...world(u+dx+(1-level)*lean,s+dz+(1-level)*zLean,Y),tint+j(.031),level])
     }
     layers.push(ring)
   }
   const tri=(...a)=>{for(const p of a){pts.push(p[0],p[1],p[2]);uv.push(p[3],p[4])}}
   for(let k=0;k<n;k++){
     const q=(k+1)%n
     for(let m=1;m<layers.length;m++){
       const l=layers[m-1],r=layers[m]
       tri(l[k],l[q],r[q]);tri(l[k],r[q],r[k])
     }
     if(k>0&&k<n-1)tri(layers[5][0],layers[5][k],layers[5][q])
   }
 }
 for(let u=-8;u<8;){
   const d=(rim(u+.04)-rim(u-.04))/.08,w=.38+.41*rng(),len=hypot(1,d)
   const x=u-.14*d/len,s=rim(u)+.14/len
   const top=soil(u,rim(u)-.28)
   const tint=.22+rng()*.67
   polygon(x,s,top-.05-rng()**2*.53,w,7.8,tint,1.04)
   for(let n=0;n<4;n++){
     const reach=.26+rng()*1.22,y=top-.54-3.74*rng()-.7*reach
     polygon(x-reach*d/len+j(.25),s+reach/len+j(.23),y,w*(.41+.83*rng()),2.3+rng()*3,tint+j(.19),.92)
   }
   for(let n=0;n<4;n++){
     const x=u+j(.51),s=rim(x)-rng()**2*.76
     polygon(x,s,soil(x,s)+.024+rng()*.053,.065+rng()*.23,.43,tint,.71)
   }
   u+=w*(.7+.48*rng())/len
 }
 build(pts,uv,null,material('schist'))
}
outcrop()

// Patches of tall meadow grass and low alpine scrub. Only the first few
// metres need individual stems. Beyond that, broad leaves share a cluster.
function fringe(){
 const rng=seedRand(94771),j=a=>(rng()*2-1)*a
 for(let tile=-102;tile<186;tile+=16){
   const p=[],uv=[],idx=[],bloom=[],petal=[]
   const leaf=(x,s,y,dx,dz,h,w,tint,flat)=>{
     const k=p.length/3,a=rng()*6.28,b=cos(a)*w,c=sin(a)*w
     function v(u,z,v,l,t){p.push(...world(u,z,v));uv.push(l,t)}
     v(x-b*.34,s-c*.34,y,tint-.18,0);v(x+b*.34,s+c*.34,y,tint-.13,0)
     v(x+dx*.63-b,s+dz*.63-c,y+h*.71,tint,.64)
     v(x+dx*.63+b,s+dz*.63+c,y+h*.71,tint+.04,.64)
     v(x+dx,s+dz,y+h,tint+(flat?.07:.16),1)
     idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
   }
   for(let i=0;i<2200;i++){
     const s=tile+rng()*16,u=j(32)
     const rear=s< -51,far=abs(u)>8||rear||s>151
     if(!far&&abs(trail(u,s,meadowAxis))<1.08)continue
     if(abs(u)<11&&s>rim(u)-.3&&s<rim(u)+3.5)continue
     const density=.62*noise(u*.27,s*.29)+.38*noise(u*.8,s*.74)
     if(density<.35||rng()>density*(far?1.13:.6))continue
     const shrub=rng()<.13,scale=(.16+.44*density**2)*(.68+rng()*.79)*(far?1.31:.86)
     const tone=.15+.56*noise(u*.13,s*.22)+j(.15)-(shrub?.19:0)
     const count=shrub?6:2
     for(let m=0;m<count;m++){
       const x=u+j(scale),z=s+j(scale)
       if(abs(x)<11&&z>rim(x)-.15&&z<rim(x)+3.15)continue
       const y=(abs(x)<14&&z> -63&&z<159?contact(x,z):soil(x,z))-.038
       const hide=z>turn&&abs(trail(x,z))<.86+.36*scale
       const height=scale*(.68+.44*rng())
       const blades=shrub?9:far?7:13
       for(let k=0;k<blades;k++){
         const angle=rng()*PI*2,spread=height*(shrub?1.18:.58)*rng()
         const dx=cos(angle)*spread,dz=sin(angle)*spread
         if(hide||(compact&&k%2)){rng();rng();rng();continue}
         leaf(x,z,y,dx,dz,height*(.59+rng()*.55)-.38*spread,height*(shrub?.079:far?.048:.028),tone+j(.10),shrub)
       }
       if(!far&&m===0&&rng()<.12){
         const v=y+height*1.16,c=rng(),r=.022+rng()*.021
         if(hide){rng();continue}
         leaf(x,z,y,0,0,v-y,.004,.39,false)
         for(let n=0;n<6;n++){
           const a=n*PI/3
           for(const b of [a-.38,a,a+.38]){
             bloom.push(...world(x,z,v),...world(x+cos(b)*r,z+sin(b)*r,v+.017),...world(x+cos(b+.33)*r,z+sin(b+.33)*r,v+.01))
             petal.push(c,0,c,1,c,1)
           }
         }
       }
     }
   }
   // Ground cover between the taller clumps, with fine blades concentrated
   // below the cliff or behind the back-facing crest.
   const seed=seedRand(14203+tile),wide=tile<-38||tile>=138
   for(let i=0;i<(wide?17000:5600);i++){
     const x=(seed()-.5)*(wide?49:36),z=tile+seed()*16
     if(abs(x)<8.2&&z>=-59&&z<=rim(x)+2)continue
     if(abs(x)<11&&z>rim(x)-.5&&z<rim(x)+2)continue
     const patches=noise(x*.49,z*.45)+.49*noise(x*1.27,z*.72)
     if(seed()>.15+.71*patches)continue
     const y=soil(x,z)-.045,scale=.135+.19*seed()*patches,tone=.12+.42*noise(x*.31,z*.3)
     for(let n=0;n<5;n++){
       if(compact&&n%2){seed();seed();seed();seed();seed();rng();continue}
       const a=seed()*6.283,spread=scale*seed()*.81
       leaf(x,z,y,cos(a)*spread,sin(a)*spread,scale*(.62+.53*seed()),.012+seed()*.017,tone+.22*seed(),false)
     }
   }
   const grass=build(p,uv,idx,grassMaterial),b=bloom.length?build(bloom,petal,null,petalMaterial):null
   patches.push({lo:tile-2,hi:tile+18,grass,bloom:b})
 }
}
fringe()

function vegetation(s){
 for(const p of patches){
   p.grass.visible=p.hi>=s-52&&p.lo<s+52
   if(p.bloom)p.bloom.visible=p.grass.visible
 }
}
if(compact)await settle(renderer)
light.bake(renderer,...area.children)
shadeMoon.bake(renderer,...area.children)
if(compact)await settle(renderer)
wideSun.bake(renderer,...area.children)
wideMoon.bake(renderer,...area.children)
if(compact)await settle(renderer)
return {grip,cam,scene,origin,F,R,anchor,peak,shaders,bulbs,soil:contact,track,vegetation,patches}
}
