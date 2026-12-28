import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'
import {rover} from './rover.js'
import {blocks} from './blocks.js'
import {district,startPose,nearest,span,transfer} from './district.js'
import {avenue} from './avenue.js'
import {advance,contact} from './motion.js'


const $=id=>document.getElementById(id)
const dist=(x,z)=>Math.hypot(x,z)
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
const V=T.Vector3
const str=(e,s)=>{if(e.textContent!==s)e.textContent=s}

export async function ride(ll,signal,options){
 const host=$('scene')
 const saved=options.parked
 let d=saved?.district??await district(ll,signal)
 signal.throwIfAborted()
 const origin=saved?.origin??startPose(d)
 if(!origin)throw Error('No mapped road within 210 m. Try another location.')
 str($('phase'),'Building the neighborhood…')
 await new Promise(resolve=>requestAnimationFrame(resolve))
 signal.throwIfAborted()
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.11,560)
 let raf=0,ended=false
 function releaseGraph(graph){
  const used=new Set()
  graph.traverse(m=>{
   if(m.isInstancedMesh)m.dispose()
   if(m.geometry)used.add(m.geometry)
   for(const item of Array.isArray(m.material)?m.material:[m.material])if(item){if(item.map)used.add(item.map);used.add(item)}
   m.shadow?.dispose()
  })
  for(const item of used)item.dispose()
 }
 function dispose(){
  ended=true;cancelAnimationFrame(raf);releaseGraph(scene)
  renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()
 }
 signal.addEventListener('abort',dispose,{once:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 host.replaceChildren(renderer.domElement)
 const haze=0xf4ddbc
 scene.background=new T.Color(haze)
 scene.fog=new T.FogExp2(haze,.0084)
 const dome=new T.Mesh(new T.SphereGeometry(440,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;
  void main(){
   vec3 r=normalize(dir);
   float y=smoothstep(-.025,.53,r.y);
   vec3 col=mix(vec3(.91,.723,.51),vec3(.124,.5,.78),pow(y,.57));
   float f=clamp(dot(r,normalize(vec3(-.59,.62,-.51))),0.,1.);
   col+=vec3(1.,.8,.53)*(.47*pow(f,16.)+.88*pow(f,650.));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`}))
 scene.add(dome)
 const sunlight=new T.DirectionalLight(0xffead0,2.18)
 const fill=new T.HemisphereLight(0xfffaff,0xf0d6cb,1.63)
 scene.add(sunlight,sunlight.target,fill)
 sunlight.castShadow=true;sunlight.shadow.mapSize.set(1024,1024)
 Object.assign(sunlight.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:1,far:270})
 sunlight.shadow.camera.updateProjectionMatrix()
 sunlight.shadow.bias=-.00035;sunlight.shadow.normalBias=.056
 function terrain(d){
  const root=new T.Group(),land=avenue(T,d,root)
  const lots=d.lots.filter(l=>Math.hypot(Math.max(0,l.w,-l.e),Math.max(0,l.n,-l.s))<397)
  const city=blocks(T,lots);root.add(city)
  return {root,land,city}
 }
 const s={...(saved?.pose??origin)}
 let {root,land,city}=terrain(d)
 scene.add(root)
 let transferring=false,retryAt=0,epoch=0
 async function extend(){
  if(transferring||ended)return
  transferring=true
  const checkpoint=++epoch
  $('extend').hidden=true
  try{
   const next=await district(coord(),AbortSignal.any([signal,AbortSignal.timeout(16000)]))
   if(ended||epoch!==checkpoint||Math.max(Math.abs(s.x),Math.abs(s.z))<165)return
   const pose=transfer(d.frame,next.frame,s,trace)
   if(Math.hypot(pose.x,pose.z)>214)return
   if(!next.roads.length)throw Error('No road data')
   const incoming=terrain(next)
   if(contact(pose.x,pose.z,s.yaw,next,incoming.land.obstacles)){
    releaseGraph(incoming.root);throw Error('Obstructed')
   }
   scene.remove(root);releaseGraph(root)
   d=next;root=incoming.root;land=incoming.land;city=incoming.city
   scene.add(root)
   s.x=pose.x;s.z=pose.z;s.hit=''
   trace.splice(0,trace.length,...pose.trace)
   // Reset returns to the latest safe checkpoint in the loaded neighborhood.
   Object.assign(origin,s,{speed:0,steer:0,accel:0,odo:0})
   clock=performance.now();lastShadow=0;retryAt=0;activity=true
  }catch(e){
   if(!ended&&epoch===checkpoint){retryAt=performance.now()+14000;activity=true}
  }finally{transferring=false}
 }
 $('extend').onclick=extend;$('extend').hidden=true
 const wagon=rover(T);scene.add(wagon.root)
 const shadow=new T.Mesh(new T.CircleGeometry(1,28),new T.MeshBasicMaterial({color:0x1b1615,transparent:true,opacity:.38,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.25,2.38,1);shadow.position.y=.026
 wagon.root.add(shadow)
 const pad=$('pedals'),mini=$('mini'),ctx=mini.querySelector('canvas').getContext('2d')
 const events=fn=>({signal,...fn})
 let driverYaw=s.yaw,angle=saved?.angle??0,above=saved?.above??false,boom=9,last=0,lastText=-1e3,movingAt=0,lastShadow=0,intro=options.reduced||saved?1:0,activity=true,step=saved?.step??0,blockedUntil=0
 let pan=null,assist=saved?.assist??{},notice='',until=0,parkAngle=null
 let clock=performance.now()
 const pulses=new Map()
 const down=new Map(),trace=saved?.trace??[[s.x,s.z]],keyFor={KeyA:'left',KeyD:'right',KeyW:'go',KeyS:'back',ArrowUp:'go',ArrowDown:'back',ArrowLeft:'left',ArrowRight:'right'}
 const inputs=[...pad.querySelectorAll('button')]
 const active=key=>[...down.values()].includes(key)||pulses.get(key)>0
 function integrate(){
  const now=performance.now(),seconds=Math.min((now-clock)*.001,4)
  clock=now
  if(!pulses.size&&!down.size&&!s.speed&&!s.steer&&(!assist.braking||assist.done)){s.accel=0;return}
  const count=pulses.size
  step+=advance(s,seconds,d,land,assist,down,pulses)
  if(s.hit&&(active('go')||active('back')))blockedUntil=now+1600
  if(pulses.size!==count)showKeys()
 }
 function press(id,k){
  integrate();intro=1
  if(k==='back'||k==='go'){
   pulses.delete(k==='go'?'back':'go')
   if(assist.done)assist.released=true
  }
  down.set(id,k)
  // Give a quick tap a minimum duration even on slow displays.
  pulses.set(k,k==='go' ? .43 : k==='back' ? .29 : .19);showKeys()
 }
 function release(id){
  if(!down.has(id))return
  integrate()
  down.delete(id)
  if(assist.done&&!down.size)assist.released=true
  showKeys()
 }
 function showKeys(){for(const b of inputs)b.classList.toggle('down',active(b.dataset.key));activity=true}
 function reset(){down.clear();pulses.clear();pan=null;showKeys()}
 function stopNow(){reset();s.speed=0;s.steer=0;last=0;clock=performance.now()}
 function setAbove(){above=!above;angle=0;parkAngle=null;intro=1;activity=true;str($('perspective'),above?'Chase':'Above')}
 for(const b of inputs){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(e.pointerId,b.dataset.key)}
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>release(e.pointerId)
  b.onclick=e=>{if(e.detail===0){press('key',b.dataset.key);release('key')}}
  b.oncontextmenu=e=>e.preventDefault()
 }
 const keys=e=>{
  if($('sheet').open||$('study').open)return
  const k=keyFor[e.code]
  if(!k)return
  e.preventDefault()
  if(e.type==='keydown'){if(!e.repeat)press(e.code,k)}else release(e.code)
 }
 window.addEventListener('keydown',keys,events());window.addEventListener('keyup',keys,events())
 window.addEventListener('blur',stopNow,events());document.addEventListener('visibilitychange',stopNow,events())
 const view=renderer.domElement
 view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);pan=[e.clientX,angle];parkAngle=null;intro=1}
 view.onpointermove=e=>{if(pan){angle=pan[1]-(e.clientX-pan[0])*.009;activity=true}}
 view.onpointerup=view.onlostpointercapture=()=>{pan=null}
 str($('perspective'),above?'Chase':'Above')
 $('perspective').onclick=setAbove
 $('resetTrip').onclick=()=>{
  stopNow();Object.assign(s,origin,{hit:''});driverYaw=s.yaw;angle=0;intro=1
  epoch++;retryAt=0;trace.splice(0,trace.length,[s.x,s.z]);assist={};parkAngle=null;step=0;until=0;activity=true
 }
 mini.onclick=()=>{mini.classList.toggle('large');activity=true}
 mini.classList.remove('large')
 const coord=()=>d.frame.geo([s.x,s.z])
 $('writeHere').onclick=()=>{stopNow();options.note(coord(),msg=>{notice=msg;until=performance.now()+4500;str($('signal'),msg);activity=true})}
 $('arrive').onclick=()=>{stopNow();options.arrive()}
 const onResize=()=>{
  const w=host.clientWidth,h=host.clientHeight
  if(!w||!h)return
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6,Math.sqrt(1300000/(w*h))))
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w>h?52:61;camera.updateProjectionMatrix()
  activity=true
 }
 const resize=new ResizeObserver(onResize);resize.observe(host);onResize()
 signal.addEventListener('abort',()=>{
  resize.disconnect();reset()
  for(const b of inputs)b.onpointerdown=b.onpointerup=b.onpointercancel=b.onlostpointercapture=b.onclick=null
  for(const id of ['perspective','resetTrip','mini','writeHere','arrive','extend'])$(id).onclick=null
 },{once:true})
 function dot(x,z,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.fill()
 }
 function minimap(){
  const big=mini.classList.contains('large')
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#132833';ctx.fillRect(0,0,280,280)
  ctx.save();ctx.translate(140,140)
  const scale=big?140/span:1.65
  ctx.scale(scale,scale)
  if(!big){ctx.rotate(-s.yaw);ctx.translate(-s.x,-s.z)}
  ctx.drawImage(land.map,-span,-span,span*2,span*2)
  ctx.strokeStyle='#ef6730';ctx.lineWidth=4/scale;ctx.beginPath()
  for(const p of trace)ctx.lineTo(...p)
  ctx.stroke()
  if(land.atStop){dot(land.sx,land.sz,13/scale,'#15283b');dot(land.sx,land.sz,9/scale,'#ffc342')}
  for(const n of options.notes){const p=d.frame.local(n.p);dot(...p,7/scale,'#9c2869')}
  ctx.translate(s.x,s.z);ctx.rotate(s.yaw);ctx.scale(1/scale,1/scale)
  ctx.fillStyle='#f76e20';ctx.strokeStyle='white';ctx.lineWidth=4
  ctx.beginPath();ctx.moveTo(0,-23);ctx.lineTo(15,15);ctx.lineTo(0,9);ctx.lineTo(-15,15);ctx.closePath();ctx.fill();ctx.stroke()
  ctx.restore()
 }
 function hud(t){
  const near=nearest(s.x,s.z,d.names),toStop=dist(s.x-land.sx,s.z-land.sz)
  str($('streetName'),near&&near.d<12?near.r.name:options.place||'Field drive')
  const [lon,lat]=coord()
  str($('locality'),lat.toFixed(4)+'°, '+lon.toFixed(4)+'°')
  str($('speed'),String(Math.round(Math.abs(s.speed)*3.6)))
  $('arrive').hidden=toStop>17||Math.abs(s.speed)>2
  let text=step<1?(land.atStop&&toStop<42?'Hold GO to reach At the Stop':'Hold GO to drive · Drag to look around'):land.atStop&&toStop<90?'At the Stop · '+Math.round(toStop)+' m':Math.round(step)+' m traveled'
  if(s.hit&&t<blockedUntil)text=s.hit==='edge'?'Waiting for road data':s.hit==='tree'?'Roadside obstacle · Reverse to clear':'Blocked · Reverse to clear'
  if(s.speed<-.2)text='Reversing'
  $('extend').hidden=transferring||!retryAt||Math.max(Math.abs(s.x),Math.abs(s.z))<222
  if(!$('extend').hidden)text='Road data unavailable · Retry or turn back'
  if(transferring)text='Loading next streets…'
  if(!$('arrive').hidden)text=''
  if(t<until)text=notice
  str($('signal'),text);minimap()
 }
 function draw(t){
  if(ended)return
  raf=requestAnimationFrame(draw)
  if(document.hidden||$('sheet').open||$('study').open){last=0;activity=true;return}
  const dt=last?Math.max(.001,Math.min(1,(t-last)*.001)):.016;last=t
  if(pulses.size||down.size||s.speed||s.steer||parkAngle!=null&&Math.abs(turn(parkAngle-angle))>.005||activity||intro<1)movingAt=t
  if(t-movingAt>1250){if(t-lastText>1000){hud(t);lastText=t}return}
  integrate()
  if(Math.max(Math.abs(s.x),Math.abs(s.z))>=224&&t>=retryAt&&!transferring)extend()
  const throttle=+active('go')-active('back')
  if(assist.done&&!assist.shown){
   assist.shown=true
   if(!options.reduced&&!above&&!pan){
    const [x,z]=land.shelter
    parkAngle=turn(Math.atan2(x-s.x,s.z-z)-s.yaw)*.77
   }
  }
  if(Math.abs(s.speed)>.1)parkAngle=null
  if(parkAngle!=null)angle+=turn(parkAngle-angle)*(1-Math.exp(-dt*5))
  else if(!pan&&Math.abs(s.speed)>.1)angle=turn(angle)*Math.exp(-dt*3.5)
  const a=turn(s.yaw-driverYaw)
  driverYaw+=a*(1-Math.exp(-dt*7))
  wagon.root.position.set(s.x,0,s.z);wagon.root.rotation.y=-s.yaw
  wagon.update(s.odo,s.steer,s.speed,s.accel,dt,s.speed*throttle<0||s.speed>0&&!throttle||assist.braking&&!assist.done)
  const p=trace.at(-1)
  if(dist(s.x-p[0],s.z-p[1])>1.5){trace.push([s.x,s.z]);if(trace.length>1800)trace.shift()}
  intro=Math.min(1,intro+dt*.65)
  const lift=(1-intro)**3,heading=driverYaw+angle,fx=Math.sin(heading),fz=-Math.cos(heading)
  const high=above?1:lift
  let len=8+Math.min(2,Math.abs(s.speed)*.12)
  for(let q=2.6;q<=len;q+=.5)if(d.blocked(s.x-q*fx,s.z-q*fz)){len=q-.45;break}
  boom=Math.min(len,boom+dt*5)
  const height=3.7+(8-boom)*.44+high*46+Math.min(1,Math.abs(turn(angle)))*1.3
  camera.position.set(s.x-fx*boom,height,s.z-fz*boom)
  camera.lookAt(s.x+fx*4,1.22,s.z+fz*4)
  dome.position.copy(camera.position)
  if(t-lastShadow>90||!lastShadow||activity){
   sunlight.target.position.set(s.x,0,s.z);sunlight.position.set(s.x-78,86,s.z-66)
   renderer.shadowMap.needsUpdate=true;lastShadow=t
  }
  if(activity||t-lastText>=110){hud(t);lastText=t}
  activity=false
  for(const block of city.children)block.visible=block.bounds.distanceToPoint(camera.position)<230
  renderer.render(scene,camera)
 }
 draw(performance.now())
 // The local origin stays fixed on parking. Rebuild GPU resources only,
 // avoiding a second nearest-road snap or a different street on return.
 function park(){
  stopNow()
  return {district:d,origin,pose:{...s,accel:0,hit:''},trace,angle,above,step,
   assist:assist.done?{done:true,released:true,shown:true}:{},ll:coord(),place:options.place}
 }
 return {coord,stopNow,park}
}
