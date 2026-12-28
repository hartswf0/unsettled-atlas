// Local walking experiments, in metres. A path through rendered geometry
// does not establish public access, a safe crossing or current signal phases.
import {inside,nearest} from './district.js'
const limit=335, pad=.28, cache=new WeakMap()
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const index=(x,z)=>(x>>4)+(z>>4)*64
function bins(d,land){
 const old=cache.get(d)
 if(old&&old.land===land)return old
 const cells=new Map(),result={cells,land}
 function rect(x,z,u,v,margin,key,value){
  for(let i=Math.max(-21,Math.min(x,u)-margin>>4);i<=Math.min(20,Math.max(x,u)+margin>>4);i++)
   for(let j=Math.max(-21,Math.min(z,v)-margin>>4);j<=Math.min(20,Math.max(z,v)+margin>>4);j++){
    const id=i+j*64
    if(!cells.has(id))cells.set(id,{walls:[],wet:[],trees:[],roads:[],walks:[],stripes:[]})
    cells.get(id)[key].push(value)
   }
 }
 for(const p of d.lots||[])if((p.base||0)<2.5)rect(p.w,p.n,p.e,p.s,pad,'walls',p)
 for(const p of d.water||[])rect(p.w,p.n,p.e,p.s,0,'wet',p)
 for(const p of land?.obstacles||[])rect(p[0],p[1],p[0],p[1],p[2]+pad,'trees',p)
 for(const key of ['roads','walks'])for(const r of d[key]||[])
  rect(r.x,r.z,r.x+r.dx*r.len,r.z+r.dz*r.len,(r.width||2)*.6+2.5,key,r)
 for(const c of d.crossings||[])if(c.r&&c.tags?.crossing!=='no')
  rect(c.x,c.z,c.x,c.z,c.r.width/2+3,'stripes',c)
 cache.set(d,result)
 return result
}
function gap2(x,z,r){
 const dx=x-r.x,dz=z-r.z,a=Math.min(r.len,Math.max(0,dx*r.dx+dz*r.dz))
 return (dx-r.dx*a)**2+(dz-r.dz*a)**2
}
function walker(d,land,car,roadWeight=32){
 const {cells}=bins(d,land)
 const u=Math.sin(car.yaw),v=Math.cos(car.yaw)
 function hit(x,z){
  if(!(Math.abs(x)<=limit&&Math.abs(z)<=limit))return true
  const dx=x-car.x,dz=z-car.z
  if(Math.abs(dx*v+dz*u)<1.25&&Math.abs(dx*u-dz*v)<2.48)return true
  if((!d.lots||!d.water)&&d.blocked?.(x,z))return true
  const b=cells.get(index(x,z))
  if(!b)return false
  for(const [ox,oz,r] of b.trees)if((x-ox)**2+(z-oz)**2<(r+pad)**2)return true
  for(const p of b.walls)if(inside(x,z,p)||inside(x-pad,z,p)||inside(x+pad,z,p)||inside(x,z-pad,p)||inside(x,z+pad,p))return true
  for(const p of b.wet)if(inside(x,z,p)&&!b.roads.some(r=>r.bridge&&gap2(x,z,r)<(.6*r.width)**2))return true
  return false
 }
 function cost(x,z){
  if(hit(x,z))return Infinity
  const b=cells.get(index(x,z))
  if(!b)return 2.4
  let side=false,road=0
  for(const r of b.roads){
   const w=r.width*.5,l=gap2(x,z,r)
   if(l<w*w)road=Math.max(road,r.cls==='service'?5:r.cls==='motorway'?200:roadWeight)
   else if(l<(w+2)**2)side=true
  }
  if(road){
   for(const c of b.stripes){
    const dx=x-c.x,dz=z-c.z,r=c.r
    if(Math.abs(dx*r.dx+dz*r.dz)<1.45&&Math.abs(dx*r.dz-dz*r.dx)<r.width*.5+2)return 1.15
   }
   return road
  }
  for(const r of b.walks)if(gap2(x,z,r)<1.1)return 1
  return side?1.1:2.4
 }
 return {hit,cost}
}
export function blocked(d,land,car,x,z){return walker(d,land,car).hit(x,z)}
export function exitDoor(d,land,car){
 const {hit}=walker(d,land,car),u=Math.sin(car.yaw),v=Math.cos(car.yaw)
 const near=nearest(car.x,car.z,d.roads||[])
 const first=near&&(car.x-near.x)*v+(car.z-near.z)*u>0?1:-1
 for(const side of [first,-first])for(const f of [.45,-.55,1.25,-1.55]){
  const x=car.x+side*1.63*v+u*f,z=car.z+side*1.63*u-v*f
  if(!hit(x,z))return {x,z}
 }
 return null
}
// A bus terminal pin can be a building centroid. Approach the exterior
// facing the walker and retain the actual pin separately as evidence.
export function approachStop(d,land,car,from,to){
 if(!from||!to||!Number.isFinite(dist(from,to))||Math.max(Math.abs(to.x),Math.abs(to.z))>limit)return null
 const {hit}=walker(d,land,car)
 if(!hit(to.x,to.z))return {x:to.x,z:to.z}
 const a=Math.atan2(from.z-to.z,from.x-to.x),terminal=to.terminal||to.tags?.amenity==='bus_station'
 if(terminal){
  for(let n=1;n<=Math.min(dist(from,to)-.15,30);n+=.2){
   const x=to.x+n*Math.cos(a),z=to.z+n*Math.sin(a)
   if(!hit(x,z))return {x,z}
  }
 }
 for(let radius=.45;radius<=(terminal?24:3)&&radius<dist(from,to);radius+=.35)for(let i=0;i<16;i++){
  const x=to.x+radius*Math.cos(a+Math.PI*i/8),z=to.z+radius*Math.sin(a+Math.PI*i/8)
  if(!hit(x,z))return {x,z}
 }
 return null
}
// Bounded A* on a metre grid. Price sidewalks and mapped crossings
// separately. Every shortcut must be collision-free and retain the route's
// weighted cost, or smoothing could cut diagonally through a junction.
export function plan(d,land,car,from,to){
 const goal=approachStop(d,land,car,from,to)
 if(!goal)return []
 const span=dist(from,goal),step=span<70?.62:span<210?.88:1.15
 const nearby=(d.crossings||[]).some(c=>{
  // Only a crossing of a roadway encountered along this trip warrants
  // the heavy cost of walking elsewhere in the carriageway.
  const r=c.r
  if(!r||dist(from,c)+dist(c,goal)>span+135)return false
  const a=(from.z-c.z)*r.dx-(from.x-c.x)*r.dz
  const b=(goal.z-c.z)*r.dx-(goal.x-c.x)*r.dz
  return a*b<=0||Math.min(Math.abs(a),Math.abs(b))<r.width*.5
 })
 // Clip each proposed segment against the parked car in its own frame.
 // Sampling alone misses a corner when a diagonal only nicks the bumper.
 const sin=Math.sin(car.yaw),cos=Math.cos(car.yaw)
 function cutsCar(a,b){
  let lo=0,hi=1
  const x=a.x-car.x,z=a.z-car.z,dx=b.x-a.x,dz=b.z-a.z
  function clip(v,d,r){
   if(Math.abs(d)<1e-10)return Math.abs(v)<r
   const m=(-r-v)/d,n=(r-v)/d
   lo=Math.max(lo,Math.min(m,n));hi=Math.min(hi,Math.max(m,n))
   return lo<hi
  }
  return clip(x*cos+z*sin,dx*cos+dz*sin,1.25)&&clip(x*sin-z*cos,dx*sin-dz*cos,2.48)
 }
 const {cost,hit}=walker(d,land,car,nearby?32:4)
 if(hit(from.x,from.z))return []
 const margin=span<70?45:76
 const x0=Math.max(-limit,Math.min(from.x,goal.x)-margin),z0=Math.max(-limit,Math.min(from.z,goal.z)-margin)
 const width=1+Math.floor((Math.min(limit,Math.max(from.x,goal.x)+margin)-x0)/step)
 const size=width*(1+Math.floor((Math.min(limit,Math.max(from.z,goal.z)+margin)-z0)/step))
 const weight=new Float32Array(size),costs=new Float64Array(size).fill(Infinity),back=new Int32Array(size).fill(-1)
 const done=new Uint8Array(size),heap=[],priority=[]
 const point=i=>({x:x0+i%width*step,z:z0+Math.floor(i/width)*step})
 function trace(a,b,interval=.24){
  if(cutsCar(a,b))return Infinity
  const n=Math.ceil(dist(a,b)/interval)||1
  let sum=0
  for(let i=1;i<=n;i++){
   const c=cost(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n)
   if(c===Infinity)return c
   sum+=c
  }
  return sum*dist(a,b)/n
 }
 function snap(p){
  const i=Math.round((p.x-x0)/step)+Math.round((p.z-z0)/step)*width
  let best=Infinity,key=-1
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
   const j=i+a+b*width
   if(j<0||j>=size)continue
   const q=point(j),m=dist(q,p)
   if(m<best&&trace(p,q)<Infinity){key=j;best=m}
  }
  return key
 }
 // With no nearby crossing record, a short clear line is a modelled
 // walk only. Never detour hundreds of metres looking for missing tags.
 if(span<22&&!nearby
    &&trace(from,goal,.14)<span*45)return [{x:from.x,z:from.z},goal]
 const start=snap(from),end=snap(goal)
 if(start<0||end<0)return []
 function offer(i,score){
  let k=heap.length
  while(k){
   const parent=(k-1)>>1
   if(priority[parent]<=score)break
   heap[k]=heap[parent];priority[k]=priority[parent];k=parent
  }
  heap[k]=i;priority[k]=score
 }
 function take(){
  const first=heap[0],id=heap.pop(),score=priority.pop(),n=heap.length
  if(n){
   let k=0
   while(k*2+1<n){
    let j=k*2+1
    if(j+1<n&&priority[j+1]<priority[j])j++
    if(priority[j]>=score)break
    heap[k]=heap[j];priority[k]=priority[j];k=j
   }
   heap[k]=id;priority[k]=score
  }
  return first
 }
 offer(start,0);costs[start]=0
 const shifts=[1,-1,width,-width,width+1,width-1,1-width,-width-1]
 let budget=65000
 while(heap.length&&budget>0){
  const i=take()
  if(i===end)break
  if(done[i])continue
  done[i]=1;budget--
  const p=point(i)
  for(let k=0;k<8;k++){
   const j=i+shifts[k]
   if(j<0||j>=size||done[j]||Math.abs(i%width-j%width)>1)continue
   const q=point(j),c=weight[j]||(weight[j]=cost(q.x,q.z))
   const next=costs[i]+c*step*(k<4?1:Math.SQRT2)
   if(next>=costs[j]||cutsCar(p,q)||hit((p.x+q.x)/2,(p.z+q.z)/2))continue
   if(k>=4&&(hit(p.x*.75+q.x*.25,p.z*.75+q.z*.25)||hit(p.x*.25+q.x*.75,p.z*.25+q.z*.75)))continue
   back[j]=i;costs[j]=next
   offer(j,next+1.22*dist(q,goal))
  }
 }
 if(end!==start&&back[end]<0)return []
 const raw=[{x:goal.x,z:goal.z}]
 for(let i=end;i>=0;i=back[i])raw.push(point(i))
 raw.push({x:from.x,z:from.z});raw.reverse()
 const accumulated=[0],out=[raw[0]]
 for(let i=1;i<raw.length;i++)accumulated.push(accumulated.at(-1)+trace(raw[i-1],raw[i],.16))
 if(!Number.isFinite(accumulated.at(-1)))return []
 for(let i=0;i<raw.length-1;){
  let j=Math.min(i+25,raw.length-1)
  while(j>i+1&&trace(raw[i],raw[j],.16)>(accumulated[j]-accumulated[i])*1.055)j--
  if(dist(out.at(-1),raw[j])>.001)out.push(raw[j])
  i=j
 }
 return out
}
