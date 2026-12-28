// A bounded search for alternative drop points. Coarse cartography may
// omit small roads or move a bend, so confirm each choice at driving scale.
import {mx,my,mercLon,ilat,wrap,D,clamp} from './earth.js'
import {frameAt,decode,nearest,startPose} from './district.js'

const planet='https://tiles.openfreemap.org/planet'
const radius=100000
const classes=new Set(['minor','tertiary','secondary','primary','trunk','motorway','service','track'])
function distance(a,b){
 const h=Math.sin((a[1]-b[1])*D/2)**2+Math.cos(a[1]*D)*Math.cos(b[1]*D)*Math.sin(wrap(a[0]-b[0])*D/2)**2
 return 12742000*Math.asin(Math.sqrt(Math.min(h,1)))
}
function tilesNear(ll,z,range,count){
 const n=2**z,u=mx(ll[0])*n,v=my(ll[1])*n,scale=40075016.686*Math.cos(ll[1]*D)/n
 const tiles=[]
 for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++)for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++){
  if(j<0||j>=n)continue
  const gap=Math.hypot(Math.max(0,i-u,u-i-1),Math.max(0,j-v,v-j-1))*scale
  if(gap<=range)tiles.push({i,j,u,v,n,z,scale,gap})
 }
 return tiles.sort((a,b)=>a.gap-b.gap).slice(0,count)
}
function scan(tile,{i,j,u,v,n,scale},range,out){
 const layer=tile.layers.transportation
 if(!layer)return
 for(let k=0;k<layer.length;k++){
  const f=layer.feature(k),m=f.properties
  if(f.type!==2||!classes.has(m.class)||m.brunnel==='tunnel'||m.indoor||m.access==='private')continue
  for(const line of f.loadGeometry())for(let l=1;l<line.length;l++){
   const a=line[l-1],b=line[l]
   const x=i-u+a.x/f.extent,y=j-v+a.y/f.extent
   const dx=(b.x-a.x)/f.extent,dy=(b.y-a.y)/f.extent
   if(!dx&&!dy)continue
   const t=clamp(-(x*dx+y*dy)/(dx*dx+dy*dy),0,1)
   const X=x+t*dx,Y=y+t*dy,d=Math.hypot(X,Y)*scale
   if(d<range)out.push({p:[mercLon((u+X)/n),ilat((v+Y)/n)],d})
  }
 }
}
export async function findRoads(ll,signal){
 signal?.throwIfAborted()
 if(!ll.every(Number.isFinite)||Math.abs(ll[1])>84)return []
 async function get(url){
  const r=await fetch(url,{signal,referrerPolicy:'no-referrer'})
  if(!r.ok)throw Error('Map tiles unavailable')
  return r
 }
 const [{VectorTile},{default:Pbf},meta]=await Promise.all([
  import('https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.4/+esm'),
  import('https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm'),
  get(planet).then(r=>r.json())
 ])
 const template=meta.tiles[0]
 if(new URL(template).origin!=='https://tiles.openfreemap.org')throw Error('Unknown tile provider')
 const cache=new Map()
 function read({i,j,n,z}){
  const url=template.replace('{z}',z).replace('{x}',(i+n)%n).replace('{y}',j)
  if(!cache.has(url))cache.set(url,get(url).then(r=>r.arrayBuffer()).then(b=>new VectorTile(new Pbf(b))))
  return cache.get(url)
 }
 async function verify({p}){
  const spec=tilesNear(p,14,0,1)[0]
  if(!spec)return
  const tile=await read(spec)
  const d=decode(frameAt(p),[{...spec,tile}])
  const pose=startPose(d)
  if(!pose)return
  const point=nearest(pose.x,pose.z,d.roads)
  const pos=d.frame.geo([point.x,point.z]),meters=distance(ll,pos)
  if(meters>radius)return
  const label=nearest(point.x,point.z,d.names)
  const name=label?.d<8?label.r.name:'Mapped road · '+pos[1].toFixed(3)+', '+pos[0].toFixed(3)
  return {p:pos,name,distance:meters}
 }
 // First seek a nearby neighborhood. Only search regional roads if needed.
 // At most ten overview tiles and six detailed tiles, with shared fetches.
 let checked=0
 for(const specs of [
  [...tilesNear(ll,12,1500,2),...tilesNear(ll,10,9000,3)],
  tilesNear(ll,7,radius,5)
 ]){
  signal?.throwIfAborted()
  const choices=[]
  const attempts=await Promise.allSettled(specs.map(async spec=>{
   scan(await read(spec),spec,spec.z===12?6000:spec.z===10?24000:radius,choices)
  }))
  signal?.throwIfAborted()
  if(attempts.every(r=>r.status==='rejected'))throw Error('Map tiles unavailable')
  const unique=[]
  for(const c of choices.sort((a,b)=>a.d-b.d)){
   if(unique.every(q=>distance(c.p,q.p)>clamp(c.d*.22,400,4500)))unique.push(c)
   if(unique.length>=Math.min(4,6-checked))break
  }
  checked+=unique.length
  const hits=await Promise.allSettled(unique.map(verify))
  signal?.throwIfAborted()
  if(hits.length&&hits.every(h=>h.status==='rejected'))throw Error('Map tiles unavailable')
  const results=[]
  for(const v of hits.map(h=>h.value).filter(Boolean).sort((a,b)=>a.distance-b.distance)){
   if(results.every(q=>v.name!==q.name&&distance(v.p,q.p)>300))results.push(v)
  }
  if(results.length)return results
 }
 return []
}
