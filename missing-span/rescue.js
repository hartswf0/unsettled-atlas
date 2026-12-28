'use strict';
(()=>{
const $=id=>document.getElementById(id),T=THREE,R=River,V=T.Vector3,canvas=$('view'),{min,max,abs,sin,cos,PI,hypot}=Math
const clip=(v,a,b)=>min(b,max(a,v)),mix=(a,b,w)=>a+(b-a)*w
const dialog=()=>document.querySelector('dialog[open]')
let renderer
try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})}
catch(e){$('status').textContent='3D requires WebGL. Open in Chrome or Safari.';return}
let scene=new T.Scene(),camera=new T.OrthographicCamera(-7,7,7,-7,.1,170),env=reach(scene)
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
$('sound').onclick=()=>{try{audio??=new AudioContext();audio.resume();sound=!sound;$('sound').setAttribute('aria-pressed',sound);$('waves').setAttribute('d',sound?'M16 7q6 5 0 10M19 4q9 8 0 16':'m17 9 5 6m0-6-5 6');tone(420)}catch{say('Sound unavailable')}}
function setText(id,str){let el=$(id);if(el.textContent!==String(str))el.textContent=str}
const show=d=>{$(d).showModal();last=0}
for(let d of document.querySelectorAll('dialog'))d.onclose=()=>{last=0;dirty=true}
$('how').onclick=()=>show('guide')
$('scenario').onclick=()=>show('select')
const requested=R.cases.findIndex(c=>location.hash==='#'+c.title.toLowerCase().replaceAll(' ','-'))
const initial=requested<0?1:requested
R.cases.forEach((c,i)=>{
 let b=document.createElement('button')
 b.innerHTML=c.title+' · '+c.n+' people · '+(c.flow+(c.pulse||0)).toFixed(1)+' m/s<span>'+c.note+'</span>'
 b.onclick=()=>{$('select').close();location.hash=c.title.toLowerCase().replaceAll(' ','-');start(i)}
 $('list').append(b)
})
addEventListener('hashchange',()=>{let i=R.cases.findIndex(c=>location.hash==='#'+c.title.toLowerCase().replaceAll(' ','-'));if(i>=0&&state.idx!==i)start(i)})
function home(){watch=-1;view=0;yaw=tilt=0;zoom=1;aim=null;dirty=true}
function start(i){
 featured=-1;home();state=R.start(i);playing=false;elapsed=last=seq=0;toast='';shadow='';backup=null
 commands=[];history=[R.copy(state)]
 // Preserve the whole fall for replay and start at the first rescue window.
 while(state.entry<0&&state.frame<R.duration*R.hz)step()
 if(state.entry>=0)seek(state.entry+R.settleFrames)
 $('scenario').firstElementChild.textContent=R.cases[i].title
 Array.from($('list').children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
}
function status(v){
 if(v.mode==='out')return 'Beyond 38 m'
 if(v.mode==='safe')return ({pair:'Helped ashore',line:'Line rescue',partner:'Helped ashore',barrier:'Barrier rescue',bank:'Reached bank'})[v.why]||'Ashore'
 if(v.mode==='deck')return 'On deck'
 if(v.mode==='climb')return 'Climbing out'
 if(v.mode==='fall')return 'Falling'
 if(v.mode==='haul')return 'On a line'
 if(v.grip)return 'On barrier'
 return v.link>=0?'With '+state.people[v.link].name:'Swimming'
}
function roster(){
 let n=R.count(state),people=$('people')
 let baseline=R.start(state.idx)
 while(baseline.frame<state.frame)R.step(baseline)
 let ref=R.count(baseline)
 people.replaceChildren()
 for(let p of state.people){
 let b=document.createElement('button')
 b.innerHTML=p.name+' · '+max(0,p.z-2).toFixed(1)+' m<span>'+status(p)+'</span>';b.dataset.state=p.mode
 b.onclick=()=>{home();watch=p.id;$('roster').close();if(p.mode==='out'){let f=state.frame;while(f>0&&history[Math.floor(f/60)]?.people[p.id].mode==='out')f-=60;seek(max(0,f-88))}}
 people.append(b)
 }
 setText('recap',state.ever+' of '+state.people.length+' entered the river · '+n.safe+' ashore · '+n.out+' beyond view. '+state.lifts+' pairs made it out together. '+state.throws+' rings thrown. '+state.breaks+' grips lost. '+(state.broken?'The barrier broke. ':'')+'At this time without intervention, '+ref.safe+' ashore and '+ref.out+' beyond view. Distances run downstream from the span.')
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
 frame=clip(Math.round(frame),0,R.hz*R.duration)
 let i=min(Math.floor(frame/60),history.length-1)
 state=R.copy(history[i]);seq=0;while(seq<commands.length&&commands[seq].f<=state.frame)seq++
 while(state.frame<frame)step()
 dirty=true;elapsed=last=0;toast='';aim=null;shadow='';featured=-1
}
function valid(v){return state.entry>=0&&v.mode==='swim'&&!v.grip&&(v.link<0||!state.people[v.link].ring)}
function doAction(k,id=-1){
 if(!R.act(state,k,id)){say(k==='throw'?'No free line or already held.':'Action unavailable.');return}
 commands=commands.filter(e=>e.f<=state.frame);commands.push({k,id,f:state.frame});seq=commands.length
 history.length=Math.floor(state.frame/60)+1;if(state.frame%60===0)history[state.frame/60]=R.copy(state)
 
 if(k==='boom'){say('Barrier opening 19 m downstream.');tone(149,.25)}
 if(k==='throw'){featured=id;featureEnd=state.time+2.25;say('Line to '+state.people[id].name+(state.people[id].link>=0?' and '+state.people[state.people[id].link].name:'')+(playing?'.':'. Press Play.'),2.4);tone(375,.27,.077,95)}
 if(state.frame===0)playing=true
 dirty=true
}
function cast(){
 let target=state.people.filter(valid).sort((a,b)=>b.z-a.z+5*(a.strength-b.strength))[0]
 if(target)doAction('throw',target.id)
}
$('fall').onclick=()=>{home();seek(0);playing=true}
$('boom').onclick=()=>doAction('boom')
$('rope').onclick=cast
$('scrub').oninput=e=>{playing=false;seek(+e.target.value)}
$('reset').onclick=()=>start(state.idx)
$('cam').onclick=()=>{let next=watch>=0?0:(view+1)%3;home();view=next}
$('track').onclick=home
$('rate').onclick=()=>{speed=({0:0.25,0.25:0.5,0.5:1,1:2,2:0})[speed];dirty=true}
function done(){return state.frame>=R.duration*60||state.people.every(v=>v.mode==='out'||v.mode==='safe')&&state.time>5&&state.people.every(v=>v.mode!=='safe'||v.speed<.04)}
$('play').onclick=()=>{
 if(done()){backup=R.count(state);home();seek(0);playing=true}else playing=!playing
 last=0;dirty=true
}
function message(n){
 if(toast&&performance.now()<expiry)return toast
 if(watch>=0){let p=state.people[watch];return p.name+' · '+status(p)+' · '+max(0,p.z-2).toFixed(1)+' m'}
 if(done())return n.water? n.water+' still in the water. Check roll call.':n.out?n.safe+' ashore. '+n.out+' beyond view. Rewind to help.':'Everyone ashore. '+state.lifts+' pairs made it.'
 if(!state.frame)return 'The entire crowd will fall in.'
 if(!state.failed)return 'Joint at '+Math.round(100*state.ratio)+'% of capacity.'
 if(state.entry<0)return 'The centre joint gave way.'
 if(!state.throws&&state.ever===n.water&&state.frame-state.entry<88)return 'All '+n.water+' in the river. Tap a swimmer.'
 if(state.broken&&state.people.some(v=>abs(v.z-21)<3&&valid(v)))return 'Barrier broken. Tap swimmers to help.'
 if(state.idx===2&&state.flow>4.7)return 'Second surge. Tap to throw a ring.'
 if(state.impact<4&&!state.throws)return 'Tap a swimmer to throw a ring.'
 if(n.water)return state.throws?state.throws+' thrown · '+state.lifts+' pairs ashore.':state.lifts+' pairs ashore · Tap a swimmer to help.'
 return 'Check the roll call.'
}
function hud(){
 let n=R.count(state),used=R.lines(state)
 for(let [id,key] of Object.entries({on:'deck',wet:'water',safe:'safe',out:'out'}))setText(id,n[key])
 setText('status',message(n));setText('flow',state.flow.toFixed(1)+' m/s');setText('clock',state.time.toFixed(1)+' s')
 $('scrub').value=state.frame;setText('rate',speed?speed+'×':'Auto')
 setText('play',playing?'Pause':done()?'Replay':state.frame?'Play':'Run')
 setText('dry',state.failed&&n.deck?'Falling':'On deck')
 $('boom').classList.toggle('broken',state.broken);$('boom').disabled=state.boom>=0||done();setText('boom',state.broken?'Broken':state.boom>=0?state.time-state.boom>1.05?'Rigged':'Opening':'Barrier')
 $('rope').disabled=done()||used>=3||!state.people.some(valid);setText('rope','Ring · '+(3-used))
 $('track').hidden=watch<0;if(watch>=0)setText('track',state.people[watch].name+'  ×')
 $('cam').lastElementChild.textContent=watch>=0?'Follow':['Auto','Wide','Span'][view]
}
const pointers=new Map();let gesture=0
const gap=()=>{let [a,b]=pointers.values();return hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);gesture=pointers.size===1?0:100}
canvas.onpointermove=e=>{
 let old=pointers.get(e.pointerId);if(!old)return
 let a=e.clientX-old.x,b=e.clientY-old.y,prevGap=pointers.size===2?gap():0;gesture+=abs(a)+abs(b);old.x=e.clientX;old.y=e.clientY
 if(prevGap)zoom=clip(zoom*gap()/prevGap,.55,2.8)
 else {yaw-=a*.008;tilt=clip(tilt+b*.006,-.61,.85)}
 dirty=true
}
canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.onpointerup=e=>{
 pointers.delete(e.pointerId);if(gesture>7||pointers.size)return
 let found=null,r=41
 for(let v of state.people){
 if(v.mode==='out')continue
 let pt=new V(v.x,v.y+(['swim','haul'].includes(v.mode)?.24:1.02),v.z).project(camera)
 let d=hypot((pt.x+1)*W/2-e.clientX,(1-pt.y)*H/2-e.clientY)
 if(d<r){found=v;r=d}
 }
 if(found&&valid(found))doAction('throw',found.id)
 else if(found&&found.mode==='deck'){watch=found.id;dirty=true;aim=null}
 else if(found)say(found.name+' · '+status(found))
 else if(state.failed)say('Tap a swimmer or use Ring.')
}
canvas.onwheel=e=>{e.preventDefault();zoom=clip(zoom*Math.exp(-e.deltaY*.001),.55,2.8);dirty=true}
addEventListener('keydown',e=>{if(dialog()||e.target.matches('button,input'))return
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.key==='r')cast();if(e.key==='f')$('fall').click();if(e.key==='b')$('boom').click()
})
let featured=-1,featureEnd=0
function labelPair(){
 let tag=$('helping'),p=state.people[featured]
 tag.hidden=true
 if(watch>=0||view===2||!state.failed)return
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
 if(view===1){width=19;height=17;a=.04;b=1.22}
 if(view===2){width=13.5;height=10;a=.25;b=.67;z=2}
 if(watch>=0){
 let v=state.people[watch];x=v.x;z=v.z;y=v.y+(v.mode==='swim'||v.mode==='haul'?.35:1)
 width=5.1;height=4.65;a=.16;b=v.mode==='deck'?.39:.79
 }
 const top=$('scenario').getBoundingClientRect().bottom,bot=$('console').getBoundingClientRect().top
 let open=max(118,bot-top),mid=(top+bot)/2
 let target=[x,y,z,a+yaw,clip(b+tilt,.21,1.54),max(width,height*W/open)/zoom]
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
 let before=state.failed,washed=state.ever,lifts=state.lifts,torn=state.broken
 let scale=speed||(state.failed?state.impact<1.08?.27:.53:.8)
 elapsed+=dt*scale*60
 while(elapsed>=1&&!done()){step();elapsed--}
 if(!before&&state.failed){tone(90,.7,.2,28);tone(282,.28,.105,50)}
 if(washed<state.ever)tone(112,.35,.055,57)
 if(torn!==state.broken)tone(245,.42,.11,27)
 if(lifts<state.lifts)tone(380,.14,.042,610)
 if(done()){playing=false;dirty=true}
 }
 hud();lens(dt);labelPair()
 let k=state.idx+'-'+Math.floor(state.frame/4)+'-'+state.throws
 if(shadow!==k){renderer.shadowMap.needsUpdate=true;shadow=k}
 env.update(state);renderer.render(scene,camera)
}
document.addEventListener('visibilitychange',()=>{pointers.clear();last=0;dirty=true})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();playing=false;setText('status','Graphics paused. Restoring the river…')})
canvas.addEventListener('webglcontextrestored',()=>{dimensions();shadow='';dirty=true})
start(initial);requestAnimationFrame(loop)
})()
