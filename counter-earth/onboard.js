import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'
import {D,wrap,clamp} from './earth.js'
import {horizon} from './horizon.js'
import {age,fresh} from './traffic.js'
import {status,plot} from './passage.js'

const $=id=>document.getElementById(id)
const V=T.Vector3, mix=(x,y,f)=>x+(y-x)*f
const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
export async function board(read,signal,reduced,land,viewState={}){
 const air=read().o.k===0
 const build=air?(await import('./jet.js')).jet:(await import('./vessel.js')).vessel
 signal.throwIfAborted()
 const model=build(T,read().o.type),host=$('vista')
 const r=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
 const view=r.domElement
 r.autoClear=false;host.replaceChildren(view)
 const world=new T.Scene(),vehicle=new T.Scene(),body=new T.Group()
 vehicle.add(body)
 if(!air){
  // Leave the submerged portion of the hull below the water plane.
  r.localClippingEnabled=true
  const waterline=new T.Plane(new V(0,1,0),.04)
  model.root.traverse(m=>{if(m.material)m.material.clippingPlanes=[waterline]})
 }
 body.add(model.root,model.interior)
 const sun=new T.DirectionalLight(0xffebd3,2.36)
 sun.position.set(-.47,.5,-.796)
 vehicle.add(sun,new T.HemisphereLight(0xfffaff,0x9fbbd3,1.85))
 const cam=new T.PerspectiveCamera(60,1,.04,1000)
 const environment=horizon(T,world,air,model,signal)
 const chart=plot($('trackMap'),signal,land)
 const seat=new V(...model.seat),aim=new V(...model.aim)
 const startPitch=Math.atan2(aim.y-seat.y,Math.abs(aim.z-seat.z))
 let raf=0,last=0,shown=-1e5,start=performance.now(),dirty=true
 let bearing=read().o.course??read().o.heading??0,height=read().o.alt??3100
 let inside=false,zoom=1,level=1,az=.59,elev=.36,neck=0,tilt=0,focus=1,route=false,slide=null
 const clean=()=>{
  cancelAnimationFrame(raf);resize.disconnect()
  const used=new Set()
  for(const graph of [world,vehicle])graph.traverse(obj=>{
   if(obj.geometry)used.add(obj.geometry)
   if(obj.material)for(const item of [obj.material].flat()){used.add(item);if(item.map)used.add(item.map)}
  })
  for(const item of used)item.dispose()
  r.dispose();r.forceContextLoss();view.remove()
 }
 const resize=new ResizeObserver(()=>{
  const w=view.clientWidth,h=view.clientHeight
  if(!w||!h)return
  cam.aspect=w/h
  r.setPixelRatio(Math.min(devicePixelRatio||1,1.65,Math.sqrt(1050000/(w*h))))
  r.setSize(w,h,false);dirty=true
 })
 resize.observe(host)
 signal.addEventListener('abort',clean,{once:true})
 function listen(node,type,fn){node.addEventListener(type,fn,{signal,passive:false})}
 function seatMode(next){
  if(route)toggleChart()
  inside=viewState.inside=next;neck=tilt=0;focus=1
  if(!next){level=1;az=.59;elev=.36}
  slide={from:zoom,at:performance.now()}
  if(reduced){zoom=next?0:level;slide=null}
  text('seatMode',inside?'Go outside':air?'Enter cockpit':'Go on deck')
  dirty=true
 }
 function toggleChart(){
  route=!route;$('routePanel').hidden=!route
  $('trackMode').setAttribute('aria-pressed',route)
  text('trackMode',route?'Close route':'Route')
  dirty=true;shown=-1e5
 }
 function scale(value){
  if(route)return
  if(inside){
   focus=clamp(focus*value,.72,2.3)
   if(focus<.76)seatMode(false)
  }else{
   level=clamp(level/value,.49,3)
   if(level<=.5)seatMode(true)
  }
  dirty=true
 }
 function look(x,y){
  if(inside){neck=clamp(neck-x,air?-.95:-1.5,air?.95:1.5);tilt=clamp(tilt+y,-.52,.42)}
  else{az-=x;elev=clamp(elev+y,.07,1.5)}
  dirty=true
 }
 const points=new Map()
 const gap=()=>{const [a,b]=[...points.values()];return Math.max(3,Math.hypot(a.x-b.x,a.y-b.y))}
 listen(view,'pointerdown',e=>{view.setPointerCapture(e.pointerId);points.set(e.pointerId,e)})
 listen(view,'pointermove',e=>{
  if(!points.has(e.pointerId))return
  const old=points.get(e.pointerId),prev=points.size>1?gap():0
  points.set(e.pointerId,e)
  if(prev)scale(gap()/prev)
  else look((e.x-old.x)*.008,(e.y-old.y)*.006)
 })
 for(const name of ['pointercancel','pointerup','lostpointercapture'])listen(view,name,e=>points.delete(e.pointerId))
 listen(view,'wheel',e=>{e.preventDefault();scale(Math.exp(-clamp(e.deltaY,-120,120)*.003))})
 listen(view,'dblclick',()=>seatMode(!inside))
 listen($('seatMode'),'click',()=>seatMode(!inside))
 listen($('trackMode'),'click',toggleChart)
 listen($('boardIn'),'click',()=>scale(1.48))
 listen($('boardOut'),'click',()=>scale(1/1.48))
 listen($('aboard'),'keydown',e=>{
  if($('sheet').open)return
  if(e.key==='+'||e.key==='=')scale(1.48)
  if(e.key==='-')scale(1/1.48)
  if(e.key.startsWith('Arrow')){e.preventDefault();look(e.key==='ArrowLeft'?.16:e.key==='ArrowRight'?-.16:0,e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0)}
 })
 $('routePanel').hidden=true
 text('trackCount','');$('trackMap').getContext('2d').clearRect(0,0,512,512)
 text('trackMode','Route');$('trackMode').setAttribute('aria-pressed','false')
 text('seatMode',air?'Enter cockpit':'Go on deck')
 text('dropOff',air?'Drive below':'Drive ashore')
 text('sourceRide',air?'planedata.io · OpenSky · Esri':read().o.id.startsWith('mb-')?'MBTA · Esri · © OSM':'Fintraffic · Esri · © OSM')
 text('rideName',read().o.name+(air&&read().o.from&&read().o.to?' · '+read().o.from+' → '+read().o.to:''))
 if(viewState.inside){seatMode(true);zoom=0;slide=null}
 function frame(t){
  if(signal.aborted)return
  raf=requestAnimationFrame(frame)
  if(document.hidden||$('sheet').open)return
  if(!dirty&&t-last<(route?250:reduced?150:32))return
  const {o,p,history}=read(),dt=clamp((t-last)*.001,0,1.5),time=reduced?0:t*.001
  last=t
  const current=o.course??o.heading
  bearing+=wrap((current??bearing)-bearing)*(1-Math.exp(-dt*1.9))
  height=mix(height,o.alt??height,1-Math.exp(-dt*.75))
  if(slide&&!reduced){
   const f=clamp((t-slide.at)/1000,0,1)
   zoom=mix(slide.from,inside?0:level,f*f*(3-2*f))
   if(f>=1)slide=null
  }else zoom=inside?0:reduced?level:mix(zoom,level,1-Math.exp(-dt*10))
  if(inside&&!slide)zoom=0
  const first=zoom<.125,span=model.radius,angle=bearing*D
  const heightM=air?Math.max(12,height):0
  const valid=fresh(o)&&Date.now()-o.at<(air?45000:90000)
  const speed=valid?o.ms||0:0
  const roll=air?clamp(wrap((current??bearing)-bearing)*D*.42,-.21,.21):Math.sin(time*.75)*.009
  body.rotation.set(air?0:Math.sin(time*.51)*.005,-angle,-roll,'YXZ')
  model.root.visible=!air||!first;model.interior.visible=first
  model.update({speed:o.ms,alt:o.alt,course:current,time,dt})
  if(first){
   cam.fov=clamp((cam.aspect>1.25?65:68)/focus,30,85)
   cam.position.copy(seat).applyQuaternion(body.quaternion)
   const q=new T.Quaternion().setFromEuler(new T.Euler(startPitch+tilt-(air?.047:.106),-neck,0,'YXZ'))
   cam.quaternion.copy(body.quaternion).multiply(q)
  }else{
   cam.fov=cam.aspect<.85?56:48
   const wide=clamp(.83/cam.aspect,1,2.4)
   const distance=span*(air?2.84:2.65)*wide*Math.max(.62,zoom)
   const travel=clamp((.62-zoom)/.495,0,1),a=az
   const pivot=new V(0,air?0:span*.125,0)
   const eye=new V(Math.sin(a)*Math.cos(elev),Math.sin(elev),Math.cos(a)*Math.cos(elev)).multiplyScalar(distance).add(pivot)
   // Approach over the roof, then cross the threshold into the cab.
   const roof=new V(seat.x,seat.y+span*(air?.52:.19),seat.z+span*.08)
   eye.lerp(roof,travel)
   pivot.lerp(new V(...model.aim),travel)
   const rot=new T.Quaternion().setFromAxisAngle(new V(0,1,0),-angle)
   cam.position.copy(eye.applyQuaternion(rot));cam.lookAt(pivot.applyQuaternion(rot))
  }
  cam.position.y+=heightM
  cam.near=air?Math.max(.55,heightM*.001):.3;cam.far=air?260000:11000
  cam.updateProjectionMatrix()
  const coverage=environment(p,heightM,angle,speed,time,cam)
  r.clear();r.render(world,cam)
  cam.position.y-=heightM;cam.near=first?.035:.36;cam.far=span*28
  cam.updateProjectionMatrix()
  r.clearDepth();r.render(vehicle,cam)
  if(dirty||t-shown>500){
   text('fixTime',status(o)+' · fix '+age(o.at))
   $('fixTime').classList.toggle('aged',!valid)
   text('rideStats',[o.ms!=null?Math.round(o.ms*1.943844)+' kt':'',air&&o.alt!=null?Math.round(o.alt/.3048).toLocaleString('en-US')+' ft':'',current!=null?Math.round(current)%360+'°':''].filter(Boolean).join('  ·  '))
   text('rideLL',p[1].toFixed(4)+'°, '+p[0].toFixed(4)+'°')
   text('rideHint',coverage||(!inside&&!route&&t-start<5000?'Drag to look · Pinch to zoom':''))
   if(route)text('trackCount',chart(o,history,p))
   shown=t
  }
  dirty=false
 }
 frame(performance.now())
}
