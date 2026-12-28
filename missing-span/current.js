// The Missing Span • fictional, fixed-step scenario. Metres, seconds, +Z downriver.
(function(root){
'use strict'
const {sin,cos,abs,hypot,max,min,PI,sqrt,atan2}=Math
const clip=(n,l,h)=>min(h,max(l,n)),unit=n=>clip(n,0,1),smooth=x=>unit(x)**2*(3-2*unit(x))
const hz=60,dt=1/hz,duration=60,limit=171.48,boomZ=21,settleFrames=25
const cases=[
 {title:'Flash flood',n:24,flow:4.6,loss:.49,strength:16.7,seed:421,storm:1,note:'The centre joint weakens under 24 people. A fast current pulls the crowd apart.'},
 {title:'Dam release',n:27,flow:6.25,loss:.54,strength:18.5,seed:603,storm:1,jam:true,note:'The fastest wave hits a packed span. Logs separate swimmers. Too many people on the catch line can break it.'},
 {title:'Second surge',n:27,flow:2.55,loss:.45,strength:18.9,seed:840,storm:.86,pulse:3.65,note:'A second wave arrives while people are helping one another. The current exceeds 6 m/s.'},
 {title:'Debris jam',n:21,flow:3.45,loss:.54,strength:15.8,seed:92,storm:.82,jam:true,note:'Floating timber splits pairs. The barrier strains under extra load.'},
 {title:'Crowded crossing',n:18,flow:1.9,loss:.48,strength:13.1,seed:81,storm:.55,note:'A slower river gives swimmers more time to reach one another.'},
 {title:'Rebuilt span',n:24,flow:4.6,loss:.78,strength:34,seed:421,storm:1,note:'A stronger joint suffers deeper erosion. It fails later, when the current is faster.'},
 {title:'Worst case',n:27,flow:7.4,loss:.59,strength:18.5,seed:603,storm:1,jam:true,pulse:2.1,extreme:true,note:'A second crest hits the packed mill race. Two high walls block landings. Exhausted swimmers drift into the end net.'}
]
const names='Ada Ben Luz Ivo Zia Kit Eva Cal Ari Sol Bea Max Ida Rio Sam Fay Dev Rem Noa Gia Ren Cam Mae Lee Uma Rey Jan Paz Bo'.split(' ')
function start(idx=1){
 let c=cases[idx],seed=c.seed,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let people=Array.from({length:c.n},(_,id)=>{
 let row=id%3,x=-3.53+(Math.floor(id/3)+.32+.35*rand())*7.06/(c.n/3),s=x<0?-1:1
 return {id,name:names[id],mode:'deck',x,y:.41,z:1.33+row*.67+.09*(rand()-.5),yaw:s<0?PI:0,pitch:0,phase:rand()*6.28,
  mass:54+rand()*47,delay:.19+.6*rand(),strength:.12+rand()**1.45*1.13,energy:.64+.36*rand(),side:s,
  vx:0,vy:0,vz:0,speed:0,progress:0,wetAt:-1,ring:false,link:-1,helped:false,anchor:0,from:0,grip:0,slip:0,why:'',thrown:-1,cool:0}
 })
 const mara=Math.floor(c.n/6)*3+1
 let rider=people[mara];rider.name='Mara';rider.chairUser=true
 const chair={x:rider.x,y:.41,z:rider.z,yaw:rider.yaw,pitch:0,roll:0,spin:0,vx:0,vz:0,mode:'deck',name:'Chair',id:-2}
 return {idx,mara,chair,player:null,landed:null,tows:0,frame:0,time:0,def:people.reduce((q,p)=>q+9.81*p.mass*cos(p.x*PI/8),0)/172000,rate:0,fall:0,omega:0,failed:false,impact:-1,drop:-1,travel:0,water:-.5,rain:c.storm,flow:1.1,ratio:0,people,
 entry:-1,boom:-1,broken:false,bend:0,lifts:0,pairs:0,breaks:0,throws:0,ever:0,hitX:0,
 logs:Array.from({length:c.jam?10:2},(_,j)=>({x:(rand()-.5)*5,z:-3-j*(c.jam?2.15:7),a:rand()*3,r:.49+rand()*.38}))}
}
function copy(s){return {...s,chair:{...s.chair},landed:s.landed?{...s.landed}:null,player:s.player?{...s.player}:null,people:s.people.map(v=>({...v})),logs:s.logs.map(v=>({...v}))}}
function lines(s){return s.people.filter(v=>v.ring&&v.mode==='haul').length}
function wall(z){return z>=50&&z<=82||z>=98&&z<=126}
function subject(s,id){return id===-2?s.chair:s.people[id]}
const towable=(s,v)=>!!v&&v.mode==='swim'&&!v.grip&&(v.link<0||v.id===-2||!s.people[v.link]?.ring)
function act(s,k,id){
 const p=s.player
 if(p?.mode==='climb'&&k!=='throw')return false
 if(k==='jump'){
  const v=subject(s,id)
  if(p||s.entry<0||!towable(s,v))return false
  let side=v.x<0?-1:1, z=clip(v.z+.57*v.vz,4.2,limit-.3)
  s.landed=null
  s.player={player:true,name:'You',id:s.people.length,mode:'jump',start:s.time,side,x:4.42*side,z,y:wall(z)?1.04:.08,
   vx:-4.1*side,vz:.48,vy:2.35,yaw:side>0?PI:0,pitch:0,speed:0,phase:1.3,wetAt:-1,energy:1,link:-1,ring:false,
   dx:0,dz:0,goal:id,tow:-1,assist:true,returning:false,cool:0}
  return true
 }
 if(k==='stroke'&&p){p.assist=p.returning=false;p.dx=id[0];p.dz=id[1];return true}
 if(k==='aim'&&p&&p.tow===-1&&towable(s,subject(s,id))){p.assist=true;p.goal=id;p.returning=false;p.dx=p.dz=0;return true}
 if(k==='bank'&&p){p.assist=false;p.returning=true;p.side=p.x<0?-1:1;return true}
 if(k==='letgo'&&p&&p.tow!==-1){p.tow=-1;p.goal=-1;p.cool=s.time+.6;p.returning=p.assist=false;p.dx=p.dz=0;return true}
 if(k==='boom'&&s.boom<0){s.boom=s.time;return true}
 if(k==='throw'&&s.entry>=0&&lines(s)<3){
 let v=s.people[id]
 if(!canRing(s,v))return false
 v.ring=true;v.mode='haul';v.side=v.x>0?1:-1;v.anchor=v.z+.68;v.thrown=s.time;s.throws++
 if(v.link>=0)s.people[v.link].side=v.side
 return true
 }
 return false
}
function canRing(s,v){
 let tow=s.player?.tow
 return !!v&&s.entry>=0&&v.id>=0&&v.mode==='swim'&&!v.grip&&!wall(v.z)&&v.id!==tow&&
  (v.link<0||!s.people[v.link].ring&&v.link!==tow)
}
function current(s,x,z){
 let slow=1-.53*(min(1,abs(x)/3.95)**2)
 let wake=(.5+.5*sin(1.3*z+.61*s.time))*smooth((abs(x)-1.7)/1.7)
 return s.flow*slow*(1-.39*wake)*(1-.87*smooth((z-140)/26))*(wall(z)?1.11:1)
}
const wet=v=>v.mode==='swim'||v.mode==='haul'
function release(s,v,bad=false){
 if(v.link<0)return
 let b=s.people[v.link];b.link=v.link=-1;b.cool=v.cool=s.time+(bad?1.3:.32)
 if(bad)s.breaks++
}
function reserve(s,v){
 v.fromZ=v.z;v.toZ=v.z;v.toX=4.8*v.side
 for(let i=0;i<60;i++){
 let x=v.side*(4.8+.51*(i%2)),step=Math.ceil(Math.floor(i/2)/2)*.56
 let z=v.z+(i%4>=2?step:-step)
 if(z<3.95||z>limit||wall(z))continue
 if(s.people.every(b=>b===v||!b.toX||hypot(b.toX-x,b.toZ-z)>(v.chairUser||b.chairUser?.96:.49))&&
  (s.chair.toX==null||hypot(s.chair.toX-x,s.chair.z-z)>.96)){
 v.toX=x;v.toZ=z;break
 }
 }
}
function land(s,v,why){
 let b=s.people[v.link]
 v.mode='climb';v.from=v.x;v.progress=0;v.why=why;v.grip=0;reserve(s,v)
 if(b&&wet(b)&&abs(b.x-v.x)<1.56){
 b.mode='climb';b.progress=0;b.from=b.x;b.why=why==='bank'?'partner':'pair';b.side=v.side;b.grip=0
 reserve(s,b);b.helped=v.helped=true;s.lifts++
 }
 release(s,v)
}
function step(s){

 const c=cases[s.idx],a=s.people,t=s.time=++s.frame*dt
 let rush=smooth((t-.45)/3.75),wave=(c.pulse||0)*smooth((t-7.8)/1.9)*(1-smooth((t-13)/4))
 s.flow=1.1+(c.flow-1.1)*rush+wave;s.water=-.52+.43*rush*c.storm+wave*.011;s.travel+=s.flow*dt
 let q=0,mm=410
 for(let v of a)if(v.mode==='deck'){
 let phi=cos(v.x*PI/8)
 q+=phi*v.mass*9.81*(1+.042*sin(t*7+v.phase));mm+=v.mass*phi*phi
 }
 if(!s.failed){
 s.rate+=dt*(q-172000*s.def-4460*s.rate)/mm;s.def+=dt*s.rate
 let capacity=c.strength*1000*(1-c.loss*smooth((t-.45)/3.65))
 s.ratio=hypot(s.def*172000,112*s.flow*s.flow)/capacity
 if(s.ratio>=1){s.failed=true;s.impact=0;s.fall=Math.asin(s.def/4);s.omega=s.rate/4}
 }
 if(s.failed){
 s.impact+=dt
 let soak=unit((s.water-.41+4*sin(s.fall))/1.2)
 s.omega+=dt*(3*9.81*cos(s.fall)/8-(.16+2.25*soak)*s.omega)
 s.fall+=dt*s.omega
 if(s.fall>.84){s.fall=.84;s.omega*=-.09}
 }
 for(let l of s.logs){l.z+=current(s,l.x,l.z)*dt*.92;l.a+=dt*.57*sin(l.z*.71+l.x)}
 for(let v of a){
 v.px=v.x;v.pz=v.z;v.speed=hypot(v.vx,v.vz)

 if(v.mode==='safe'){v.speed=0;continue}
 if(v.mode==='deck'){
 let near=abs(v.x)
 if(s.failed){
 v.mode='fall';v.vy=-max(0,s.rate)*cos(v.x*PI/8)
 v.vz=.25+.18*cos(v.phase)
 }else{
 let target=.055+.036*sin(v.phase)
 for(let u of a)if(u!==v&&u.mode==='deck'&&abs(v.z-u.z)<.45&&(u.x-v.x)*v.side>0)target=min(target,max(0,(abs(u.x-v.x)-.51)*5))
 v.vx+=clip(v.side*target-v.vx,-dt*3.3,dt*3.3);v.x+=v.vx*dt
 v.y=.41-s.def*cos(PI*v.x/8);v.pitch=s.def*PI/8*sin(PI*near/8)
 continue
 }}
 if(v.mode==='fall'){
 let d=max(0,4-abs(v.x)),floor=.41-d*Math.tan(s.fall)
 v.vy-=9.81*dt;v.y+=dt*v.vy
 if(v.y<floor){
 v.y=floor;v.vy=-d*s.omega/cos(s.fall)**2
 v.vx-=Math.sign(v.x)*9.81*max(0,sin(s.fall)-.24)*dt
 }
 v.pitch=-s.fall*.72;v.x+=dt*v.vx;v.z+=dt*v.vz
 if(v.y<=s.water){
 v.mode='swim';v.wetAt=t;v.y=s.water;v.pitch=0;v.vz+=.52;v.vy=0;s.ever++
 if(s.ever===a.length)s.entry=s.frame
 if(s.drop<0){s.drop=0;s.hitX=v.x}
 }
 continue
 }
 if(v.mode==='climb'){
 v.progress=min(1,v.progress+dt*.86)
 v.x=v.from+(v.toX-v.from)*smooth(v.progress);v.z=v.fromZ+(v.toZ-v.fromZ)*smooth(v.progress);v.y=s.water+(.008-s.water)*smooth(v.progress)
 v.yaw=v.side===1?0:PI;v.speed=.54
 if(v.progress>=1){v.mode='safe';v.vx=v.vz=v.speed=0;v.y=.008}
 continue
 }
 // Drag relative to spatially varying flow. Swimmers seek either a partner or a bank.
 let u=s.people[v.link],F=current(s,v.x,v.z),strength=v.strength*(.22+.78*v.energy)
 let drift=.28*sin(v.z*1.31-t*.52)+.21*cos(1.7*v.x+t*.77)
 if(v.link<0&&!v.ring&&!v.grip&&abs(v.x)>.8)v.side=Math.sign(v.x)
 let loss=1/(1+.145*F*F)
 let lateral=v.side*strength*loss
 if(u)lateral=v.side*(.26+.86*strength)*loss
 if(v.z>=40){
  // Once spent, swimmers still drift, pair up, take lines or reach a landing.
  let effort=smooth(v.energy/.24)
  lateral*=effort
  drift*=.13+.87*effort
  if(c.extreme){lateral*=.53;v.energy=max(0,v.energy-dt*.053)}
 }
 v.energy=max(0,v.energy-dt*(v.ring?.003:v.grip?.019:.018+.005*F))
 v.vx+=dt*2.85*(drift+lateral-v.vx)
 v.vz+=dt*2.11*(F-.19*strength-v.vz)
 if(v.ring&&t>v.thrown+.32&&!wall(v.z)){
 let delta=v.anchor-v.z
 v.vx+=dt*v.side*8.4
 v.vz+=dt*clip(3.9*delta-1.5*v.vz,-14,8)
 }
 if(v.grip){v.vz+=(boomZ+s.bend-v.z)*.32-v.vz*.56;v.vx+=dt*v.side*3.2}
 for(let l of s.logs)if(abs(v.z-l.z)<1.18){
 let dx=v.x-l.x,dz=v.z-l.z,w=clip(dx*cos(l.a)+dz*sin(l.a),-l.r,l.r)
 dx-=w*cos(l.a);dz-=w*sin(l.a)
 let r=hypot(dx,dz)
 if(r<.38&&r>0){
 v.vx+=dx/r*dt*13;v.vz+=dz/r*dt*8;v.energy=max(0,v.energy-.15*dt)
 if(c.jam&&v.link>=0&&r<.27&&!v.ring&&!u.ring)release(s,v,true)
 }}
 v.x+=v.vx*dt;v.z+=v.vz*dt;v.y=s.water+.035*sin(4*t+v.phase)
 v.yaw=-atan2(v.vz*.48,v.vx)
 }
 // Reach, hold, share effort. A link is symmetric and cannot survive a large separation.
 for(let i=0;i<a.length;i++){
 let v=a[i];if(!wet(v))continue
 for(let j=i+1;j<a.length;j++){
 let b=a[j];if(!wet(b)||abs(v.z-b.z)>1.65||abs(v.x-b.x)>1.65)continue
 let dx=b.x-v.x,dz=b.z-v.z,r=hypot(dx,dz)||.0001
 if(r<.55){let d=(.55-r)/r*.48;v.x-=dx*d;v.z-=dz*d;b.x+=dx*d;b.z+=dz*d}
 if(s.player?.tow!==v.id&&s.player?.tow!==b.id&&v.link<0&&b.link<0&&r<1.13&&t>max(v.wetAt,b.wetAt)+.48&&t>max(v.cool,b.cool)&&!v.ring&&!b.ring&&!v.grip&&!b.grip&&abs(v.strength-b.strength)>.18){
 v.link=j;b.link=i;v.side=b.side=(v.x+b.x>0?1:-1);s.pairs++
 }
 }}
 for(let v of a)if(v.link>v.id){
 let b=a[v.link],dx=b.x-v.x,dz=b.z-v.z,r=hypot(dx,dz)||.001
 if(r>1.68){release(s,v,true);continue}
 if(r>.86){
 let d=(r-.86)*.5/r
 v.x+=dx*d;v.z+=dz*d;b.x-=dx*d;b.z-=dz*d
 let f=max(0,((b.vx-v.vx)*dx+(b.vz-v.vz)*dz)/r)*.46/r
 v.vx+=dx*f;v.vz+=dz*f;b.vx-=dx*f;b.vz-=dz*f
 }}
 let held=0
 if(s.boom>=0&&!s.broken&&t-s.boom>1.05){
 for(let v of a)if(wet(v)&&!v.ring){
 if(!v.grip&&v.z>=boomZ+s.bend-.18&&v.z<boomZ+s.bend+.2)v.grip=1
 held+=v.grip
 }
 s.bend+=dt*3*(min(.93,held*.07*s.flow)-s.bend)
 if(held*s.flow+(c.jam?9:0)>23){s.broken=true;for(let v of a)v.grip=0}
 }

 for(let v of a)if(wet(v))confine(v)
 driftChair(s)
 if(s.player)swim(s)
 for(let v of a)if(wet(v)){
  confine(v)
  if(s.player?.tow===v.id||v.link>=0&&s.player?.tow===v.link)continue
  if(abs(v.x)>=3.72&&v.z>3.29&&!wall(v.z)){
   v.side=Math.sign(v.x)
   land(s,v,v.ring?'line':v.grip?'barrier':v.link>=0&&a[v.link].ring?'line':'bank')
  }
 }
 if(s.player?.mode==='swim'&&s.player.tow!==-1&&!towable(s,subject(s,s.player.tow)))s.player.tow=-1
 if(s.drop>=0)s.drop+=dt
}
function confine(v){
 if(v.z>=40)v.passed=true
 if(v.z>limit){v.z=limit;v.vz=min(0,v.vz)}
 if(abs(v.x)>3.79){v.x=Math.sign(v.x)*3.79;v.vx=0}
}
function driftChair(s){
 let c=s.chair,m=s.people[s.mara],t=s.time
 if(c.mode==='safe')return
 if(c.mode==='climb'){
  let f=smooth((t-c.recovery)/1.1)
  c.x=c.from+(c.toX-c.from)*f;c.y=c.below*(1-f);c.roll=c.lean*(1-f);c.pitch=c.tip*(1-f)
  if(f===1)c.mode='safe'
  return
 }
 if(m.wetAt<0){
  Object.assign(c,{x:m.x,y:m.y,z:m.z,pitch:m.pitch,yaw:m.yaw,spin:c.spin+m.vx*dt/.31});return
 }
 // The fictional chair has a buoyant bag. It rolls onto its side on separation.
 if(c.mode==='deck'){c.mode='swim';c.vx=-1.25;c.vz=.44}
 let age=t-m.wetAt,slip=smooth(age/.78)
 c.pitch=-.38*slip+.09*sin(t*2)
 c.roll=slip*(1.13+.14*sin(t*3.2));c.yaw+=dt*(.37+.34*sin(t));c.spin+=dt*1.6
 c.vz+=(current(s,c.x,c.z)*.89-c.vz)*dt*1.66
 c.vx+=dt*(.18*sin(t*1.1)-c.vx)
 c.x+=dt*c.vx;c.z+=dt*c.vz;c.y=s.water-.28*slip+.045*sin(t*3)
 // A drifting chair lodges upstream of the first row caught in the mesh.
 if(c.z>limit-2.5&&s.player?.tow!==-2){
  for(let a of s.people)if(wet(a)&&abs(a.x-c.x)<.85&&a.z>=limit-1.6){
   let gap=sqrt(.85**2-(c.x-a.x)**2)
   if(c.z>a.z-gap){c.z=a.z-gap;c.vz=0}
  }
 }
 confine(c);c.x=clip(c.x,-3.45,3.45)
}
function swim(s){
 let p=s.player,t=s.time
 if(p.mode==='climb'){
  p.progress=unit(p.progress+dt*.86)
  let f=smooth(p.progress)
  p.x=p.from+(p.side*4.37-p.from)*f;p.y=s.water+(.01-s.water)*f;p.z=p.fromZ+(p.toZ-p.fromZ)*f
  if(f===1){p.mode='safe';p.speed=0;s.landed=p;s.player=null}
  return
 }
 if(p.mode==='jump'){
  p.vy-=9.81*dt;p.y+=p.vy*dt;p.x+=dt*p.vx;p.z+=dt*p.vz
  if(p.y<=s.water){p.y=s.water;p.mode='swim';p.wetAt=t;p.vx*=.35;p.vz=current(s,p.x,p.z)*.84}
  return
 }
 let v=subject(s,p.tow),g=subject(s,p.goal)
 let dx=p.dx,dz=p.dz,f=current(s,p.x,p.z)
 if(p.returning){dx=p.side;dz=wall(p.z)?.45:0}
 else if(p.assist&&towable(s,g)){
  dx=g.x-p.x;dz=g.z-p.z+clip((g.vz-f)*.41,-1,1)
 }
 let len=hypot(dx,dz),effort=min(1,len),speed=(v?2.13:3.18)*(.62+.38*p.energy)
 p.energy=unit(p.energy+dt*(.072*(1-effort)-(v?.042:.027)*effort))
 dx/=max(len,.42);dz/=max(len,.42)
 p.vx+=dt*4.5*(dx*speed-p.vx)
 p.vz+=dt*4.5*(f+dz*speed-p.vz)
 for(let l of s.logs)if(abs(l.z-p.z)<.56&&abs(l.x-p.x)<l.r+.24){
  p.vx+=dt*5*Math.sign(p.x-l.x);p.vz+=dt*4*(l.z-p.z)
 }
 p.x+=p.vx*dt;p.z=max(3.5,p.z+p.vz*dt);p.y=s.water+.028*sin(t*5)
 p.yaw=-atan2(p.vz-f+.18,p.vx);p.speed=hypot(p.vx,p.vz)
 confine(p)
 if(!v&&t>p.cool&&(p.goal!==-1||effort>0&&!p.returning)){
  let near=towable(s,g)?[g,...(p.assist?[]:s.people.filter(b=>b!==g))]:s.people
  for(let a of near)if(towable(s,a)&&hypot(a.x-p.x,a.z-p.z)<1.04){
   v=a;p.tow=a.id;p.goal=a.id;p.assist=false;break
  }
 }
 if(v){
  // A short tow line transmits tension, never compression. The rescuer also feels the load.
  let x=p.x-v.x,z=p.z-v.z,d=hypot(x,z)||.001
  if(d>.82){
   let q=(d-.82)/d,share=v.link>=0?.37:.25
   v.x+=x*q*(1-share);v.z+=z*q*(1-share)
   p.x-=x*q*share;p.z-=z*q*share
   let pull=max(0,((p.vx-v.vx)*x+(p.vz-v.vz)*z)/(d*d))
   p.vx-=x*pull*share;p.vz-=z*pull*share
   v.vx+=x*pull*(1-share);v.vz+=z*pull*(1-share)
  }
  confine(v);confine(p)
 }
 if(abs(p.x)>=3.52&&!wall(p.z)&&p.z>3.95&&(!v||!wall(v.z))&&(p.returning||dx*p.x>.08)){
  if(v){
   let side=Math.sign(p.x)
   if(v===s.chair){
    Object.assign(v,{from:v.x,toX:side*5.02,recovery:t,lean:v.roll,tip:v.pitch,below:v.y,vx:0,vz:0,mode:'climb'})
   }else{
    v.side=side;land(s,v,'tow');s.tows+=1+(v.helped?1:0)
   }
  }
  let side=Math.sign(p.x),offset=p.z>limit-1||wall(p.z+.84)?-.84:.84
  Object.assign(p,{mode:'climb',side,progress:0,from:p.x,fromZ:p.z,toZ:p.z+offset,vx:0,vz:0,yaw:side<0?PI:0})
 }
}
function count(s){
 let v={safe:0,water:0,passed:0,deck:0,help:0,line:0,barrier:0}
 for(let a of s.people){
 if(a.passed)v.passed++
 v[a.mode==='safe'?'safe':a.wetAt<0?'deck':'water']++
 if(a.mode==='safe'){if(a.helped)v.help++;if(a.why==='line')v.line++;if(a.why==='barrier')v.barrier++}
 }
 return v
}
root.River={start,copy,step,act,count,lines,current,canRing,towable,wall,subject,cases,duration,hz,limit,boomZ,settleFrames}
})(typeof window==='undefined'?module.exports:window)
