'use strict';
(()=>{
const $=id=>document.getElementById(id),all=q=>Array.from(document.querySelectorAll(q)),T=THREE, V=T.Vector3,can=$('world')
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,p)=>a+(b-a)*p,ease=x=>(x=clamp(x,0,1),x*x*(3-2*x))
let r;try{r=new T.WebGLRenderer({canvas:can,alpha:true,antialias:true,powerPreference:'high-performance'})}catch(e){$('status').textContent='WebGL is unavailable. Open in a browser with hardware acceleration.';return}
const scene=new T.Scene,c=new T.OrthographicCamera(-25,25,20,-20,.1,200),g=makeGround(scene),bodies={},gl=buildGlobe(scene)
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false
let W,H,aspect,cache='',lastRender=-1
function size(){W=innerWidth;H=innerHeight;aspect=W/H;r.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(1450000/(W*H))));r.setSize(W,H);cache=''}
size();window.addEventListener('resize',size)
can.addEventListener('webglcontextlost',e=>{e.preventDefault();$('status').textContent='Graphics paused. Restoring the crossing…'})
can.addEventListener('webglcontextrestored',()=>location.reload())
const labels={chair:'Chair',walk:'Walker',car:'Car'},ids=Object.keys(labels)
for(let k of ids){bodies[k]=makeActor(k);bodies[k].traverse(m=>m.castShadow=false);g.world.add(bodies[k])}
const circle=(rad,col,opacity)=>{let mesh=new T.Mesh(new T.CircleGeometry(rad,48),new T.MeshBasicMaterial({color:col,transparent:true,opacity,depthWrite:false}));mesh.rotation.x=-Math.PI/2;g.world.add(mesh);return mesh}
let blob=circle(.57,0x152534,.28),pathDots=Array.from({length:52},()=>circle(.073,0x116891,.84))
let echoes=Array.from({length:4},()=>new T.Group),echokind=''
function setupEchoes(k){
 if(echokind===k)return
 for(let e of echoes){g.world.remove(e);e.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})}
 echoes=echoes.map((_,i)=>{let a=makeActor(k),mat=new T.MeshBasicMaterial({color:0x16648e,transparent:true,opacity:.048*(i+1),depthWrite:false});a.traverse(m=>{if(m.isMesh){m.material=mat;m.castShadow=false}});g.world.add(a);return a});echokind=k
}
const KEY='missing-span-v3'
let mem={ops:[],trips:[],solved:false,notes:[]},local=true
try{let m=JSON.parse(localStorage.getItem(KEY));if(m&&Array.isArray(m.ops)&&Array.isArray(m.trips)&&Array.isArray(m.notes))mem=m}catch{local=false}
function save(){try{localStorage.setItem(KEY,JSON.stringify(mem))}catch{local=false}}
function note(s){mem.notes.unshift(s);mem.notes.length=Math.min(mem.notes.length,14);save()}
let ac=null,audible=false
function sound(f=270,d=.1,v=.06,to=180,delay=0){
 if(!ac||!audible||document.hidden)return
 let o=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime+delay
 o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(v,t+.01);gain.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(gain).connect(ac.destination);o.start(t);o.stop(t+d+.02)
}
$('sound').onclick=()=>{try{ac??=new AudioContext;ac.resume();audible=!audible;$('sound').setAttribute('aria-pressed',audible);$('waves').setAttribute('d',audible?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 4 4m0-4-4 4');sound(480,.16,.075,260)}catch{message('Sound is unavailable in this browser.')}}
let kind='chair',mode='stress',view=0,year=0,hour=9.5,x=-14,run=false,active=false,done=false,velocity=0,span=+mem.ops.includes('lower'),approach=+mem.ops.includes('ramp'),lastT=0,t=0,gesture=0,toast='',expire=0,turn=0,tilt=0,zoom=1,drag=new Map(),glon=0,glat=0,mag=1,transit=-1,screen='',cmd=false
let cost=0,frames=0,throttled=false;let clock=0,reel='story',playing=true,lastBeat=-1,lastTick=-1,wasFilm=false
const own=()=>({span:mem.ops.includes('lower'),ramp:mem.ops.includes('ramp')})
const ground=()=>year?M.before(year):own()
const goal=()=>{let p=ground();return M.limit(kind,p.span,p.ramp)}
const rest=()=>Math.abs(span-(+ground().span))<.001&&Math.abs(approach-(+ground().ramp))<.001
const stop=()=>active&&!run&&x>=goal()-.001&&goal()<0
const start=()=>kind==='car'?-16:-14
const fmt=v=>String(Math.floor((Math.round(v*60))/60)).padStart(2,'0')+':'+String(Math.round(v*60)%60).padStart(2,'0')
function message(s,d=3.5){toast=s;expire=performance.now()/1000+d;refresh()}
function home(){turn=tilt=0;zoom=1;view=0;gesture=0}
function rewind(){active=done=run=false;velocity=0;x=start();lastTick=-1}
function change(m,reset=true){
 if(mode==='stress'&&m!=='stress'){people.world.visible=false;rig.toggle(false);blob.visible=true;live=false;cache=''}
 if(mode==='film'&&m!=='film')cache='';if(m!=='globe')transit=-1
 if(m==='film'){clock=0;playing=true;reel='story';lastBeat=-1}
 if(m==='history'&&mode!=='history'&&!year){year=2026;rewind()}
 if(m==='route'&&mode==='history'&&year!==0)rewind()
 if(m==='route'||m==='globe'){if(year)rewind();year=0}
 if(m==='globe'){glon=glat=0;mag=1}
 if(m!=='route'||mode==='history'){run=false;velocity=0}
 mode=m;cmd=false;toast='';if(reset)home();refresh()
}
function switchKind(k){if(k===kind)return;kind=k;rewind();home();toast='';sound();refresh()}
function chooseYear(n){year=n;rewind();if(mode!=='history')change('history');toast='';sound(157,.17,.05,82);refresh()}
function record(){
 let p=ground(),trip={kind,year,hour,span:p.span,ramp:p.ramp,from:start(),end:x}
 mem.trips.push(trip);mem.trips=mem.trips.slice(-9)
 note((year||'Yours')+' · '+labels[kind]+' · '+(x>0?'crossed':x<-6?'stopped at steps':'stopped at lift'))
}
function operate(action){
 if(mode!=='route'||year){let preserve=mode==='history'&&!year;change('route',!preserve);if(!preserve)rewind()}
 if(action==='reset'){mem={ops:[],trips:[],notes:[],solved:false};hour=9.5;kind='chair';rewind();home();save();message('Original crossing restored.');return}
 if(action==='undo'){if(!mem.ops.length)return message('No repair to undo.');let old=mem.ops.pop();rewind();home();note('Undid '+(old==='ramp'?'ramp':'span'));return message('Repair undone. The trip stays in the book.')}
 if(mem.ops.includes(action))return message(action==='lower'?'The bridge is already down.':'The ramp is already in place.')
 if(run)return message('Pause the trip before making a repair.')
 if(kind==='walk'&&x>-9.45&&x<-4&&action==='ramp')return message('The walker is on the steps. Finish the trip first.')
 mem.ops.push(action);sound(116,.68,.115,47);sound(210,.15,.08,74,.7);note(action==='lower'?'Lowered the bridge':'Replaced steps with a ramp');toast='';refresh()
}
function go(){
 if(!rest())return message('Wait for the crossing to settle.',1)
 toast=''
 if(run){run=false;velocity=0;refresh();return}
 if(done){rewind();home()}
 else if(stop()&&!year){operate(goal()<-6?'ramp':'lower');return}
 else if(stop()&&year){change('route');return}
 active=run=true;done=false;lastTick=-1
 if(mode==='route'&&view===0){view=1;zoom=1;turn=tilt=0}
 sound(280,.16,.045,140);refresh()
}
function command(s){
 let key=M.parse(s);if(key===null)return message('Try “build a ramp”, “lower bridge” or “noon”.')
 cmd=false;document.activeElement.blur()
 toast='';if(typeof key==='number'){hour=key;$('sunTime').value=key;change('shadow')}
 else if(['lower','ramp','undo','reset'].includes(key))operate(key)
 else if(key==='go')go()
 else if(['chair','walker','car'].includes(key))switchKind(key==='walker'?'walk':key)
 else if(Number(key))chooseYear(+key)
 else change(key)
 refresh()
}
function status(){
 if(toast&&performance.now()/1000<expire)return toast
 if(cmd)return 'Try “lower bridge”, “build a ramp” or “noon”.'
 if(mode==='stress')return rigStatus()
 if(mode==='globe')return '21 flights · 8 sea routes · Simulated'
 if(mode==='shadow')return mem.solved?'Lift recorded at 14:30 solar time.':Math.abs(hour-14.5)<.03?'Shadow aligned. Check the time.':'When did it lift? Match the orange mark.'
 if(mode==='film')return currentFilm().caption
 if(!rest())return mode==='history'?'Changing year…':Math.abs(span-Number(ground().span))>.001?'Moving the span…':'Changing the approach…'
 if(stop())return year?(goal()<-6?'Steps stop the chair. Try your version.':'The span is up. Try your version.'):(goal()<-6?'Three steps stop the chair.':'The bridge is raised.')
 if(done)return kind==='car'?'Across by road. The footpath is unchanged.':'Across to the mill. The route is in the book.'
 if(run)return labels[kind]+' · '+Math.round(x-start())+' m travelled'
 if(active)return 'Trip paused at '+Math.round(x-start())+' m.'
 if(mode==='history')return (year===1986?'Both ramps. Bridge down.':year===2006?'Steps replace the west ramp.':year===2026?'The mill raises its bridge.':'Your repairs, on the same ground.')+' · '+labels[kind]
 if(year)return year+' · Preview the route with '+labels[kind].toLowerCase()+'.'
 return kind==='car'?'Can the car reach the other bank?':mem.ops.length===2?'The route is open. Try the crossing.':mem.ops.length?'Who can cross after one repair?':'Can you get to the mill?'
}
function refresh(){
 let arch=mode==='history',film=mode==='film',space=mode==='globe',near=view===1||mode==='shadow'||zoom>1.45
 $('readings').hidden=mode!=='stress';document.body.className=mode==='stress'?'close lab':space?'space':film?'cinema':near?'close':''
 for(let m of ['stress','route','shadow','history','globe','film','prompt'])$(m).hidden=m!==(cmd?'prompt':mode)
 $('lens').hidden=space||film||mode==='shadow'
 $('earth').setAttribute('aria-label',space?'Return to crossing':'Globe');$('earth').querySelector('span').textContent=space?'Return':'Globe'
 $('camera').querySelector('span').textContent=(mode==='stress'?['Cart','Map','Span']:['Follow','Plan','Orbit'])[view];$('camera').title=(mode==='stress'?['Cart','Map','Span']:['Follow','Plan','Orbit'])[view]
 for(let a of all('[data-mode]'))a.setAttribute('aria-pressed',a.dataset.mode===mode)
 for(let a of all('[data-kind]'))a.setAttribute('aria-pressed',a.dataset.kind===kind)
 for(let a of all('[data-year]'))a.setAttribute('aria-pressed',Number(a.dataset.year)===year)
 $('go').textContent=$('test').textContent=run?'Pause':done?'Retry':stop()?year?'Yours':goal()<-6?'Build ramp':'Lower span':active?'Continue':arch?'Try':'Cross'
 $('go').disabled=$('test').disabled=!rest()
 $('hour').textContent=fmt(hour);$('match').textContent=mem.solved?'Return':'Check'
 $('pause').textContent=clock>=18?'Replay':playing?'Pause':'Play'
 $('story').textContent=reel==='trip'?'Short':'My trip';$('story').disabled=!mem.trips.length
 $('place').textContent=space?'Simulated routes · One playable pin':arch?'Fictional history · '+(year||'Your version'):'Atlanta · Fictional mill district'
 let str=status();if($('status').textContent!==str)$('status').textContent=str
}
$('prompt').onsubmit=e=>{e.preventDefault();command($('word').value);if(!cmd)$('word').value=''}
$('write').onclick=()=>{cmd=true;run=false;toast='';refresh();$('word').focus()}
$('cancel').onclick=()=>{cmd=false;toast='';refresh()}
all('[data-mode]').forEach(b=>b.onclick=()=>change(b.dataset.mode))
all('[data-kind]').forEach(b=>b.onclick=()=>switchKind(b.dataset.kind))
all('[data-year]').forEach(b=>b.onclick=()=>chooseYear(+b.dataset.year))
all('[data-do]').forEach(b=>b.onclick=()=>{if(b.dataset.do==='reset'&&b.textContent!=='Confirm reset'){b.textContent='Confirm reset';setTimeout(()=>b.textContent='Reset play',3000);return}
 $('book').close();operate(b.dataset.do)})
$('go').onclick=$('test').onclick=go
$('camera').onclick=()=>{eye='cart';view=(view+1)%3;turn=tilt=0;zoom=1;refresh()}
$('fit').onclick=()=>{eye='';home();refresh()}
$('earth').onclick=()=>{if(mode==='globe')land();else change('globe')}
$('locate').onclick=()=>{glon=glat=0;mag=1}
function land(){if(transit<0){transit=0;sound(210,.6,.07,55)}}
$('land').onclick=land
$('sunTime').oninput=e=>{hour=Math.round(+e.target.value*12)/12;toast='';refresh()}
$('match').onclick=()=>{
 if(mem.solved){change('route');return}
 let dist=Math.abs(M.shadow(hour)[0]-M.shadow(14.5)[0])
 if(dist<.035){mem.solved=true;note('Matched the lift shadow · 14:30');sound(480,.42,.08,580);message('14:30 · Lift time added to the book.')}
 else message((hour<14.5?'Later':'Earlier')+' · '+dist.toFixed(2)+' m from the mark.',3)
}
$('pause').onclick=()=>{if(clock>=18){clock=0;playing=true}else playing=!playing;refresh()}
$('story').onclick=()=>{reel=reel==='trip'?'story':'trip';clock=0;playing=true;refresh()}
$('scrub').oninput=e=>{playing=false;clock=+e.target.value;refresh()}
$('info').onclick=()=>{wasFilm=playing;playing=false;$('ledger').innerText=(!local?'Session only.\n':'')+(mem.notes.join('\n')||'No trips yet. Try a crossing.');$('book').showModal()}
$('book').onclose=()=>{playing=wasFilm;refresh()};$('close').onclick=()=>$('book').close()
for(let [name,url] of Object.entries({'The Rogue Coder · Short':'https://www.youtube.com/shorts/T-M4bjF31MQ','ARGOS Atlas':'https://argosatlas.com/','SunCalc':'https://www.suncalc.org/','World Imagery Wayback':'https://livingatlas.arcgis.com/wayback/','Solar geometry · NOAA':'https://gml.noaa.gov/grad/solcalc/solareqns.PDF','Whittier Mill · architectural reference':'https://www.chattahoocheeriverlands.com/stories/parks/whittier-mill-park/','Natural Earth':'https://www.naturalearthdata.com/','Unsettled Atlas':'unsettled-atlas','Terrarium':'terrarium','In Other Worlds':'in-other-worlds','PAELEO':'bolas/paeleo','Cineosis Lab':'cineosis-lab','Secondhand Motion':'secondhand-motion'})){
 let a=document.createElement('a');a.href=url.startsWith('https')?url:'https://hartswf0.github.io/'+url+'/';a.textContent=name;a.rel='noopener';a.target='_blank';$('refs').append(a)}
function currentFilm(){
 let q=clock,p=mem.trips.at(-1)
 if(reel==='trip'&&p){
 let u=clamp((q-1.5)/14,0,1),end=p.end
 return {...p,z:p.kind==='car'?-8:2,x:lerp(p.from,end,u),speed:u>0&&u<1?(end-p.from)/14:0,beat:q<2?0:q<12?1:2,caption:q<2?(p.year||'Your version')+' · '+labels[p.kind]:q<12?'One body. Four earlier positions.':end<0?end<-6?'Three steps left the chair behind.':'The deck was out of reach.':'The whole route held.'}
 }
 let d=q<4?-14+4.53*ease((q-1)/2.5):q<10?-9.47:lerp(-9.47,15.18,clamp((q-10)/7,0,1))
 return {x:d,z:2,kind:'chair',hour:q<4?9.5:q<7?lerp(9.5,14.5,ease((q-4)/2)):14.5,span:ease((q-7)/1.6),ramp:ease((q-8.6)/1.3),year:2026,speed:q>=1&&q<3.5||q>10&&q<17?2:0,beat:q<1?0:q<4?1:q<7?2:q<10?3:q<15.95?4:5,caption:q<1?'The map says yes.':q<4?'The wheels say otherwise.':q<7?'The pole remembers the hour.':q<8.6?'Lower the bridge.':q<10?'Now change the bank.':q<16?'A route takes shape.':'The next person inherits it.'}
}
function move(dt){
 if(!run||!rest())return
 let target=goal(),speed=kind==='car'?6:kind==='walk'?1.95:2.6
 let grade=kind==='car'?0:(M.floor(x+.27,kind,ground().ramp)-M.floor(x-.27,kind,ground().ramp))/.54
 let force=kind==='car'?4100:kind==='chair'?178:190,mass=kind==='car'?1370:kind==='chair'?103:75
 let accel=force/mass-9.81*grade-.12
 if(kind==='walk'&&grade>0)accel=Math.max(.75,accel)
 const decel=kind==='car'?4.1:2.4
 if(x>12&&kind!=='car')speed=Math.min(speed,1.03+Math.max(0,13.1-x))
 velocity=Math.max(0,Math.min(speed,velocity+dt*accel,Math.sqrt(Math.max(0,(target-x)*decel*2))))
 x=Math.min(target,x+dt*velocity)
 let step=Math.floor((x-start())/(kind==='walk'?.68:kind==='car'?5:1.55))
 if(step!==lastTick){lastTick=step;sound(kind==='car'?70:Math.abs(x)<4?170:112,.092,.027,58)}
 if(kind!=='car'&&x>13.1&&x-dt*velocity<=13.1)sound(260,.38,.045,83);if(target-x<.008){x=target;velocity=0;run=false;done=x>0;record();sound(done?520:142,.27,.1,done?370:59);refresh()}
}
function scale(amount){if(mode==='globe')mag=clamp(mag*amount,.75,2.7);else if(mode!=='film')zoom=clamp(zoom*amount,.68,3.7);refresh()}
can.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0012))}
function gap(){let [a,b]=drag.values();return Math.hypot(a.x-b.x,a.y-b.y)}
can.onpointerdown=e=>{drag.set(e.pointerId,{x:e.clientX,y:e.clientY});can.setPointerCapture(e.pointerId);gesture=drag.size===1?0:100}
can.onpointermove=e=>{let p=drag.get(e.pointerId);if(!p)return
 let dx=e.clientX-p.x,dy=e.clientY-p.y,old=drag.size===2?gap():0;p.x=e.clientX;p.y=e.clientY;gesture+=Math.abs(dx)+Math.abs(dy)
 if(old){scale(gap()/old);return}
 if(mode==='globe'){glon+=dx*.009;glat=clamp(glat+dy*.008,-1.55,1.55)}
 else if(mode!=='film'){turn-=dx*.008;tilt=clamp(tilt+dy*.006,-1.18,1.2)}
}
can.onpointerup=e=>{drag.delete(e.pointerId);if(gesture>6||drag.size)return
 if(mode==='stress'){
 let k=Object.keys(people.cast).find(k=>screenDistance(people.cast[k].position.clone().add(new V(0,.8,0)),e)<31)
 if(k)watch(k)
 else if(screenDistance(rig.cart.position.clone().add(new V(0,.8,0)),e)<32)watch('cart')
 }
 else if(mode==='globe'){let pt=gl.pin.getWorldPosition(new V);if(pt.z>0&&screenDistance(pt,e)<54)land()}
 else if(mode==='route'){
 if(screenDistance(new V(11,1,9.4),e)<35)change('shadow')
 else if(screenDistance(bodies[kind].position.clone().add(new V(0,.7,0)),e)<36){view=1;zoom=1;turn=tilt=0;refresh()}
 }else if(mode==='film')$('pause').click()
}
can.onpointercancel=e=>drag.delete(e.pointerId)
function screenDistance(v,e){v.project(c);return Math.hypot((v.x+1)*W*.5-e.clientX,(1-v.y)*H*.5-e.clientY)}
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.target.matches('input,button'))return
 if(e.code==='Space'){e.preventDefault();if(mode==='stress')$('playRig').click();else if(mode==='film')$('pause').click();else if(mode==='route'||mode==='history')go()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){let d=e.key==='ArrowLeft'?-.2:.2;if(mode==='globe')glon+=d;else turn+=d}
 if(e.key==='+'||e.key==='-')scale(e.key==='+'?1.2:.833)
 if(e.key==='Escape')change('route')
})
document.addEventListener('visibilitychange',()=>{lastT=0;drag.clear()})
function camera(cx,cy,cz,yaw,pitch,width,height,dt,snap=false){
 let w=Math.max(width,height*aspect),target=[cx,cy,cz,yaw,pitch,w]
 let f=snap||!camState?1:1-Math.exp(-6.9*dt)
 camState=target.map((val,i)=>lerp(camState?camState[i]:val,val,f))
 let [X,Y,Z,A,B,U]=camState
 c.position.set(X+74*Math.sin(A)*Math.cos(B),Y+74*Math.sin(B),Z+74*Math.cos(A)*Math.cos(B));c.lookAt(X,Y,Z)
 let offset=H<540?.106:W<610?.044:.012
 c.left=-U*.5;c.right=U*.5;c.top=U/aspect*(.5-offset);c.bottom=c.top-U/aspect;c.updateProjectionMatrix();c.updateMatrixWorld()
}
let camState=null
function tag(pt,name){let a=$('tag');if(!name){a.hidden=true;return}pt.project(c);let px=(1+pt.x)*W/2,py=(1-pt.y)*H/2;if(py<80||py>H-128||px<28||px>W-28){a.hidden=true;return}
 a.hidden=false;a.textContent=name;a.style.left=clamp(px,54,W-54)+'px';a.style.top=(py-12)+'px'}
function filmCamera(p,dt){
 let q=clock,cut=p.beat!==lastBeat;lastBeat=p.beat
 let shot=(...v)=>camera(...v,dt,true)
 if(reel==='story'&&p.beat===2)shot(11,.3,8.6,0,1.22,9.5,12)
 else if(reel==='story'&&p.beat===3)shot(-2,2,2,.23,.63,19,15)
 else if(p.beat===0)shot(0,1,0,.35-q*.09,.68,48,39)
 else if(reel==='trip'&&p.beat===1)shot(p.x-(p.kind==='car'?5.8:1.8),1.15,p.z,.09,p.kind==='car'?1.35:.77,p.kind==='car'?19:9,9)
 else if(p.beat===1||reel==='story'&&p.beat===4)shot(p.x+1.2,1.18,p.z,p.kind==='car'?.12:-.19,.62,p.kind==='car'?11:7.6,7)
 else if(p.x<0)shot(p.x+1.25,1.1,p.z,.33,.68,7.7,8)
 else if(p.kind!=='car')shot(13.68,1.08,1.16,-.38,.49,7,7.7)
 else shot(0,.6,1,.11,1.25,43,38)
 if(cut&&playing)sound(94,.07,.036,48)
}
const rig=buildRig(g)
let trial=Load.solve(Load.cases[7]),sec=0,rate=1,live=false,baseCase=7,original=trial.c,hold=null,prevEvent='',lastText='',brakeNow=null
const people=People.build(g.world),eyes=all('[data-eye]')
let journey=People.solve(trial),eye='',lastShot='',seen='',playedSignal=false
const names={mara:'Mara · Wheelchair',theo:'Theo · On foot',jo:'Jo · Driver'}
function watching(){
 if(eye)return eye
 if(view||baseCase!==7||sec<5.1)return 'cart'
 return sec<6.6?'mara':sec<8.33?'theo':sec<10.15?'jo':'mara'
}
function watch(k){eye=eye===k?'':k;home();camState=null;refresh()}
for(let el of eyes)el.onclick=()=>watch(el.dataset.eye)
$('alertAll').onclick=()=>{
 if(sec>=Load.duration){sec=0;lastShot='';eye='';home()}
 journey=People.solve(trial,trial.at(sec).time);live=true;lastT=0;playedSignal=false;refresh()
}
function selectCase(index,setup=Load.cases[index],start=true){
 baseCase=index;original=setup;trial=Load.solve(setup);journey=People.solve(trial);eye=lastShot='';playedSignal=false;sec=0;live=start;prevEvent='';brakeNow=null;home();cache='';camState=null;lastT=0;refresh()
}
Load.cases.forEach((c,i)=>{
 let b=document.createElement('button');b.innerHTML='<img alt="" src="'+plates[i]+'"><b>'+c.name+'</b><span>'+c.mass+' kg · '+c.storm+'% rain</span>'
 b.onclick=()=>{$('tests').close();selectCase(i)};$('picks').append(b)
})
const options=[['mass','Total mass',125,750,25,' kg'],['grip','Grip coefficient',.02,.8,.01,''],['storm','Storm intensity',0,100,1,'%'],['strength','Joint strength',40,180,1,'%']]
for(let [k,label,low,high,step,unit] of options){
 let l=document.createElement('label');l.innerHTML=label+'<output id="v'+k+'"></output><input type="range" aria-label="'+label+'" id="s'+k+'" min="'+low+'" max="'+high+'" step="'+step+'">'
 $('settings').append(l);$('s'+k).oninput=()=>$('v'+k).textContent=$('s'+k).value+unit
}
$('adjust').onclick=()=>{for(let [k] of options){$('s'+k).value=trial.c[k];$('s'+k).oninput()}$('tune').showModal()}
$('custom').onclick=()=>{let c={name:'Custom load',brake:null};for(let [k] of options)c[k]=+$('s'+k).value;$('tune').close();selectCase(-1,c)}
$('choose').onclick=()=>{Array.from($('picks').children).forEach((b,i)=>b.setAttribute('aria-pressed',baseCase===i));$('tests').showModal()}
for(let b of all('.dismiss'))b.onclick=()=>b.parentElement.close()
$('playRig').onclick=()=>{if(sec>=Load.duration){sec=0;live=true;playedSignal=false;camState=null}else live=!live;lastT=0;refresh()}
$('again').onclick=()=>selectCase(baseCase,original,false)
$('rate').onclick=()=>{rate=rate===1?.25:rate===.25?.5:rate===.5?2:1;$('rate').textContent=rate+'×'}
$('timeRig').oninput=e=>{sec=trial.at(+e.target.value).time;live=false;refresh()}
$('brake').onclick=()=>{
 let p=trial.at(sec);if(p.failed||p.braking)return
 brakeNow=p.time;trial=Load.solve({...original,brakeAt:brakeNow});journey=People.solve(trial,journey.warn);live=true;lastT=0;sound(190,.15,.083,49);refresh()
}
function rigStatus(){
 let p=trial.at(sec)
 if(sec===0&&!live&&watching()==='cart')return baseCase===7?'Run the flood or warn everyone.':'Run the cart or pick a traveler.'
 if(watching()!=='cart')return journey.at(sec)[watching()].line
 if(p.failed&&p.water>.12)return 'Span lost. Upper road flooded.'
 if(p.water>.12)return 'Span intact. Both routes flooded.'
 if(p.failed)return p.action
 if(p.stopX!=null&&p.action!=='Delivered')return p.action+' · '+p.brakeDist.toFixed(2)+' m to stop'
 if(p.v<-.02)return 'Rollback · traction lost'
 return p.action
}
function labFrame(dt){
 // Stretch presentation time only. The solver always advances at 120 Hz.
 let start=trial.breakTime-.14,end=start+.76
 if(live){
  let remain=dt
  if(rate===1&&sec<end){
   let lead=Math.min(remain,Math.max(0,start-sec));sec+=lead;remain-=lead
   let slow=Math.min(remain,Math.max(0,end-sec)*4);sec+=slow/4;remain-=slow
  }
  sec=Math.min(Load.duration,sec+remain*rate);if(sec>=Load.duration)live=false
 }
 let label=(rate===1&&sec>=start&&sec<end?'¼':rate)+'×'
 if($('rate').textContent!==label)$('rate').textContent=label
 let p=trial.at(sec),c0=trial.c,frame=journey.at(sec),shot=watching(),who=frame[shot]
 if(shot!==lastShot){camState=null;lastShot=shot}
 people.world.visible=true;people.pose(frame,p.time)
 if(live&&frame.warned&&!playedSignal){sound(660,.28,.083,610);sound(660,.28,.083,610,.32)}
 playedSignal=frame.warned
 let warn=$('alertAll'),finished=sec>=Load.duration
 warn.disabled=frame.warned&&!finished
 warn.textContent=finished?'Warn early':frame.warned?'Warned':'Warn all'
 for(let el of eyes){
 let k=el.dataset.eye,v=frame[k],now=el.lastElementChild
 let label=k==='cart'?p.failed?'Lost':p.braking?'Brakes':c0.mass+' kg':sec===0?({mara:'Chair',theo:'On foot',jo:'Driver'})[k]:v.state
 if(now.textContent!==label)now.textContent=label
 el.classList.toggle('risk',v?v.danger:p.failed)
 el.classList.toggle('pin',eye===k)
 if(el.getAttribute('aria-pressed')!==String(shot===k))el.setAttribute('aria-pressed',shot===k)
 }
 g.update(p.travel,10.25,1,1,2026,'rig',0);rig.apply(p,c0)
 for(let b of [...Object.values(bodies),...pathDots,...echoes,blob])b.visible=false
 let key='load'+[p.fall.toFixed(3),p.def.toFixed(2),p.water.toFixed(1),Math.floor(p.time*7),c0.mass].join('/')
 if(key!==cache){r.shadowMap.needsUpdate=true;cache=key}
 let vertical=aspect<.7,high=p.water>.12,focus=clamp(p.x*.65,-7,7)
 if(!view&&!eye&&p.time<2.6)focus=lerp(-9.0,focus,ease((p.time-.7)/1.9))
 let A=.17+turn,B=.62+tilt
 if(who){
 let car=shot==='jo',m=shot==='mara',angle=car?1.47:m?-.28-.71*ease((-who.x-13.2)/2.4):.12
 let rise=car?1.02:m?.55:.46
 if(car&&(eye==='jo'||sec>9.38))camera(who.x,who.y+1.02,who.z-.12,1.595+turn,clamp(.11+tilt,.054,1.53),3.9/zoom,3.6/zoom,dt,!eye)
 else camera(who.x,who.y+(car?.87:.84),who.z,angle+turn,clamp(rise+tilt,.17,1.53),(car?8.5:5.9)/zoom,(car?8.2:5.8)/zoom,dt)
 }
 else if(view===1)camera(p.x,.65,p.z,A,clamp(B,.2,1.52),6/zoom,6.3/zoom,dt)
 else if(view===2)camera(0,1,0,turn+(vertical?1.33:.29),clamp(.92+tilt,.18,1.55),(vertical?41:49)/zoom,(H<540?58:51)/zoom,dt)
 else{
 let pull=(p.failed||p.rain>.91)&&p.time>5?ease((p.time-5)/2):0
 camera(lerp(focus,0,pull),.69,lerp(2,-2.4,pull),A+(vertical?.45*pull:0),clamp(B+.42*pull,.18,1.55),lerp(vertical?11.5:17,vertical?18:26,pull)/zoom,lerp(11,20,pull)/zoom,dt)
 }
 $('tag').hidden=$('stamp').hidden=true
 if(live&&prevEvent!==p.action){if(p.action.includes('breaks')){sound(97,.5,.19,31);sound(310,.18,.1,92)}else if(p.action.includes('water'))sound(113,.65,.12,47);else sound(165,.13,.05,88)}
 prevEvent=p.action
 $('timer').textContent=p.time.toFixed(2)+' s';$('timeRig').value=sec
 $('bar').hidden=!!who
 if(who){
 $('caseName').textContent=names[shot]
 let height=((who.low??who.y)-p.water)
 $('meter').textContent=who.speed.toFixed(2)+' m/s   '+(height>=0?'Dry +':'Depth ')+Math.abs(height).toFixed(2)+' m\n'+(frame.warned?'Warned at '+journey.warn.toFixed(2)+' s':'No warning yet')
 }else{
 $('caseName').textContent=c0.name+' · '+c0.mass+' kg'
 $('meter').textContent=Math.abs(p.v).toFixed(2)+' m/s    '+(p.water>=0?'+':'')+p.water.toFixed(2)+' m water\n'+('Peak '+Math.round(p.peak*100)+'%')+'   '+Math.round(1000*p.worst)+' mm flex\nJoint setting   '+c0.strength+'%'
 let bar=$('bar').firstElementChild;bar.style.width=Math.min(100,p.load*100)+'%';bar.style.background=p.load>.8?'#e74b22':'#197562'
 }
 $('brake').disabled=p.failed||p.braking||finished;$('brake').textContent=p.failed?'Failed':p.stopX!=null?'Stopped':p.braking?'Braking':'Brake'
 $('playRig').textContent=live?'Pause':sec>=Load.duration?'Replay':sec===0?'Run':'Play'
 let text=rigStatus();if($('status').textContent!==text)$('status').textContent=text
 r.render(scene,c)
}

function frame(ms){
 requestAnimationFrame(frame)
 if(document.hidden||document.querySelector('dialog[open]')){lastT=0;return}
 if(ms-lastRender<((mode==='film'&&!playing||mode==='stress'&&!live&&!drag.size)?64:15))return
 if(lastT&&ms-lastT<2000&&!throttled){cost+=ms-lastT;frames++;if(frames>=14){if(cost/frames>68){r.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(435000/(W*H))));throttled=true}frames=cost=0}}
 let dt=lastT?Math.min(.42,(ms-lastT)/1000):0;lastT=lastRender=ms;t+=dt
 if(transit>=0){transit+=dt;glon*=Math.exp(-dt*9);glat*=Math.exp(-dt*9);mag=1+7*ease((transit-.23)/.85)
 if(transit>.98){transit=-1;change('route');camState=[0,.8,0,.12,1.48,Math.max(86,aspect*80)]}}
 let space=mode==='globe',film=mode==='film'
 g.world.visible=!space;gl.group.visible=space
 if(space){gl.group.rotation.set(glat,glon,0,'YXZ');gl.update(t);camera(0,0,0,0,0,12.3/mag,(H<540?21:16.8)/mag,dt,true);gl.group.updateMatrixWorld()
 let p=gl.pin.getWorldPosition(new V);tag(p,p.z>0&&transit<0?'Atlanta':'');$('stamp').hidden=true;r.render(scene,c);return}
 if(mode==='stress'){labFrame(dt);return}
 let desired=ground(),was=rest()
 span=clamp(+desired.span,span-dt*.72,span+dt*.72);approach=clamp(+desired.ramp,approach-dt*1.5,approach+dt*1.5)
 if(!was&&rest()){sound(124,.16,.12,48);refresh()}
 if(film&&playing){clock=Math.min(18,clock+dt);if(clock===18){playing=false;refresh()}}
 if(mode==='route'||mode==='history'){let n=Math.max(1,Math.ceil(dt*90));for(let i=0;i<n;i++)move(dt/n)}
 let p=film?currentFilm():{x,kind,z:kind==='car'?-8:2,span,year,ramp:approach,hour,speed:run?velocity:0}
 let solar=mode==='shadow'||(film&&reel==='story'&&p.beat===2)
 let open=p.kind==='car'?0:ease((p.x-13.1)/1.47);g.update(film?clock:t,p.hour,+p.span,+p.ramp,p.year,solar?'shadow':mode,open)
 let key=[p.hour,p.span,p.ramp,p.year,open].join('/')
 if(cache!==key){r.shadowMap.needsUpdate=true;cache=key}
 let a=bodies[p.kind],slope=p.ramp>.5
 for(let k of ids)bodies[k].visible=k===p.kind
 function pose(m,X){let [u,y,v,angle]=M.place(X,p.kind,slope);m.position.set(u,y,v);m.rotation.y=angle;m.rotation.z=p.kind==='chair'&&Math.abs(X)<8.8&&Math.abs(X)>4.4?-.0816*Math.sign(X):0;m.pose(X+(p.kind==='car'?16:14),p.speed,film?clock:t)}
 pose(a,p.x);blob.position.copy(a.position);blob.position.y+=.014;blob.scale.set(p.kind==='car'?3.56:1,p.kind==='car'?1.55:.68,1)
 let echo=film&&reel==='trip';if(echo)setupEchoes(p.kind)
 echoes.forEach((m,i)=>{let X=p.x-(4-i)*(p.kind==='car'?3.2:1.08);m.visible=echo&&X>=p.from;if(m.visible)pose(m,X)})
 pathDots.forEach((m,i)=>{let X=-14+i*.54;m.visible=!solar&&p.kind!=='car'&&X<p.x-.63;if(m.visible){let [u,y,v]=M.place(X,p.kind,slope);m.position.set(u,y+.012,v)}})
 if(film){filmCamera(p,dt);$('scrub').value=clock;$('tc').textContent=String(Math.floor(clock)).padStart(2,'0')+' / 18'}
 else if(solar)camera(11,.35,8.55,turn,clamp(1.36+tilt,.35,1.55),13.7/zoom,(H<540?18:13.3)/zoom,dt)
 else if(view===1)camera(Math.min(p.x+1,13.75),1.12,p.z-Math.max(0,p.x-13)*.53,turn+.08,clamp((kind==='car'?1.23:.75)+tilt,.25,1.55),(kind==='car'?14:10.6)/zoom,10.8/zoom,dt)
 else{
 let vertical=aspect<.7&&view===0, A=(view===0?(vertical?1.31:.306):0)+turn,B=clamp((view===0?(vertical?.96:.59):1.565)+tilt,.19,1.567)
 let breadth=Math.abs(Math.cos(A))*40+Math.abs(Math.sin(A))*28,depth=Math.abs(Math.sin(A))*40+Math.abs(Math.cos(A))*28
 let h=(depth*Math.sin(B)+10*Math.cos(B))*(H<540?1.89:1.42),width=breadth*(W<610?1.045:1.1)
 camera(0,1.27,0,A,B,width/zoom,h/zoom,dt)}
 let label=space||solar||film||view===1?'':stop()?(goal()<-6?'Steps':'Lift'):labels[kind]
 tag(a.position.clone().add(new V(0,kind==='walk'?1.75:1.3,0)),label)
 let stamp=$('stamp');stamp.hidden=!(solar||film||mode==='history')
 if(!stamp.hidden)stamp.textContent=film?(reel==='story'?'THE SHORT':'LAST TRIP'):solar?Math.hypot(...M.shadow(hour)).toFixed(2)+' m · SOLAR':year||'YOURS'
 if(screen!==status()||$('status').textContent!==status()){screen=status();refresh()}
 r.render(scene,c)
}
refresh();requestAnimationFrame(frame)
})()
