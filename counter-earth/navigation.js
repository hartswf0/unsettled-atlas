// Route lengths, taps, car and boarding stay in the same geographic coordinates.
import {gap,turn,arc} from './course.js'
import {clamp,wrap,D} from './earth.js'
import {position,fresh} from './traffic.js?v=coast1'

export function orderPorts(ports,here){
 return ports.map(([name,x,y])=>({name,p:[x,y],d:gap([x,y],here)}))
  .filter(v=>Number.isFinite(v.d)&&Math.abs(v.p[1])<84).sort((a,b)=>a.d-b.d)
}
export function reports(rows){
 return rows.filter(o=>o.k===1&&fresh(o)).map(o=>({o,p:position(o)}))
}
export function docked(port,ships,radius=3500){
 let best=null,d=radius
 for(const v of ships){
  const distance=gap(port.p,v.p)
  if(distance<d){best=v;d=distance}
 }
 return best
}
export function withShips(ports,ships,max=3){
 const out=[]
 for(const port of ports){
  if(!ships.length||out.length>=max)break
  const v=docked(port,ships)
  if(v)out.push(port)
 }
 return out
}
export function course(p,q){
 return Math.atan2(wrap(q[0]-p[0])*Math.cos(p[1]*D),q[1]-p[1])
}
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[1])<85&&Math.abs(p[0])<=180
export function buildRoute(json,from,dest){
 const r=json.routes?.[0],pts=r?.geometry?.coordinates
 if(json.code!=='Ok'||!pts?.length||!pts.every(valid))throw Error('No road route')
 if(r.legs?.some(l=>l.steps?.some(s=>s.mode==='ferry')))throw Error('Route needs a ferry')
 if(gap(pts[0],from)>100000)throw Error('No road within 100 km')
 if(gap(pts.at(-1),dest.p)>5000)throw Error('No coastal access')
 const points=[pts[0]],dist=[0]
 for(const p of pts.slice(1)){
  const len=gap(points.at(-1),p)
  if(len<.08)continue
  points.push(p);dist.push(dist.at(-1)+len)
 }
 const meters=dist.at(-1)
 if(meters<1&&gap(from,dest.p)>5000)throw Error('No connected road')
 return {points,dist,meters,port:dest,start:points[0],end:points.at(-1),at:0,rate:1}
}
// Respect the shared OSRM demo service's one-request-per-second limit. No refresh polling.
let lastRequest=0
export async function requestRoute(p,port,ships,signal){
 const vessel=docked(port,ships.filter(v=>v.o.ms!=null&&v.o.ms<1))
 const end=vessel?.p||port.p
 const pair=q=>q.map(v=>v.toFixed(6)).join(',')
 const url='https://router.project-osrm.org/route/v1/driving/'+pair(p)+';'+pair(end)+'?overview=full&geometries=geojson&steps=true'
 while(Date.now()-lastRequest<1150){
  await new Promise(done=>setTimeout(done,1160+lastRequest-Date.now()))
  signal.throwIfAborted()
 }
 signal.throwIfAborted()
 lastRequest=Date.now()
 const res=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(16500)])})
 if(!res.ok&&res.status!==400)throw Error('Routing unavailable')
 return buildRoute(await res.json(),p,port)
}
export function segment(nav,m){
 let lo=0,hi=nav.dist.length-1
 while(hi>lo+1){
  const mid=(lo+hi)>>1
  if(nav.dist[mid]<=m)lo=mid
  else hi=mid
 }
 return lo
}
export function sample(nav,m){
 if(m<=0)return nav.start
 if(m>=nav.meters)return nav.end
 const i=segment(nav,m),d=nav.dist
 return arc(nav.points[i],nav.points[i+1],(m-d[i])/(d[i+1]-d[i]))
}
export function heading(n,m){
 return course(sample(n,m-2),sample(n,m+4))
}
export function guide(s,n,frame,go,dt){
 const left=n.meters-n.at
 const angle=Math.abs(turn(heading(n,n.at+12)-heading(n,n.at)))
 const speed=go?Math.min(16,Math.sqrt(13*left),17/(1+angle*1.5)):0
 const was=s.speed
 s.speed=Math.max(0,s.speed+clamp(speed-s.speed,-8*dt,4*dt))
 const distance=Math.min(left,dt*s.speed)
 n.at+=distance
 s.odo+=distance
 if(n.at>=n.meters){s.speed=0;n.arrived=true}
 const [x,z]=frame.local(sample(n,n.at))
 s.x=x;s.z=z
 const yaw=heading(n,n.at)
 s.steer=clamp(turn(yaw-s.yaw)*2.5,-.48,.48)
 s.yaw+=turn(yaw-s.yaw)*(1-Math.exp(-8*dt))
 s.accel=(s.speed-was)/dt;s.hit=''
}
// Paint the actual road leg into the current tangent frame. Rebuild on a
// district change, not for every odometer update. Use paired mitred edges.
export function ribbon(T,n,frame){
 const coords=[],colors=[]
 const line=[]
 const start=Math.max(0,n.at-800),end=Math.min(n.meters,n.at+1100)
 line.push(frame.local(sample(n,start)))
 for(let i=segment(n,start)+1;n.dist[i]<end;i++)line.push(frame.local(n.points[i]))
 line.push(frame.local(sample(n,end)))
 const edges=line.map(([x,z],i)=>{
  const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)]
  const yaw=Math.atan2(b[1]-a[1],b[0]-a[0])
  return (w,y)=>[x-w*Math.sin(yaw),y,z+w*Math.cos(yaw)]
 })
 for(const [l,r,y,color] of [[-2.65,2.65,1.518,0x494d53],[-2.46,-2.34,1.53,0xffedbd],[2.34,2.46,1.53,0xffedbd],[-.45,.45,1.54,0x71300e],[-.29,.29,1.55,0xffab4d]]){
  const c=new T.Color(color)
  for(let i=1;i<edges.length;i++){
   const a=edges[i-1],b=edges[i]
   coords.push(...a(l,y),...a(r,y),...b(l,y),...b(l,y),...a(r,y),...b(r,y))
   for(let j=0;j<6;j++)colors.push(c.r,c.g,c.b)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
}
