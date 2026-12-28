'use strict';
(()=>{
const $=id=>document.getElementById(id),T=THREE,R=River,V=T.Vector3,canvas=$('view'),{min,max,abs,sin,cos,PI,hypot}=Math
const clip=(v,a,b)=>min(b,max(a,v)),mix=(a,b,w)=>a+(b-a)*w
const dialog=()=>document.querySelector('dialog[open]')
let renderer
try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})}
catch(e){$('status').textContent='3D requires WebGL. Open in Chrome or Safari.';return}
let scene=new T.Scene(),camera=new T.OrthographicCamera(-7,7,7,-7,.1,170),env=reach(scene)
const eye=makeEye(scene)
let first=true,netView=false,rush,lookId=null
const pov=()=>first&&!!state.player
const movingChair=()=>['fly','seat'].includes(state.returnTrip?.stage)
function silence(){if(rush)rush(state,false)}
renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFShadowMap
let state,history=[],commands=[],seq=0,dirty=true,playing=false,speed=0,watch=-1,view=0,yaw=0,tilt=0,zoom=1,aim=null,shadow='',elapsed=0,last=0,prev=0
let W,H,aspect,slow=false,lag=0,traces=[],sound=false,audio,toast='',expiry=0,backup=null
function dimensions(){
 W=innerWidth;H=innerHeight;aspect=W/H;renderer.setPixelRatio(min(2,devicePixelRatio,Math.sqrt((slow?410000:1150000)/(W*H))))
 renderer.setSize(W,H);aim=null;shadow='';dirty=true
}
dimensions();addEventListener('resize',dimensions)
const say=(str,sec=1.6)=>{toast=str;expiry=performance.now()+sec*1000;dirty=true}
function tone(h,d=.17,g=.054,to=h*.65,wait=0){
 if(!audio||!sound||document.hidden)return
 let o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+wait
 o.type='triangle';o.frequency.setValueAtTime(h,t);o.frequency.exponentialRampToValueAtTime(to,t+d)
 v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g,t+.008);v.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(v).connect(audio.destination);o.start(t);o.stop(t+d+.01)
}
$('sound').onclick=()=>{try{audio??=new AudioContext();audio.resume();rush??=waterAudio(audio);sound=!sound;if(!sound)silence();$('sound').setAttribute('aria-pressed',sound);$('waves').setAttribute('d',sound?'M16 7q6 5 0 10M19 4q9 8 0 16':'m17 9 5 6m0-6-5 6');tone(420)}catch{say('Sound unavailable')}}
function setText(id,str){let el=$(id);if(el.textContent!==String(str))el.textContent=str}
const show=d=>{silence();$(d).showModal();last=0}
for(let d of document.querySelectorAll('dialog'))d.onclose=()=>{last=0;dirty=true}
$('how').onclick=()=>show('guide')
$('scenario').onclick=()=>show('select')
const requested=R.cases.findIndex(c=>location.hash==='#'+c.title.toLowerCase().replaceAll(' ','-'))
const initial=requested<0?6:requested
R.cases.forEach((c,i)=>{
 let b=document.createElement('button')
 b.innerHTML=c.title+' · '+c.n+' people · '+(c.flow+(c.pulse||0)).toFixed(1)+' m/s<span>'+c.note+'</span>'
 b.onclick=()=>{$('select').close();location.hash=c.title.toLowerCase().replaceAll(' ','-');start(i)}
 $('list').append(b)
})
addEventListener('hashchange',()=>{let i=R.cases.findIndex(c=>location.hash==='#'+c.title.toLowerCase().replaceAll(' ','-'));if(i>=0&&state.idx!==i)start(i)})
function home(){netView=false;eye.reset();watch=-1;view=0;yaw=tilt=0;zoom=1;aim=null;dirty=true}
function start(i){
 $('scrub').max=R.duration*R.hz;clearStick()
 featured=-1;home();state=R.start(i);playing=false;elapsed=last=seq=0;toast='';shadow='';backup=null
 commands=[];history=[R.copy(state)]
 // Preserve the whole fall for replay and start at the first rescue window.
 while(state.entry<0&&state.frame<R.duration*R.hz)step()
 if(state.entry>=0)seek(state.entry+R.settleFrames)
 $('scenario').firstElementChild.textContent=R.cases[i].title
 Array.from($('list').children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
}
function status(v){
 if(state.seated&&(v.chairUser||v.id===-2))return v.id===-2?'With Mara':'In her chair'
 if(state.returnTrip?.stage==='fly'&&v.id===-2)return 'In transit'
 if(v.id===-2)return v.mode==='climb'?'Coming ashore': v.mode==='safe'?'Recovered':v.mode==='deck'?'With Mara':state.player?.tow===-2?'Towing':'Drifting'
 if(v.mode==='swim'&&state.player?.tow===v.id)return 'In tow'
 if(v.mode==='safe')return ({tow:'You rescued',pair:'Helped ashore',line:'Line rescue',partner:'Helped ashore',barrier:'Barrier rescue',bank:'Reached bank'})[v.why]||'Ashore'
 if(v.mode==='deck')return 'On deck'
 if(v.mode==='climb')return 'Climbing out'
 if(v.mode==='fall')return 'Falling'
 if(v.mode==='haul')return 'On a line'
 if(v.grip)return 'On barrier'
 if(state.tear<0&&v.z>171)return 'At the net'
 if(v.energy<.08)return 'Exhausted'
 return v.link>=0?'With '+state.people[v.link].name:'Swimming'
}
function roster(){
 let n=R.count(state),people=$('people')
 let baseline=R.start(state.idx)
 while(baseline.frame<state.frame)R.step(baseline)
 let ref=R.count(baseline)
 people.replaceChildren()
 for(let p of [state.people[state.mara],state.chair,...state.people.filter(v=>!v.chairUser).sort((a,b)=>(a.mode==='safe')-(b.mode==='safe')||b.z-a.z)]){
 let b=document.createElement('button')
 b.innerHTML=(p.passed?'● ':'')+p.name+' · '+max(0,p.z-2).toFixed(1)+' m<span>'+status(p)+'</span>';b.dataset.state=p.mode
 b.onclick=()=>{$('roster').close();follow(p.id)}
 people.append(b)
 }
 setText('recap',state.ever+' entered · '+n.safe+' ashore · '+n.passed+' crossed 38 m · '+n.through+' passed the net · '+state.tows+' towed in · '+state.lifts+' pairs landed. Without you, '+ref.safe+' ashore at this time.')
 show('roster')
}
$('roll').onclick=$('stats').onclick=roster
function step(){
 R.step(state)
 while(seq<commands.length&&commands[seq].f===state.frame){
 let e=commands[seq++];R.act(state,e.k,e.id)
 }
 if(state.frame%60===0&&!history[state.frame/60])history[state.frame/60]=R.copy(state)
}
function seek(frame){
 eye.reset();keys.clear();clearStick()
 frame=clip(Math.round(frame),0,+$('scrub').max)
 let i=min(Math.floor(frame/60),history.length-1)
 state=R.copy(history[i]);seq=0;while(seq<commands.length&&commands[seq].f<=state.frame)seq++
 while(state.frame<frame)step()
 dirty=true;elapsed=last=0;toast='';aim=null;shadow='';featured=-1
}
const subject=id=>R.subject(state,id)
const valid=v=>R.canRing(state,v)
function pickTarget(){
 let p=state.player
 let list=state.people.filter(v=>R.towable(state,v))
 if(p)list.sort((a,b)=>hypot(p.x-a.x,p.z-a.z)-hypot(p.x-b.x,p.z-b.z))
 else list.sort((a,b)=>Number(b.chairUser)-Number(a.chairUser)||b.z-a.z)
 let wanted=subject(watch)
 return R.towable(state,wanted)?wanted:list[0]||(R.towable(state,state.chair)?state.chair:null)
}
function follow(id){
 let v=subject(id)
 if(state.player){
  if(state.player.tow!==-1){say('Finish this tow or release first.');return}
  if(R.towable(state,v)){doAction('aim',id);return}
  say(v.name+' · '+status(v));return
 }
 let previous=watch;home();watch=id===previous?-1:id
}
$('mara').onclick=()=>follow(state.mara)
$('chair').onclick=()=>follow(-2)
$('jump').onclick=()=>{
 let target=pickTarget();if(!target)return
 home();doAction('jump',target.id)
}
$('bank').onclick=()=>doAction('bank')
$('letgo').onclick=()=>doAction('letgo')
$('aim').onclick=()=>{let a=R.towable(state,subject(state.player?.goal))?subject(state.player.goal):pickTarget();if(a)doAction('aim',a.id)}
$('past').onclick=()=>{
 playing=false;home();seek(0)
 while(!R.count(state).passed&&state.frame<60*R.hz)step()
 let end=state.frame+90
 while(!state.people[state.mara].passed&&state.frame<end&&state.frame<60*R.hz&&R.count(state).passed)step()
 let v=state.people[state.mara]
 if(!v.passed)v=state.people.filter(p=>p.passed).sort((a,b)=>b.z-a.z)[0]
 if(v){watch=v.id;say(v.name+' crossed 38 m. Still in view.')}
 else say('Nobody crossed 38 m in the first minute.')
 dirty=true
}
function atNet(){
 playing=false;home();seek(0)
 while(state.netLoad<.48&&state.tear<0&&state.frame<60*R.hz)step()
 netView=true;dirty=true;last=0
}
$('net').onclick=atNet
$('transfer').onclick=()=>{
 home()
 if(!state.returnTrip)doAction('bring')
 else doAction('seat')
}
function doAction(k,id=-1){
 if(!R.act(state,k,id)){say(k==='throw'?'No free line or already held.':'Action unavailable.');return}
 commands=commands.filter(e=>e.f<=state.frame);commands.push({k,id,f:state.frame});seq=commands.length
 history.length=Math.floor(state.frame/60)+1;if(state.frame%60===0)history[state.frame/60]=R.copy(state)
 
 if(k==='bring'||k==='seat'||k==='jump'||k==='aim'||k==='bank'){eye.align();toast='';playing=true;last=0}
 if(k==='boom'){say('Barrier opening 19 m downstream.');tone(149,.25)}
 if(k==='throw'){featured=id;featureEnd=state.time+2.25;say('Line to '+state.people[id].name+(state.people[id].link>=0?' and '+state.people[state.people[id].link].name:'')+'.',2.4);tone(375,.27,.077,95)}
 if(k==='jump'||k==='stroke'||k==='aim'||k==='bank'||k==='letgo'||k==='throw'||k==='boom'){
  if(!playing)last=0
  playing=true
  if(k==='jump'||k==='aim'||k==='bank')toast=''
 }
 dirty=true
}
function cast(){
 let target=valid(subject(watch))?subject(watch):state.people.filter(valid).sort((a,b)=>b.z-a.z+5*(a.strength-b.strength))[0]
 if(target)doAction('throw',target.id)
}
$('fall').onclick=()=>{home();seek(0);playing=true}
$('boom').onclick=()=>doAction('boom')
$('rope').onclick=cast
$('scrub').oninput=e=>{playing=false;seek(+e.target.value)}
$('reset').onclick=()=>start(state.idx)
$('cam').onclick=()=>{if(state.player){releasePad();first=!first;aim=null;eye.reset();dirty=true;return}let next=watch!==-1?0:(view+1)%3;home();view=next}
$('track').onclick=home
$('rate').onclick=()=>{speed=({0:0.25,0.25:0.5,0.5:1,1:2,2:0})[speed];dirty=true}
function done(){return !state.player&&state.people.every(v=>v.mode==='safe')&&state.seated}
$('play').onclick=()=>{
 if(done()){backup=R.count(state);home();seek(0);playing=true}else playing=!playing
 last=0;dirty=true
}
function message(n){
 if(toast&&performance.now()<expiry)return toast
 let player=state.player
 if(!player&&movingChair())return state.returnTrip.stage==='seat'?'Lifting Mara into the chair.':'Returning the chair to Mara.'
 if(!player&&state.returnTrip?.stage==='ready')return 'Chair beside Mara. Tap Seat Mara.'
 if(!player&&state.seated&&watch===state.mara)return 'Mara is back in her chair.'
 if(!player&&state.chair.mode==='safe'&&state.people[state.mara].mode==='safe'&&!state.returnTrip)return 'Both ashore. Tap Bring chair.'
 if(player){
  if(player.mode==='climb')return 'Coming ashore.'
  if(player.mode==='jump')return first?'Left to swim · Right to look':'You wear yellow. Drag to swim.'
  if(player.returning)return R.wall(player.z)?'Wall · heading for the next gap.':'Swimming for the bank.'
  if(player.tow!==-1)return 'Towing '+subject(player.tow).name+' · Swim to shore.'
  if(player.assist&&R.towable(state,subject(player.goal)))return 'Reaching '+subject(player.goal).name+' · Drag to steer.'
  return first?'Left to swim · Right to look':'Drag to swim. Tap a target to follow.'
 }
 if(netView){
  if(state.tear>=0)return 'Net torn · '+n.through+' through. Jump in.'
  return state.netLoad>0?'Net at '+Math.round(state.netLoad*100)+'% load.'+(playing?'':' Press Play.'):'The net held. Drag back to rewind.'
 }
 if(watch!==-1){let p=subject(watch);return p.name+' · '+status(p)+' · '+max(0,p.z-2).toFixed(1)+' m'}
 if(done())return 'Everyone ashore. Wheelchair recovered.'
 if(n.safe===state.people.length)return 'All ashore. Recover the chair.'
 if(state.entry>=0&&n.passed>0){
  if(state.tear>=0)return 'Net torn · '+n.through+' past 170 m.'
  let net=state.people.filter(v=>v.z>171&&v.mode==='swim').length
  return net?net+' at the net. Jump in or throw a ring.':n.passed+' crossed 38 m. Follow anyone.'
 }
 if(!state.frame)return 'The entire crowd will fall in.'
 if(!state.failed)return 'Joint at '+Math.round(100*state.ratio)+'% of capacity.'
 if(state.entry<0)return 'The centre joint gave way.'
 if(!state.throws&&state.ever===n.water&&state.frame-state.entry<88)return 'All '+n.water+' in. Jump in to reach Mara.'
 if(state.broken&&state.people.some(v=>abs(v.z-21)<3&&valid(v)))return 'Barrier broken. Tap swimmers to help.'
 if(state.idx===2&&state.flow>4.7)return 'Second surge. Tap to throw a ring.'
 if(state.impact<4&&!state.throws)return 'Tap a swimmer to throw a ring.'
 if(n.water)return state.throws?state.throws+' thrown · '+state.lifts+' pairs ashore.':state.lifts+' pairs ashore · Tap a swimmer to help.'
 return 'Check the roll call.'
}
function hud(){
 let n=R.count(state),used=R.lines(state)
 document.body.classList.toggle('eyes',pov())
 $('pov').hidden=!pov()
 if(pov()){
  let v=state.player
  setText('readout','Current '+R.current(state,v.x,v.z).toFixed(1)+' m/s')
  $('strength').firstElementChild.style.transform='scaleX('+v.energy+')'
 }
 for(let [id,key] of Object.entries({on:'deck',wet:'water',safe:'safe',out:'passed'}))setText(id,n[key])
 setText('status',message(n));let focus=state.player||subject(watch)||state.people.filter(v=>v.mode==='swim').sort((a,b)=>b.z-a.z)[0]
 setText('flow',focus&&focus.z>=40||state.player?Math.round(focus.z-2)+' m ↓':state.flow.toFixed(1)+' m/s');setText('clock',state.time.toFixed(1)+' s')
 if(state.frame>=+$('scrub').max)$('scrub').max=state.frame+R.duration*R.hz
 $('scrub').value=state.frame;setText('rate',speed?speed+'×':'Auto')
 setText('play',playing?'Pause':done()?'Replay':state.frame?'Play':'Run')
 setText('dry',state.failed&&n.deck?'Falling':'On deck')
 $('boom').classList.toggle('broken',state.broken);$('boom').disabled=state.boom>=0||done();setText('boom',state.broken?'Broken':state.boom>=0?state.time-state.boom>1.05?'Rigged':'Opening':'Barrier')
 $('rope').disabled=done()||used>=3||!state.people.some(valid);setText('rope','Ring · '+(3-used))
 let p=state.player,target=pickTarget()
 let ready=!p&&state.chair.mode==='safe'&&state.people[state.mara].mode==='safe'&&!state.seated
 $('transfer').hidden=!ready;$('transfer').disabled=movingChair()
 setText('transfer',({fly:'In flight',ready:'Seat Mara',seat:'Lifting'})[state.returnTrip?.stage]||'Bring chair')
 $('net').classList.toggle('hot',state.tear>=0||state.netLoad>.75)
 setText('net',state.tear>=0?'Net torn ↺':state.netLoad>.02?'Net · '+Math.round(state.netLoad*100)+'%':'170 m net ›')
 $('net').hidden=!!p||!!ready
 for(let b of ['jump','rope','boom'])$(b).hidden=!!p||movingChair()||ready&&b==='boom'
 for(let b of ['bank','aim','letgo'])$(b).hidden=!p
 $('letgo').disabled=!p||p.tow===-1
 $('aim').disabled=!p||p.tow!==-1||!target
 $('jump').disabled=state.entry<0||!target
 $('bank').disabled=p?.mode==='climb'
 if(p?.mode==='climb')$('letgo').disabled=$('aim').disabled=true
 setText('jump',watch===-2&&target?.id===-2?'Get chair':'Jump in')
 $('track').hidden=watch===-1||!!p;if(watch!==-1)setText('track',subject(watch).name+'  ×')
 for(let [btn,id] of [['chair',-2],['mara',state.mara]])$(btn).classList.toggle('active',(p?p.goal:watch)===id)
 $('cam').lastElementChild.textContent=p?(first?'Overhead':'First person'):watch!==-1?'Follow':['Auto','Wide','Span'][view]
 if(!p)clearStick()
}
let origin=null,swimId=null
function clearStick(){lookId=swimId=null;origin=null;$('stick').hidden=true}
function stroke(x,z){
 if(!state.player||state.player.mode==='climb')return
 if(pov())[x,z]=eye.vector(x,z)
 let l=max(1,hypot(x,z));doAction('stroke',[Math.round(x/l*100)/100,Math.round(z/l*100)/100])
}
const pointers=new Map();let gesture=0
const gap=()=>{let [a,b]=pointers.values();return hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);gesture=pointers.size===1?0:100
 if(pov()&&e.clientX>W*.56){if(lookId===null)lookId=e.pointerId}
 else if(state.player&&swimId===null){swimId=e.pointerId;origin=[e.clientX,e.clientY]}
}
canvas.onpointermove=e=>{
 let old=pointers.get(e.pointerId);if(!old)return
 let a=e.clientX-old.x,b=e.clientY-old.y,prevGap=pointers.size===2?gap():0;gesture+=abs(a)+abs(b);old.x=e.clientX;old.y=e.clientY
 if(pov()&&lookId===e.pointerId&&gesture>6){
   if(state.player.assist&&state.player.mode==='swim')stroke(0,0)
   eye.look(a,b)
   let finger=pointers.get(swimId)
   if(finger&&origin&&!$('stick').hidden)stroke((finger.x-origin[0])/42,(finger.y-origin[1])/42)
   else if(keys.size)drive()
 }else if(!pov()&&prevGap)zoom=clip(zoom*gap()/prevGap,.55,2.8)
 else if(state.player&&origin&&swimId===e.pointerId&&gesture>6){
  let x=e.clientX-origin[0],z=e.clientY-origin[1],l=max(42,hypot(x,z)),o=$('stick')
  o.hidden=false;o.style.left=origin[0]+'px';o.style.top=origin[1]+'px'
  o.firstElementChild.style.transform='translate('+36*x/l+'px,'+36*z/l+'px)'
  stroke(x/42,z/42)
 }else if(!state.player){yaw-=a*.008;tilt=clip(tilt+b*.006,-.61,.85)}
 dirty=true
}
function releasePad(){if(!$('stick').hidden&&state.player)stroke(0,0);clearStick()}
function liftPointer(e){
 pointers.delete(e.pointerId)
 if(e.pointerId===lookId)lookId=null
 if(e.pointerId===swimId){
  swimId=null;origin=null
  if(!$('stick').hidden&&state.player)stroke(0,0)
  $('stick').hidden=true
 }
}
canvas.onpointercancel=liftPointer
canvas.onpointerup=e=>{
 liftPointer(e);if(gesture>6||pointers.size)return
 let found=null,r=41
 for(let v of [...state.people,state.chair]){
 let pt=new V(v.x,v.y+(['swim','haul'].includes(v.mode)?.24:1.02),v.z).project(pov()?eye.camera:camera)
 if(pt.z>1||pt.z< -1)continue
 let d=hypot((pt.x+1)*W/2-e.clientX,(1-pt.y)*H/2-e.clientY)
 if(d<r){found=v;r=d}
 }
 if(state.player){if(found)follow(found.id);return}
 if(found===state.chair){follow(-2);return}
 if(found&&valid(found))doAction('throw',found.id)
 else if(found&&found.mode==='deck'){watch=found.id;dirty=true;aim=null}
 else if(found)follow(found.id)
 else if(state.failed)say('Tap a swimmer or use Ring.')
}
canvas.onwheel=e=>{e.preventDefault();zoom=clip(zoom*Math.exp(-e.deltaY*.001),.55,2.8);dirty=true}
const keys=new Set(),axes={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0]}
function drive(){
 let x=0,z=0;for(let k of keys){x+=axes[k][0];z+=axes[k][1]}
 stroke(x,z)
}
addEventListener('keyup',e=>{if(keys.delete(e.code)&&state.player)drive()})
addEventListener('keydown',e=>{if(dialog())return
 if(state.player&&axes[e.code]&&(e.target!==$('scrub')||e.code.startsWith('Key'))){e.preventDefault();if(!e.repeat){keys.add(e.code);drive()}return}
 if(e.target.matches('button,input')||state.player)return
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.key==='r')cast();if(e.key==='f')$('fall').click();if(e.key==='b')$('boom').click()
})
let featured=-1,featureEnd=0
function labelPair(){
 let tag=$('helping'),p=state.people[featured]
 tag.hidden=true
 let me=state.player
 $('you').hidden=!me||pov()
 if(pov()){
  let g=subject(me.goal)
  if(g&&me.tow===-1&&R.towable(state,g)){
   let a=new V(g.x,g.y+.52,g.z).project(eye.camera)
   if(a.z>1||abs(a.x)>.99||abs(a.y)>.82)return
   tag.hidden=false;tag.style.left=clip((1+a.x)*W*.5,60,W-60)+'px';tag.style.top=clip((1-a.y)*H*.5-6,108,$('console').getBoundingClientRect().top-42)+'px'
   setText('helping',g.name+' · '+hypot(g.x-me.x,g.z-me.z).toFixed(1)+' m')
  }
  return
 }
 if(movingChair()||state.returnTrip?.stage==='ready')return
 if(me){
  let a=new V(me.x,me.y+.64,me.z).project(camera)
  $('you').style.left=(a.x+1)*W/2+'px';$('you').style.top=((1-a.y)*H/2-5)+'px'
 }
 let pinned=me?subject(me.tow!==-1?me.tow:me.goal):subject(watch)
 if(!me&&watch===-1&&view!==2&&state.entry>=0&&!state.throws&&state.time<5)pinned=state.people[state.mara]
 if(pinned){
  let a=new V(pinned.x,pinned.y+(pinned.mode==='deck'?1.76:.64),pinned.z).project(camera)
  let x=(a.x+1)*W/2,y=(1-a.y)*H/2-7
  if(me&&Math.abs(x-parseFloat($('you').style.left))<82&&Math.abs(y-parseFloat($('you').style.top))<33)y-=34
  if(x<0||x>W||y<$('scenario').getBoundingClientRect().bottom+28||y>$('console').getBoundingClientRect().top)return
  tag.hidden=false;tag.style.left=clip(x,79,W-79)+'px';tag.style.top=y+'px'
  setText('helping',pinned.name+(me?.tow===pinned.id?' · In tow':pinned.link>=0?' + '+state.people[pinned.link].name:''))
  return
 }
 if(me||view===2||!state.failed)return
 if(!p||p.mode==='out'||p.link<0&&!p.ring||featureEnd<state.time||featureEnd-state.time>2.5){
 p=state.people.filter(v=>v.link>v.id).sort((a,b)=>b.z-a.z)[0]
 if(!p)return
 featured=p.id;featureEnd=state.time+2
 }
 let partner=state.people[p.link],v=new V(p.x,p.y+.52,p.z)
 if(partner)v.lerp(new V(partner.x,partner.y+.52,partner.z),.5)
 if(p.mode==='safe'||p.mode==='climb')v.y+=1.05
 v.project(camera)
 let x=(1+v.x)*W*.5,y=(1-v.y)*H*.5-12
 if(x<12||x>W-12||y<$('scenario').getBoundingClientRect().bottom+38||y>$('console').getBoundingClientRect().top)return
 tag.hidden=false;tag.style.left=clip(x,87,W-87)+'px';tag.style.top=y+'px'
 setText('helping',partner?(p.ring||partner.ring?'Ring · ':'Holding · ')+p.name+' + '+partner.name:p.name+(p.mode==='safe'?' · Ashore':' · On a line'))
}
function lens(dt){
 let active=state.people.filter(v=>['fall','swim','haul','climb'].includes(v.mode))
 let lead=active.length?max(...active.map(v=>v.z)):max(...state.people.map(v=>v.z))
 let rear=active.length?min(...active.map(v=>v.z)):lead
 let p=clip((state.impact-.4)/2,0,1)
 let x=0,z=mix(2,(lead+rear)/2,p),a=mix(.25,.02,p),b=mix(.53,1.04,p),width=11.1,height=6.6
 let y=mix(1.07,.23,p)
 if(state.failed){height=max(height,(lead-rear)*1.21+4);width=mix(11.1,10.9,p)}
 if(view===0&&lead-rear>11){
 let cut=clip((lead-rear-11)/6,0,1)
 z=mix(z,lead-5.4,cut);width=mix(width,13.5,cut);height=mix(height,15,cut);b=mix(b,1.19,cut)
}
 if(netView){
   let front=max(172,...state.people.filter(v=>v.mode==='swim'||v.mode==='haul').map(v=>v.z))
   z=state.tear>=0?max(172,front-2):171;x=0;a=.05;b=.91;width=13.5;height=10
 }
 if(view===1){width=19;height=min(58,max(17,(lead-rear)*1.13+3));a=.04;b=1.22}
 if(view===2){width=13.5;height=10;a=.25;b=.67;z=2}
 if(watch!==-1){
 let v=subject(watch);x=v.x;z=v.z;y=v.y+(v.mode==='swim'||v.mode==='haul'?.35:1)
 width=5.1;height=4.65;a=.16;b=v.mode==='deck'?.39:.79
 }
 if(state.player){
  const me=state.player
  x=me.x*.15;z=me.z+.8;y=.23;width=11.9;height=8.3;b=1.19;a=0
 }
 if(!state.player&&(movingChair()||state.returnTrip?.stage==='ready'&&watch===-1||state.seated&&watch===state.mara)){
   let c=state.chair,m=subject(state.mara),flying=state.returnTrip?.stage==='fly'
   x=c.x;z=flying?c.z:(c.z+m.z)/2;y=flying?c.y+1.35:.76
   width=flying?8.7:3.6;height=flying?6.9:2.8;a=m.side*.46;b=flying?.67:.32
 }
 const top=$('scenario').getBoundingClientRect().bottom,bot=$('console').getBoundingClientRect().top
 let open=max(118,bot-top),mid=(top+bot)/2
 let target=[x,y,z,a+(state.player?0:yaw),clip(b+(state.player?0:tilt),.21,1.54),max(width,height*W/open)/zoom]
 let q=!aim||!playing?1:1-Math.exp(-11*dt)
 aim=target.map((v,i)=>mix(aim?aim[i]:v,v,q))
 let [cx,cy,cz,A,B,L]=aim
 camera.position.set(cx+76*sin(A)*cos(B),cy+76*sin(B),cz+76*cos(A)*cos(B));camera.lookAt(cx,cy,cz)
 camera.left=-L/2;camera.right=L/2;camera.top=L*mid/W;camera.bottom=camera.top-L/aspect
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 if(aim.some((v,i)=>abs(v-target[i])>.02))dirty=true
}
function loop(ms){
 requestAnimationFrame(loop)
 if(document.hidden||dialog()){last=0;return}
 if(!playing&&!dirty&&(!toast||ms<expiry))return
 if(ms-prev<15)return
 let dt=last?min(.25,(ms-last)*.001):0
 if(playing&&ms-last>67&&last&&++lag>6&&!slow){slow=true;dimensions()}
 last=prev=ms
 if(toast&&ms>=expiry)toast=''
 dirty=false
 if(playing){
 let stage=state.returnTrip?.stage,netBefore=state.tear,prevPlayer=state.player?.tow,was=!!state.player,before=state.failed,washed=state.ever,lifts=state.lifts,torn=state.broken
 let scale=speed||(movingChair()?1:state.player?.mode==='swim'?.83:state.failed?state.impact<1.08?.27:.53:.8)
 elapsed+=dt*scale*60
 while(elapsed>=1&&!done()){step();elapsed--}
 if(netBefore<0&&state.tear>=0){tone(196,.59,.16,33);tone(70,.8,.18,24,.12)}
 if(stage==='fly'&&state.returnTrip?.stage==='ready'||stage==='seat'&&state.seated){
  home();playing=false;watch=state.mara;tone(585,.27,.052,810)
 }
 if(was&&!state.player){
   clearStick();keys.clear();home();playing=false
   if(prevPlayer!==-1){watch=prevPlayer;say(subject(prevPlayer).name+' · Landed. Jump in again.',2);tone(611,.28)}
   else say('Back on the bank.')
 }else if(state.player?.tow!==-1&&state.player?.tow!=null&&prevPlayer===-1){tone(510,.25);toast=''}
 if(!before&&state.failed){tone(90,.7,.2,28);tone(282,.28,.105,50)}
 if(washed<state.ever)tone(112,.35,.055,57)
 if(torn!==state.broken)tone(245,.42,.11,27)
 if(lifts<state.lifts)tone(380,.14,.042,610)
 if(done()){playing=false;dirty=true}
 }
 hud();lens(dt)
 if(pov()){
  const open=$('console').getBoundingClientRect().top
  eye.draw(state,W,H,(open+64)/2)
 }else eye.off()
 labelPair();if(rush)rush(state,sound&&playing)
 let k=state.idx+'-'+Math.floor(state.frame/4)+'-'+state.throws+'-'+Math.floor(aim[2]/12)
 if(shadow!==k){renderer.shadowMap.needsUpdate=true;shadow=k}
 env.update(state,pov()?state.player.z:aim[2],pov());renderer.render(scene,pov()?eye.camera:camera)
}
function suspend(){
 silence()
 if(keys.size&&state.player)stroke(0,0)
 keys.clear();pointers.clear();releasePad();if(state.player)playing=false;last=0;dirty=true
}
document.addEventListener('visibilitychange',suspend);addEventListener('blur',suspend)
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();playing=false;setText('status','Graphics paused. Restoring the river…')})
canvas.addEventListener('webglcontextrestored',()=>{dimensions();shadow='';dirty=true})
start(initial);if(new URLSearchParams(location.search).get('at')==='net')atNet();requestAnimationFrame(loop)
})()
