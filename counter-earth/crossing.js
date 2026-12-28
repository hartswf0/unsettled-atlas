import {trials,beginWalk,routeTo,walkStep,clearPath,dist,terminal,streetAt,countText,widthText,removeTrial,trialMesh,bandAt} from './streets-walk.js'
import {headingDegrees,links,compareLinks,checks,closestCheck} from './compare.js'
import {gazetteer} from './gazetteer.js'
import {survey,coordinate,placeLabel,scaleName,nearby as closePlaces} from './survey.js'
import {openField,widerSearch} from './field.js?v=compare1'
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'
import {clamp,D,wrap,stop} from './earth.js'
import {R,ease,mix,turn,transfer,gap,arc} from './course.js'
import {surface} from './surface.js?v=compare1'
import {traffic,position,fresh,age,details,paths,colors,trail,cameraFrame} from './traffic.js?v=coast2'
import {jet} from './jet.js'
import {vessel} from './vessel.js'
import {rover} from './rover.js'
import {quay,PORT,approach} from './quay.js'
import {move} from './motion.js'
import {nearest} from './district.js'
import {ports} from './ports.js'
import {orderPorts,reports,docked,withShips,requestRoute,guide,heading,ribbon,course,sample} from './navigation.js?v=coast2'


const $=id=>document.getElementById(id), canvas=$('earth'),overlay=$('labels'),ctx=overlay.getContext('2d')
const label=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const V=(...args)=>new T.Vector3(...args),Q=()=>new T.Quaternion()
const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.045,1.6e8)
const renderer=new T.WebGLRenderer({canvas,antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'})
const surfaceAt=surface(T,scene)
let w,h,maxRange,nativeRatio,pixelBudget=1200000,lagFrames=0
const orbitScale=()=>R*(Math.sqrt(1+1/(.403*2*Math.tan(27*D)*Math.min(1,w/h))**2)-1)
function resize(){
 w=canvas.clientWidth;h=canvas.clientHeight
 nativeRatio=Math.min(devicePixelRatio,1.65,Math.sqrt(pixelBudget/(w*h)))
 renderer.setPixelRatio(nativeRatio)
 renderer.setSize(w,h,false)
 const k=Math.min(devicePixelRatio,2)
 overlay.width=w*k;overlay.height=h*k;ctx.setTransform(k,0,0,k,0,0)
 cam.aspect=w/h;cam.updateProjectionMatrix()
 maxRange=orbitScale()
}
resize()
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
// Basis at longitude/latitude. The planet and every modeled corner share
// this frame. Camera-relative matrices are multiplied in double precision.
function unit([a,b]){
 a*=D;b*=D
 return V(Math.cos(a)*Math.cos(b),Math.sin(b),-Math.sin(a)*Math.cos(b))
}
function ll(v){return [Math.atan2(-v.z,v.x)/D,Math.atan2(v.y,Math.hypot(v.x,v.z))/D]}
function basis(p){
 const y=unit(p),x=V(-Math.sin(p[0]*D),0,-Math.cos(p[0]*D)),z=V().crossVectors(x,y)
 return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
function align(model,p,h=0){
 model.position.copy(unit(p)).multiplyScalar(R+h);model.quaternion.copy(basis(p))
}
const sky=new T.HemisphereLight(0xfffbf0,0x9db8cf,1.85),sun=new T.DirectionalLight(0xffead1,2.22)
scene.add(sky,sun)
const port=quay(T)
align(port.root,PORT);scene.add(port.root)
const pier=port.d.frame.geo(port.gate)
const ground=(p,name)=>({p,name,alt:0,yaw:0,k:3})
const planet=ground([-49,37],'Counter Earth')
const feet=n=>Math.round(n*3.28084).toLocaleString('en-US')+' ft'
const length=n=>n<1000?Math.round(n)+' m':(n/1000).toLocaleString('en-US',{maximumFractionDigits:n>100000?0:1})+' km'
const coord=p=>p[1].toFixed(4)+'°, '+p[0].toFixed(4)+'°'
const dir=o=>(o.k===1?(o.heading??o.course):o.course)??0
const icons=paths.map(p=>new Path2D(p))
let last=0,elapsed=0,notice='',until=0,attached,leg,choice,otherAction,routeRequest
let range=maxRange,desired=range,orbit=0,tilt=0,first=false,drift=0,archive=null
let active=planet,oldFrame,reveal=0,centerLook=false
const vehicles=new Map(),pressed=new Map(),pulses=new Map()
let searchKind=0,hits=[],suggested=null,ship=null,underway=null,nearby=null,refreshAt=0
function say(text,time=3){notice=text;until=performance.now()+time*1000}
function vehicle(o){
 if(vehicles.has(o.id))return vehicles.get(o.id)
 const small=o.k===1&&(o.small||o.type==='Boston ferry'||gap(o.p,PORT)<3000&&o.type==='Passenger')
 const model=o.k?vessel(T,small?'Boston ferry':o.type):jet(T)
 const base=new T.Group(),body=new T.Group()
 base.add(body);body.add(model.root,model.interior);scene.add(base)
 const a={id:o.id,k:o.k,name:o.name,o,p:position(o),alt:o.k?.2:Math.max(35,o.alt??3000),yaw:dir(o)*D,model,base,body,history:[o]}
 vehicles.set(o.id,a)
 if(!a.k&&!o.provider)trail(o).then(path=>{a.history=[...path.filter(f=>f.at<a.history[0].at),...a.history].slice(-1200)}).catch(()=>{})
 return a
}
function remove(a){
 if(!a)return
 vehicles.delete(a.id)
 a.base.removeFromParent()
 a.base.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()})
}
const launch=vehicle({id:'quay',name:'Harbor launch',k:1,p:port.d.frame.geo(port.berth),type:'Boston ferry',heading:port.berth[2]/D,ms:0})
launch.local=true
function refreshTracks(k){
 for(const a of vehicles.values()){
  if(a.k!==k||a.local)continue
  const o=feeds.rows[k].find(f=>f.id===a.id)
  if(o&&o.at>a.o.at){
   a.o=o;a.history.push(o)
   if(a.history.length>1200)a.history.shift()
   a.correcting=1.9
  }
 }
 refreshAt=0
 if($('drawer').open&&searchKind===k&&!$('directory').hidden)results()
}
const feeds=traffic(refreshTracks,()=>true)
feeds.center=()=>active.p
// Suggest a different nearby traffic corridor on each visit. The selection
// only changes the invitation. Any aircraft may be picked.
const sessionSeed=Math.random(),regions=[[-71.04,42.36],[-74.02,40.69],[-122.35,47.60],[-122.4,37.8],[4.45,51.9],[-.07,51.51],[10.73,59.9],[139.76,35.62],[151.2,-33.86]]
const startRegion=regions[Math.floor(sessionSeed*regions.length)]
planet.p=startRegion.slice()
const chart=survey(ctx)
let index,selected,indexFailed=false,layer=0,webRequest
function startIndex(){
 indexFailed=false
 gazetteer().then(data=>{
  index=data;chart.index=data
  if($('drawer').open&&searchKind===3)results()
  if(init.startsWith('#map=')&&init.split(',').length===4){
   const [y,x,r,id]=init.slice(5).split(',').map(Number)
   const place=data.places.find(o=>o.id===id)
   init=''
   if(Math.abs(y)<84&&Math.abs(x)<=180&&r>0)visit(place||{p:[x,y],name:'Map pin',kind:'point'},r)
  }
  if(init.startsWith('#place=')){
   const match=data.search(new URLSearchParams(init.slice(1)).get('place'),1)[0]
   init=''
   if(match)visit(match)
   else browse(3)
  }
 }).catch(()=>{indexFailed=true;if($('drawer').open&&searchKind===3)results()})
}
startIndex()
function visit(o,r=o.range||2500){
 if(o.kind==='country'&&w/h<.46&&r===o.range)r*=.46*h/w
 selected=o
 planet.p=o.p.slice();planet.name=o.name
 const dest=clamp(r,65,maxRange)
 go(planet,dest)
 chart.update(planet.p,dest,cam.aspect)
 if(dest<350000)feeds.watchPort(o.p)
}
function forget(){
 selected=null;planet.name='Counter Earth'
}
function gather(){
 const p=planet.p.slice()
 const point=selected||{p,name:'Map pin',kind:'point'}
 chart.update(p,range,cam.aspect)
 openField({place:point,r:range,atlas:index,chart,feeds,visit,via,here:dropHere})
}
let comparing=false,compareOnArrival=false,compareLabels=true
const panel=$('comparison')
function closeComparison(){
 if(!comparing)return
 comparing=false
 document.body.classList.remove('comparing')
 panel.hidden=true
 hud()
 $('compare').focus({preventScroll:true})
}
function example(site){
 closeComparison()
 compareOnArrival=true
 visit({...site,kind:'point'},510)
}
function showComparison(){
 if(leg||active!==planet&&active.k!==4&&active.k!==6)return
 drive();brake()
 const walking=active.k===4||active.k===6,point=active.p.slice()
 const sample=range<1800&&closestCheck(point)
 panel.classList.toggle('above',!walking&&sample?.slug==='san-pedro-sula')
 const facing=walking?active.yaw+orbit:undefined
 centerLook=false;desired=range
 compareLabels=layer!==3
 const urls=links(point,walking?Math.max(420,range):range,h,facing)
 comparing=true;panel.hidden=false;document.body.classList.add('comparing')
 label('pairCoord',coord(point)+(walking?' · '+headingDegrees(facing)+'°':''))
 label('pairName',walking?$('name').textContent:sample?.name||selected?.name||'Map center')
 label('pairNote',sample?.note||(walking?'Compare this modeled street with the nearest panorama. The requested direction follows your view.':'Check roofs and roads at the same center. Google may show another date or a nearby panorama.'))
 label('pairStatus','Google opens separately · Coverage varies')
 $('compareLinks').replaceChildren()
 compareLinks($('compareLinks'),urls)
 $('samples').hidden=walking
 $('drivePair').hidden=walking||range>=85000
 $('clearMap').hidden=walking
 panel.scrollTop=0
 $('exitPair').focus({preventScroll:true})
 label('clearMap',compareLabels?'Hide labels':'Show labels')
 draw()
}
$('clearMap').onclick=()=>{
 compareLabels=!compareLabels
 label('clearMap',compareLabels?'Hide labels':'Show labels')
 draw()
}
for(const sample of checks){
 const b=document.createElement('button')
 b.textContent=sample.name
 b.onclick=()=>example(sample)
 $('samples').append(b)
}
$('drivePair').onclick=()=>dropHere(planet.p.slice())
$('compare').onclick=showComparison
$('exitPair').onclick=closeComparison
$('places').onclick=()=>browse(3)
$('layers').onclick=()=>{
 layer=(layer+1)%4
 $('layers').querySelector('span').textContent=['All','Map','Traffic','Photo'][layer]
 say(['Labels and reports','Map labels only','Traffic and cameras','Imagery only'][layer],2)
}
function recommend(){
 let d=Infinity,pick
 const center=active===planet?planet.p:startRegion
 for(const o of feeds.rows[0]){
  if(!fresh(o)||!(o.alt>200&&o.ms>32)||o.course==null)continue
  const dist=gap(position(o),center)+(Date.now()-o.at>45000?6000:0)
  if(dist<d){pick=o;d=dist}
 }
 suggested=pick
 if(roaming)roaming.port.report=docked(roaming.port,reports(feeds.rows[1]))
 if(active.k===0&&targetPort&&gap(active.p,targetPort.p)>800){
  const best=orderPorts(ports,active.p)[0]
  if(best.name!==targetPort.name)localPorts(active.p)
 }
 let closest=Infinity,next,moving=Infinity,local=roaming?.nav?.arrived?5500:550,alongside
 underway=null
 for(const o of feeds.rows[1]){
  if(!fresh(o))continue
  const p=position(o),d=gap(p,pier)
  const dist=d+(o.type==='Passenger'?0:600)
  if(o.ms>1.5&&o.course!=null&&d<moving){
   moving=d;underway=o
  }
  if(roaming){
   const distance=gap(p,roaming.p)
   if(distance<local&&(!roaming.nav?.arrived||gap(roaming.nav.port.p,p)<3500)){local=distance;alongside=o}
  }
  if(dist<closest){next=o;closest=dist}
 }
 if(!ship||!fresh(ship.o)||next&&gap(ship.p,pier)>closest+500){
  ship=next?vehicle(next):null
 }
 if(ship&&gap(ship.p,pier)>120000)ship=null
 if(moving>400000)underway=null
 nearby=alongside?vehicle(alongside):null
 refreshAt=elapsed+2
}
function updateVehicle(a,dt){
 const o=a.o
 if(!a.local){
  const p=position(o)
  if(a.correcting>0){
   const f=clamp(dt/a.correcting,0,1)
   a.p=arc(a.p,p,f);a.alt=mix(a.alt,a.k?.2:Math.max(35,o.alt??3000),f)
   a.correcting-=dt
  }else a.p=p
  a.yaw+=turn(dir(o)*D-a.yaw)*(1-Math.exp(-dt*1.8))
 }
 align(a.base,a.p,a.alt)
 a.body.rotation.set(a.k?.004*Math.sin(elapsed*.82):0,-a.yaw,a.k?.009*Math.sin(elapsed*.61):clamp(-turn(dir(o)*D-a.yaw)*.38,-.22,.22),'YXZ')
 a.model.update({speed:o.ms,course:dir(o),alt:o.alt,time:elapsed,dt})
 a.model.interior.visible=false;a.model.root.visible=true
 a.base.visible=true
}
const held=k=>[...pressed.values()].includes(k)||pulses.has(k)
function wagon(patch){
 const model=rover(T),root=model.root
 const shadow=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x141217,transparent:true,opacity:.43,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.34,2.48,1);shadow.position.y=.044
 root.add(shadow);patch.root.add(root)
 const a={patch,root,model,name:'Atlas',k:4,alt:2.7,s:{...patch.spawn,steer:0,speed:0,accel:0,odo:0},covered:0}
 syncCar(a,0)
 return a
}
function syncCar(a,dt){
 const {root,s,patch}=a
 a.p=patch.d.frame.geo([s.x,s.z]);a.yaw=s.yaw
 root.rotation.y=-s.yaw;root.position.set(s.x,1.5,s.z)
 a.model.update(s.odo,s.steer,s.speed,s.accel,dt,s.speed<0||!held('go'))
 if(patch===port)a.gap=Math.hypot(s.x-port.gate[0],s.z-port.gate[1])
}
const car=wagon(port)
let roaming=null,clock=performance.now()
function brake(){
 if(active.k===6)active.autowalk=false
 pressed.clear();pulses.clear();clock=performance.now()
 if(active.k===4){active.cruise=false;active.s.speed=active.s.steer=active.s.accel=0}
 showPedals()
}
function walking(){return active.k===6&&!comparing&&!leg&&!$('drawer').open&&!$('streetSheet').open}
function driving(){return active.k===4&&!$('streetSheet').open&&!comparing&&!leg&&range<130&&!$('drawer').open}
function drive(){
 const now=performance.now(),seconds=Math.min(2.4,(now-clock)/1000)
 clock=now
 if(walking()){
  const a=active
  if(a.autowalk&&!held('left')&&!held('right'))orbit*=Math.exp(-4*seconds)
  walkStep(a,Math.min(seconds,.8),held,orbit)
  for(const [k,t] of pulses)if(t<=seconds)pulses.delete(k);else pulses.set(k,t-seconds)
  showPedals()
  return
 }
 if(!driving())return
 const a=active,{patch,s}=a
 const n=a.nav
 if(n&&(held('right')||held('left')||held('back'))&&!a.manual){
  a.manual=true;a.cruise=false;n.rate=1;desired=9.2
 }
 const guided=n&&!a.manual&&!n.arrived
 if(guided){
  const fast=n.rate>12
  const throttle=held('go')||a.cruise
  const before=n.at
  const time=seconds*(throttle?n.rate:1)
  for(let left=time;left>0&&!n.arrived;left-=.05)guide(s,n,patch.d.frame,throttle,Math.min(.05,left))
  a.covered+=n.at-before
  if(fast&&throttle&&!n.arrived)desired=92
  if(n.arrived){
   a.cruise=false;desired=12;n.rate=1;refreshAt=0;drift=1
  }
  for(const [k,t] of pulses)if(t<=seconds)pulses.delete(k);else pulses.set(k,t-seconds)
 }
 patch.extend?.(s,!!guided,!!guided&&n.rate>12&&s.speed>0)
 if(n&&(a.drawFrame!==patch.d.frame||Math.abs(n.at-a.drawAt)>600))paintRoute(a)
 if(patch!==port)align(patch.root,patch.d.frame.ll)
 if(!guided&&(!n?.arrived||a.manual))for(let time=seconds;time>0;time-=1/45){
  const dt=Math.min(time,1/45)
  let turn=+held('right')-held('left')
  const before=s.odo
  if(turn||held('back'))a.manual=true
  const steer=held('go')&&a===car&&!a.manual
  const guidance=steer&&approach(s,port)
  if(steer)turn=guidance.turn
  const stop=guidance&&guidance.brake
  move(s,{throttle:stop?0:+held('go')-held('back'),turn,brake:stop},dt,patch.d,patch.land.obstacles)
  a.covered+=Math.abs(s.odo-before)
  for(const [k,t] of pulses)if(t<=dt)pulses.delete(k);else pulses.set(k,t-dt)
 }
 syncCar(a,seconds)
 if(a===car&&a.gap<10&&!a.manual&&s.speed<.1&&!a.arrived){
  a.arrived=true;drift=1
 }
 if(drift&&a===roaming&&n?.arrived){
  const bearing=course(a.p,nearby?.p||n.port.p)
  orbit+=turn(bearing-a.yaw-orbit)*(1-Math.exp(-1.65*seconds))
 }else if(drift&&!a.manual){
  const [x,z]=port.d.frame.local(boardable().p)
  const bearing=Math.atan2(x-s.x,s.z-z)
  orbit+=turn(bearing-a.yaw-orbit)*(1-Math.exp(-1.8*seconds))
 }
 else if(Math.abs(s.speed)>1)orbit*=Math.exp(-3*seconds)
 showPedals()
}
function showPedals(){
 for(const b of document.querySelectorAll('[data-control]'))b.classList.toggle('on',held(b.dataset.control))
}
function press(id,key){drive();if(!driving()&&!walking())return;pressed.set(id,key);pulses.set(key,.22);showPedals()}
function release(id){if(pressed.has(id)){drive();pressed.delete(id);showPedals()}}
for(const b of document.querySelectorAll('[data-control]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(e.pointerId,b.dataset.control)}
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>release(e.pointerId)
 b.oncontextmenu=e=>e.preventDefault()
 b.onclick=e=>{if(!e.detail){press('key',b.dataset.control);release('key')}}
}
window.addEventListener('blur',brake)
document.addEventListener('visibilitychange',()=>{brake();last=0})
// An eye has a geographic pivot, range, bearing and elevation. Every
// movement, including a seat entrance, drives this same perspective camera.
const ride=a=>a.k===0||a.k===1
function normal(a){
 if(a.k===6)return .08
 if(a.k===4)return 9.2
 if(!ride(a))return a===planet?maxRange:120
 return a.model.radius*(a.k?2.56:2.9)*clamp(.78/cam.aspect,1,2.3)
}
function view(a,r,look=0,angle=0){
 const span=normal(a),far=ease((r/span-1)/6)
 const view={p:a.p,alt:a.alt,r,yaw:a.yaw+look,pitch:1.56,x:0,z:0}
 if(a.k===6){
  const t=ease((r-.1)/22)
  view.pitch=mix(.155,1.48,t)
  view.alt+=reduced?0:.024*Math.sin(2*a.step)*(1-t)
  view.wide=1-t
 }else if(a.k===4){
  view.pitch=mix(.295,1.52,far)
  const u=a===car||a.nav?.arrived?reveal*(1-far):0
  // Look across the parked car to the actual berth. Rise above the ticket booth.
  view.pitch+=u*.125
  view.r*=1+(a===car?1.32:2.7)*u
  if(a.nav?.arrived)view.pitch+=.18*u
  view.z=-mix(1.8*Math.cos(a.yaw),5*Math.cos(view.yaw),u)
  view.x=mix(1.8*Math.sin(a.yaw),5*Math.sin(view.yaw),u)
 }else if(ride(a)){
  const m=a.model
  const enter=ease((.88-r/span)/.73),pass=ease((.6-r/span)/.55)
  const [x,y,z]=m.seat
  view.yaw=a.yaw+look+.64*(1-enter)*(1-far)
  view.x=(x*Math.cos(a.yaw)-z*Math.sin(a.yaw))*enter
  view.z=(z*Math.cos(a.yaw)+x*Math.sin(a.yaw))*enter
  view.alt+=mix(a.k?m.radius*.14:0,y,enter)
  const sight=(a.k?.35:.38)+(h<720?.05:0)
  view.pitch=mix(mix(.36,1.52,far),sight,enter)+.58*(enter-pass)
  // Lift over the cabin and then descend through the roof.
  view.alt+=m.radius*(a.k?.38:.62)*Math.sin(Math.PI*pass)
  view.r=Math.max(.003,r*(1-pass))
  view.wide=ease((span*.6-view.r)/(.6*span))
  if(r<span*.108){
   m.interior.visible=true
   if(!a.k)m.root.visible=false
  }
 }else if(a!==planet)view.pitch=mix(.63,1.52,ease((r-85)/450))
 view.pitch=clamp(view.pitch+angle,-.12,1.568)
 if(!ride(a)||r>span*.68)view.pitch=Math.max(view.pitch,.072)
 return view
}
function go(a,r=normal(a),board=false){
 if(active.k===6&&active!==a){
  active.autowalk=false
  clearPath(active);removeTrial(active)
  if(active.owner.path)active.owner.path.visible=true
 }
 if(comparing)closeComparison()
 drive();brake();cancelRequest();closeImage()
 until=0;drift=0
 const from=oldFrame||view(active,range,orbit,tilt)
 const exit=ride(active)&&range<normal(active)*.82&&!leg?active:null
 const span=gap(from.p,a.p)+Math.abs(from.alt-a.alt)
 const peak=Math.max(r,from.r,span*.84)
 const seconds=clamp(.9+.30*Math.log(peak/Math.max(1,from.r))+.31*Math.log(peak/r),1.45,8)
 leg={from,span,seconds:seconds*(reduced?.37:1),to:r,start:performance.now(),exit,prev:active,oldRange:range,orbit,tilt,board}
 active=a;tilt=orbit=0;first=false;desired=r;centerLook=false
 surfaceAt.prime(a.p,a.alt)
 if(a.k===2)openImage(a)
 hud()
}
function zoom(k){
 if(active.k===6&&leg){return}
 if(active.k===6&&!leg){desired=clamp(k>1&&desired<.5?3.8:desired*k,.08,76);if(desired<.48)desired=.08;return}
 if(leg){
  // Queue changes to the final range without rewriting the path under the eye.
  if(ride(active)&&k<1){leg.board=true;leg.after=normal(active)}
  else{leg.after=clamp((leg.after??leg.to)*k,lower(active),maxRange);leg.board=false}
  return
 }
 if(active===planet&&k<1&&range<=66&&!routeRequest){dropHere(active.p);return}
 const n=normal(active)
 if(ride(active)&&desired<.18*n&&k>1){desired=n;centerLook=true}
 else{
  desired=clamp(desired*k,lower(active),maxRange)
  if(ride(active)&&desired<.55*n){desired=n*.05;centerLook=true}
 }
 if(desired>130&&active.k===4)brake()
 if(active===planet&&desired===maxRange){tilt=0;forget()}
}
function lower(a){return a.k===6?.08:ride(a)?normal(a)*.05:a.k===4?5.6:65}
function streetSummary(a,st=streetAt(a.patch.d,a.s)){
 if(!st)return 'Street data unavailable · Details'
 const {r,lane,cross}=st
 const direction=lane>=0?r.layout[lane].turn:''
 return countText(r)+' · '+widthText(r)+'   ⓘ'+(direction?'\n'+direction.replaceAll('_',' '):cross&&dist(cross,a.s)<10?'\n'+(cross.signals?'Signal crossing':cross.marked?'Marked crossing':'Mapped crossing'):'')
}
function chooseStop(a,t,returning=false){
 routeTo(T,a,t,returning)
 a.hasCross=(a.patch.d.crossings||[]).some(c=>a.path.some((q,i)=>{
  if(!i)return false
  const p=a.path[i-1],dx=q.x-p.x,dz=q.z-p.z
  const f=clamp(((c.x-p.x)*dx+(c.z-p.z)*dz)/(dx*dx+dz*dz||1),0,1)
  return Math.hypot(c.x-p.x-f*dx,c.z-p.z-f*dz)<2
 }))
 orbit=tilt=0
}
function leaveCar(owner){
 brake()
 const a=beginWalk(owner)
 if(!a){say('No clear door · Move the car a few meters');return}
 if(owner.path)owner.path.visible=false
 chooseStop(a,a.target)
 go(a)
}
function backToCar(a){
 if(dist(a.s,a.door)<1.7){go(a.owner);return}
 chooseStop(a,a.door,true)
 a.autowalk=a.path.length>1
 if(!a.autowalk)say('Path blocked · Walk toward the car')
}
function toggleWalk(a){
 if(a!==active||!walking())return
 if(a.returning&&dist(a.s,a.door)<1.7)return go(a.owner)
 if(!a.target||a.arrived)return openStreet()
 if(a.dirty)chooseStop(a,a.target,a.returning)
 if(a.path.length<2){say('No clear walking path · Try another stop');return}
 a.paused=false;a.autowalk=!a.autowalk
}
const sheet=$('streetSheet')
function openStreet(){
 const a=active
 if(a.k!==4&&a.k!==6)return
 brake()
 const d=a.patch.d,s=streetAt(d,a.s),r=s?.r,foot=a.k===6
 const contents=$('sectionBody')
 contents.replaceChildren()
 function put(tag,text,parent=contents){
  const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
 }
 function link(type,id,name){
  const el=put('a',name+' ↗');el.target='_blank';el.rel='noopener noreferrer'
  el.href='https://www.openstreetmap.org/'+type+'/'+id
 }
 label('sectionTitle',r?.name||nearest(a.s.x,a.s.z,d.names)?.r.name||'Street section')
 label('sectionSource',d.streetData?'© OPENSTREETMAP · '+String(d.streetData.date||'').slice(0,10):'TILE GEOMETRY · DETAIL UNAVAILABLE')
 if(r){
  put('h2',countText(r)+' · '+widthText(r)+(r.one?' · one way':''))
  const row=put('div','');row.className='strip'
  for(const [i,l] of (r.layout||[]).entries()){
   const cell=put('div','',row);cell.style.flex=l.width
   if(i===s.lane)cell.className='here'
   const glyph={left:'↰',right:'↱',through:'↑',slight_left:'↖',slight_right:'↗',reverse:'↶',none:'·'}
   const turn=l.turn?l.turn.split(';').map(t=>glyph[t]||'·').join(''):l.dir?'↑':'↕'
   put('b',turn,cell).style.transform=l.dir<0?'rotate(180deg)':''
   put('span',(l.measured?'':'~')+Number(l.width.toFixed(2))+' m',cell)
  }
  const turns=Object.entries(r.tags||{}).filter(([k])=>k.startsWith('turn:lanes'))
  put('p',(['mapped','lanes'].includes(r.widthSource)?'Mapped width.':'~ Estimated width.')+(r.directionEstimated&&r.lanes?' Direction split inferred.':'')+' '+(turns.length?turns.map(([k,t])=>k+' · '+t.replaceAll('|',' / ')).join(' · '):'Turn rules unknown.'))
  const cross=s.cross
  const refuge=cross?.island?'Mapped refuge':r.median?'Median '+(r.medianSource==='mapped'?'':'~')+r.median+' m':'Median unknown'
  put('p',refuge+' · '+(cross?(cross.signals?'Signals':cross.marked?'Marked':cross.tags.crossing==='unmarked'?'Unmarked':'Mapped')+' crossing '+length(dist(cross,a.s))+' away':'No crossing mapped within 35 m on this segment'))
  if(r.id)link('way',r.id,'Road '+r.id)
  if(cross)link(cross.kind||'node',cross.id,'Crossing')
  if(foot){
   const band=a.trialBand||bandAt(s)
   if(band){
    const longest=band.longest,original=band.road
    put('h2',a.trialBand?'Trial island · '+(original.name||'Selected road'):'What if one lane became an island?')
    put('p','Across this carriageway at '+a.pace+' m/s · longest leg '+Number(original.width.toFixed(2))+' → '+Number(longest.toFixed(2))+' m · time in lanes '+(original.width/a.pace).toFixed(1)+' → '+((original.width-band.width)/a.pace).toFixed(1)+' s. Model only.')
    put('button',a.trialBand?'Remove trial island':'Try island in 3D').onclick=()=>{
     trialMesh(T,a,a.trialBand?null:band)
     if(a.trialBand){desired=26;tilt=0}
     sheet.close()
    }
   }
  }
 }
 if(foot){
  if(!r&&a.trialBand)put('button','Remove trial island').onclick=()=>{removeTrial(a);sheet.close()}
  put('h2','Walk to a stop')
  if(!a.stops.length)put('p','No transit stop mapped in this patch. You can still walk freely.')
  for(const t of a.stops){
   const b=put('button',(terminal(t)?'Terminal · ':'')+t.name+' · '+Math.ceil(dist(t,a.s))+' m')
   b.onclick=()=>{chooseStop(a,t);sheet.close()}
  }
  if(a.target&&!a.returning){
   const o=a.target
   if(o.kind==='tile')put('p','Transit position from OpenFreeMap · detailed stop tags unavailable.')
   if(o.pin)put('p','Vehicle stopping point · curb position modeled.')
   if(o.tags.route_ref)put('p','Mapped routes · '+o.tags.route_ref)
   if(o.tags.shelter)put('p','Shelter · '+o.tags.shelter)
  }
  if(a.target&&!a.returning&&a.target.kind!=='tile')link(a.target.kind||'node',a.target.id,'Selected stop')
 }else put('button','Get out and walk').onclick=()=>{sheet.close();leaveCar(a)}
 put('p','The path is a simulation. Access, traffic, crossing conditions and signal phases are unverified. A terminal pin inside a building leads to its modeled exterior.')
 sheet.showModal();sheet.scrollTop=0
}
$('sectionClose').onclick=()=>sheet.close()
sheet.onclose=()=>{clock=performance.now();hud()}

function space(){
 forget();planet.p=(oldFrame?.p||active.p).slice();go(planet,maxRange)
}
function camera(t,dt){
 let f
 const parked=active===car&&car.gap<12&&!car.manual&&car.s.speed<.1||active.nav?.arrived&&!active.manual
 reveal+=((parked?1:0)-reveal)*(1-Math.exp(-2*dt))
 if(leg){
  const m=leg,ex=m.exit?(reduced?.35:1):0,clock=(t-m.start)/1000
  if(m.exit&&clock<ex){
   const u=ease(clock/ex)
   f=view(m.exit,mix(m.oldRange,normal(m.exit),u),m.orbit*(1-u),m.tilt*(1-u))
   m.from=f
  }else{
   if(m.exit)m.from=view(m.exit,normal(m.exit))
   const u=clamp((clock-ex)/m.seconds,0,1)
   f=transfer(m.from,view(active,m.to),u,m.span)
   if(u>=1){
    range=m.to;desired=m.board?.05*normal(active):(m.after??m.to)
    leg=null
   }
  }
 }else{
  if(centerLook){
   orbit*=Math.exp(-dt*6);tilt*=Math.exp(-dt*6)
   if(Math.abs(orbit)+Math.abs(tilt)<.0001)centerLook=false
  }
  range=Math.exp(mix(Math.log(range),Math.log(desired),1-Math.exp(-dt*(reduced?16:5))))
  if(Math.abs(range-desired)<.0001*range)range=desired
  f=view(active,range,orbit,tilt)
 }
 first=ride(active)&&!leg&&range<.108*normal(active)
 oldFrame=f
 const q=basis(f.p)
 cam.quaternion.copy(q).multiply(Q().setFromEuler(new T.Euler(-f.pitch,-f.yaw,0,'YXZ')))
 cam.position.copy(unit(f.p)).multiplyScalar(R+f.alt)
 cam.position.add(V(f.x,0,f.z).applyQuaternion(q)).add(V(0,0,f.r).applyQuaternion(cam.quaternion))
 const height=cam.position.length()-R
 if(height<1.75)cam.position.setLength(R+1.75)
 cam.fov=54+14*(f.wide||0)
 cam.updateProjectionMatrix();cam.updateMatrixWorld()
 const foot=ll(cam.position)
 surfaceAt(cam,foot,Math.max(height,1.75),dt,active.k===1&&gap(active.p,PORT)>410?active:null)
 sun.position.set(-.5,.52,-.7).applyQuaternion(q)
 sky.position.copy(unit(f.p))
 for(const a of vehicles.values())a.base.visible=a.base.position.distanceTo(cam.position)<65000
 // A modeled tender must never block or be mistaken for the reported ferry.
 if(ship&&fresh(ship.o)&&gap(ship.p,PORT)<175&&active!==launch&&leg?.prev!==launch)launch.base.visible=false
 port.root.visible=port.root.position.distanceTo(cam.position)<11500&&!(roaming&&active!==car&&active.owner!==car&&gap(roaming.p,PORT)<950)
 if(roaming)roaming.patch.root.visible=roaming.patch.root.position.distanceTo(cam.position)<11500&&active!==car&&active.owner!==car
}
function drivePort(){
 go(car)
 if(car.arrived&&!car.manual)drift=1
}
function newRun(){
 brake()
 const s=car.s
 Object.assign(s,port.spawn,{speed:0,steer:0,accel:0,odo:0,hit:''})
 car.covered=0;car.manual=car.arrived=false;syncCar(car,0)
 go(car)
}
function cancelRequest(){routeRequest?.abort();routeRequest=null}
let ordered=[],targetPort=null
function localPorts(p){
 ordered=orderPorts(ports,p)
 targetPort=ordered[0]
 feeds.watchPort(targetPort.p)
}
function paintRoute(a){
 if(a.path){a.path.removeFromParent();a.path.geometry.dispose();a.path.material.dispose()}
 a.drawFrame=a.patch.d.frame;a.drawAt=a.nav.at
 a.path=ribbon(T,a.nav,a.drawFrame);a.patch.root.add(a.path)
}
function setRoute(a,nav){
 a.s.yaw=heading(nav,0)
 a.nav=nav;a.manual=false;a.cruise=false
 a.patch.prepareHarbor?.(nav.end)
 a.s.speed=0;a.s.steer=0
 paintRoute(a)
 syncCar(a,0)
}
async function dropHere(p,trial){
 if(routeRequest){cancelRequest();hud();return}
 localPorts(p)
 const destination=targetPort
 const pin={...ground(p.slice(),trial?.name||'Drop point'),k:5,trial}
 // Capture the subpoint at the tap, even if the plane keeps moving.
 go(pin,360)
 const ctl=routeRequest=new AbortController()
 const signal=trial?ctl.signal:AbortSignal.any([ctl.signal,AbortSignal.timeout(43000)])
 hud()
 try{
  if(!trial)await Promise.race([feeds.watchPort(destination.p),new Promise(resolve=>setTimeout(resolve,2800))])
  signal.throwIfAborted()
  const [{roads},nav]=await Promise.all([import('./roam.js?v=walk3'),trial?null:requestRoute(p,destination,reports(feeds.rows[1]),signal).catch(()=>null)])
  signal.throwIfAborted()
  const patch=await roads(T,p,signal,nav,trial)
  if(ctl.signal.aborted){patch.dispose();return}
  if(roaming)archive=roaming
  scene.add(patch.root);align(patch.root,patch.d.frame.ll)
  roaming=wagon(patch)
  roaming.trial=trial;roaming.drop=p;roaming.port=destination
  if(nav)setRoute(roaming,nav)
  routeRequest=null;refreshAt=0;go(roaming)
  if(trial)say(trial.name+' · Tap Get out to walk',12)
  else if(!nav)say('No connected route yet · Choose a harbor or drive freely',9)
  else if(patch.distanceM>60)say('Road '+length(patch.distanceM)+' from the drop point',8)
 }catch(err){
  if(!ctl.signal.aborted){
   pin.problem=err.message.startsWith('No mapped')?'No mapped road within 100 km':'Road data unavailable here'
   routeRequest=null;hud()
  }
 }
}
async function reroute(port){
 const a=active
 if(a!==roaming||!port)return
 brake();cancelRequest();drift=0;desired=9.2
 const ctl=routeRequest=new AbortController()
 try{
  await Promise.race([feeds.watchPort(port.p),new Promise(resolve=>setTimeout(resolve,2800))])
  ctl.signal.throwIfAborted()
  const nav=await requestRoute(a.p,port,reports(feeds.rows[1]),ctl.signal)
  if(ctl.signal.aborted||a!==active)return
  if(gap(nav.start,a.p)>60)throw Error('Drive closer to a public road')
  a.port=port;setRoute(a,nav)
  until=0
 }catch(err){
  if(!ctl.signal.aborted)say('No connected drive · Try another harbor',5)
 }finally{if(routeRequest===ctl)routeRequest=null}
}
function landFromFlight(){dropHere(active.p.slice())}
function board(a){
 if(!vehicles.has(a.id))a=vehicle(a.o)
 if(active.k===4)a.parked=active
 if(!a.local)feeds.watchPort(a.p)
 go(a,normal(a),true)
}
function returnToCar(a){
 if(a.parked&&a.parked===roaming)go(roaming)
 else if(a.parked===car)drivePort()
 else dropHere(a.p.slice())
}
function boardable(){return ship&&fresh(ship.o)?ship:launch}
function via(o){
 if(o.k===2)go({...o,alt:12,yaw:0},165)
 else{if(!o.k)localPorts(position(o));else feeds.watchPort(o.p);go(vehicle(o))}
}
const media=$('image')
let mediaSrc=null,mediaTimer
function closeImage(){
 clearTimeout(mediaTimer)
 media.replaceChildren();$('frame').hidden=true
 if(mediaSrc)URL.revokeObjectURL(mediaSrc);mediaSrc=null
}
async function openImage(a,refresh=false){
 if(!refresh){
  $('frame').hidden=false
  label('caption',a.provider+' · requesting image')
 }
 try{
  if(refresh&&document.hidden)return
  const latest=feeds.rows[2].find(o=>o.id===a.id)||a
  const file=await cameraFrame(latest,!!a.video)
  if(active!==a||$('frame').hidden){URL.revokeObjectURL(file.url);return}
  const el=document.createElement(a.video?'video':'img')
  if(a.video)el.muted=el.autoplay=el.playsInline=el.loop=true
  if(mediaSrc)URL.revokeObjectURL(mediaSrc)
  el.src=mediaSrc=file.url;media.replaceChildren(el)
  label('caption',a.provider+' · '+age(file.at)+(a.video?' · clip':''))
 }catch{if(active===a)label('caption',mediaSrc?'Previous image · refresh failed':'Image unavailable')}
 finally{
  if(active===a&&!$('frame').hidden)mediaTimer=setTimeout(()=>openImage(a,true),1000*Math.max(90,a.refresh||300))
 }
}
$('dismiss').onclick=closeImage
function projected(p,alt=0,unclipped=false){
 const v=unit(p).multiplyScalar(R+alt)
 if(v.dot(cam.position)<R*R)return
 v.project(cam)
 if(v.z>1||v.z< -1||!unclipped&&(Math.abs(v.x)>1.04||Math.abs(v.y)>1.04))return
 return [(1+v.x)*w*.5,(1-v.y)*h*.5]
}
function plate(p,text,color,act){
 if(!p)return
 ctx.font='bold 13px Arial';ctx.textAlign='center'
 const b=ctx.measureText(text).width/2+12,x=clamp(p[0],b+10,w-10-b),y=clamp(p[1]-29,141,h-126)
 ctx.strokeStyle=color;ctx.lineWidth=1.4
 ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(x,y);ctx.stroke()
 ctx.beginPath();ctx.arc(...p,4,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
 ctx.beginPath();ctx.roundRect(x-b,y-15,b*2,30,9);ctx.fillStyle='#04121df0';ctx.fill();ctx.stroke()
 ctx.fillStyle=color;ctx.fillText(text,x,y+4.5)
 if(act)hits.push({x,y,b:b+2,act})
}
function mapLabels(r){
 chart.draw(planet.p,r,w,h,selected,p=>projected(p,0,true),hits,(o,d,focus)=>{
  if(focus&&r<380){gather();return}
  visit(o,d)
 })
 if(r<3900000&&!selected){
  ctx.save();ctx.translate(w/2,h/2);ctx.beginPath()
  ctx.moveTo(-9,0);ctx.lineTo(9,0);ctx.moveTo(0,-9);ctx.lineTo(0,9)
  ctx.lineWidth=4;ctx.strokeStyle='#001426';ctx.stroke()
  ctx.lineWidth=1.5;ctx.strokeStyle='#ffca89';ctx.stroke();ctx.restore()
 }
}
function draw(){
 ctx.clearRect(0,0,w,h);hits=[]
 const r=oldFrame.r
 if(leg){
  if(r>950&&active!==planet)plate(projected(active.p,active.alt),active===car?'Helsinki harbor':active.name,'#ffce86')
  return
 }
 if(comparing&&(active.k===4||active.k===6))return
 if(active.k===6){
  const a=active,t=a.target
  if(t){
   const goal=a.path.at(-1)||t
   const name=a.returning?'Car':terminal(t)?'Terminal':'Stop'
   if(!a.arrived)plate(projected(a.patch.d.frame.geo([goal.x,goal.z]),3.9),name+' · '+Math.ceil(dist(a.s,goal))+' m','#88eddd',()=>toggleWalk(a))
  }
  if(r>2)plate(projected(a.p,1.85),'You','#ffb36c')
  if(!a.returning&&r>6)plate(projected(a.owner.p,3.1),'Car','#ffb36c',()=>backToCar(a))
  return
 }
 if(driving()){
  if(active===car){
   if(car.gap>23||Math.abs(car.s.speed)>=1)plate(projected(pier,5),'⚓  '+length(car.gap),'#ffbe63')
   else{
    const a=boardable()
    plate(projected(a.p,6),a.name,'#83edff',()=>board(a))
   }
  }else if(active.nav&&!active.nav.arrived){
   const nav=active.nav
   const p=sample(nav,Math.min(nav.meters,nav.at+Math.max(20,r*.6)))
   plate(projected(p,2.6),'⚓  '+length(nav.meters-nav.at),'#ffbf6e')
  }else if(nearby&&fresh(nearby.o)){
   const v=nearby
   plate(projected(v.p,6),v.name,'#83edff',()=>board(v))
  }
  return
 }
 if(active===planet){
  chart.update(planet.p,r,cam.aspect)
  if(comparing){
   if(compareLabels)mapLabels(r)
   return
  }
  if(layer===1||layer===3||r<260){
   if(layer!==3)mapLabels(r)
   return
  }
 }
 if(r<260)return
 const cells=new Set()
 for(const k of [1,0,2]){
  const rows=feeds.rows[k]
  for(const o of rows){
   if(active.id===o.id||!fresh(o))continue
   const p=projected(r<300000&&k<2?position(o):o.p,k?5:o.alt??0)
   if(!p||p[1]<131||p[1]>h-120||p[0]>w-74&&p[1]<237)continue
   const [x,y]=p,u=Math.round(x/29),v=Math.round(y/29),key=u+v*1000
   if(cells.has(key)||cells.has(key-1)||cells.has(key+1000)||cells.has(key-1000)||cells.has(key+1))continue
   if(active!==planet&&Math.hypot(w/2-x,h/2-y)<43)continue
   cells.add(key)
   ctx.save();ctx.translate(x,y)
   if(k!==2)ctx.rotate(dir(o)*D-oldFrame.yaw)
   ctx.scale(.83,.83);ctx.lineWidth=3;ctx.lineJoin='round'
   ctx.fillStyle=colors[k];ctx.strokeStyle='#061324'
   ctx.stroke(icons[k]);ctx.fill(icons[k],'evenodd');ctx.restore()
   hits.push({x,y,b:19,act:()=>via(o)})
  }
 }
 if(ride(active)){
  const a=active
  ctx.beginPath();let prev
  for(const f of a.history){
   const p=projected(f.p,a.alt)
   if(p)ctx[prev&&f.at-prev.at<360000?'lineTo':'moveTo'](...p)
   prev=p?f:null
  }
  ctx.strokeStyle=colors[a.k];ctx.lineWidth=2;ctx.stroke()
  plate(projected(a.p,a.alt),a.name,colors[a.k],()=>go(a))
 }else if(active===planet){
  if(layer===0)mapLabels(r)
  if(suggested&&range>3900000&&!selected){
   const o=suggested
   plate(projected(position(o),o.alt),o.name+'  ↘',colors[0],()=>via(o))
  }
 }
}
function hud(){
 let a=active,n=a.name,status='UNSETTLED ATLAS',hint='',info='',primary='',other='',sourceLine='Esri · OpenFreeMap · © OpenStreetMap'
 $('places').hidden=!!leg||a!==planet
 $('layers').hidden=!!leg||a!==planet
 $('compare').hidden=!!leg||!!routeRequest||a!==planet&&a.k!==4&&a.k!==6
 if(leg){
  n=leg.to===maxRange?'Counter Earth':active===car?'Market Square':n
  status='CAMERA · '+length(Math.max(1,cam.position.length()-R))
  hint=leg.to===maxRange?'Pulling back':active===car?'Helenankatu  →  Helsinki harbor':a.k===4?'Descending to the road':a.k===0?'Approaching flight':a.k===1?'Approaching ship':'Approaching '+n
 }else if(a===planet){
  info=feeds.rows.map((g,i)=>(g.length?g.length.toLocaleString('en-US'):feeds.status[i]||'…')+' '+['planes','ships','cameras'][i]).join(' · ')
  const explore=selected||range<3900000
  if(explore){
   n=selected?.name||'Map pin'
   status=scaleName(range)+' · '+length(range)
   const scope=selected?.region||selected?.category||selected?.country
   info=coord(a.p)
   if(scope&&scope!==n)info+='\n'+scope
   primary='Gather data';choice=gather
   other=range<85000?'Drive here':'Zoom in'
   otherAction=range<85000?()=>dropHere(a.p.slice()):()=>zoom(.21)
   hint=range>120000?'Tap a city or zoom in for streets':chart.busy?'Reading local map…':chart.problem?'Limited map coverage · Tap to explore':'Tap a name · Pinch for detail'

  }else{
   primary=suggested?'Follow '+suggested.name:'Find a flight'
   const pick=suggested;choice=()=>pick?via(pick):browse(0)
   other='Cameras';otherAction=()=>browse(2)
   hint='Tap a plane or ship · Pinch to zoom'
  }
  if(explore)sourceLine='Esri · GeoNames · OpenFreeMap · © OpenStreetMap'
  else if(feeds.rows[0][0]?.provider==='AvioADSB'){
   sourceLine='AvioADSB · CC BY-NC 4.0 · Open Waters · Fintraffic'
   hint='Tap a name to zoom · Sampled flights'
  }else sourceLine='Blue Marble · OpenSky · Fintraffic · Open Waters · MBTA'
 }else if(ride(a)){
  const o=a.o,sec=(Date.now()-o.at)/1000
  const phase=!fresh(o)?'STALE':sec>(a.k?90:45)?'LAST REPORT':position(o)!==o.p?'ESTIMATE':a.k?'AIS REPORT':'FLIGHT FIX'
  status=a.local?'MODELED · HELSINKI':phase+' · '+age(o.at)
  info=[o.ms!=null?Math.round(o.ms/.514444)+' kt':'',!a.k&&o.alt!=null?feet(o.alt):'',Math.round(dir(o))+'°'].filter(Boolean).join(' · ')
  if(!a.k&&o.from&&o.to)info+='\n'+o.from+'  →  '+o.to
  if(range>normal(a)*3){
   primary='Approach '+n;choice=()=>go(a);other='Space';otherAction=space
   hint=length(range)+' from '+a.name
  }else{
   primary=first?'Pull outside':a.k?'Step on deck':'Enter cockpit'
   choice=()=>{desired=normal(a)*(first?1:.05);centerLook=true}
   if(a.k){
    const parked=a.parked===car||a.parked&&a.parked===roaming
    other=parked?'Return to car':'Drive ashore';otherAction=()=>returnToCar(a)
    hint=a.local?'Illustrative launch at Market Square':(parked?length(gap(a.parked.p,a.p))+' from car · ':coord(a.p)+' · ')+o.type
   }else{
    other='Drop below';otherAction=landFromFlight
    hint=targetPort?'⚓ '+targetPort.name+' · '+length(gap(a.p,targetPort.p))+' from drop':'Tap Drop below to find a road'
   }
  }
  sourceLine=a.local?'Modeled harbor · Esri · © OpenStreetMap':(a.k?o.provider||(o.id.startsWith('mb-')?'MBTA':'Fintraffic · CC BY 4.0'):o.provider?'AvioADSB · CC BY-NC 4.0':'planedata.io · OpenSky')+' · 3D model · Esri'
 }else if(a.k===2){
  status='PUBLIC CAMERA';info=coord(a.p);primary='Drive here';choice=()=>dropHere(a.p)
  other='Cameras';otherAction=()=>browse(2)
  sourceLine=a.provider+' · Esri · © OpenStreetMap'
 }else if(a.k===5){
  status='DROP POINT';info=coord(a.p)
  hint=a.problem||'Finding the nearest road'
  primary='Retry drop';choice=()=>dropHere(a.p,a.trial)
  other='Space';otherAction=space
  if(targetPort&&a.problem&&!a.trial){primary='Coast · '+targetPort.name;choice=()=>dropHere(targetPort.p)}
 }else if(a.k===6){
  const t=a.target,goal=a.path.at(-1)||t
  const tip=a.returning?'Car':terminal(t)?'Terminal':'Stop'
  n=a.returning?'Parked car':t?.name||'Explore on foot'
  status=a.arrived?'ARRIVED · '+tip.toUpperCase():a.trialBand?'WHAT IF · ISLAND':'ON FOOT · '+a.pace+' m/s'
  info=streetSummary(a)
  primary=a.returning&&dist(a.s,a.door)<1.7?'Get in':a.autowalk?'Pause':a.arrived?'At '+tip.toLowerCase():!t?'Find stops':a.paused?'Continue':a.returning?'Walk back':'Walk to '+tip.toLowerCase()
  choice=()=>toggleWalk(a)
  other=a.returning?'Stops':dist(a.s,a.door)<1.7?'Get in':'Back to car'
  otherAction=a.returning?openStreet:()=>backToCar(a)
  hint=a.blocked?'Blocked · Turn or change direction':a.paused?'Trial island · Paused':a.arrived?(a.returning?'Beside the car':terminal(t)?'Terminal exterior · Modeled approach':'At the stop · Tap for details'):!t?'No mapped stop nearby · Hold WALK to move':!a.path.length?'No clear path · Walk manually':(Math.ceil(dist(a.s,goal))+' m away · '+(a.autowalk?'Steer to take over':'Drag to look · Hold WALK to move'))
  if(a.dirty&&t&&!a.arrived&&!a.blocked)hint=Math.ceil(dist(a.s,goal))+' m away · Tap to plan a new path'
  if(a.returning&&dist(a.s,a.door)<1.7)hint='Beside the car'
  if(!a.dirty&&!a.arrived&&!a.paused&&!a.blocked&&t&&!a.returning&&a.path.length&&!a.hasCross)hint=Math.ceil(dist(a.s,goal))+' m · No mapped crossing on path'
  sourceLine='Modeled walk · © OpenStreetMap · OpenFreeMap · Esri'
  label('speed',a.pace)
 }else{
  const {s,patch}=a
  n=nearest(s.x,s.z,patch.d.names)?.r.name||a.nav?.port.name||'Atlas car'
  status=a===car?'HELSINKI · MARKET SQUARE':'FIELD DRIVE'
  info=length(a.covered)+' driven'
  if(!driving()){
   primary='Return to car';choice=()=>go(a)
   other='Space';otherAction=space
  }else if(a===car){
   if(a.gap<23&&Math.abs(s.speed)<1){
    const v=boardable()
    primary=v.local?'Board launch':'Board '+v.name;choice=()=>board(v)
    const showLaunch=!v.local&&gap(v.p,PORT)>=175
    other=showLaunch?'Local launch':'Ships';otherAction=showLaunch?()=>board(launch):()=>browse(1)
    if(underway&&underway.id!==v.id&&fresh(underway)&&!(v.o.ms>1.5)){
     const moving=underway
     const recent=Date.now()-moving.at<90000
     other=moving.name+'\n'+(recent?'~':'Last ')+Math.round(moving.ms/.514444)+' kt · '+length(gap(position(moving),a.p))
     otherAction=()=>board(vehicle(moving))
    }
    hint=v.local?'Illustrative launch · No nearby AIS report':length(gap(a.p,v.p))+' to '+v.name+' · AIS '+age(v.o.at)
   }else{
    info+='  ·  '+length(a.gap)+' to pier'
    hint=s.hit?'Blocked · Reverse and steer':a.manual?'Steer toward the yellow pier marker':'Hold GO to the pier · Arrows take over'
    if(a.manual){other='Restart approach';otherAction=newRun}
   }
  }else{
   const nav=a.nav,dest=a.port
   sourceLine='OSRM · © OpenStreetMap (ODbL) · OpenFreeMap · Esri'
   status='⚓ '+dest.name
   const v=nearby&&fresh(nearby.o)?nearby:null
   if(nav&&!a.manual&&!nav.arrived){
    const left=nav.meters-nav.at
    const live=dest.report
    info=length(left)+' to harbor · '+length(a.covered)+' driven'
    if(a.covered<1)info=length(a.patch.distanceM)+' from drop · '+length(left)+' by road'
    hint=live&&fresh(live.o)?live.o.name+' · '+age(live.o.at)+' at '+dest.name:'No recent ship at '+dest.name+' · Tap ⚓ for options'
    primary=a.cruise?'Pause drive':'Drive to harbor'
    choice=()=>{drive();a.cruise=!a.cruise;if(!a.cruise){s.speed=0;desired=9.2}}
    other='Speed ×'+nav.rate
    otherAction=()=>{
     drive()
     nav.rate=nav.rate===1?8:nav.rate===8?40:nav.rate===40&&nav.meters>30000?200:1
     desired=nav.rate>12?92:nav.rate>1?23:9.2
    }
   }else{
    hint=s.hit?'Reverse or steer clear':nav?.arrived&&!a.manual?'At '+dest.name+' · No recent ship within reach':'Hold GO or choose a connected route'
    primary=nav?.arrived&&!a.manual?'Other harbors':'Route to '+dest.name
    choice=nav?.arrived&&!a.manual?()=>browse(4):()=>reroute(dest)
    other='Harbors';otherAction=()=>browse(4)
    if(v){
     primary='Board '+v.name;choice=()=>board(v)
     hint=length(gap(v.p,a.p))+' to '+v.name+' · '+age(v.o.at)
    }else if(nav?.arrived&&!a.manual){other='Ships';otherAction=()=>browse(1)}
   }
  }
  if(driving()){
   const st=streetAt(a.patch.d,s)
   if(st?.r.name)n=st.r.name
   if(st)info=streetSummary(a,st)+(a.nav?'\n'+info:'')
  }
  label('speed',Math.round(Math.abs(s.speed)*3.6)+'')
 }
 if(driving()&&a.trial&&!a.nav&&a.covered<1){
  status=a.trial.name+' · PARKED'
  hint='Get out to walk · Tap lane info for sources'
  primary='Route to harbor'
 }
 const road=a===roaming&&driving()
 $('exitCar').hidden=!driving()||!!routeRequest
 $('eye').hidden=!walking()
 label('eye',desired>1?'Eye':'Above')
 document.body.classList.toggle('onFoot',walking())
 $('speed').title=walking()?'Change walking pace':'Speed'
 $('speed').disabled=!walking()
 $('speed').setAttribute('aria-label',walking()?'Walking pace '+a.pace+' meters per second':'Car speed')
 $('metrics').classList.toggle('streetInfo',walking()||driving())
 label('goPedal',walking()?'WALK':'GO')
 $('harbors').hidden=!road
 if(routeRequest){
  primary='';other=road?'Cancel route':'Cancel drop'
  otherAction=()=>{cancelRequest();if(a.k===5)a.problem='Drop paused';hud()}
  hint=road?'Checking the road route':a.trial?'Approaching '+a.trial.name:(targetPort?'Roads below · ⚓ '+targetPort.name:'Finding a road')
 }
 if(performance.now()<until&&!leg)hint=notice
 label('name',n);label('status',status);label('metrics',info)
 label('hint',hint);label('credit',sourceLine)
 $('metrics').disabled=!!leg||active.k!==0&&!walking()&&!driving()
 $('metrics').classList.toggle('drop',!leg&&active.k===0)
 $('primary').hidden=!primary;$('other').hidden=!other
 $('actions').hidden=!primary&&!other
 label('primary',primary);label('other',other)
 $('pedals').hidden=!driving()&&!walking()
}
for(const [id,resolve] of [['primary',()=>choice],['other',()=>otherAction]]){
 const button=$(id)
 let down
 button.onpointerdown=()=>{down=resolve()}
 button.onpointercancel=()=>{down=null}
 button.onclick=e=>{
  const act=e.detail&&down?down:resolve()
  down=null;act?.()
 }
}
$('metrics').onclick=()=>{if(active.k===0&&!leg)landFromFlight();else if(driving()||walking())openStreet()}
$('eye').onclick=()=>{desired=desired>1?.08:28;tilt=0}
$('speed').onclick=()=>{if(walking()){active.pace=active.pace===1?.8:active.pace===.8?1.3:active.pace===1.3?2:1;hud()}}
$('exitCar').onclick=()=>{if(driving())leaveCar(active)}

$('home').onclick=space
$('plus').onclick=()=>zoom(.39)
$('minus').onclick=()=>zoom(2.6)
const taps=new Map()
let start=null
function spread(){
 const [a,b]=[...taps.values()]
 return b?Math.max(5,Math.hypot(a.x-b.x,a.y-b.y)):0
}
function tap(x,y){
 const hit=hits.slice().reverse().find(p=>Math.abs(p.x-x)<=p.b&&Math.abs(p.y-y)<21)
 if(hit){hit.act();return}
 if(leg)return
 if(active===planet){
  const ray=new T.Raycaster()
  ray.setFromCamera({x:x/w*2-1,y:1-y/h*2},cam)
  const v=ray.ray.intersectSphere(new T.Sphere(V(),R),V())
  if(v){
   const p=ll(v)
   if(Math.abs(p[1])<84){forget();planet.p=p;go(planet,Math.max(65,range*.24))}
  }
 }else if(ride(active)){
  if(range>normal(active)*3)go(active)
  else{desired=normal(active)*(first?1:.05);centerLook=true}
 }
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);taps.set(e.pointerId,e)
 start=taps.size===1?e:null
}
canvas.onpointermove=e=>{
 if(!taps.has(e.pointerId))return
 const prev=taps.get(e.pointerId),d=spread(),dx=e.x-prev.x,dy=e.y-prev.y
 taps.set(e.pointerId,e)
 if(d){zoom(d/spread());return}
 if(start&&Math.hypot(e.x-start.x,e.y-start.y)<4)return
 start=null
 if(leg)return
 if(active===planet){
  forget()
  const k=range/R/h/D
  planet.p=[wrap(planet.p[0]-dx*k/Math.max(.12,Math.cos(planet.p[1]*D))),clamp(planet.p[1]+dy*k,-83.9,83.9)]
 }else{
  drift=0;centerLook=false
  orbit=first?clamp(orbit-dx*.006,-1.26,1.26):turn(orbit-dx*.009)
  tilt=clamp(tilt+(first?-1:1)*dy*.005,-.5,1.04)
 }
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(!taps.delete(e.pointerId))return
 if(start&&e.type==='pointerup')tap(e.x,e.y)
 start=null
}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.003,-.6,.6)))},{passive:false})
const keys={ArrowUp:'go',ArrowLeft:'left',ArrowRight:'right',ArrowDown:'back',KeyW:'go',KeyS:'back',KeyA:'left',KeyD:'right'}
window.onkeydown=e=>{
 if(comparing){if(e.key==='Escape')closeComparison();return}
 if($('drawer').open||$('field').open||$('streetSheet').open)return
 if(keys[e.code]&&!e.repeat)press(e.code,keys[e.code])
 if(e.key==='='||e.key==='+')zoom(.5)
 if(e.key==='-')zoom(2)
 if(e.key==='Escape')space()
}
window.onkeyup=e=>release(e.code)
window.addEventListener('resize',()=>{
 const full=desired>=maxRange*.99
 resize()
 if(full)desired=maxRange
 if(comparing)showComparison()
})
function browse(k){
 brake();searchKind=k;$('query').value=''
 $('notes').hidden=k>=0;$('directory').hidden=k<0
 if(k===4)ordered=orderPorts(ports,active.p)
 if(k>=0)results()
 if(!$('drawer').open)$('drawer').showModal()
 $('drawer').scrollTop=0
}
function results(){
 const k=searchKind,q=$('query').value.toLowerCase().trim(),out=$('results')
 out.replaceChildren()
 webRequest?.abort();$('online').replaceChildren()
 $('wideSearch').hidden=k!==3||q.length<2
 $('morePlaces').disabled=false
 const add=(name,text,fn)=>{
  const b=document.createElement('button'),s=document.createElement('small')
  b.textContent=name;s.textContent=text;b.append(s);b.onclick=()=>{$('drawer').close();fn()}
  out.append(b)
 }
 ;[...$('filters').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===k))
 $('query').placeholder=['Flight or airport','Name or vessel type','City or source','Country, town or coordinates','Search harbors'][k]
 $('query').setAttribute('aria-label',k===3?'Search places':'Search reports')
 if(k===4){
  const ships=reports(feeds.rows[1])
  let count=0
  if(!q&&active===roaming){
   const [live]=withShips(ordered.filter(p=>p.d<1000000),ships,1)
   if(live&&live!==ordered[0]){
    const v=docked(live,ships)
    add('⚓ '+live.name+' · '+v.o.name,length(live.d)+' direct · nearest known report · '+age(v.o.at),()=>reroute(live))
   }
  }
  for(const port of ordered){
   if(!port.name.toLowerCase().includes(q))continue
   const v=docked(port,ships)
   add(port.name,length(port.d)+' direct · '+(v?v.o.name+' · '+age(v.o.at):'Check reports'),()=>active===roaming?reroute(port):dropHere(port.p))
   if(++count===50)break
  }
 }else if(k===3){
  const pin=coordinate(q)
  if(pin)add('Explore coordinates',pin.name,()=>visit(pin))
  const matches=index?(q?index.search(q,40):['Cuba','Honduras','Knoxville, Tennessee'].map(q=>index.search(q,1)[0]).filter(Boolean)):[]
  if(!index){
   if(indexFailed)add('Retry place index','Or search online below',startIndex)
   else out.textContent='Opening the world index…'
  }
  const addPlace=o=>add(placeLabel(o,matches),[o.kind==='country'?'Country / territory':o.region,o.country===o.name?'':o.country,o.pop?o.pop.toLocaleString('en-US'):''].filter(Boolean).join(' · '),()=>visit(o))
  const custom=[['At the Stop · Atlanta',()=>visit({p:stop,name:'At the Stop',range:350,kind:'landmark'})],['Helsinki harbor',drivePort]]
  if(roaming&&!q)add('Return to parked car',coord(roaming.p),()=>go(roaming))
  for(const site of trials)if(!q||site.name.toLowerCase().includes(q))add('Walk · '+site.name,'Park beside a mapped transit stop or terminal',()=>dropHere(site.p,site))
  for(const o of matches)addPlace(o)
  for(const [name,fn] of custom)if(name.toLowerCase().includes(q))add(name,'Atlas site',fn)
  if(!q&&index)for(const o of closePlaces(index.places.filter(o=>o.kind==='city'),active.p,200000,5))addPlace(o)
  if(!out.childElementCount)out.textContent='No local match. Try extended search.'
 }else{
  const near=active.p
  const rows=feeds.rows[k].filter(o=>fresh(o)&&[o.name,o.from,o.to,o.type,o.provider].join(' ').toLowerCase().includes(q))
  const sorted=rows.map(o=>[gap(o.p,near),o]).sort((a,b)=>a[0]-b[0])
  let offset=0
  const more=()=>{
   out.lastElementChild?.matches('.more')&&out.lastElementChild.remove()
   for(const [d,o] of sorted.slice(offset,offset+60)){
   add(o.name+(o.from&&o.to?' · '+o.from+' → '+o.to:''),length(d)+' · '+details(o),()=>via(o))
   }
   offset+=60
   if(offset<sorted.length){
    const next=document.createElement('button')
    next.className='more';next.textContent='Show more · '+(sorted.length-offset)+' remaining'
    next.onclick=more;out.append(next)
   }
  }
  more()
 }
 if(!out.childElementCount)out.textContent=feeds.status[k]||'No matching reports'
}
$('harbors').onclick=()=>browse(4)
$('list').onclick=()=>browse(active===planet?3:active.k===1?1:0)
$('query').onkeydown=e=>{
 if(e.key==='Enter'&&searchKind===3){
  e.preventDefault()
  const first=$('results').querySelector('button')
  if(first)first.click()
  else if(!$('wideSearch').hidden)$('morePlaces').click()
 }
}
$('morePlaces').onclick=async()=>{
 const node=$('online'),ctl=webRequest=new AbortController()
 $('morePlaces').disabled=true
 node.textContent='Checking GeoNames…'
 try{
  const rows=await widerSearch($('query').value,ctl.signal)
  if(ctl.signal.aborted)return
  node.textContent=rows.length?'Open-Meteo · GeoNames':'No further matches'
  for(const o of rows){
   const b=document.createElement('button')
   b.textContent=[o.name,o.region,o.country].filter(Boolean).join(' · ')
   b.onclick=()=>{$('drawer').close();visit(o)}
   node.append(b)
  }
 }catch{if(!ctl.signal.aborted)node.textContent='Online search unavailable. Try again.'}
 finally{if(!ctl.signal.aborted)$('morePlaces').disabled=false}
}
$('about').onclick=()=>browse(-1)
$('close').onclick=()=>$('drawer').close()
$('query').oninput=results
;[...$('filters').children].forEach((b,i)=>b.onclick=()=>browse(i))
let nextUI=0,init=location.hash
// Repaint settled local views sparingly. Keep input, labels and reports live.
// Slow GPUs trade render resolution for movement without shrinking labels.
let lastPaint=0,lastPose=''
function renderWorld(t,dt){
 const street=active.k===4||active.k===6
 const settled=street&&!leg&&range===desired&&!pressed.size&&!pulses.size&&!active.autowalk&&!active.s.speed
 if(settled){
  const pose=[active.k,range,orbit,tilt,active.yaw,active.s.x,active.s.z,!!active.trialBand,active.target?.id,w,h].join('/')
  if(pose===lastPose&&t-lastPaint<800)return
  lastPose=pose
 }else lastPose=''
 if(!settled&&dt>.075&&dt<.56){
  if(++lagFrames>=5&&pixelBudget>155000){
   lagFrames=0
   pixelBudget=Math.max(155000,Math.min(w*h*nativeRatio**2*.68,pixelBudget*.68))
   nativeRatio=Math.min(devicePixelRatio,1.65,Math.sqrt(pixelBudget/(w*h)))
   renderer.setPixelRatio(nativeRatio)
  }
 }else if(dt<.044)lagFrames=0
 lastPaint=t
 renderer.render(scene,cam)
}
function frame(t){
 requestAnimationFrame(frame)
 if(document.hidden)return
 if($('field').open||$('drawer').open||$('streetSheet').open){last=0;return}
 const dt=last?Math.min(.55,(t-last)/1000):1/60
 last=t;elapsed+=dt
 if(elapsed>=refreshAt)recommend()
 if(init){
  if(init.startsWith('#walk=')){
   const site=trials.find(t=>t.slug===init.slice(6))
   init=''
   if(site)dropHere(site.p,site)
  }
  if(init.startsWith('#compare=')){
   const ref=checks.find(o=>o.slug===init.slice(9))
   init=''
   if(ref)example(ref)
  }
  if(init.startsWith('#map=')&&init.split(',').length!==4){
   const [y,x,r]=init.slice(5).split(',').map(Number)
   init=''
   if(Math.abs(y)<84&&Math.abs(x)<=180&&r>0)visit({name:'Map pin',p:[x,y],kind:'point'},r)
  }
  if(init==='#deck'&&feeds.rows[1].length){board(vehicle(feeds.rows[1].reduce((a,b)=>gap(a.p,planet.p)<gap(b.p,planet.p)?a:b)));init=''}
  if(init==='#cockpit'&&suggested){localPorts(position(suggested));board(vehicle(suggested));init=''}
  if(init==='#drive'&&suggested){dropHere(position(suggested));init=''}
  if(/^#drive=/.test(init)){const [lat,lon]=init.slice(7).split(',').map(Number);if(Math.abs(lat)<84&&Math.abs(lon)<=180)dropHere([lon,lat]);init=''}
  if(init==='#land'){browse(3);init=''}
 }
 drive()
 port.update(elapsed);roaming?.patch.update(elapsed)
 for(const a of vehicles.values()){
  if(a!==ship&&a!==nearby&&a!==launch&&a!==active&&a!==leg?.prev&&a!==attached)remove(a)
  else updateVehicle(a,dt)
 }
 if(ride(active))attached=active
 if(archive&&!leg){archive.patch.dispose();archive=null}
 camera(t,dt)
 renderWorld(t,dt)
 if(t>=nextUI||leg){hud();nextUI=t+100}
 if(!leg&&compareOnArrival){
  compareOnArrival=false
  if(active===planet)showComparison()
 }
 draw()
}
document.addEventListener('pointerdown',()=>init='',{once:true,capture:true})
requestAnimationFrame(frame)
