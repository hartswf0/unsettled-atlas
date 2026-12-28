// Local roads and buildings in metres, x east and -z north. The caller
// mounts root at the surface normal of d.frame.ll, not the requested fix.
// Surface data is prepared before the flight camera starts its descent.
import {restoreContext,district,decode,span,startPose,transfer,frameAt,inside,projectOn} from './district.js?v=walk3'
import {findRoads} from './roadfinder.js'
import {avenue} from './avenue.js?v=walk1'
import {applyStreets} from './lanes.js'
import {getStreets} from './street-source.js?v=walk3'
import {parkTrial} from './streets-walk.js'
import {blocks} from './blocks.js'
import {contact} from './motion.js'
import {D,wrap} from './earth.js'

const edge=80
function fade(canvas){
 const ctx=canvas.getContext('2d')
 ctx.save()
 const k=canvas.width/(2*span)
 ctx.setTransform(k,0,0,k,canvas.width/2,canvas.height/2)
 ctx.globalCompositeOperation='destination-out'
 for(let i=0;i<4;i++){
  const g=ctx.createLinearGradient(span-edge,0,span,0)
  g.addColorStop(0,'rgba(0,0,0,0)')
  g.addColorStop(1,'#000')
  ctx.fillStyle=g;ctx.fillRect(span-edge,-span,edge,span*2)
  ctx.rotate(Math.PI/2)
 }
 ctx.restore()
}
function soften(T,group,d,land){
 const ground=group.children.find(m=>m.material?.map?.image===land.map)
 const lines=group.children.find(m=>m.material?.vertexColors&&!m.isInstancedMesh)
 // Marine and inland waterways sit below the road. Keep a solid causeway
 // under mapped crossings even when oversimplified shorelines overlap.
 if(d.water.length){
  const mask=document.createElement('canvas')
  mask.width=mask.height=1024
  const c=mask.getContext('2d'),k=mask.width/(2*span)
  c.setTransform(k,0,0,k,512,512)
  c.fillStyle='white'
  for(const {ring} of d.water){
   c.beginPath()
   for(const [x,z] of ring)c.lineTo(x,z)
   c.closePath();c.fill()
  }
  c.globalCompositeOperation='destination-out';c.lineCap='round'
  for(const {x,z,dx,dz,len,width} of d.roads){
   c.lineWidth=width+2
   c.beginPath();c.moveTo(x,z);c.lineTo(x+dx*len,z+dz*len);c.stroke()
  }
  const m=land.map.getContext('2d')
  m.save();m.resetTransform();m.globalCompositeOperation='destination-out'
  m.drawImage(mask,0,0,land.map.width,land.map.height);m.restore()
  fade(mask)
  const water=new T.Mesh(ground.geometry,new T.MeshPhongMaterial({
   map:new T.CanvasTexture(mask),color:0x327e91,specular:0x82c8cd,
   shininess:30,transparent:true,alphaTest:.008
  }))
  water.rotation.x=-Math.PI/2;water.position.y=-1.3
  water.renderOrder=-4;group.add(water)
 }
 fade(land.map)
 ground.material.transparent=true
 ground.material.alphaTest=.008
 // Some segments extend hundreds of metres past the tile. Feather
 // individual lines on the same footprint as the ground, not past it.
 const p=lines.geometry.attributes.position,col=lines.geometry.attributes.color
 const rgba=new Float32Array(p.count*4)
 const factor=v=>Math.max(0,Math.min(1,(span-Math.abs(v))/edge))
 for(let i=0;i<p.count;i++){
  rgba[4*i]=col.getX(i);rgba[4*i+1]=col.getY(i);rgba[4*i+2]=col.getZ(i)
  rgba[4*i+3]=factor(p.getX(i))*factor(p.getZ(i))
 }
 lines.geometry.setAttribute('color',new T.BufferAttribute(rgba,4))
 lines.material.transparent=true;lines.material.alphaTest=.01
 ground.renderOrder=-3;lines.renderOrder=-2
}
function release(group){
 const resources=new Set()
 group.traverse(m=>{
  if(m.isInstancedMesh)resources.add(m)
  if(m.geometry)resources.add(m.geometry)
  if(m.material){
   resources.add(m.material)
   if(m.material.map)resources.add(m.material.map)
  }
 })
 for(const r of resources)r.dispose()
 group.removeFromParent()
}
function patch(T,d){
 const group=new T.Group()
 group.position.y=1.5
 try{
  const land=avenue(T,d,group)
  soften(T,group,d,land)
  const lots=d.lots.filter(l=>Math.hypot(Math.max(0,l.w,-l.e),Math.max(0,l.n,-l.s))<370)
  if(lots.length)group.add(blocks(T,lots))
  return {group,land}
 }catch(error){release(group);throw error}
}
// Building the facade atlas and street mesh can otherwise stall the moving
// camera. Transfer packed geometry and raster buffers from an isolated
// worker. A single-thread fallback supports older browsers.
function pack(T,d){
 const {land,group}=patch(T,d)
 const meshes=[],textures=[],buffers=new Set(),maps=new Map()
 function array(a){buffers.add(a.buffer);return a}
 function mapId(m){
  if(!m)return -1
  if(!maps.has(m)){
   const {width:w,height:h}=m.image
   const pixels=m.isDataTexture?m.image.data:new Uint8Array(m.image.getContext('2d').getImageData(0,0,w,h).data)
   maps.set(m,textures.length)
   textures.push({w,h,pixels:array(pixels),flip:m.flipY,space:m.colorSpace,repeat:m.wrapS})
  }
  return maps.get(m)
 }
 group.traverse(m=>{
  if(!m.isMesh)return
  const g=m.geometry,attributes={}
  for(const [k,a] of Object.entries(g.attributes))attributes[k]=[array(a.array),a.itemSize]
  const a=m.material
  const params={color:a.color.getHex(),vertexColors:a.vertexColors,transparent:a.transparent,
   alphaTest:a.alphaTest,polygonOffset:a.polygonOffset,polygonOffsetFactor:a.polygonOffsetFactor,
   polygonOffsetUnits:a.polygonOffsetUnits}
  if(a.isMeshPhongMaterial)Object.assign(params,{specular:a.specular.getHex(),shininess:a.shininess})
  meshes.push({attributes,params,map:mapId(a.map),index:g.index&&array(g.index.array),
   position:m.position.toArray(),rotation:m.quaternion.toArray(),order:m.renderOrder,
   cast:m.castShadow,receive:m.receiveShadow,matrices:m.instanceMatrix&&array(m.instanceMatrix.array),
   tints:m.instanceColor&&array(m.instanceColor.array)})
 })
 delete land.map
 return [{meshes,textures,land},[...buffers]]
}
function unpack(T,{meshes,textures,land}){
 const group=new T.Group()
 group.position.y=1.5
 const maps=textures.map(t=>{
  const m=new T.DataTexture(t.pixels,t.w,t.h)
  m.flipY=t.flip;m.wrapS=t.repeat;m.colorSpace=t.space
  m.generateMipmaps=true;m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter
  m.anisotropy=4;m.needsUpdate=true
  return m
 })
 for(const o of meshes){
  const g=new T.BufferGeometry()
  for(const [k,[a,n]] of Object.entries(o.attributes))g.setAttribute(k,new T.BufferAttribute(a,n))
  if(o.index)g.setIndex(new T.BufferAttribute(o.index,1))
  if(o.map>=0)o.params.map=maps[o.map]
  const mat=o.params.specular!=null?new T.MeshPhongMaterial(o.params):new T.MeshLambertMaterial(o.params)
  const m=o.matrices?new T.InstancedMesh(g,mat,o.matrices.length/16):new T.Mesh(g,mat)
  if(o.matrices)m.instanceMatrix.array.set(o.matrices)
  if(o.tints)m.instanceColor=new T.InstancedBufferAttribute(o.tints,3)
  m.position.fromArray(o.position);m.quaternion.fromArray(o.rotation);m.renderOrder=o.order
  m.castShadow=o.cast;m.receiveShadow=o.receive;group.add(m)
 }
 return {land,group}
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=async({data:d})=>{
  try{
   const T=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js')
   self.document={createElement:()=>new OffscreenCanvas(1,1)}
   d.frame=frameAt(d.frame)
   const solid=d.lots.filter(l=>l.base<2.5)
   d.blocked=(x,z)=>solid.some(l=>inside(x,z,l))||d.water.some(l=>inside(x,z,l))&&!d.roads.some(r=>r.bridge&&projectOn(x,z,r).d<r.width*.6)
   self.postMessage(...pack(T,d))
  }catch{self.postMessage(null)}
 }
}
async function assemble(T,d,signal){
 if(typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
  let worker,stop,deadline
  try{
   const data=await new Promise((resolve,reject)=>{
    worker=new Worker(new URL(import.meta.url),{type:'module'})
    deadline=setTimeout(()=>resolve(null),9000)
    worker.onerror=reject;worker.onmessage=e=>resolve(e.data)
    stop=()=>reject(signal.reason)
    signal.addEventListener('abort',stop,{once:true})
    worker.postMessage({...d,blocked:null,frame:d.frame.ll})
   })
   if(data)return unpack(T,data)
  }catch{signal.throwIfAborted()}
  finally{
   clearTimeout(deadline)
   if(stop)signal.removeEventListener('abort',stop)
   worker?.terminate()
  }
 }
 return patch(T,d)
}
function distance(a,b){
 const h=Math.sin((a[1]-b[1])*D/2)**2+Math.cos(a[1]*D)*Math.cos(b[1]*D)*Math.sin(wrap(a[0]-b[0])*D/2)**2
 return 12756274*Math.asin(Math.min(1,Math.sqrt(h)))
}
// Request raw street attributes only at street scale. Keep tiles if the
// secondary source fails. Bundled OSM ways can also stand in for lost tiles.
export async function streets(ll,signal,detail=true){
 const [d,data]=await Promise.all([
  district(ll,signal).catch(()=>decode(frameAt(ll),[])),
  detail?getStreets(ll,AbortSignal.any([signal,AbortSignal.timeout(7200)])).catch(()=>null):null
 ])
 signal.throwIfAborted()
 return applyStreets(d,data)
}
async function landing(ll,signal,trial){
 const load=p=>streets(p,signal)
 let d
 if(trial){
  const data=await getStreets(ll,signal).catch(()=>null)
  signal.throwIfAborted()
  if(data?.context)d=applyStreets(restoreContext(frameAt(ll),data.context),data)
 }
 d??=await load(ll)
 let spawn=trial&&parkTrial(d,trial)||startPose(d)
 if(!spawn){
  const candidates=await findRoads(ll,signal)
  for(const option of candidates){
   d=await load(option.p)
   spawn=startPose(d)
   if(spawn)break
  }
 }
 if(!spawn)throw Error('No mapped landing found within 100 km')
 return {d,spawn}
}
// Hold the returned handle. Call extend(s) every driving frame with the
// live vehicle state; on a frame change read d.frame.ll and land again.
// signal cancels preparation. Call dispose() when discarding a loaded car.
export async function roads(T,ll,signal,nav,trial){
 if(!ll.every(Number.isFinite)||Math.abs(ll[1])>84)throw Error('Outside street coverage')
 const owner=new AbortController()
 const life=owner.signal,load=signal??life
 load.throwIfAborted()
 // OSRM's snapped first vertex is itself on the routable road graph.
 // Keep it if detail tiles fail, with the true line over imagery.
 const {d,spawn}=nav?{
  d:await streets(nav.start,AbortSignal.any([load,AbortSignal.timeout(8200)])).catch(()=>decode(frameAt(nav.start),[])),
  spawn:{x:0,z:0,yaw:0}
 }:await landing(ll,load,trial)
 load.throwIfAborted()
 const root=new T.Group()
 const blank=()=>({group:new T.Group(),land:{obstacles:[]}})
 let current=d.roads.length?await assemble(T,d,load):blank(),busy=false,retryAt=0,incoming=null
 if(load.aborted){release(current.group);load.throwIfAborted()}
 let harbor=null,preparing
 const api={root,d,land:current.land,spawn,update(){},extend,dispose,prepareHarbor,
  distanceM:distance(ll,d.frame.geo([spawn.x,spawn.z]))}
 root.add(current.group)
 function dispose(){
  if(life.aborted)return
  owner.abort();release(current.group)
  if(harbor)release(harbor.group)
  if(incoming)release(incoming.group)
  release(root)
 }
 // Keep at most one additional destination ready. Accelerated travel can
 // cross a whole city faster than the network can supply street details.
 async function prepareHarbor(point){
  preparing?.abort()
  if(harbor){release(harbor.group);harbor=null}
  if(distance(point,api.d.frame.ll)<150&&api.d.roads.length)return
  preparing=new AbortController()
  const signal=AbortSignal.any([life,preparing.signal,AbortSignal.timeout(22000)])
  try{
   const next=await streets(point,signal)
   if(!next.roads.length||signal.aborted)return
   const candidate=await assemble(T,next,signal)
   if(signal.aborted){release(candidate.group);return}
   harbor={...candidate,d:next}
  }catch{/* normal street streaming retries on arrival */}
 }
 function extend(s,guided=false,fast=false){
  if(harbor&&guided&&distance(api.d.frame.geo([s.x,s.z]),harbor.d.frame.ll)<150){
   if(incoming)release(incoming.group)
   incoming=harbor;harbor=null
  }
  if(incoming&&!life.aborted)commit(s,guided)
  // Guided travel can outpace the tile requests. Rebase continuously and
  // preserve the physical line in a lightweight frame over the imagery.
  if(guided&&Math.max(Math.abs(s.x),Math.abs(s.z))>370){
   const ll=api.d.frame.geo([s.x,s.z])
   release(current.group);current=blank()
   api.land=current.land;api.d=decode(frameAt(ll),[])
   s.x=s.z=0
  }
  if(fast)return
  if(busy||life.aborted||api.d.roads.length&&Math.max(Math.abs(s.x),Math.abs(s.z))<175||performance.now()<retryAt)return
  busy=true
  swap(s).catch(()=>{retryAt=performance.now()+8000}).finally(()=>{busy=false})
 }
 async function swap(s){
  const frame=api.d.frame
  const next=await streets(frame.geo([s.x,s.z]),AbortSignal.any([life,AbortSignal.timeout(15000)]))
  if(life.aborted||api.d.frame!==frame)return
  if(!next.roads.length)throw Error('No road data')
  const candidate=await assemble(T,next,life)
  if(life.aborted||api.d.frame!==frame){release(candidate.group);return}
  incoming={...candidate,d:next}
 }
 function commit(s,guided){
  const next=incoming.d
  const pose=transfer(api.d.frame,next.frame,s,[])
  if(Math.hypot(pose.x,pose.z)>235||!guided&&contact(pose.x,pose.z,s.yaw,next,incoming.land.obstacles)){
   release(incoming.group);incoming=null;retryAt=performance.now()+3000
   return
  }
  // Commit the ground, collision surface and vehicle transform together.
  root.add(incoming.group)
  const previous=current
  current=incoming;api.d=next;api.land=incoming.land;incoming=null
  s.x=pose.x;s.z=pose.z;s.hit=''
  release(previous.group)
 }
 return api
}
