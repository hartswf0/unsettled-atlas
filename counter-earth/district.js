import {tileStops} from './street-tiles.js'
// Mercator tile coordinates become a local metric plane, north along -Z.
import {D,wrap,mx,my,mercLon,ilat,clamp} from './earth.js'
const N=16384
const widths={motorway:12,trunk:12,primary:11,secondary:10,tertiary:9,minor:7,service:5,track:4}
export const span=404
export function frameAt(ll){
 const u=mx(ll[0])*N,v=my(ll[1])*N,size=40075016.686*Math.cos(ll[1]*D)/N
 return {u,v,size,ll,
  local:([lon,lat])=>[wrap(lon-ll[0])/360*N*size,(my(lat)*N-v)*size],
  geo:([x,z])=>[mercLon((u+x/size)/N),ilat((v+z/size)/N)]}
}
export function projectOn(x,z,r){
 const a=clamp(((x-r.x)*r.dx+(z-r.z)*r.dz),0,r.len)
 const px=r.x+a*r.dx,pz=r.z+a*r.dz
 return {x:px,z:pz,d:Math.hypot(px-x,pz-z),r,a}
}
export function nearest(x,z,segments){
 let best=null
 for(const r of segments){
  const p=projectOn(x,z,r)
  if(!best||p.d<best.d)best=p
 }
 return best
}
export function inside(x,z,lot){
 if(x<lot.w||x>lot.e||z<lot.n||z>lot.s)return false
 let yes=false
 for(let i=0,j=lot.ring.length-1;i<lot.ring.length;j=i++){
  const [a,b]=lot.ring[i],[c,d]=lot.ring[j]
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes
 }
 return yes
}
function shape(ring){
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
 return {ring,w:Math.min(...xs),e:Math.max(...xs),s:Math.max(...zs),n:Math.min(...zs)}
}
export function decode(frame,tiles){
 const lots=[],water=[],green=[],roads=[],names=[],walks=[],keys=new Set()
 const {u,v,size}=frame
 for(const {i,j,tile} of tiles){
  for(const name of ['transportation','transportation_name','building','water','landcover','park']){
   const layer=tile.layers[name]
   if(!layer)continue
   for(let k=0;k<layer.length;k++){
    const f=layer.feature(k),m=f.properties,cls=m.class,isName=name==='transportation_name'
    if(m.brunnel==='tunnel'||m.indoor||m.hide_3d)continue
    if(f.type===2&&!widths[cls]&&cls!=='path')continue
    if(f.type===1||isName&&!m.name)continue
    if(name==='landcover'&&!['wood','grass','farmland','wetland','scrub'].includes(cls))continue
    for(const raw of f.loadGeometry()){
     if(raw.length<2)continue
     const seed=((i*f.extent+raw[0].x)*17713^(j*f.extent+raw[0].y)*4931)|0
     const points=raw.map(({x,y})=>[(i-u+x/f.extent)*size,(j-v+y/f.extent)*size])
     if(f.type===2){
      for(let q=1;q<points.length;q++){
       const [x,z]=points[q-1],[tx,tz]=points[q],len=Math.hypot(tx-x,tz-z)
       if(len<.2)continue
       const r={seed:seed+q*9311,x,z,len,dx:(tx-x)/len,dz:(tz-z)/len,cls,width:widths[cls]||1.9,name:m.name,one:m.oneway||0,bridge:m.brunnel==='bridge'}
       if(projectOn(0,0,r).d>span+20)continue
       const key=[name,Math.round(5*x),Math.round(5*z),Math.round(5*tx),Math.round(5*tz)].join('/')
       if(keys.has(key))continue
       keys.add(key)
       if(isName)names.push(r);else if(cls==='path')walks.push(r);else roads.push(r)
      }
     }else if(f.type===3&&points.length>=4){
      points.pop()
      const l=shape(points)
      if(l.e< -span||l.w>span||l.s< -span||l.n>span)continue
      // Exterior rings wind clockwise in screen coordinates.
      let area=0
      points.forEach(([x,z],a)=>{const b=points[(a+1)%points.length];area+=x*b[1]-z*b[0]})
      if(area<7)continue
      const key=[name,Math.round(l.w*4),Math.round(l.n*4),Math.round(l.e*4),Math.round(l.s*4)].join('/')
      if(keys.has(key))continue
      keys.add(key)
      if(name==='building'){
       const base=Math.max(0,m.render_min_height||0)
       const height=Math.max(base+2,m.render_height||7)
       lots.push({...l,height,base,seed})
      }else if(name==='water')water.push(l)
      else green.push(l)
     }
    }
   }
  }
 }
 return districtGeometry(frame,lots,roads,names,water,green,walks,tileStops(frame,tiles))
}
// Bundled visits use the same metre frame and collision code as streamed
// districts. Do not use a local ring at any other origin.
export function restoreContext(frame,context){
 if(!context||context.center.some((x,i)=>x!==frame.ll[i]))throw Error('Incorrect visit origin')
 const polygons=rows=>rows.map(([seed,base,height,...coords])=>{
  const ring=[]
  for(let i=0;i<coords.length;i+=2)ring.push([coords[i]/100,coords[i+1]/100])
  return {...shape(ring),base,seed,height}
 })
 const [roads,walks]=context.edges.map(rows=>rows.map(([seed,cls,width,one,bridge,x,z,dx,dz,len])=>
  ({seed,cls,width,one,bridge,x,z,dx,dz,len})))
 return districtGeometry(frame,polygons(context.lots),roads,[],polygons(context.water),polygons(context.green),walks,[])
}
function districtGeometry(frame,lots,roads,names,water,green,walks,stops){
 const solid=lots.filter(l=>l.base<2.5)
 return {frame,lots,roads,names,water,green,walks,
  tileStops:stops,
  blocked(x,z){return solid.some(l=>inside(x,z,l))||water.some(l=>inside(x,z,l))&&!roads.some(r=>r.bridge&&projectOn(x,z,r).d<r.width*.6)}}
}
// Carry the metric car pose and the travelled path across a local origin
// change. The car's yaw, odometer, controls and route stay continuous.
export function transfer(before,after,s,trace){
 const project=p=>after.local(before.geo(p))
 const [x,z]=project([s.x,s.z])
 return {x,z,trace:trace.map(project)}
}
export function startPose(d){
 const options=d.roads.map(r=>projectOn(0,0,r))
 const cost=p=>p.d+(p.r.cls==='service'?18:p.r.cls==='motorway'?90:0)+Math.max(0,25-p.r.len)
 options.sort((a,b)=>cost(a)-cost(b))
 for(const {x,z,r,d:gap,a} of options){
  if(gap>210)continue
  const sign=r.one===-1?-1:r.one?1:a>r.len-a?1:-1
  const dx=sign*r.dx,dz=sign*r.dz
  const available=sign===1?a:r.len-a
  for(const offset of [Math.min(30,Math.max(0,available-3)),0]){
   const px=x-dx*offset,pz=z-dz*offset
   if([-2,0,2,4].some(q=>d.blocked(px+dx*q,pz+dz*q)))continue
   return {x:px,z:pz,yaw:Math.atan2(dx,-dz),speed:0,steer:0,odo:0,accel:0}
  }
 }
 return null
}
const planet='https://tiles.openfreemap.org/planet'
let template
const recent=new Map()
async function request(url,signal){
 const r=await fetch(url,{signal,referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error('Map tiles unavailable')
 return r
}
export async function district(ll,signal){
 const [{VectorTile},{default:Pbf}]=await Promise.all([
  import('https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.4/+esm'),
  import('https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm')
 ])
 if(!template){
  const meta=await (await request(planet,signal)).json()
  const tpl=meta.tiles[0]
  if(new URL(tpl).origin!=='https://tiles.openfreemap.org')throw Error('Unknown tile provider')
  template=tpl
 }
 const frame=frameAt(ll),{u,v,size}=frame,jobs=[]
 const dist=(span+3)/size
 for(let i=Math.floor(u-dist);i<=Math.floor(u+dist);i++)for(let j=Math.floor(v-dist);j<=Math.floor(v+dist);j++){
  const url=template.replace('{z}','14').replace('{x}',(i+N)%N).replace('{y}',j)
  if(recent.has(url))jobs.push({i,j,tile:recent.get(url)})
  else jobs.push(request(url,signal).then(r=>r.arrayBuffer()).then(b=>{
   const tile=new VectorTile(new Pbf(b))
   recent.set(url,tile)
   if(recent.size>8)recent.delete(recent.keys().next().value)
   return {i,j,tile}
  }))
 }
 return decode(frame,await Promise.all(jobs))
}
