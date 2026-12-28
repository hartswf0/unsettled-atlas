// OSM way order is significant. Local x is east, z is south, the right
// normal is (-dz,dx). Unknown counts stay unknown, including on fallback tiles.
import {span,projectOn} from './district.js'
// Broad-phase segment lookup shared by parsing and street instancing.
// Only distances within radius matter, unlike the car's global nearest road.
export function nearIndex(segments,radius){
 const bins=new Map()
 for(const r of segments){
  const x=r.x+r.dx*r.len,z=r.z+r.dz*r.len
  for(let a=Math.floor((Math.min(x,r.x)-radius)/32);a<=Math.floor((Math.max(x,r.x)+radius)/32);a++)
   for(let b=Math.floor((Math.min(z,r.z)-radius)/32);b<=Math.floor((Math.max(z,r.z)+radius)/32);b++){
    const key=a+128*b
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(r)
   }
 }
 return (x,z)=>{
  let dist=radius*radius,closest
  for(const r of bins.get(Math.floor(x/32)+128*Math.floor(z/32))||[]){
   const u=x-r.x,v=z-r.z,t=Math.max(0,Math.min(r.len,u*r.dx+v*r.dz))
   const q=(u-t*r.dx)**2+(v-t*r.dz)**2
   if(q<dist){closest=r;dist=q}
  }
  return closest?projectOn(x,z,closest):null
 }
}
const classWidth={motorway:12,trunk:12,primary:11,secondary:10,tertiary:9,minor:7,service:5,track:4}
const classes={residential:'minor',living_street:'minor',road:'minor',unclassified:'minor',busway:'minor',bus_guideway:'service'}
const num=v=>/^\d+$/.test(v)&&+v<=24?+v:null
const split=s=>s==null?[]:String(s).split('|').map(x=>x.trim())
export function metres(value){
 const s=String(value??'').trim().toLowerCase()
 const m=/^(\d+(?:[.,]\d+)?)\s*(m|meters?|metres?|ft|feet|'|cm)?\s*(?:(\d+(?:\.\d+)?)")?$/.exec(s)
 if(!m)return null
 const n=Number(m[1].replace(',','.'))
 const k=m[2]==='cm'?.01:['ft','feet',"'"].includes(m[2])?.3048:1
 const width=n*k+(+m[3]||0)*.0254
 return width>=.25&&width<=75?width:null
}
const affirmative=s=>/^(yes|true|1)$/.test(s)
export function section(tags,cls='minor'){
 const t=tags
 const one=t.oneway==='-1'?-1:affirmative(t.oneway)||t.oneway==null&&(t.junction==='roundabout'||t.highway==='motorway')?1:0
 const f=num(t['lanes:forward']),b=num(t['lanes:backward']),c=num(t['lanes:both_ways'])||0
 const lanes=num(t.lanes)||(one===1?f:one===-1?b:f!=null&&b!=null?f+b+c:null)||null
 const mapped=metres(t['width:carriageway'])||metres(t.width)
 const layout=[]
 const med=one?null:metres(t['median:width']||t['divider:width'])
 const median=med||(!one&&(affirmative(t.median)||['median','raised','grass'].includes(t.divider))?1.8:0)
 // Directional tags list lanes in the driver's order, so reverse the
 // backward group for a view following the OSM way. Never invent turn rules.
 const lht=t.driving_side==='left'
 const count=lanes||0
 let back=one===-1?count:one?0:b??(f==null?Math.floor((count-c)/2):count-c-f)
 let forward=one===1?count:one?0:f??count-c-back
 const uncertain=!one&&f==null&&b==null
 if(uncertain&&(count-c)%2===1)forward--
 if(lanes&&back>=0&&forward>=0&&back+forward<=count){
  function group(n,dir,key){
   const value=k=>split(t[k+':lanes:'+key]??(one?t[k+':lanes']:null))
   const turns=value('turn'),ww=value('width')
   const arr=[]
   for(let i=0;i<n;i++){
    const measured=ww.length===n?metres(ww[i]):null
    arr.push({dir,turn:turns.length===n?turns[i]:'',width:measured,measured:!!measured})
   }
   return dir<0?arr.reverse():arr
  }
  const left=group(back,-1,'backward'),right=group(forward,1,'forward')
  layout.push(...(lht?right:left),...group(count-back-forward,0,'both_ways'),...(lht?left:right))
 }
 // Accept a whole-way width array only when its arity is unambiguous.
 // Retain directional measurements in preference to any whole-way value.
 const whole=split(t['width:lanes'])
 if(!one&&whole.length===layout.length)layout.forEach((l,i)=>{
  if(!l.measured){l.width=metres(whole[i]);l.measured=!!l.width}
 })
 const laneWidth=cls==='motorway'||cls==='trunk'?3.55:cls==='service'?2.8:3.2
 const known=layout.reduce((n,q)=>n+(q.width||0),0),missing=layout.filter(q=>!q.measured).length
 const width=mapped||(layout.length?known+missing*laneWidth+median:classWidth[cls]||7)
 const widthSource=mapped?'mapped':layout.length&&!missing&&(!median||med)?'lanes':'estimated'
 const remainder=missing?(width-known-median)/missing:0
 if(layout.length&&(missing&&remainder<1||known+median>width+.01))layout.length=0
 let offset=-width/2+(!missing?Math.max(0,(width-known-median)*.5):0)
 let medianOffset=0
 for(let i=0;i<layout.length;i++){
  const a=layout[i]
  if(median&&i===(lht?forward:back)){medianOffset=offset+median/2;offset+=median}
  a.width??=remainder
  a.offset=offset+a.width/2
  offset+=a.width
 }
 return {one,width,widthSource,lanes,layout,median,medianOffset,medianSource:med?'mapped':median?'estimated':null,directionEstimated:uncertain}
}
function segments(d,way,values,out){
 const pts=way.points.map(p=>d.frame.local(p))
 for(let i=1;i<pts.length;i++){
  let [x,z]=pts[i-1], [a,b]=pts[i]
  const len=Math.hypot(a-x,b-z)
  if(!(len>.15))continue
  const dx=(a-x)/len,dz=(b-z)/len
  // Bound long, unbroken OSM ways before generating any paint or furniture.
  const center=-x*dx-z*dz,u=Math.max(0,center-span-24),v=Math.min(len,center+span+24)
  if(v-u<.15)continue
  x+=dx*u;z+=dz*u
  const r={...values,x,z,len:v-u,dx,dz,seed:(way.id+i*9311)|0}
  if(projectOn(0,0,r).d<=span+20)out.push(r)
 }
}
function coverage(d,bbox){
 if(!bbox)return ()=>[]
 const [w,s,e,n]=bbox,[x0,z0]=d.frame.local([w,n]),[x1,z1]=d.frame.local([e,s])
 return r=>{
  let lo=0,hi=r.len
  for(const [p,v,min,max] of [[r.x,r.dx,x0,x1],[r.z,r.dz,z0,z1]]){
   if(Math.abs(v)<1e-8){if(p<min||p>max)return [r];continue}
   const a=(min-p)/v,b=(max-p)/v
   lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
  }
  if(hi<=lo)return [r]
  const out=[]
  if(lo>.1)out.push({...r,len:lo})
  if(hi<r.len-.1)out.push({...r,x:r.x+r.dx*hi,z:r.z+r.dz*hi,len:r.len-hi})
  return out
 }
}
export function applyStreets(d,data){
 const roads=[],paths=[],areas=[],barriers=[],crossings=[],signals=[],stops=[],islands=[],signs=[]
 Object.assign(d,{crossings,signals,stops,islands,signs,areas,barriers,streetData:data?{date:data.date,source:data.source}:null})
 const local=p=>d.frame.local(p)
 function addStop(id,tags,p,kind){
  const [x,z]=local(p)
  if(Math.hypot(x,z)>span-12||stops.some(s=>Math.hypot(x-s.x,z-s.z)<6))return
  const terminal=tags.amenity==='bus_station'
  stops.push({x,z,id,tags,kind,terminal,name:tags.name||tags.ref||(terminal?'Bus terminal':'Bus stop')})
 }
 if(!data)for(const stop of d.tileStops||[])addStop(stop.id,stop.tags,stop.p,'tile')
 function isStop(t){return t.amenity==='bus_station'||t.highway==='bus_stop'||(t.public_transport==='platform'||t.highway==='platform'||t.public_transport==='stop_position')&&(t.bus==='yes'||t.highway==='platform')&&t.train!=='yes'&&t.tram!=='yes'}
 for(const way of data?.ways||[]){
  const {id,tags:t,points}=way
  if(!points?.length||!t||t.tunnel==='yes'||t.indoor==='yes'||t.location==='underground')continue
  const h=t.highway
  if(isStop(t)){
   if(!data.nodes?.some(n=>n.osmType==='way'&&n.id===id))addStop(id,t,points[Math.floor(points.length/2)],'way')
   continue
  }
  if(['traffic_island','median','refuge_island'].includes(t['area:highway'])||t.traffic_calming==='island'&&t.area==='yes'){
   if(points.length>=3)areas.push({id,ring:points.map(local),tags:t})
   continue
  }
  if(['median','jersey_barrier','guard_rail'].includes(t.barrier)){
   segments(d,way,{id,tags:t,width:metres(t.width)||.35},barriers)
  }
  if(t.area==='yes'||!h)continue
  const base=h.replace(/_link$/,''),cls=classes[base]||base
  const attrs={id,tags:t,name:t.name||t.ref,cls,bridge:t.bridge!=null&&t.bridge!=='no'}
  if(Object.hasOwn(classWidth,cls)){
   segments(d,way,{...attrs,...section(t,cls)},roads)
  }else if(['footway','path','pedestrian','steps','cycleway'].includes(h)){
   segments(d,way,{...attrs,width:metres(t.width)||1.6},paths)
  }
 }
 const outside=coverage(d,data?.bbox)
 // district.blocked captures the original array. Keep its identity intact.
 if(roads.length){
  const extra=d.roads.flatMap(outside)
  d.roads.length=0;d.roads.push(...roads,...extra)
  d.names=[...roads.filter(r=>r.name),...d.names.flatMap(outside)]
 }
 for(const r of d.roads)if(!r.layout)Object.assign(r,{layout:[],lanes:null,widthSource:'estimated',median:0,medianSource:null})
 if(paths.length)d.walks=[...paths,...d.walks.flatMap(outside)]
 const nearRoad=nearIndex(d.roads,44)
 const crossed=paths.filter(p=>p.tags.footway==='crossing'||p.tags.cycleway==='crossing')
 const nearPath=nearIndex(crossed,1)
 function cross(o,r){
  if(!r||o.tags.crossing==='no'||crossings.some(q=>Math.hypot(q.x-o.x,q.z-o.z)<1.4))return
  const t=o.tags,marks=t['crossing:markings']
  const marked=marks==='no'||t.crossing==='unmarked'?false:marks?true:['zebra','marked','pelican','toucan'].includes(t.crossing)
  const island=affirmative(t['crossing:island'])||t.crossing==='island'
  const controlled=affirmative(t['crossing:signals'])||t.crossing==='traffic_signals'
  crossings.push({...o,r,marked,island,signals:controlled})
 }
 for(const {id,tags:t,p,osmType} of data?.nodes||[]){
  if(!t||!p)continue
  const [x,z]=local(p)
  if(Math.hypot(x,z)>span)continue
  const o={id,tags:t,x,z,kind:'node'}
  if(isStop(t)){addStop(id,t,p,osmType||'node');continue}
  if(!['stop','traffic_signals','crossing','traffic_island'].includes(t.highway)&&t.traffic_calming!=='island')continue
  const near=nearRoad(x,z)
  if(!near||near.d>near.r.width/2+4)continue
  const r=near.r
  if(t.highway==='crossing'||t.highway==='traffic_signals'&&t.crossing){
   const path=nearPath(x,z)
   if(path&&path.d<.6)o.tags={...path.r.tags,...t}
   cross(o,r)
  }
  if(t.highway==='traffic_signals')signals.push({...o,r})
  if(t.highway==='stop')signs.push({...o,r})
  if(t.traffic_calming==='island'||t.highway==='traffic_island')islands.push({...o,r})
 }
 for(const a of crossed)for(const b of roads){
  const det=a.dx*b.dz-a.dz*b.dx
  if(Math.abs(det)<.42||a.bridge!==b.bridge)continue
  const x=b.x-a.x,z=b.z-a.z,u=(x*b.dz-z*b.dx)/det,v=(x*a.dz-z*a.dx)/det
  if(u<-.1||u>a.len+.1||v<-.1||v>b.len+.1)continue
  cross({x:a.x+u*a.dx,z:a.z+u*a.dz,id:a.id,tags:a.tags,kind:'way'},b)
 }
 // A vehicle stopping point can lie on the road centre line. Walk to
 // the same modeled curb-side sign that avenue draws, keeping the OSM id.
 for(const o of stops)if(o.tags.public_transport==='stop_position'){
  const q=nearRoad(o.x,o.z)
  if(!q||q.d>=2)continue
  const offset=(q.r.one===-1?-1:1)*(q.r.width/2+.6)
  o.pin=[o.x,o.z];o.x=q.x-q.r.dz*offset;o.z=q.z+q.r.dx*offset
 }
 return d
}
