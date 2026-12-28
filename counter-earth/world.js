import {journey} from './journey.js'
import {traffic,trail,position,fresh,colors,names,age,details,paths,cameraFrame} from './traffic.js'
import {makeCity,prepare} from './city.js'
import {D,T,clamp,wrap,my,ilat,mx,mercLon,geom,project,unproject,solar,sunlight,renderer,stop} from './earth.js'
import {photos,editions,feeds,refresh,usgs,nws} from './layers.js'
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
const main=$('stage'),canvas=$('marks'),c=canvas.getContext('2d'),base=$('ground').getContext('2d');
const ice='#83f4ce',gold='#ffad69',white='#fff9ea',black='#071017',blue='#85ddff',rose='#ff896b';
let w=0,h=0,ratio=1,g,render,dirty=true,tilesDirty=true,flight=null,active=new Map(),gesture=null;
let layer=0,edition=0,wipe=.5,compare=false,selected=null,noteID=null,tm=0,shift=0,branch=0,dest=1,animStart=0;
let sky=solar(new Date()),sun,zoomMin=1,near=false,lastFrame=0,lastUI='',hits=[],tileState={},idleTimer,toastTimer,fast=false,prevSun=0;
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const cam={lon:-47,lat:31,z:0},center=()=>[cam.lon,cam.lat],fmt=p=>Math.abs(p[1]).toFixed(4)+'°'+(p[1]<0?'S':'N')+'  '+Math.abs(p[0]).toFixed(4)+'°'+(p[0]<0?'W':'E');
const date=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<0?date(t):m<1?'just now':m<60?m+' min ago':m<1440?Math.floor(m/60)+' h ago':date(t)};
const dist=(a,b)=>12742000*Math.asin(Math.min(1,Math.hypot(Math.sin((a[1]-b[1])*D/2),Math.cos(a[1]*D)**.5*Math.cos(b[1]*D)**.5*Math.sin(wrap(a[0]-b[0])*D/2))));

const store='unsettled.counter-earth.v1';let notes=[],volatile=false;
try{notes=JSON.parse(localStorage.getItem(store)||'[]').filter(n=>Array.isArray(n.p)&&typeof n.text==='string')}catch{volatile=true}
function save(){try{localStorage.setItem(store,JSON.stringify(notes));volatile=false}catch{volatile=true}}
function toast(str){$('notice').textContent=str;$('notice').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').hidden=true,2800)}
const tiles=photos(base,()=>tilesDirty=true);
const toLL=p=>[mercLon(mx(stop[0])+(p[0]-north.pins[1][0])/(40075016.686*Math.cos(33.75*D))),ilat(my(stop[1])+(p[1]-north.pins[1][1])/(40075016.686*Math.cos(33.75*D)))];
const places=[['At the Stop · Atlanta',stop,17],['Piedmont Park',[-84.3735,33.785],16],['Chamelecón',[-88.031,15.439],14],['Cairo',[31.2357,30.0444],13],['Tokyo',[139.767,35.681],14],['Nairobi',[36.8219,-1.2921],14],['São Paulo',[-46.6333,-23.5505],13]];
const stars=Array.from({length:580},(_,i)=>[(.5+.5*Math.sin(i*8378.23)*Math.cos(i*4.57))*1.5-.25,((i*1.6180339887)%1),.25+(i%8)/11]);
function resize(){
 const old=zoomMin;w=main.clientWidth;h=main.clientHeight;ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(3900000/(w*h)));
 for(const el of main.querySelectorAll(':scope > canvas')){el.width=Math.round(w*ratio);el.height=Math.round(h*ratio)}
 for(const ctx of [base,c])ctx.setTransform(ratio,0,0,ratio,0,0);
 zoomMin=Math.log2(Math.min(w*.405,h*.412)*T/256);
 if(cam.z<=old+.01||!g)cam.z=zoomMin;
 if(flight?.orbit)flight.z=zoomMin;city?.resize();
 update()
}
function update(){
 cam.z=clamp(cam.z,zoomMin,20);cam.lat=clamp(cam.lat,-84,84);cam.lon=wrap(cam.lon);
 g=geom(cam,w,h);dirty=tilesDirty=true;
 near=dist(center(),stop)<Math.max(180,Math.min(4000,600*2**(16-cam.z)))&&cam.z>=13;
}
function moving(){
 fast=true;clearTimeout(idleTimer);idleTimer=setTimeout(()=>{fast=false;dirty=tilesDirty=true},130)
}
function fly(p,z,after){
 const orbit=z<=zoomMin;
 tiles.cancel();
 if(z>cam.z+1||dist(center(),p)>3000)tiles.prime(geom({z,lat:p[1],lon:p[0]},w,h),edition,compare&&edition?wipe:1,cam.z);
 const duration=reduced?1:clamp(680+Math.abs(z-cam.z)*190,680,3900);
 const distance=dist(center(),p),dip=Math.max(zoomMin,Math.min(cam.z,z,Math.log2(40075017/Math.max(5,distance))-.4));
 flight={from:{...cam},to:p,z,dip,start:performance.now(),duration,orbit,after};
 $('editions').hidden=true;dirty=true
}
const smooth=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t;
function flyStep(t){
 const f=flight,u=clamp((t-f.start)/f.duration,0,1),a=f.from;
 let p=smooth(u),z=mix(a.z,f.z,p);
 if(f.dip<Math.min(a.z,f.z)-.6){
  const pivot=clamp((a.z-f.dip)/(a.z+f.z-2*f.dip),.22,.78);
  z=u<pivot?mix(a.z,f.dip,smooth(u/pivot)):mix(f.dip,f.z,smooth((u-pivot)/(1-pivot)));
  p=smooth(clamp((u-pivot+.2)/.4,0,1))
 }else if(f.z>a.z+2)p=smooth(Math.min(1,u*3.8));
 else if(f.z<a.z-2)p=smooth(Math.max(0,u*3.8-2.8));
 cam.z=z;cam.lat=mix(a.lat,f.to[1],p);cam.lon=a.lon+wrap(f.to[0]-a.lon)*p;
 if(u>=1){flight=null;fast=false;f.after?.()}else moving();
 update()
}
function zoomAt(value,x=w/2,y=h/2){
 pending=0
 if(!active.size&&value>cam.z&&value>=17.5&&layer===0&&!edition&&!compare&&$('editions').hidden){flight=null;descend(true);return}
 flight=null;const a=unproject(x,y,g);cam.z=value;update();
 if(!locked&&a&&cam.z>zoomMin+.15){
  const b=unproject(x,y,g);
  if(b){cam.lon+=wrap(a[0]-b[0]);cam.lat=ilat(my(cam.lat)+my(a[1])-my(b[1]));update()}
 }
 moving()
}
function pan(dx,dy){
 if(target)release();
 if(cam.z>=6){cam.lon-=dx/g.world*360;cam.lat=ilat(g.cy-dy/g.world)}
 else{cam.lon-=dx/g.r/D/Math.max(.35,g.ca);cam.lat+=dy/g.r/D}
 update();moving()
}
function orbit(){
 leaveCity();selected=null
 if(target){locked=true;fly(where(),zoomMin)}
 else fly([cam.lon,clamp(cam.lat,-66,66)],zoomMin)
}
function stopZoom(){return Math.min(16.4,Math.log2(Math.min((w-86)/1250,(h-90)/975)*33322000/256))}
function visit(){landing=false;leaveCity();clearTarget();selected=null;fly(stop,layer===3?stopZoom():17)}
function setView(n){
 landing=false;leaveCity();clearTarget();layer=n;live.resume();selected=null;lastUI='';dirty=true;animStart=performance.now();
 if(n===3){compare=false;$('editions').hidden=true;if(!near||Math.abs(cam.z-stopZoom())>.35)visit()}
 if(n===2&&notes.length&&!noteID)noteID=notes.find(n=>dist(n.p,center())<60)?.id;
 if(n!==1){shift=0;sky=solar(new Date())}
 update();panel()
}
function dot(p,r,fill,edge,width=1){
 c.beginPath();c.arc(p[0],p[1],r,0,T);if(fill){c.fillStyle=fill;c.fill()}if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
}
function line(points,color,width=1,dash=[]){
 c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.beginPath();let pen=false;
 for(const p of points){if(!p){pen=false;continue}if(pen)c.lineTo(...p);else c.moveTo(...p);pen=true}
 c.stroke();c.setLineDash([])
}
function visible(p,margin=10){return p&&p[0]>-margin&&p[0]<w+margin&&p[1]>-margin&&p[1]<h+margin}
function tag(p,text,col=white,dx=0,dy=-30,act){
 if(!visible(p))return;
 c.font='600 14px Arial';const len=Math.min(w-20,c.measureText(text).width+21);
 const x=clamp(p[0]+dx,len/2+5,w-len/2-5),y=clamp(p[1]+dy,17,h-17);
 c.beginPath();c.roundRect(x-len/2,y-15,len,30,7);c.fillStyle='#051019ee';c.fill();c.strokeStyle=col+'6a';c.lineWidth=1;c.stroke();
 c.textBaseline='middle';c.textAlign='center';c.fillStyle=col;c.fillText(text,x,y+.5,len-12);
 if(act)hits.push({p:[x,y],rx:len/2+5,ry:20,act})
}
function hit(p,act,r=18){hits.push({p,act,rx:r,ry:r})}
function grid(){
 if(cam.z>Math.min(4.25,zoomMin+2.7))return;
 const {r}=g,m=[w/2,h/2];c.save();
 c.globalAlpha=clamp(zoomMin+2.7-cam.z,0,1);
 for(let i=0;i<180;i++){
  const a=i*T/180,x=Math.sin(a),y=Math.cos(a),len=i%15===0?10:i%5===0?6:2;
  line([r+10,r+10+len].map(q=>[m[0]+x*q,m[1]+y*q]),i%15===0?'#9bbccc':'#537181aa',1)
 }
 dot(m,r+6,null,'#97cde850');dot(m,r,null,'#a4dcffb0',1.2);
 if(cam.z<zoomMin+.8){
 for(const [x,y,s] of stars)if(Math.hypot((x-.5)*w,(y-.5)*h)>r+20)dot([x*w,y*h],s,'#bfdff296')
 }
 c.globalAlpha*=.27;
 for(let i=-180;i<180;i+=15){
  const pts=[];for(let j=-89;j<=89;j+=2)pts.push(project([i,j],g));line(pts,'#b1d2df',.7)
 }
 for(let j=-75;j<=75;j+=15){
  const pts=[];for(let i=-180;i<=180;i+=2)pts.push(project([i,j],g));line(pts,'#caf0ff',j===0?1.4:.65)
 }
 c.restore()
}
function waypoint(){
 const p=project(stop,g);if(!visible(p))return;
 const act=()=>layer===3&&!roadFits()?visit():near?openStudy():visit();
 const q=reduced ? .5 : tm/2200%1;
 dot(p,10+q*13,null,'rgba(255,172,90,'+(1-q)+')',1.7);
 dot(p,7,black,gold,2.5);dot(p,3,gold);hit(p,act,22);
 if((layer===3&&roadFits())||compare&&cam.z>=6)return;
 if(layer===1&&near)return;
 if(layer===2&&near&&notes.some(n=>dist(n.p,stop)<100))return;
 const dx=p[0]>w*.65?-52:52;
 line([[p[0],p[1]-8],[p[0]+dx*.48,p[1]-33]],gold,1.4);
 tag(p,near&&layer!==3?'Enter At the Stop':'Atlanta · At the Stop',gold,dx,-43,act)
}
function tremors(){
 for(const q of feeds.quakes){
  const p=project(q.p,g);if(!visible(p))continue;
  const r=clamp(q.mag-1,2.6,7);
  const s=(tm/3200+(q.time%997)/997)%1;
  if(!reduced&&q.mag>=4.4)dot(p,r+s*11,null,'rgba(124,252,214,'+(1-s)*.78+')',1.4);
  dot(p,r,ice,black,1.2);hit(p,()=>{clearTarget();selected=q;lastUI='';panel()},14)
 }
 if(selected){const p=project(selected.p,g);if(visible(p)){dot(p,12,null,white,2);tag(p,'M '+selected.mag.toFixed(1),ice)}}
}
function daylight(){
 const p=project(sky,g);
 if(visible(p)){dot(p,12,'#ffe793',white,2);tag(p,'Solar noon',gold)}
 const a=sun.az*D,x=w/2,y=h/2,r=Math.min(w,h)*.205;
 const end=[x+Math.sin(a)*r,y-Math.cos(a)*r];
 dot([x,y],r,null,'#ffffff80');line([[x,y],end],gold,2,sun.up<0?[5,5]:[]);
 dot(end,8,sun.up>0?gold:black,gold,1.5);
 if(sun.up>0){
  const f=Math.min(1,.38/Math.tan(sun.alt*D));
  line([[x,y],[x-Math.sin(a)*r*f,y+Math.cos(a)*r*f]],'#060a0ff0',9)
 }
 dot([x,y],5,white,black,2);tag([x,y],Math.round(sun.alt)+'° altitude',white,0,r+23)
}
function traces(){
 for(const n of notes){
  const p=project(n.p,g);if(!visible(p))continue;
  if(layer!==2&&dist(n.p,stop)<120)continue;
  const act=()=>recall(n);dot(p,7,'#ffd9f9',black,2);dot(p,3,black);hit(p,act,18);
  if(n.id===noteID&&layer===2)tag(p,n.text.slice(0,26)+(n.text.length>26?'…':''),'#ffd9f9',0,35,act)
 }
}
function roadFits(){return g.world*1040/33329000>Math.min(w*.5,196)&&dist(center(),stop)<5000}
function road(){
 if(!roadFits())return;
 const state=branch===2?south:north,route=(branch?state.after:state.before[0])[dest];
 const pts=route.points.map(q=>project(toLL(q),g)),end=pts.at(-1),goal=project(toLL(north.pins[2+dest]),g);
 if(!pts.every(Boolean)||!goal)return;
 c.lineJoin=c.lineCap='round';
 const color=branch===1?blue:branch===2?rose:gold;
 line(pts,'#05131dea',10);line(pts,color,5);
 if(route.gap){line([end,goal],black,4);line([end,goal],white,2,[5,7]);tag(end,route.gap+' m short',gold,-52,-31)}
 let f=reduced?1:clamp(((tm-animStart)/4600)%1*1.35,0,1),d=f*route.length;
 for(let i=1;i<pts.length;i++){
  const a=route.points[i-1],b=route.points[i],len=Math.hypot(a[0]-b[0],a[1]-b[1]);
  if(d<=len||i===pts.length-1){dot(pts[i].map((v,j)=>mix(pts[i-1][j],v,Math.min(d/len,1))),6,white,black,2);break}d-=len
 }
 dot(goal,7,black,white,2);tag(goal,dest?'South':'North',white,0,dest?28:-27);
 dot(pts[0],6,white,black,2);tag(pts[0],'Start',white,0,26)
}
function renderMarks(){
 c.clearRect(0,0,w,h);hits=[];grid();
 if(layer===0){tremors();transport()}
 if(layer===1)daylight();
 if(layer===3)road();
 if(!target&&(layer!==0||cam.z>=5.8))waypoint();
 if(edition&&compare&&cam.z>=6){
  const x=wipe*w;
  if(x>88)tag([Math.min(66,x/2),h-57],editions[edition].name+' ed.',white,0,0);
  if(w-x>126)tag([w-105,h-57],'Latest',white,0,0)
 }
 if(!target&&(layer===2||(!near&&cam.z>=6))){
  const x=w*.5,y=h*.5;
  for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0]]){const l=[5,13].map(k=>[x+a*k,y+b*k]);line(l,black,3);line(l,white,1)}
 }
 traces()
}
// On a slow connection show the generalized Atlanta study streets
// at their registered position. No fallback photograph is presented as an archive.
const localEdges=[];
for(let i=0;i<north.base;i++){
 const {G,xy}=north,a=xy(G.ea[i]);
 if(Math.abs(a[0])<23000&&Math.abs(a[1])<22500)localEdges.push([a,xy(G.eb[i]),G.ec[i]])
}
function drawFallback(){
 const k=g.world/(40075016.686*Math.cos(33.75*D)),anchor=project(stop,g);
 const point=p=>p.map((v,i)=>anchor[i]+(v-north.pins[1][i])*k);
 for(const [a,b,cls] of localEdges){
  const v=point(a),u=point(b);
  if(!visible(v,160)&&!visible(u,160))continue;
  base.strokeStyle=['#7696a1','#78939a','#45636c','#365866'][cls];base.lineWidth=clamp(k*6,.85,6);
  base.beginPath();base.moveTo(...v);base.lineTo(...u);base.stroke()
 }
}
function refreshGround(){
 base.clearRect(0,0,w,h);
 const can=cam.z>=6,show=can&&compare&&edition;
 if(can){
  tileState=tiles.draw(g,edition,show?wipe:1,!fast||(!flight&&cam.z%1<.08));
  if(!tileState.loaded&&!tileState.parents&&cam.z>=10&&dist(center(),stop)<23000)drawFallback();
  if(layer===1||layer===3){base.fillStyle=layer===1?(sun.up>0?'#03132042':'#020a1b9a'):'#02142373';base.fillRect(0,0,w,h)}
 }else tileState={};
 $('splitline').hidden=!show;$('splitline').style.left=wipe*100+'%';
 const waiting=can&&!tileState.parents&&!tileState.loaded;
 $('credit').textContent=waiting?((cam.z>=10&&dist(center(),stop)<23000?'© OSM study · ':'')+(tileState.failed?'Imagery unavailable':'Loading imagery…')):can?('Esri · '+(edition?(['','Microsoft','Maxar','Nearmap'][edition]+(show?' / latest':'')):'World Imagery')+(layer===3?' · © OSM':'')+(tileState.failed?' · Missing tiles':tileState.loaded<tileState.total?' · Refining':'')):'Blue Marble · composite';
 $('scale').hidden=!can;
 if(can){
 const m=40075017*Math.cos(cam.lat*D)/g.world,unit=10**Math.floor(Math.log10(m*88)),len=[5,2,1].find(v=>unit*v<=m*88)*unit;
 $('scale').textContent=len>=1000?len/1000+' km':len+' m';$('scale').style.width=len/m+'px'
 }
}
function frame(t){
 if(document.hidden||$('study').open||trip.open||$('aboard').open){requestAnimationFrame(frame);return}
 if(flight)flyStep(t);
 followFrame(t);
 if(city){
  if(dirty){
   $('coord').textContent=fmt(center());$('alt').textContent=cam.z>19?'3D · STREET':target?.k===0&&locked?'3D · GROUND TRACK':target?.k===1&&locked&&cam.z>13?'3D · 100 m GRID':'3D · MAP'
   $('low').textContent=cam.z>19?'Rise':'Street'
   panel();dirty=false
  }
  requestAnimationFrame(frame);return
 }
 if(t-prevSun>30000){prevSun=t;dirty=true}
 const change=dirty||tilesDirty;
 if(dirty){
  sky=solar(new Date(Date.now()+shift*60000));sun=sunlight(sky,center());
  $('sphere').hidden=cam.z>=6;
  if(cam.z<6&&render){
   const globe=$('sphere'),res=fast?Math.min(ratio,760/Math.max(w,h)):ratio;
   if(globe.width!==Math.round(w*res)){globe.width=Math.round(w*res);globe.height=Math.round(h*res)}
   render(g,sky,layer===1,fast)
  }
  $('coord').textContent=fmt(center());$('alt').textContent=cam.z<6?'ORBIT':cam.z<10?'REGION':near?'ATLANTA · STUDY':cam.z<15?'CITY':'GROUND';
  panel();dirty=false;
 }
 if(tilesDirty){refreshGround();tilesDirty=false}
 if(change||(!reduced&&t-lastFrame>(layer===0?100:33)&&(layer===3||layer===0||visible(project(stop,g))))){
  tm=t;renderMarks();lastFrame=t
 }
 requestAnimationFrame(frame)
}
function el(tag,text,cls){
 const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e
}
function btn(label,fn,cls='soft'){const b=el('button',label,cls);b.onclick=fn;return b}
function sheet(title,...children){
 $('heading').textContent=title;$('content').replaceChildren(...children);if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=0
}
function close(){$('sheet').close()}
function openStudy(){
 const iframe=$('study').querySelector('iframe');
 if(!iframe.hasAttribute('src'))iframe.src='stop/';
 $('study').showModal();paintDock('study',$('study'));
 if(layer===3)iframe.contentWindow?.postMessage({branch,dest},location.origin)
}
$('study').querySelector('iframe').onload=()=>{if(layer===3)$('study').querySelector('iframe').contentWindow.postMessage({branch,dest},location.origin)};
function leaveStudy(){
 $('study').close();paintDock('globe');live.resume();update()
}
$('study').oncancel=e=>{e.preventDefault();leaveStudy()}
$('close').onclick=close;
function selectGroup(labels,current,choose){
 const group=el('div',null,'equal');
 labels.forEach((s,i)=>{const b=btn(s,()=>choose(i));b.setAttribute('aria-pressed',i===current);group.append(b)});return group
}
function statusWeather(){
 const q=feeds.station;
 return q?[q.t==null?'':Math.round(q.t*9/5+32)+'°F',q.sky,ago(q.time)].filter(Boolean).join(' · '):feeds.weatherStatus?'Station unavailable':'Contacting station…'
}
function panel(){
 let reading='',kind='',more='',fn,extra=null;
 const chosen=notes.find(n=>n.id===noteID),state=branch===2?south:north,route=(branch?state.after:state.before[0])[dest];
 if(layer===0){
  more='Reports';fn=reports;
  if(target){
   const o=target,estimate=position(o)!==o.p
   kind=(o.k===2?o.provider:!fresh(o)?'STALE':locked?'Following':'Paused')+' · '+o.name+routeName(o)
   reading=o.k===2?cameraLabel()+' · Tap to enlarge':details(o)+(estimate?(Date.now()-o.at>(o.k?90000:45000)?' · Estimate held':' · Estimated'):'')
   if(o.k===2&&monitor.querySelector('span').textContent!==cameraLabel())monitor.querySelector('span').textContent=cameraLabel()
   more='Clear ×';fn=()=>{flight=null;pending=0;leaveCity();clearTarget();update()}
  }else if(landing){
   kind="Choose a landing";reading="Tap the globe or search. Drive here starts at the map center.";more="Cancel";fn=()=>{landing=false;update()}
  }else if(selected){
   reading=selected.place+' · '+ago(selected.time);kind='USGS · M '+selected.mag.toFixed(1);
   more='Go to event';fn=()=>{fly(selected.p,9);selected=null}
  }else if(near){
   kind='NWS · KPDK · 14 km away';reading=statusWeather()
  }else{
   kind='Tap a symbol or choose a ride';
   reading=city?'Drag to explore. Hold Forward to move.':live.rows.map((r,i)=>(r.length?r.length.toLocaleString('en-US'):live.status[i]==='Feed unavailable'?'Offline':live.status[i]==='No recent fixes'?'0':'…')+' '+['planes','ships','cams'][i]).join(' · ')
  }
 }else if(layer===1){
  kind='Solar model · '+(shift?date(Date.now()+shift*60000).slice(11,16)+' UTC':'Now');
  reading=sun.up>0?'A 3 m post casts a '+(3/Math.tan(sun.alt*D)).toFixed(1)+' m shadow · '+Math.round((sun.az+180)%360)+'°':'Sun below horizon · no direct shadow';
  more=shift?'Reset time':'About light';fn=shift?()=>{shift=0;$('clock').value=0;update()}:info;
  extra=()=>{const slider=el('input');slider.type='range';slider.id='clock';slider.min=-720;slider.max=720;slider.step=5;slider.value=shift;slider.setAttribute('aria-label','Minutes relative to now');slider.oninput=()=>{shift=+slider.value;update()};return slider}
 }else if(layer===2){
  kind=volatile?'Session only':'On this device · '+notes.length;
  more='My notes';fn=journal;reading=chosen?'“'+chosen.text+'”':'What happened here that the image missed?';
  extra=()=>{const row=el('div',null,'grid');row.append(btn('Leave a note',writeNote),btn('Compare years',()=>archive(true)));return row}
 }else{
  kind='Model · Wheelchair';more=dest?'Test north':'Test south';fn=()=>{dest=1-dest;animStart=tm;update()};
  reading=(dest?'South':'North')+' · '+route.length.toLocaleString('en-US')+' m traveled · '+(route.gap?route.gap+' m short':'arrived');
  extra=()=>{const box=el('div');
   box.append(el('span','Three stops build a road to the first requested pin.','meta'),selectGroup(['No build','North first','South first'],branch,i=>{branch=i;animStart=tm;if(!near||Math.abs(cam.z-stopZoom())>.3)visit();update()}));return box}
 }
 if($('reading').textContent!==reading)$('reading').textContent=reading;$('kind').textContent=kind;$('more').textContent=more;$('more').onclick=fn;
 const key=[layer,branch].join();
 if(lastUI!==key){
  $('actions').replaceChildren(...(extra?[extra()]:[]));
  for(const [i,b] of all('[data-layer]').entries())b.setAttribute('aria-pressed',layer===i);
  lastUI=key
 }
 $('motor').hidden=layer!==0||!!flight||!!pending||cam.z<6&&!target&&!landing
 $('motor').textContent=target?.k===1&&locked?'Drive ashore':'Drive here'
 if(!journeyModal())paintDock(target?.k===2?'cams':'globe')
 $('dim').textContent=city?'2D':pending?'…':'3D'
 $('dim').setAttribute('aria-label',city?'Return to flat map':pending?'Cancel 3D':'Enter 3D')
 $('fly').textContent=reel?'Stop replay':flight?'Stop flight':target?(!locked?'Resume follow':target.k===0?'Ride plane · Cockpit':target.k===1?'Ride ship · Deck':city?'Back to map':'Explore in 3D'):near?'Enter At the Stop':city?'Back to map':'Visit At the Stop · Atlanta';
 $('archive').querySelector('span').textContent=compare?'Compare':edition?editions[edition].name+' ed.':'Imagery';
 $('archive').setAttribute('aria-pressed',!!edition);
 if(!$('editions').hidden)dates()
}
function reports(){
 const refreshBtn=btn('Refresh feeds',()=>{refresh(()=>{update();if($('sheet').open&&$('heading').textContent==='Reports')reports()});toast('Requesting public observations')});
 const weather=btn('Atlanta · '+statusWeather(),()=>{close();visit()},'item');
 const rows=[refreshBtn,el('h3','DeKalb–Peachtree Airport'),weather,el('p',feeds.station?date(feeds.station.time)+' · NWS station KPDK, about 14 km from the stop.':'No station reading received.'),el('h3','USGS · past 24 hours'),el('p',feeds.generated?'Feed generated '+date(feeds.generated)+'. Tap a report to visit its epicenter.':'Waiting for a current feed. No substitute events are shown.')];
 for(const q of feeds.quakes){
  const b=btn('M '+q.mag.toFixed(1)+' · '+q.place,()=>{close();leaveCity();clearTarget();selected=q;fly(q.p,9)},'item');
  b.append(el('span',date(q.time)+' · depth '+q.p[2].toFixed(1)+' km','meta'));rows.push(b)
 }
 sheet('Reports',...rows)
}
function dates(){
 const ed=editions[edition];
 $('dateInfo').textContent=edition?'Published '+ed.date+(near?' · At the stop (zoom 17), photographed '+ed.capture:'. Capture date varies by location.'):'Latest available mosaic. Photography dates vary.';
 $('compare').disabled=!edition;$('compare').checked=!!edition&&compare;
 $('divider').disabled=!edition||!compare;$('divider').value=wipe*100;
 for(let b of all('[data-ed]'))b.setAttribute('aria-pressed',+b.dataset.ed===edition)
}
function archive(pair=false){
 pending=0;if(target)release();
 if(!pair&&!$('editions').hidden){$('editions').hidden=true;return}
 if(pair){edition=1;compare=true;wipe=.5}
 if(cam.z<6)fly(pair&&cam.z<=zoomMin+.03&&dist(center(),[-47,31])<10?stop:center(),pair?17:7);
 $('editions').hidden=false;dates();update()
}
let reel=null;
function stopReel(){clearTimeout(reel);reel=null;dirty=true}
function playNotes(i=0){
 if(i>=notes.length){stopReel();toast('End of field notes');return}
 recall(notes[i],true);
 reel=setTimeout(()=>playNotes(i+1),flight.duration+3300)
}
function recall(n,playing=false){
 if(!playing)stopReel();
 noteID=n.id;close();setView(2);edition=n.edition||0;compare=!!n.compare;wipe=n.wipe??.5;fly(n.p,Math.max(zoomMin,n.z))
}
function writeNote(groundPoint,onSave){
 const parked=Array.isArray(groundPoint);const p=parked?groundPoint:center(),z=parked?18:cam.z,d=parked?0:edition;
 const text=el('textarea');text.rows=4;text.maxLength=360;text.placeholder='I remember…';text.setAttribute('aria-label','Your memory');
 const saveBtn=btn('Pin this memory',()=>{
  if(!text.value.trim())return text.focus();
  const n={p,z,edition:d,text:text.value.trim(),id:Date.now(),wipe,compare};notes.push(n);save();noteID=n.id;close();update();(parked?onSave:toast)(volatile?'Kept for this session':'Saved on this device')
 },'go');
 sheet('Leave a note',el('p',fmt(p)+' · '+editions[d].name),text,el('p',parked?'Pin this memory at your car. Find it later in Remembered on this device.':'The center of the view is your pin. Text stays in this browser. Returning to a place requests map tiles for that area.'),saveBtn);text.focus()
}
function journal(){
 const rows=[el('p','Reopen a note to return to its place, scale and imagery edition. Your words stay on this device.'),btn('New note',()=>{close();writeNote()},'go')];
 if(notes.length>1)rows.push(btn('Replay in order',()=>playNotes()));
 for(const n of [...notes].reverse()){
  const b=btn(n.text,()=>recall(n),'item');b.append(el('span',fmt(n.p)+' · '+date(n.id),'meta'));
  const remove=btn('Remove',()=>{notes=notes.filter(m=>m!==n);save();if(n.id===noteID)noteID=null;journal();update();toast('Removed. Undo available below.');$('content').prepend(btn('Undo removal',()=>{notes.push(n);notes.sort((a,b)=>a.id-b.id);save();journal();update()}))},'link');rows.push(b,remove)
 }
 sheet('My notes',...rows)
}
function search(){
 const input=el('input');input.type='text';input.placeholder='Place or latitude, longitude';input.setAttribute('aria-label','Find a place');
 const list=el('div');
 function results(){
  const val=input.value.toLowerCase().trim().replace(/^(land|visit|go to) /,'');
  const options=places.filter(p=>p[0].toLowerCase().includes(val));

  const pair=val.split(/[, ]+/).map(Number);
  if(pair.length===2&&Math.abs(pair[0])<=84&&Math.abs(pair[1])<=180)options.unshift(['Coordinates',[pair[1],pair[0]],16]);
  list.replaceChildren();
  if(!val)list.append(btn('Choose a road on the globe',pickRoad,'go'));
  if(!options.length)list.append(el('p','Try Atlanta, Cairo, or a latitude and longitude between 84° S and 84° N.'));
  for(const [name,p,z] of options){
   const b=btn(name,()=>{close();leaveCity();clearTarget();selected=null;if(layer===3)setView(0);fly(p,z)},'item');b.append(el('span',fmt(p),'meta'));list.append(b)
  }
 }
 input.oninput=results;input.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()};
 results();sheet('Land somewhere',input,list);input.focus()
}
function info(){
 const copy=el('div');copy.innerHTML=`
 <p>What can a satellite tell you about the person who stopped here?</p>
 <h3>One journey</h3><p>Fly and Sail board a reporting vehicle. Tap its name to change rides. Colored dots mark a plane, ship, car or camera you can return to in this tab. Tap Cameras again to change stations. Drive returns to the parked car or starts a drive at your current view. The first drive from orbit starts near the Atlanta stop. Use Drive here, Drive below or Drive ashore for a new start. Globe pulls back to orbit. Map keeps you close.</p>
 <h3>Move through the world</h3><p>Drag the globe, pinch to zoom or tap a glowing point. Use the search lens for coordinates. Tap the globe icon to return to orbit with the selected track.</p>
 <h3>Follow and descend</h3><p>Tap a yellow aircraft, blue vessel or pink camera. Map shows the area around your ride. Busy areas show a selection. Use the list icon beside search for all the reports. Drag to pause following. Zoom out to see the trail. A solid line joins reported fixes. A dashed extension estimates motion at the last speed and course for up to 45 seconds in air or 90 seconds on water. After that, the estimate holds. Clear drops the selection.</p>
 <h3>Ride a live track</h3>
 <p>Tap a plane or ship to board. Drag to orbit. Pinch in or tap Enter cockpit or Go on deck. Route shows received positions. Tap a place on that route map to drive there. Drive below or Drive ashore uses the position at the time you tap. If no road is under you, choose a nearby road or choose on the globe. Use the search lens for coordinates.</p>
 <p>These are modeled views, with illustrative vehicles, lighting and sea conditions. The live feed supplies the position and available instruments. Flight histories come from the provider. Ship tracks accumulate while you watch. A report gap over six minutes breaks the line. Use the map’s 3D button for the terrain or sea chart.</p>
 <p>Choose Drive to take a survey car onto the nearest mapped road. Hold GO, steer with the arrows and hold REV to brake and reverse. On the Atlanta approach the car brakes once near the study. Release and press GO again to pass it. Drag to look around. Map returns to the parked coordinates. The model uses a flat neighborhood, simplified buildings, inferred heights, and illustrative planting and markings. Tap Note to leave a memory where you park. Tap 3D to tip into the terrain. From the initial globe it opens Atlanta. Drag, pinch and turn, or hold the arrows and Forward. Street lowers the viewpoint. Models mark ground tracks. Vehicle sizes, shapes and colors are illustrative. Close views flatten terrain and cut away buildings around the viewpoint. Buildings are modeled from map footprints and estimated heights. Current aerial imagery is used in 3D.</p>
 <h3>Traffic sources</h3><p>Airline callsigns from <a href="https://planedata.io/docs/api">planedata.io</a> feeders, © <a href="https://opensky-network.org/">The OpenSky Network</a>. Research and noncommercial use. Sampled every 25 seconds. Routes may be inferred. Reception varies. Never use this for navigation.</p>
 <p>Filtered Baltic passenger and cargo AIS reports and selected road cameras from <a href="https://www.digitraffic.fi/en/">Fintraffic / digitraffic.fi</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. AIS refreshes every minute. At sea, the 3D chart has a 100 m grid and rings at 100, 250, 500 and 1,000 m around the most recent fix. The gold line shows 90 seconds at reported course and speed. Flight grids are 1 km with a 45 second projection. Receiver reports can be wrong, even on land. The marine view excludes fixes outside 58–66.5° N, 16–30.5° E and unusually high vessel speeds. <a href="https://www.mbta.com/developers/v3-api">MBTA</a> Boston ferry positions refresh every 30 seconds when in service.</p>
 <p>Powered by TfL Open Data. London clips loop. Stills from <a href="https://apps.usgs.gov/hivis/">USGS</a>, <a href="https://cwwp2.dot.ca.gov/">Caltrans</a>, Fintraffic and <a href="https://data.gov.sg/datasets/d_6cdbbce28d5451a3618454407eab9b95/view">Singapore LTA</a>. Camera icons indicate sites. File age and availability are checked on selection. Individual files may be several minutes old.</p>
 <p>3D terrain from <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen / AWS</a>. Buildings and roads by <a href="https://openfreemap.org/">OpenFreeMap</a>, OpenMapTiles and © OpenStreetMap contributors. Rendered with MapLibre GL JS and Three.js.</p>
 <h3>Observed</h3><p>Green points show <a href="${usgs}">USGS earthquake reports</a> over the past day. The Atlanta reading comes from <a href="${nws}">NWS station KPDK</a>. Feeds refresh every five minutes while visible. Times belong to the sources.</p>
 <h3>Imagery</h3><p><a href="SOURCES.txt">Blue Marble</a> is a static composite. Close views request Esri World Imagery. Choose a release from <a href="https://livingatlas.arcgis.com/wayback/#mapCenter=${cam.lon}%2C${cam.lat}%2C17">World Imagery Wayback</a>. Drag the vertical line to compare the archive on the left with the latest mosaic on the right. The same photograph can appear in multiple releases.</p>
 <p>At the stop, Esri metadata at zoom 17 lists Microsoft (2011), Maxar (2022) and Nearmap (2025). Dates elsewhere vary. <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9">Esri and imagery contributors</a>.</p>
 <h3>Inferred</h3><p>The gold line points to the sun from the center of the view. The dark line shows the direction of a shadow on level ground. The slider moves twelve hours either way. Length uses a 3 m post and <a href="https://gml.noaa.gov/grad/solcalc/solareqns.PDF">NOAA solar equations</a>. The diagram compresses long shadows and omits cloud, terrain and buildings.</p>
 <h3>Remembered</h3><p>Pin a note to the center. Save two or more and replay the sequence from My notes. Text stays in this browser. Imagery providers receive requested tile areas. No device location, microphone, camera or sign-in is needed.</p>
 <h3>Possible</h3><p>Three blocked trips, one north and two south, make a new road to the first requested pin. Test the fourth journey. These paths use the <a href="../field-study/#road">Atlas model</a> and <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors, ODbL</a>. Generalized streets and estimated curbs cannot establish real accessibility. No actual road changes.</p>
 <p><a href="../">Unsettled Atlas</a> · <a href="stop/">At the Stop</a> · <a href="SOURCES.txt">Credits</a></p>`;
 for(let a of copy.querySelectorAll('a')){a.target='_blank';a.rel='noopener'}
 sheet('Counter Earth',btn('Retry missing tiles',()=>{tiles.retry();close()}),copy)
}
$('fly').onclick=()=>{if(reel){stopReel();flight=null;update();return}if(flight){flight=null;pending=0;release();tiles.cancel();update()}else if(target){if(!locked)resume();else if(target.k!==2)embark();else descend()}else near?openStudy():city?leaveCity():visit()};
$('info').onclick=info;$('find').onclick=search;
$('archive').onclick=()=>archive();$('done').onclick=()=>$('editions').hidden=true;
$('compare').onchange=()=>{compare=$('compare').checked;wipe=.5;update()};
$('divider').oninput=e=>{wipe=e.target.value/100;update()};
all('[data-ed]').forEach(b=>b.onclick=()=>{edition=+b.dataset.ed;if(!edition)compare=false;if(cam.z<6&&!flight){fly(center(),7);$('editions').hidden=false}update()});
all('[data-layer]').forEach(b=>b.onclick=()=>{flight=null;$('editions').hidden=true;setView(+b.dataset.layer)});
$('orbit').onclick=orbit;$('plus').onclick=()=>city?city.zoom(1):zoomAt(cam.z+1);$('minus').onclick=()=>city?city.zoom(-1):zoomAt(cam.z-1);
function pointer(e){const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
function fingers(){
 const [a,b]=[...active.values()];if(!b)return {x:a[0],y:a[1]};
 return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.max(2,Math.hypot(a[0]-b[0],a[1]-b[1]))}
}
canvas.onpointerdown=e=>{
 if(e.button>0)return;pending=0;flight=null;tiles.cancel();canvas.setPointerCapture(e.pointerId);active.set(e.pointerId,pointer(e));
 gesture={...fingers(),moved:active.size>1};dirty=true
};
canvas.onpointermove=e=>{
 if(!active.has(e.pointerId))return;
 active.set(e.pointerId,pointer(e));
 const a=fingers(),dx=a.x-gesture.x,dy=a.y-gesture.y;
 if(!gesture.moved&&Math.hypot(dx,dy)<4)return;
 if(gesture.d&&a.d)zoomAt(cam.z+Math.log2(a.d/gesture.d),a.x,a.y);
 if(!gesture.d||!locked)pan(dx,dy);gesture={...a,moved:true,pinched:gesture.pinched||!!a.d}
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(!active.delete(e.pointerId))return;
 if(!gesture.moved&&e.type==='pointerup'){
  const [x,y]=pointer(e),mark=hits.slice().reverse().filter(o=>Math.abs(x-o.p[0])<o.rx&&Math.abs(y-o.p[1])<o.ry).sort((a,b)=>Math.hypot(a.p[0]-x,a.p[1]-y)-Math.hypot(b.p[0]-x,b.p[1]-y))[0];
  if(mark&&!landing)mark.act();else{if(target)release();const p=unproject(x,y,g);if(p){if(landing){fly(p,16);gesture=null;return}if(layer===2)noteID=null;selected=null;fly(p,cam.z)}}
 }
 if(gesture?.pinched&&!active.size&&e.type==='pointerup'&&cam.z>=17.5&&layer===0&&!edition&&!compare&&$('editions').hidden)descend(true)
 gesture=active.size?{...fingers(),moved:true,pinched:gesture.pinched}:null
};
canvas.addEventListener('wheel',e=>{e.preventDefault();zoomAt(cam.z-clamp(e.deltaY*.004,-1,1),...pointer(e))},{passive:false});
canvas.onkeydown=e=>{
 if(e.key==='+'||e.key==='=')$('plus').click();else if(e.key==='-')$('minus').click();else if(e.key==='Home')orbit();
 else if(e.key.startsWith('Arrow')){flight=null;pan(44*((e.key==='ArrowLeft')-(e.key==='ArrowRight')),44*((e.key==='ArrowUp')-(e.key==='ArrowDown')))}
};
const bar=$('splitline');bar.onpointerdown=e=>{bar.setPointerCapture(e.pointerId)};
bar.onpointermove=e=>{if(bar.hasPointerCapture(e.pointerId)){wipe=clamp(pointer(e)[0]/w,.055,.945);tilesDirty=true;$('divider').value=wipe*100}};
document.addEventListener('pointerdown',e=>{if(reel&&e.target!==$('fly'))stopReel()},true);
document.addEventListener('keydown',()=>{if(reel)stopReel()},true);
window.onblur=()=>{active.clear();gesture=null};
window.onpageshow=()=>{tiles.retry();update()};
let autoRide=location.hash==="#cockpit"?0:location.hash==="#deck"?1:-1
let landing=location.hash==="#land",target=null,locked=false,history=[],city=null,pending=0,activeList=null,tickTime=0,latest=0,oldPos=null
const icons=paths.map(s=>new Path2D(s)),monitor=$('monitor')
const log=journey(),dock=$('modes'),modes=all('#modes button')
const home=dock.parentElement
let parked=null,lastCamera=null
function journeyModal(){return $('aboard').open||$('trip').open||$('study').open}
function paintDock(mode,host=home){
 if(dock.parentElement!==host)host.append(dock)
 for(const b of modes){
  const key=b.dataset.mode,pressed=String(key===mode)
  if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed)
  b.toggleAttribute('data-saved',!!({air:log.rides[0],sea:log.rides[1],car:parked,cams:lastCamera})[key])
 }
}
const seaLog=new Map()
const live=traffic(k=>{
 if(k===1){
  for(const o of live.rows[1]){
   const list=seaLog.get(o.id)||[]
   if(!list.length||list.at(-1).at<o.at)list.push({at:o.at,p:o.p})
   if(list.length>120)list.shift()
   seaLog.set(o.id,list)
  }
 }
 if(k<2){
  const now=Date.now()
  const priority=o=>(now-o.at<(k?85000:35000)?1:0)+(k&&o.ms>1?2:0)+(k&&o.ms>1&&o.type==='Passenger'?.5:0)
  live.rows[k].sort((a,b)=>priority(b)-priority(a))
 }
 // Continue collecting both selected tracks even while driving.
 const slot=log.rides[k]
 if(slot){
  const found=live.rows[k].find(o=>o.id===slot.o.id)
  if(found&&log.receive(found)&&target?.id===found.id){
   oldPos=where();latest=Date.now();target=found
  }
 }else if(k===2&&target?.k===2){
  const found=live.rows[2].find(o=>o.id===target.id)
  if(found&&found.at>target.at)target=found
 }
 if(autoRide===k&&!target&&!$('sheet').open&&!trip.open&&layer===0){
  const choice=quickPick(k,stop)
  if(choice)track(choice,true)
 }
 if(activeList===k&&$('sheet').open)syncList?.()
 dirty=true
},()=>layer===0||activeList!=null||log.rides.some(Boolean)||$('study').open)
function quickPick(k,anchor){
 const choices=live.rows[k].filter(o=>fresh(o)&&o.ms>(k?1:70)&&o.course!=null&&(k||o.alt>1500))
 const rank=o=>(Date.now()-o.at>(k?65000:30000)?1e9:0)+(k?-o.ms:dist(o.p,anchor))
 return choices.sort((a,b)=>rank(a)-rank(b))[0]
}
function toMap(){
 if($('study').open)leaveStudy()
 if($('trip').open)exitRoad()
 if($('aboard').open)leaveRide()
 flight=null;pending=0;stopReel();leaveCity()
 if(layer!==0)setView(0)
 $('editions').hidden=true
 landing=false;selected=null;update()
}
function pickRoad(){
 close();toMap();clearTarget();landing=true;orbit()
}
function switchMode(mode){
 autoRide=-1
 if(mode==='globe'){
  if($('study').open){leaveStudy();return}
  toMap();clearTarget();orbit()
 }else if(mode==='car'){
  if($('trip').open){pickRoad();return}
  if(parked){
   toMap();clearTarget();drive(parked.ll,parked.place,parked)
  }else if($('study').open){toMap();beginDrive(stop)}
  else if($('aboard').open)$('dropOff').click()
  else{
   if(layer!==0)toMap()
   beginDrive()
  }
 }else if(mode==='cams'){
  const camera=live.rows[2].find(o=>o.id===lastCamera)
  if(!camera||target?.k===2&&!journeyModal())directory(2)
  else{toMap();track(camera)}
 }
 else{
  const k=mode==='air'?0:1
  if($('aboard').open&&target?.k===k){directory(k);return}
  const anchor=driver?.coord()||(locked&&target?where():cam.z<=zoomMin+.03?stop:center())
  const o=log.rides[k]?.o||quickPick(k,anchor)
  if(!o){directory(k);return}
  toMap();track(o,true)
 }
}
for(const b of modes)b.onclick=()=>switchMode(b.dataset.mode)
$('browse').onclick=()=>directory(target?.k??0)
$('changeRide').onclick=()=>directory(target.k)
$('sheet').addEventListener('close',()=>{if(!$('sheet').open){activeList=null;syncList=null;$('content').replaceChildren()}})
let syncList
function directory(k){
 activeList=k
 driver?.stopNow();live.resume()
 const q=el('input'),list=el('div'),more=btn('Show more',()=>{limit+=40;fill()}),src=el('p')
 q.placeholder=['Callsign, origin or destination','Vessel name or type','City or source'][k]
 q.type='text';q.setAttribute('aria-label',q.placeholder)
 let limit=40
 let rows=[]
 const descriptions=[
 'Airline flights near the map center first. Route endpoints may be inferred. Data from planedata.io feeders, © The OpenSky Network.',
 'Baltic passenger and cargo AIS, plus Boston ferries in service. Fastest first. Fintraffic and MBTA.',
 'Public views from fixed cameras. Tap the preview to enlarge it. London also offers short clips.'
 ]
 src.textContent=descriptions[k]
 function fill(){
  const query=q.value.trim().toLowerCase()
  list.replaceChildren()
  const matches=rows.filter(o=>[o.name,o.type,o.from,o.to,o.provider].join(' ').toLowerCase().includes(query))
  for(const o of matches.slice(0,limit)){
   const b=btn(o.name+routeName(o),()=>{close();toMap();track(live.rows[k].find(x=>x.id===o.id)||o,k<2)},'item')
   b.append(el('span',details(o),'meta'));list.append(b)
  }
  more.hidden=matches.length<=limit
  if(!matches.length)list.append(el('p',rows.length?'No match in the current reports.':live.status[k]||'Connecting…',rows.length?'':'awaiting'))
 }
 q.oninput=()=>{limit=40;fill()};q.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()}
 sheet(names[k],selectGroup(names,k,directory),src,q,list,more,btn('Refresh reports',()=>{live.retry();syncList()}))
 syncList=()=>{
  const top=$('sheet').scrollTop
  rows=live.rows[k].filter(o=>fresh(o))
  if(k<2)rows.sort((a,b)=>k?((b.ms||0)-(a.ms||0)):(dist(a.p,center())-dist(b.p,center())))
  $('heading').textContent=names[k]+(rows.length?' · '+rows.length:'')
  fill();$('sheet').scrollTop=top
 }
 syncList()
}
function routeName(o){return o.from||o.to?' · '+(o.from||'?')+' → '+(o.to||'?'):''}
function where(){
 const p=position(target)
 if(!oldPos||reduced||Date.now()-latest>=1600)return p
 const u=smooth((Date.now()-latest)/1600)
 return [wrap(oldPos[0]+wrap(p[0]-oldPos[0])*u),mix(oldPos[1],p[1],u)]
}
function release(){locked=false;dirty=true}
function clearTarget(){
 target=null;locked=false;oldPos=null;history=[];dirty=true
 resetMedia()
}
function track(o,direct=false){
 autoRide=-1
 landing=false;leaveCity();clearTarget();selected=null;target=o;locked=true;edition=0;compare=false
 if(o.k===2){lastCamera=o.id;loadCamera()}
 else{
  const slot=log.select(o,seaLog,trail,()=>dirty=true)
  history=slot.path;target=slot.o
 }
 if(direct)embark();else fly(where(),[9.5,13.8,16][o.k])
}
function symbol(p,o,size,selected=false){
 c.save();c.translate(...p)
 if(o.k!==2)c.rotate((o.course??o.heading??0)*D)
 if(selected)dot([0,0],21,'#04111dec',colors[o.k],1.6)
 else if(o.k!==0)dot([0,0],size+3,'#05121aef',colors[o.k]+'99',1)
 c.scale(size/12,size/12);c.lineJoin='round';c.strokeStyle=black;c.lineWidth=3.4;c.stroke(icons[o.k]);c.fillStyle=colors[o.k];c.fill(icons[o.k],'evenodd')
 c.restore()
}
function transport(){
 if(landing)return
 // Prioritize cameras and vessels at low scale. Thin crowded air corridors
 // in screen space without inventing clusters at averaged coordinates.
 const spaced=new Map(),chosen=target&&project(where(),g),unit=cam.z<6?25:34
 for(const k of [1,2,0]){
  for(const o of live.rows[k]){
   if(o.id===target?.id||!fresh(o))continue
   const p=project(o.p,g)
   if(!visible(p,0)||chosen&&Math.hypot(p[0]-chosen[0],p[1]-chosen[1])<47)continue
   const x=Math.floor(p[0]/unit),y=Math.floor(p[1]/unit),idx=x+y*10000
   let overlap=false
   for(let j=-1;j<=1&&!overlap;j++)for(let i=-1;i<=1;i++){
    const q=spaced.get(idx+j*10000+i)
    if(q&&Math.hypot(q[0]-p[0],q[1]-p[1])<unit){overlap=true;break}
   }
   if(overlap)continue
   spaced.set(idx,p);symbol(p,o,k===0&&cam.z<6?8:11)
   hit(p,()=>track(o,o.k<2),18)
  }
 }
 if(parked){
  const p=project(parked.ll,g)
  if(visible(p)&&(!chosen||Math.hypot(p[0]-chosen[0],p[1]-chosen[1])>49)){
   dot(p,13,black,gold,2)
   c.save();c.textAlign='center';c.textBaseline='middle';c.font='bold 15px Arial';c.fillStyle=gold;c.fillText('P',p[0],p[1]+1);c.restore()
   hit(p,()=>switchMode('car'),19)
  }
 }
 if(!target)return
 const tint=colors[target.k]
 if(history.length){
  let last=null,prev=null
  const points=[]
  for(const item of history){
   const p=project(item.p,g)
   if(prev&&p&&(Math.abs(prev[0]-p[0])>g.world/2||item.at-last>360000))points.push(null)
   points.push(p);last=item.at;prev=p
  }
  line(points,black,4);line(points,tint,2)
  if(prev&&chosen&&Math.abs(prev[0]-chosen[0])<g.world/2){line([prev,chosen],tint,2,[4,5]);if(visible(prev))dot(prev,4,tint,black,1)}
 }
 if(visible(chosen)){
  symbol(chosen,target,15,true)
  const act=()=>target.k===2?showCamera():embark()
  hit(chosen,act,23);tag(chosen,target.name,tint,0,40,act)
 }
}
let mediaKey=0,mediaURL='',mediaAt=0,mediaState='',mediaClip=false,nextFrame=0
function resetMedia(){
 mediaKey++;monitor.hidden=true;monitor.querySelector('video,img')?.remove()
 if(mediaURL)URL.revokeObjectURL(mediaURL)
 mediaURL='';mediaAt=0;nextFrame=0;mediaState=''
}
function cameraLabel(){
 return mediaState||(mediaClip?'Clip':'Photo')+' · '+age(mediaAt)
}
async function loadCamera(clip=!!target?.video){
 const o=target,key=++mediaKey
 if(o?.k!==2)return
 monitor.hidden=false;nextFrame=Infinity
 if(!mediaURL)mediaState='Opening camera…'
 monitor.querySelector('span').textContent=cameraLabel()
 try{
  const frame=await cameraFrame(o,clip)
  if(key!==mediaKey){URL.revokeObjectURL(frame.url);return}
  const node=el(clip?'video':'img')
  if(clip){node.muted=true;node.playsInline=true;node.autoplay=true;node.loop=true}
  else node.alt=o.name
  node.onerror=()=>{if(key===mediaKey){if(clip)loadCamera(false);else{mediaState='Image unavailable';dirty=true}}}
  node.src=frame.url
  monitor.querySelector('img,video')?.remove()
  if(mediaURL)URL.revokeObjectURL(mediaURL)
  mediaURL=frame.url;mediaAt=frame.at;mediaState='';mediaClip=clip
  monitor.prepend(node)
 }catch{
  if(key!==mediaKey)return
  if(clip)return loadCamera(false)
  mediaState=mediaURL?'Last file · '+age(mediaAt):'Feed unavailable'
 }
 nextFrame=Date.now()+o.refresh*1000;dirty=true
}
function showCamera(){
 if(!target||target.k!==2)return
 const node=monitor.querySelector('img,video')?.cloneNode(true)
 if(node){node.className='feedview';if(node.tagName==='VIDEO'){node.muted=true;node.controls=true;node.playsInline=true}}
 sheet(target.name,...(node?[node]:[]),el('p',target.provider+' · '+cameraLabel()+(mediaAt?' · '+date(mediaAt):'')+'. '+(mediaClip?'This short clip loops. ':'')+'File times can differ from capture times.'),
 btn('Refresh view',()=>{close();loadCamera()}),btn('View in 3D',()=>{close();if(!city)descend();else resume()},'go'))
}
monitor.onclick=showCamera
function resume(){
 if(city&&target.k===0&&cam.z>17.7){leaveCity();cam.z=14;update();locked=true;descend();return}
 locked=true;dirty=true
 if(!city)fly(where(),Math.max(cam.z,[9.5,13.8,16][target.k]))
}
function leaveCity(){
 pending=0
 if(!city)return
 city.destroy();city=null
 $('drive').hidden=$('city').hidden=true
 $('archive').hidden=false
 update()
}
function descend(manual=false,chart=false){
 if(city){leaveCity();return}
 if(!chart&&locked&&target?.k<2){embark();return}
 if(layer!==0)setView(0)
 stopReel();edition=0;compare=false;$('editions').hidden=true
 const focus=target&&locked?where():!target&&cam.z<=zoomMin+.03&&dist(center(),[-47,31])<100000?stop:center()
 const token=++serial;pending=token
 const ready=prepare().catch(()=>null)
 const open=async()=>{
  const gl=await ready
  if(token!==pending)return
  pending=0
  try{
   if(!gl)throw Error('Library unavailable')
   $('city').hidden=false
   city=makeCity(gl,$('city'),cam,target,update,release,toast,reduced)
   $('drive').hidden=false;$('archive').hidden=true
   $('scale').hidden=true;$('splitline').hidden=true
   $('credit').innerHTML='Esri · <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>'
   update()
  }catch(err){
   $('city').hidden=true;$('city').replaceChildren();toast('3D needs WebGL 2 and a network connection');update()
  }
 }
 if(manual||cam.z>=14)open()
 else fly(focus,target?.k===0?14:16,open)
}
let serial=0
$('dim').onclick=()=>{if(pending){pending=0;flight=null;update()}else descend(false,true)}
function followFrame(t){
 if(!target||layer!==0||flight||active.size||t-tickTime<(reduced||target.k===2?1000:city?55:cam.z<6?450:80))return
 tickTime=t
 const p=where()
 if(locked&&target.k===0&&city&&cam.z>17.7){release();toast('Follow paused for street detail')}
 if(target.k===2&&Date.now()>nextFrame&&!$('sheet').open)loadCamera()
 if(city){city.aim(p,target.k===2?0:(target.course??target.heading),locked,target)}
 else if(locked&&(Math.abs(wrap(cam.lon-p[0]))>1e-9||Math.abs(cam.lat-p[1])>1e-9)){[cam.lon,cam.lat]=p;update()}
 dirty=true
}

new ResizeObserver(resize).observe(main);
resize();cam.z=zoomMin;update();
renderer($('sphere'),resize).then(fn=>{render=fn;dirty=true}).catch(()=>toast('Globe texture unavailable. Reload to retry.'));
refresh(update);setInterval(()=>{if(!document.hidden)refresh(update)},300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(Date.now()-feeds.generated>300000)refresh(update);update()}});
requestAnimationFrame(frame);
if(location.hash==='#stop')visit();
if(location.hash==='#history')archive(true);
if(location.hash==='#possible')setView(3);

if(location.hash==='#3d')descend()
if(['#planes','#ships','#cameras'].includes(location.hash))directory(['#planes','#ships','#cameras'].indexOf(location.hash))

// The map owns the selection. The driving camera borrows a fixed point on
// that map, then hands the car's actual position back on exit.
if(autoRide>=0){
 toast(autoRide?'Finding a moving ship…':'Finding a flight near Atlanta…')
 document.addEventListener('pointerdown',()=>{autoRide=-1},{once:true,capture:true})
 setTimeout(()=>{if(autoRide>=0){const k=autoRide;autoRide=-1;directory(k)}},16000)
}
const aboard=$('aboard')
let voyage=null
function leaveRide(){
 voyage?.abort();voyage=null
 if(aboard.open)aboard.close()
 paintDock('globe')
 if(target){locked=true;[cam.lon,cam.lat]=where();cam.z=target.k?14:10;update()}
}
function embark(){
 if(!target||target.k===2||voyage)return
 $('notice').hidden=true
 leaveCity();flight=null;locked=true;tiles.cancel()
 const local=voyage=new AbortController()
 $('helm').hidden=true;$('embarking').hidden=false
 $('rideName').textContent=target.name;$('fixTime').textContent='Loading view…'
 $('embarking').textContent='Opening 3D…';aboard.showModal()
 paintDock(target.k?'sea':'air',aboard)
 import('./onboard.js?v=journey3').then(async({board})=>{
  if(local.signal.aborted)return
  await board(()=>({o:target,p:where(),history}),local.signal,reduced,p=>{leaveRide();beginDrive(p)},log.rides[target.k])
  if(local.signal.aborted)return
  $('embarking').hidden=true;$('helm').hidden=false
 }).catch(e=>{
  if(local.signal.aborted)return
  console.warn(e);local.abort()
  $('embarking').textContent='Ride needs WebGL 2 and a connection. Return to the map to retry.'
 })
}
$('disembark').onclick=leaveRide
aboard.oncancel=e=>{e.preventDefault();leaveRide()}
$('dropOff').onclick=()=>{const p=where();leaveRide();beginDrive(p)}
const trip=$('trip')
let session,driver
function exitRoad(){
 const p=driver?.coord()
 if(driver)parked=driver.park()
 session?.abort();session=null;driver=null
 if(trip.open)trip.close()
 paintDock('globe')
 if(p){cam.lon=p[0];cam.lat=p[1];cam.z=17;update()}
 live.resume()
}
async function drive(ll,place='',resumeCar=null){
 if(!trip.open)trip.showModal()
 paintDock('car',trip)
 session?.abort()
 const local=session=new AbortController()
 driver=null
 $('landings').replaceChildren();$('cockpit').hidden=true;$('preparing').hidden=false;$('tryTrip').hidden=true
 $('streetName').textContent=place||'Field drive';$('locality').textContent=fmt(ll)
 $('phase').textContent='Reading streets…'
 const timeout=setTimeout(()=>{
  if(local===session&&!driver){local.abort();fail('Slow connection. Tap to try again.')}
 },24000)
 function fail(text){
  $('phase').textContent=text
  $('tryTrip').hidden=false;$('tryTrip').textContent='Try again'
  $('tryTrip').onclick=()=>drive(ll,place,resumeCar)
 }
 try{
  const {ride}=await import('./ride.js?v=journey3')
  if(local.signal.aborted)return
  const ready=await ride(ll,local.signal,{
   notes,place,reduced,parked:resumeCar,
   note(p,onSave){writeNote(p,onSave)},
   arrive(){exitRoad();openStudy()}
  })
  if(local.signal.aborted)return
  parked=null;driver=ready;$('cockpit').hidden=false;$('preparing').hidden=true
 }catch(e){
  if(!local.signal.aborted){
   if(e.message.startsWith('No mapped')){
    clearTimeout(timeout);await ashore(ll,local)
   }else{
    console.warn(e);local.abort()
    fail('Road view needs a connection and WebGL 2.')
   }
  }
 }finally{clearTimeout(timeout)}
}
async function ashore(ll,local){
 const box=$('landings')
 $('phase').textContent='Looking for mapped roads…'
 const choose=()=>{exitRoad();clearTarget();landing=true;selected=null;fly(ll,7)}
 box.append(btn('Choose on map',choose))
 try{
  const {findRoads}=await import('./roadfinder.js')
  const options=await findRoads(ll,AbortSignal.any([local.signal,AbortSignal.timeout(35000)]))
  if(local.signal.aborted)return
  $('phase').textContent=options.length?'Nearby mapped roads':'No road found within 100 km'
  for(const option of options.reverse()){
   const length=option.distance<1000?Math.round(option.distance)+' m':(option.distance/1000).toFixed(1)+' km'
   box.prepend(btn(option.name+' · '+length,()=>{exitRoad();beginDrive(option.p)}))
  }
 }catch(e){
  if(local.signal.aborted)return
  $('phase').textContent='Road search unavailable'
  box.prepend(btn('Try again',()=>drive(ll)))
 }
}
function beginDrive(forced){
 const p=forced||((cam.z<6&&!target&&!landing)?stop:target&&locked?where():center())
 const place=dist(stop,p)<90?'At the Stop · Atlanta':target?.k===2?target.name:''
 landing=false;flight=null;stopReel();leaveCity();release();$('editions').hidden=true
 if(cam.z<12||dist(center(),p)>1000)fly(p,16,()=>drive(p,place))
 else drive(p,place)
}
$('returnMap').onclick=exitRoad
trip.oncancel=e=>{e.preventDefault();exitRoad()}
$('motor').onclick=()=>beginDrive()
if(location.hash==='#drive')beginDrive(stop)
if(location.hash.startsWith('#drive=')){
 const parts=location.hash.slice(7).split(',')
 const [lat,lon]=parts.map(Number)
 if(parts.length===2&&parts.every(p=>p.trim())&&Math.abs(lat)<=84&&Math.abs(lon)<=180)beginDrive([lon,lat])
 else toast('Use #drive=latitude,longitude')
}
