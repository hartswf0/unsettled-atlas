// OpenFreeMap planet vector tiles, © OpenStreetMap contributors, ODbL.
// Use the same tile grid, source and decoders as district.js. All positions
// returned to the globe are geographic [longitude, latitude], in degrees.
import {D,clamp,mx,my,mercLon,ilat} from './earth.js'
const source='https://tiles.openfreemap.org/planet'
let template
const recent=new Map()
async function get(url,signal){
 const r=await fetch(url,{signal,referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error('Local map unavailable')
 return r
}
async function load(i,j,z,signal,VectorTile,Pbf){
 const n=2**z
 const url=template.replace('{z}',z).replace('{x}',(i+n)%n).replace('{y}',j)
 let tile=recent.get(url)
 if(!tile){
  const r=await get(url,signal)
  tile=new VectorTile(new Pbf(await r.arrayBuffer()))
 }else recent.delete(url)
 recent.set(url,tile)
 if(recent.size>10)recent.delete(recent.keys().next().value)
 return {i,j,tile}
}

const transit=/^(bus|railway|tram|subway|ferry|harbor|airport|aerialway|bus_station|bus_stop|station|transit)$/
const sights=/^(attraction|aquarium|castle|museum|theatre|cinema|art_gallery|hospital|town_hall|school|college|university|marketplace|place_of_worship|library|monument|stadium|historic|zoo|lighthouse|memorial|viewpoint)$/
const main=/^(motorway|trunk|primary|secondary|tertiary)$/
function kindOf(layer,cls){
 if(layer==='place')return 'place'
 if(layer==='water_name'||layer==='waterway')return 'water'
 if(layer==='mountain_peak')return 'peak'
 if(layer==='transportation_name')return 'street'
 if(layer==='park'||cls==='park'||cls==='garden')return 'park'
 if(layer==='aerodrome_label'||transit.test(cls))return 'transit'
 return sights.test(cls)?'landmark':'poi'
}
function importance(kind,category,range){
 if(kind==='place')return category==='city'||category==='town'?0:.45
 if(kind==='street')return (main.test(category)?.33:.56)+(range>3000?.65:range>700?.26:0)
 if(kind==='landmark'||kind==='water'||kind==='park')return .48
 if(kind==='transit')return category==='bus'?.79:.48
 return range<500?.74:1.12
}
const layers=['place','park','mountain_peak','aerodrome_label','poi','water_name','waterway','transportation_name','transportation','building']

async function read(p,range,signal){
 if(Math.abs(p[1])>85||!(range>0)||!p.every(Number.isFinite))throw Error('Outside local map')
 const [{VectorTile},{default:Pbf}]=await Promise.all([
  import('https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.4/+esm'),
  import('https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm')
 ])
 signal?.throwIfAborted()
 if(!template){
  const meta=await (await get(source,signal)).json()
  const t=meta.tiles[0]
  if(new URL(t).origin!=='https://tiles.openfreemap.org')throw Error('Unknown map source')
  template=t
 }
 const world=40075016.686*Math.cos(p[1]*D)
 const z=clamp(Math.round(Math.log2(world/range)),6,14),n=2**z,size=world/n
 const u=mx(p[0])*n,v=my(p[1])*n
 // Load at most the four closest tiles around the center. At street scale
 // a single tile often spans many screens. Keep only a small local cache.
 const radius=Math.min(.5,.68*range/size)
 const jobs=[]
 for(let i=Math.floor(u-radius);i<=Math.floor(u+radius);i++)
  for(let j=Math.floor(v-radius);j<=Math.floor(v+radius);j++)
   if(j>=0&&j<n)jobs.push(load(i,j,z,signal,VectorTile,Pbf))
 const data=await Promise.allSettled(jobs)
 signal?.throwIfAborted()
 const good=data.filter(r=>r.status==='fulfilled')
 if(!good.length)throw Error('Local map unavailable')
 const points=[],lines=[],buildings=[],named=new Map(),footprints=new Set()
 const limit=Math.max(48,range*.86)
 for(const {value:{i,j,tile}} of good){
  for(const layerName of layers){
   const layer=tile.layers[layerName]
   const building=layerName==='building',road=layerName==='transportation'
   if(!layer||building&&range>=1800)continue
   for(let k=0;k<layer.length;k++){
    const f=layer.feature(k),m=f.properties,cls=m.class||''
    if(m.indoor||m.hide_3d||m.brunnel==='tunnel')continue
    const name=String(m.name||m['name:en']||(layerName==='transportation_name'&&m.ref)||'').trim()
    const major=main.test(cls),rail=cls==='rail'||cls==='transit'
    if(road&&(f.type!==2||!rail&&!major&&!(range<3000&&/^(minor|service|path|busway)$/.test(cls))))continue
    if(!name&&!road&&!building&&layerName!=='waterway')continue
    const scale=size/f.extent,cx=(u-i)*f.extent,cy=(v-j)*f.extent
    const geo=(x,y)=>[mercLon((i+x/f.extent)/n),ilat((j+y/f.extent)/n)]
    const kind=kindOf(layerName,cls)
    function add(x,y){
     if(!name)return
     const d=Math.hypot(x-cx,y-cy)*scale
     if(d>limit)return
     const key=kind+'|'+name
     const rank=importance(kind,cls,range)+d/limit*1.75
     if(named.has(key)&&named.get(key).rank<=rank)return
     named.set(key,{name,p:geo(x,y),kind,category:m.subclass||cls,rank})
    }
    for(const raw of f.loadGeometry()){
     if(!raw.length)continue
     if(f.type===1){add(raw[0].x,raw[0].y);continue}
     if(raw.length<2)continue
     if(building){
      // Multipolygons often contain an entire block. Keep positive-area
      // outer rings only. render_height can be a cartographic estimate.
      let area=0,x=0,y=0
      for(let a=1;a<raw.length;a++){
       const p=raw[a-1],q=raw[a]
       area+=p.x*q.y-q.x*p.y;x+=p.x;y+=p.y
      }
      if(area<=0)continue
      const d=Math.hypot(x/(raw.length-1)-cx,y/(raw.length-1)-cy)*scale
      if(d>limit+30)continue
      const key=[i*f.extent+raw[0].x,j*f.extent+raw[0].y,area].join('/')
      if(footprints.has(key))continue
      footprints.add(key)
      buildings.push({path:raw.map(q=>geo(q.x,q.y)),height:m.render_height>0?m.render_height:null,rank:d})
      continue
     }
     if(f.type!==2)continue
     let distance=Infinity,anchor,start=0,end=0
     for(let a=1;a<raw.length;a++){
      const prev=raw[a-1],next=raw[a],dx=next.x-prev.x,dy=next.y-prev.y
      const t=clamp(((cx-prev.x)*dx+(cy-prev.y)*dy)/(dx*dx+dy*dy||1),0,1)
      const x=prev.x+t*dx,y=prev.y+t*dy,d=Math.hypot(x-cx,y-cy)*scale
      if(d>limit)continue
      if(!end)start=a-1
      end=a
      if(d<distance){distance=d;anchor=[x,y]}
     }
     if(!end)continue
     if(name)add(...anchor)
     if(!road&&layerName!=='waterway')continue
     const path=raw.slice(start,end+1).map(q=>geo(q.x,q.y))
     const type=rail?'rail':road?(major?'road':'street'):'water'
     lines.push({path,kind:type,name,rank:distance/limit+(major||!road?0:.3)})
    }
   }
  }
 }
 for(const point of named.values())points.push(point)
 const first=(items,cap)=>items.sort((a,b)=>a.rank-b.rank).slice(0,cap).map(({rank,...item})=>item)
 return {points:first(points,200),lines:first(lines,240),buildings:first(buildings,320),partial:good.length<jobs.length,z}
}

// A dense capital may hold thousands of named features in a single tile.
// Decode, clip and sort away from the camera's animation loop.
const pending=new Map()
let worker,serial=0,local=typeof Worker==='undefined'
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=async({data:{id,p,range}})=>{
  if(!p){pending.get(id)?.abort();return}
  const ctl=new AbortController()
  pending.set(id,ctl)
  try{
   const result=await read(p,range,ctl.signal)
   self.postMessage({id,result})
  }catch(error){
   if(!ctl.signal.aborted)self.postMessage({id,error:error.message})
  }finally{pending.delete(id)}
 }
}
function startWorker(){
 worker=new Worker(new URL(import.meta.url),{type:'module'})
 worker.onmessage=({data:{id,error,result}})=>{
  const task=pending.get(id)
  if(!task)return
  pending.delete(id)
  if(error)task.reject(Error(error))
  else task.resolve(result)
 }
 worker.onerror=()=>{
  local=true
  worker.terminate()
  for(const task of pending.values())task.retry()
  pending.clear()
 }
}
export async function detail(p,range,signal){
 signal?.throwIfAborted()
 if(!worker&&!local)try{startWorker()}catch{local=true}
 if(local)return read(p,range,signal)
 const id=++serial
 const cancel=()=>{
  const task=pending.get(id)
  if(!task)return
  pending.delete(id)
  worker.postMessage({id})
  task.reject(signal.reason)
 }
 try{
  return await new Promise((resolve,reject)=>{
   pending.set(id,{resolve,reject,retry:()=>resolve(read(p,range,signal))})
   signal?.addEventListener('abort',cancel,{once:true})
   worker.postMessage({id,p,range})
  })
 }finally{
  signal?.removeEventListener('abort',cancel)
  pending.delete(id)
 }
}
