// Coordinates are always [longitude, latitude]. OSM ways retain the mapper's
// direction, including where oneway=-1. Each snapshot stores a tag dictionary,
// then [OSM id, tag index, dx, dy, ...] in 1e-7 degree offsets from origin.
const sheets=[
 ['knoxville',-83.92074,35.96064,474],
 ['havana',-82.38304,23.13302,600],
 ['san-pedro-sula',-88.0238,15.50585,740]
]
function centered(data){
 for(const {id,tags,points} of data.ways){
  if(!(tags.amenity==='bus_station'||tags.public_transport==='platform'||tags.highway==='bus_stop'))continue
  // A point for labeling, not a surveyed entrance or boarding position.
  const last=points.at(-1),closed=points[0][0]===last[0]&&points[0][1]===last[1]
  const rows=closed?points.slice(0,-1):points
  const p=rows.reduce(([x,y],[u,v])=>[x+u/rows.length,y+v/rows.length],[0,0])
  data.nodes.push({id,tags,p,osmType:'way',derived:'vertex mean'})
 }
 return data
}
export function decodeStreets(json){
 const {date,source,bbox,origin,tags,url}=json
 const point=(x,y)=>[(origin[0]+x)/1e7,(origin[1]+y)/1e7]
 const nodes=json.nodes.map(([id,i,x,y])=>({id,tags:tags[i],p:point(x,y)}))
 const ways=json.ways.map(row=>{
  const points=[]
  for(let j=2;j<row.length;j+=2)points.push(point(row[j],row[j+1]))
  return {id:row[0],tags:tags[row[1]],points}
 })
 return centered({date,source,bbox,nodes,ways,url,context:json.context})
}
// Bounded street queries only. No display traffic goes to the OSM editing API.
const cache=new Map()
let retryAfter=0
function cacheResult(key,value){
 if(cache.size>=6)cache.delete(cache.keys().next().value)
 cache.set(key,value)
 return value
}
const valid=p=>p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<85
async function load(url,signal){
 const res=await fetch(url,{signal,referrerPolicy:'no-referrer'})
 if(!res.ok)throw Error('Street source '+res.status)
 return res.json()
}
async function query(host,bbox,signal){
 const [w,s,e,n]=bbox
 const query='[out:json][timeout:10][maxsize:33554432][bbox:'+ [s,w,n,e].join(',')+'];('+
  'way[highway];way["area:highway"];way[barrier~"^(kerb|guard_rail|jersey_barrier|median|concrete_block)$"];'+
  'node[highway~"^(crossing|traffic_signals|stop|give_way|bus_stop|traffic_island)$"];node[crossing];'+
  'node[public_transport];way[public_transport];node[amenity=bus_station];way[amenity=bus_station];node[traffic_calming];way[traffic_calming];);out body geom;'
 const url=host+'?data='+encodeURIComponent(query)
 const result=await load(url,signal)
 if(!Array.isArray(result.elements)||result.remark)throw Error('Incomplete streets')
 const nodes=[],ways=[]
 for(const {type,id,tags,lon,lat,geometry} of result.elements){
  if(!tags)continue
  if(type==='node'&&valid([lon,lat]))nodes.push({id,tags,p:[lon,lat]})
  if(type==='way'&&geometry?.length>1){
   const points=geometry.map(p=>[p?.lon,p?.lat])
   if(points.every(valid))ways.push({id,tags,points})
  }
 }
 return centered({ways,nodes,date:result.osm3s?.timestamp_osm_base?.slice(0,10)||'',source:'OpenStreetMap · Overpass',url,bbox})
}
export async function getStreets(ll,signal){
 signal?.throwIfAborted()
 if(!valid(ll))throw Error('Invalid street position')
 const [x,y]=ll,lat=111320,lon=lat*Math.cos(y*Math.PI/180)
 const sheet=sheets.find(([,px,py,m])=>Math.abs(x-px)*lon<=m-65&&Math.abs(y-py)*lat<=m-65)
 if(sheet){
  const name=sheet[0]
  if(cache.has(name))return cache.get(name)
  const url=new URL('./streets-'+name+'.json?v=walk3',import.meta.url)
  return cacheResult(name,decodeStreets(await load(url,signal)))
 }
 for(const [key,data] of cache){
  if(typeof key!=='object')continue
  if(Math.abs(key[0]-x)*lon<160&&Math.abs(key[1]-y)*lat<160)return data
 }
 const bbox=[Math.max(-180,x-445/lon),y-445/lat,Math.min(180,x+445/lon),y+445/lat].map(q=>+q.toFixed(6))
 // A failed regional query leaves ordinary tile roads and stops in place.
 if(Date.now()<retryAfter)throw Error('Street source busy')
 const timer=AbortSignal.timeout(4800)
 try{
  const value=await query('https://overpass.private.coffee/api/interpreter',bbox,signal?AbortSignal.any([signal,timer]):timer)
  return cacheResult([x,y],value)
 }catch(e){
  signal?.throwIfAborted()
  retryAfter=Date.now()+30000
  throw e
 }
}
