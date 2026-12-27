'use strict';
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)];
const map=$('map'),c=map.getContext('2d'),baseMap=document.createElement('canvas'),b=baseMap.getContext('2d');
const white='#fff9e7',ice='#70e8ff',red='#ff8058',gold='#ffdc79',ink='#09232c',tau=Math.PI*2;
const [start,stopAt,N,S]=north.pins;
let view=0,body=0,pin=1,split=1,hour=960,roof=[0,0],zoom=1,dx=0,dy=0,W,H,D,k,x0,y0,drag=null;
let run=!matchMedia('(prefers-reduced-motion: reduce)').matches,clock=0,last=0,dirty=true;
const street=[[],[],[],[]];
for(let i=0;i<north.base;i++){
 const {G,xy}=north,a=xy(G.ea[i]),z=xy(G.eb[i]);
 if(Math.abs(a[0]-580)<6500&&Math.abs(a[1])<5000)street[G.ec[i]].push([a,z]);
}
function pos(p){return [x0+p[0]*k,y0+p[1]*k]}
function stroke(ctx,pts,color,width,dash=[],offset=0){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.lineDashOffset=offset;
 ctx.beginPath();for(let p of pts)ctx.lineTo(...p);ctx.stroke();ctx.setLineDash([]);
}
function circ(ctx,p,r,fill,line,w=1){ctx.beginPath();ctx.arc(...p,r,0,tau);if(fill){ctx.fillStyle=fill;ctx.fill()}if(line){ctx.strokeStyle=line;ctx.lineWidth=w;ctx.stroke()}}
function txt(ctx,t,x,y,color=white,size=13,align='center',weight=600){
 ctx.font=weight+' '+size+'px Arial,sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(t,x,y)
}
function label(s,[x,y],color=white,off=-31,side=0){
 let size=W<480?13:15;c.font='600 '+size+'px Arial';const w=c.measureText(s).width+18;
 x=Math.max(w/2+5,Math.min(W-w/2-5,x+side));y+=off;
 c.fillStyle='#071f28f5';c.beginPath();c.roundRect(x-w/2,y-13,w,26,4);c.fill();
 txt(c,s,x,y+1,color,size)
}
function measure(){
 const q=map.getBoundingClientRect();W=q.width;H=q.height;D=Math.min(devicePixelRatio||1,2);
 for(let el of [map,baseMap]){el.width=Math.round(W*D);el.height=Math.round(H*D);el.getContext('2d').setTransform(D,0,0,D,0,0)}
 rebuild()
}
function rebuild(){
 const shade=view===2;
 const [sx,sy]=sun(hour);
 k=shade?Math.min((W-25)/Math.max(14,2*Math.abs(roof[0])+5,2*Math.abs(roof[0]+sx)+5),(H-46)/Math.max(9.5,2*Math.abs(roof[1])+4,2*Math.abs(roof[1]+sy)+4)):Math.min((W-(W<520?118:190))/1210,(H-(H<350?94:154))/1000)*zoom;
 x0=shade?W/2:W/2-600*k+dx-(W<550?9:0);
 y0=H/2+(shade?5:dy+(body===2&&view===0?65*k:0));
 const grad=b.createRadialGradient(W*.5,H*.51,0,W*.5,H*.5,Math.hypot(W,H)*.62);
 grad.addColorStop(0,'#15404a');grad.addColorStop(1,'#061c26');b.fillStyle=grad;b.fillRect(0,0,W,H);
 const spacing=k*(shade?1:200);
 if(spacing>4){
 for(let x=x0%spacing;x<W;x+=spacing){
 stroke(b,[[x,0],[x,H]],'#a6deea13',1);
 for(let y=y0%spacing;y<H;y+=spacing){stroke(b,[[x-2,y],[x+2,y]],'#b0e1ee48',1);stroke(b,[[x,y-2],[x,y+2]],'#b0e1ee48',1)}
 }
 for(let y=y0%spacing;y<H;y+=spacing)stroke(b,[[0,y],[W,y]],'#a6deea13',1)
 }
 if(!shade){
 b.lineCap='round';b.lineJoin='round';
 for(let cls of [3,2,1,0]){
  const paths=new Path2D();
  for(let [a,z] of street[cls]){
   let [x,y]=pos(a),[u,v]=pos(z);
   if(Math.max(x,u)<-20||Math.min(x,u)>W+20||Math.max(y,v)<-20||Math.min(y,v)>H+20)continue;
   paths.moveTo(x,y);paths.lineTo(u,v)
  }
  let size=Math.max(1.6,Math.min(k,1)*6);
  function paint(color,w,d=[]){b.setLineDash(d);b.strokeStyle=color;b.lineWidth=w;b.stroke(paths);b.setLineDash([])}
  if(cls===3){paint('#5a7b7e',1.1);paint('#557477',4,[.5,6])}
  else{let w=size*[2,1.3,.87][cls];paint('#071f27',w+3);paint(['#709599','#63858b','#416770'][cls],w+1.1);paint('#193b45',w-.3);if(cls===0)paint('#85a3a9',.7,[4,5])}
 }
 b.lineCap='butt';
 for(let [a] of street[2]){const p=pos(a);if(p[0]<0||p[0]>W||p[1]<0||p[1]>H)continue;circ(b,p,1.2,'#70969a')}
 }else{
 for(let i=-20;i<=20;i++){const [x,y]=pos([i,1.55]);stroke(b,[[x,y+8],[x+.45*k,y+8]],'#99babe68',2)}
 for(let v of [1.55,2.1]){const y=pos([0,v])[1];stroke(b,[[0,y],[W,y]],'#82abb7',1.3)}
 }
 const vignette=b.createLinearGradient(0,0,0,H);vignette.addColorStop(0,'#02161f98');vignette.addColorStop(.26,'#02161f00');vignette.addColorStop(.76,'#02161f00');vignette.addColorStop(1,'#02161faa');b.fillStyle=vignette;b.fillRect(0,0,W,H);
 if(!shade && view===0 && zoom===1 && dx===0 && dy===0 && W>580 && H>440)locator();
 const unit=shade?(k<18?4:2):k>.9?50:k>.38?100:k>.16?200:500;
 $('scale').textContent=unit+' m';$('scale').style.width=unit*k+'px';dirty=true;
}
function along(pts,f){
 let lens=pts.slice(1).map((p,i)=>Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1])),d=f*lens.reduce((a,b)=>a+b,0);
 for(let i=0;i<lens.length;i++){if(d<=lens[i])return pts[i].map((v,j)=>v+d/lens[i]*(pts[i+1][j]-v));d-=lens[i]}
 return pts.at(-1)
}
function trail(pts,color,n){
 let a=pts.map(pos);c.lineCap='round';c.lineJoin='round';
 stroke(c,a,'#001d29',10);stroke(c,a,color,5);
 for(let i=0;i<n;i++){
  const p=along(a,(clock*.19+i*.16+.21)%1);
  circ(c,p,11,color+'44');circ(c,p,5.5,white,ink,2)
 }
}
function dot(p,color,ring=false){
 if(ring){let f=(clock*.65+.4)%1;c.globalAlpha=1-f;circ(c,p,15+22*f,null,color,1.5);c.globalAlpha=1}
 circ(c,p,10,ink,color,2);circ(c,p,4.5,color)
}
function routes(){
 let [a,z]=north.before[body];
 if(body===0){
  for(let [t,color] of [[N,ice],[S,red]])stroke(c,[pos(stopAt),pos(t)],color,2.7,[6,7],-clock*12);
  trail(a.points,gold,3);dot(pos(stopAt),gold,true);label('Stopped',pos(stopAt),gold,-33,-12);
 }else{
  const a1=a.points.map(pos),a2=z.points.map(pos);
  let j=0;while(j+1<Math.min(a1.length,a2.length)&&Math.hypot(a1[j+1][0]-a2[j+1][0],a1[j+1][1]-a2[j+1][1])<.1)j++;
  trail(a.points.slice(j),ice,0);trail(z.points.slice(j),red,0);trail(a.points.slice(0,j+1),gold,0);
  [a1,a2,a2].forEach((pts,i)=>{
   const p=along(pts,(clock*.135+i*.27+.15)%1);
   circ(c,p,11,(i?red:ice)+'55');circ(c,p,5.5,white,ink,2)
  });
 }
 dot(pos(start),white);label('Start',pos(start),white,29);
 for(let [p,t,col,i] of [[N,'North',ice,0],[S,'South',red,1]]){
  const q=pos(p);dot(q,col);label(t+' × '+(i+1),q,col,0,-(W<480?60:70))
 }
}
function history(h,col){
 const z=h.after[pin],to=pin?S:N;
 for(let e of h.edges)stroke(c,e.map(pos),col+'77',13);
 trail(z.points,col,1);
 if(z.gap){stroke(c,[pos(z.points.at(-1)),pos(to)],white,2.4,[3,6]);dot(pos(z.points.at(-1)),gold,true)}
 dot(pos(start),white);dot(pos(stopAt),gold);
 for(let p of [N,S])dot(pos(p),p===to?white:col);
 label(pin?'South':'North',pos(to),white,pin?30:-30,0);
 if(z.gap)label(z.gap+' m short',pos(z.points.at(-1)),gold,pin?-35:33,-40);
}
function compare(){
 for(let [h,col,x,w] of [[north,ice,0,W*split],[south,red,W*split,W*(1-split)]]){
  c.save();c.beginPath();c.rect(x,0,w,H);c.clip();c.fillStyle=col+'0a';c.fillRect(0,0,W,H);
  history(h,col);c.restore();
  if(w>(h===north?126:175))label(h===north?'North first':'South first',[h===north?64:W-119,26],col,0)
 }
}
function sun(minutes){
 const rad=Math.PI/180,lat=33.781517*rad,lng=-84.393972;
 const g=tau/365*(171+(minutes/60-12)/24),co=Math.cos,si=Math.sin;
 const e=229.18*(.000075+.001868*co(g)-.032077*si(g)-.014615*co(2*g)-.040849*si(2*g));
 const d=.006918-.399912*co(g)+.070257*si(g)-.006758*co(2*g)+.000907*si(2*g)-.002697*co(3*g)+.00148*si(3*g);
 const ha=((minutes+e+4*lng+240)/4-180)*rad;
 const up=si(lat)*si(d)+co(lat)*co(d)*co(ha);
 const x=3*co(d)*si(ha)/up,y=3*(co(lat)*si(d)-si(lat)*co(d)*co(ha))/up;
 return [x,y,Math.asin(up)/rad]
}
const seats=[-1.3,0,1.3];
function shadeState(){
 const [x,y,alt]=sun(hour),center=[roof[0]+x,roof[1]+y];
 return {x,y,alt,center,lit:seats.map(v=>Math.abs(v-center[0])<=2&&Math.abs(center[1])<=1.2)}
}
function shade(){
 const {x,y,center,lit}=shadeState();
 const [u,v]=pos(center),[a,z]=pos(roof);
 const w=k*4,h=k*2.4;
 c.save();c.fillStyle='#000f1fde';c.fillRect(u-w/2,v-h/2,w,h);
 c.strokeStyle='#7cadd1';c.lineWidth=1;c.strokeRect(u-w/2,v-h/2,w,h);
 c.beginPath();c.rect(u-w/2,v-h/2,w,h);c.clip();
 for(let i=-w;i<w;i+=7)stroke(c,[[u+i,v-h],[u+i+h,v+h]],'#659cc43a',1.3);c.restore();
 for(let i of [-1,1])for(let j of [-1,1]){
  stroke(c,[[a+i*w/2,z+j*h/2],[u+i*w/2,v+j*h/2]],'#b3d2d7a0',1,[3,4]);
 }
 c.fillStyle='#ffc15530';c.fillRect(a-w/2,z-h/2,w,h);
 c.strokeStyle=gold;c.lineWidth=2.5;c.strokeRect(a-w/2,z-h/2,w,h);
 for(let i=1;i<8;i++)stroke(c,[[a-w/2+w*i/8,z-h/2],[a-w/2+w*i/8,z+h/2]],'#ffde815e',1);
 for(let i of [-1,1])for(let j of [-1,1])circ(c,[a+i*w/2,z+j*h/2],3.7,ink,gold,1.5);
 seats.forEach((t,i)=>{
  const p=pos([t,0]),col=lit[i]?ice:red;
  circ(c,p,Math.min(16,k*.53),ink,col,2);txt(c,['N','S','S'][i],...p,col,13)
 });
 label('Canopy',[a,z],gold,z-h/2<40?h/2+18:-h/2-18);
 const sunPoint=[W/2-x/Math.hypot(x,y)*W*.41,H/2-y/Math.hypot(x,y)*H*.32];
 const r=9+Math.sin(clock*2)*1.3;circ(c,sunPoint,r,gold);
 for(let i=0;i<12;i++){let angle=i*tau/12;stroke(c,[r+4,r+9].map(len=>[sunPoint[0]+Math.cos(angle)*len,sunPoint[1]+Math.sin(angle)*len]),gold,1.5)}
 if(H>265)label('Tap or drag to place the roof',[W/2,H-48],white,0)
}
function frame(t){
 if(!document.hidden&&(dirty||(run&&t-last>=32))){
  if(run)clock+=Math.min(70,t-last)*.001;
  last=t;dirty=false;c.drawImage(baseMap,0,0,W,H);
  [routes,compare,shade][view]();
 }
 requestAnimationFrame(frame)
}
function setSplit(v){
 split=Math.max(0,Math.min(1,v));$('wipe').value=Math.round(100*split);
 $('curtain').style.left=(100*split)+'%';dirty=true;
 $('curtain').classList.toggle('edge',split>.85||split<.15);
 $('handle').style.transform='translateX('+Math.max(-23,Math.min(23,(split<.5?Math.max(0,23-split*W):Math.min(0,(1-split)*W-23))))+'px)';
 for(const el of all('[data-side]'))el.setAttribute('aria-pressed',el.dataset.side==='n'?split===1:split===0);
 $('wipe').setAttribute('aria-valuetext',Math.round(100*split)+'% north first, '+Math.round(100-100*split)+'% south first')
}
function motion(){
 $('motion').setAttribute('aria-label',run?'Pause motion':'Play motion');
 $('motion').innerHTML='<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="'+(run?'M4 3H8V17H4ZM12 3H16V17H12Z':'M5 2L18 10L5 18Z')+'"/></svg>'
}
function updateShade(){
 const {x,y,alt,lit}=shadeState();
 $('time').textContent=(Math.floor(hour/60)%12||12)+':'+String(hour%60).padStart(2,'0')+(hour>=720?' pm':' am');
 $('hours').setAttribute('aria-valuetext',$('time').textContent);
 $('shaded').textContent=lit.filter(Boolean).length+' of 3 shaded';
 $('length').textContent=Math.hypot(x,y).toFixed(1)+' m offset · '+Math.round(alt)+'° sun';
 map.setAttribute('aria-label','Proposed canopy. Arrow keys move it by 25 cm. '+$('shaded').textContent);
 dirty=true
}
function fit(){dx=dy=0;zoom=1;rebuild()}
function show(which){
 view=which;
 all('.pane').forEach((p,i)=>p.hidden=i!==view);
 for(let [key,n] of [['view',view],['body',body],['pin',pin]])all('[data-'+key+']').forEach(el=>el.setAttribute('aria-pressed',+el.dataset[key]===n));
 $('curtain').hidden=view!==1;$('location').hidden=view===1;$('tools').hidden=view===2;
 $('location').querySelector('b').textContent=view===2?'PROPOSED CANOPY':'ATLANTA, GA · MODEL';
 $('mapfoot').querySelector('a').hidden=view===2;
 map.tabIndex=view===2?0:-1;
 let [a,z]=north.before[body];
 $('triptext').textContent=body?'One trip heads north. Two head south. The yellow line marks the part of the route they share.':'One trip heads north. Two head south. The dashed lines show where people wanted to go.';
 $('tally').textContent=body?'3 of 3 arrive':'0 of 3 arrive';
 $('detail').textContent=body?'North '+(a.length/1000).toFixed(2)+' km · South '+(z.length/1000).toFixed(2)+' km':'All three stop after '+a.length+' m.';
 $('build').textContent=body?'Replay by wheelchair':'Build from the blocked trips';
 for(let [r,id] of [[north,'nResult'],[south,'sResult']]){
 const out=r.after[pin];$(id).textContent=out.gap?out.gap+' m short':'Arrives';
 $(id).parentElement.title='Show full route · '+out.length+' m traveled';
 }
 map.setAttribute('aria-label',view===0?$('tally').textContent+'. '+$('detail').textContent:'North first, '+$('nResult').textContent+'. South first, '+$('sResult').textContent);
 if(view===2)updateShade();fit();
}
function reset(){body=0;pin=1;hour=960;roof=[0,0];$('hours').value=hour;setSplit(1);clock=0;show(0)}
all('[data-view]').forEach(b=>b.onclick=()=>show(+b.dataset.view));
all('[data-body]').forEach(b=>b.onclick=()=>{body=+b.dataset.body;show(0)});
all('[data-pin]').forEach(b=>b.onclick=()=>{pin=+b.dataset.pin;show(1)});
all('[data-side]').forEach(b=>b.onclick=()=>setSplit(b.dataset.side==='n'?1:0));
$('wipe').oninput=e=>setSplit(e.target.value/100);
$('hours').oninput=e=>{hour=+e.target.value;rebuild();updateShade()};
$('build').onclick=()=>{if(body){body=0;show(0)}else{setSplit(1);show(1)}};
$('shelter').onclick=()=>show(2);
$('notes').onclick=()=>$('info').showModal();
$('info').onclick=e=>{if(e.target===$('info')&&e.clientX<$('info').getBoundingClientRect().left)$('info').close()};
all('dialog a').forEach(a=>{a.target='_blank';a.rel='noopener'});
$('restart').onclick=reset;
$('motion').onclick=()=>{run=!run;motion()};
$('plus').onclick=()=>{zoom=Math.min(3,zoom*1.35);rebuild()};
$('minus').onclick=()=>{zoom=Math.max(.6,zoom/1.35);rebuild()};
$('home').onclick=fit;
$('reset').onclick=()=>{roof=[0,0];rebuild();updateShade()};
$('best').onclick=()=>{roof=sun(hour).slice(0,2).map(v=>-v);rebuild();updateShade()};
function moveRoof(x,y){
 roof=[Math.max(-x0/k+2,Math.min((W-x0)/k-2,x)),Math.max(-y0/k+1.25,Math.min((H-y0)/k-1.25,y))];updateShade()
}
map.onkeydown=e=>{
 if(view!==2||!e.key.startsWith('Arrow'))return;
 e.preventDefault();moveRoof(roof[0]+.25*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),roof[1]+.25*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
};
function pointer(e){
 const box=map.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
 if(!drag||drag.id!==e.pointerId)return;
 if(drag.kind==='split')setSplit(x/W);
 else if(drag.kind==='shade')moveRoof((x-x0)/k,(y-y0)/k);
 else{dx=Math.max(-W*.47,Math.min(W*.47,drag.xx+x-drag.x));dy=Math.max(-H*.47,Math.min(H*.47,drag.yy+y-drag.y));rebuild()}
}
for(let el of [map,$('curtain')]){
 el.onpointerdown=e=>{
  if(drag)return;
  let box=map.getBoundingClientRect();
  el.setPointerCapture(e.pointerId);drag={id:e.pointerId,kind:el===map?(view===2?'shade':'pan'):'split',x:e.clientX-box.left,y:e.clientY-box.top,xx:dx,yy:dy};
  pointer(e)
 };
 el.onpointermove=pointer;
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{if(drag?.id===e.pointerId){drag=null;if(view===2)rebuild()}}
}
motion();measure();reset();new ResizeObserver(measure).observe($('stage'));requestAnimationFrame(frame);

// Context inset. Draw the same road graph over a larger area.
function locator(){
 const radius=Math.min(100,W*.12,H*.14),x=radius+32,y=H-radius-83,sc=radius/5050;
 b.save();circ(b,[x,y],radius,'#041a23','#65828a',1.5);b.clip();
 for(let l of [3,2,1,0]){
  b.beginPath();
  for(let [a,z] of street[l]){b.moveTo(x+(a[0]-580)*sc,y+a[1]*sc);b.lineTo(x+(z[0]-580)*sc,y+z[1]*sc)}
  b.strokeStyle=['#b1cace','#759da4','#456970','#395257'][l];b.lineWidth=[1.45,.9,.7,.6][l];b.stroke()
 }
 b.strokeStyle=gold;b.lineWidth=1.4;b.strokeRect(x-850*sc,y-680*sc,1700*sc,1360*sc);
 circ(b,[x,y],3.5,gold,ink,1);b.restore();
 txt(b,'Atlanta  /  10 km',x,y+radius+16,'#bfdbde',12)
}

// Keep the fourth trip when the globe opens this study.
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent||![0,1,2].includes(e.data?.branch))return;
 pin=e.data.dest===0?0:1;body=0;setSplit(e.data.branch===2?0:1);show(e.data.branch?1:0)
})
