// Market Square, Helsinki. East is +X, south is +Z, metres above sea level.
// Mapped geometry is from quay-data. The architecture, stalls and markings
// are interpretations. The arrival lane is a model, not route guidance.
import * as data from './quay-data.js'
import {frameAt,inside,projectOn,nearest,span} from './district.js'
import {blocks} from './blocks.js'
export const PORT=[24.956398,60.167398]
export const spawn={x:-75.6,z:-175,yaw:Math.atan2(18.4,-196)}
export const gate=[-57.2,21],berth=[-22,10,Math.PI-.05]
// Track the line from spawn up to the gate. Hand over on any steering input.
export function approach(s,{spawn,gate}){
 const targetX=spawn.x+(s.z-spawn.z+10)*(gate[0]-spawn.x)/(gate[1]-spawn.z)
 const delta=Math.atan2(targetX-s.x,-10)-s.yaw
 return {turn:s.z<gate[1]-3?Math.min(1,Math.max(-1,2*Math.atan2(Math.sin(delta),Math.cos(delta)))):0,
  brake:gate[1]-s.z<=2+s.speed**2/18}
}
const ground=1.5
function segment([a,b,c,d,cls='path',one=0,bridge=0,name],seed){
 const len=Math.hypot(c-a,d-b)
 const width=({primary:10,secondary:9,tertiary:9,minor:7,service:5,path:1.7})[cls]||7
 return {x:a/10,z:b/10,dx:(c-a)/len,dz:(d-b)/len,len:len/10,cls,name,width,one,bridge,seed}
}
function shape(coords,seed,skip=0){
 let w=Infinity,n=Infinity,e=-Infinity,s=-Infinity
 const ring=[]
 for(let i=skip;i<coords.length;i+=2){
  const x=coords[i]/10,z=coords[i+1]/10
  w=Math.min(w,x);e=Math.max(e,x);n=Math.min(n,z);s=Math.max(s,z)
  ring.push([x,z])
 }
 return {ring,w,n,e,s,seed}
}
export function harbor(){
 const roads=data.roads.map(segment),names=data.names.map(segment),walks=data.walks.map(segment)
 const water=data.water.map((p,i)=>shape(p,i)),green=data.green.map((p,i)=>shape(p,i))
 const lots=data.lots.map((p,i)=>({...shape(p,i*3571,2),base:p[0],height:p[1]}))
 const solid=lots.filter(l=>l.base<2.5)
 const blocked=(x,z)=>solid.some(l=>inside(x,z,l))||water.some(l=>inside(x,z,l))&&!roads.some(r=>r.bridge&&projectOn(x,z,r).d<r.width*.6)
 return {frame:frameAt(PORT),roads,names,walks,water,green,lots,blocked}
}

// One local water surface. The alpha-cut street mesh masks the islands,
// paved quays and bridge deck. Sample waves in metric coordinates.
function waterSurface(T,clock){
 const m=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false})
 m.onBeforeCompile=s=>{
  s.uniforms.uSeconds=clock
  s.vertexShader='varying vec2 basin;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbasin=vec2(position.x,-position.y);')
  s.fragmentShader=`varying vec2 basin;
  uniform float uSeconds;
  float hash(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
  }
  float swell(vec2 p){
   vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
   return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);
  }
  `+s.fragmentShader.replace('#include <color_fragment>',`
   vec2 p=basin*vec2(.7,2.6);
   float t=uSeconds;
   float s1=swell(p*.32+vec2(-.12,.45)*t);
   float s2=swell(p*1.25+vec2(.37,-.7)*t+s1*2.);
   float edge=max(length(dFdx(p)),length(dFdy(p)));
   float r=s1*.55+mix(s2,.5,smoothstep(.3,1.5,edge))*.45;
   vec3 color=mix(vec3(.009,.069,.10),vec3(.066,.29,.32),r);
   color+=vec3(.63,.79,.86)*smoothstep(.64,.96,r)*.65;
   color+=vec3(1.,.91,.68)*smoothstep(.82,.94,r);
   diffuseColor.rgb=color;
   diffuseColor.a=1.-smoothstep(325.,403.,max(abs(basin.x),abs(basin.y)));
  `)
 }
 const mesh=new T.Mesh(new T.PlaneGeometry(2*span,2*span),m)
 mesh.rotation.x=-Math.PI/2;mesh.position.y=.2
 return mesh
}
export function quay(T){
 const d=harbor(),root=new T.Group(),clock={value:0}
 root.add(waterSurface(T,clock))
 const map=document.createElement('canvas')
 map.width=map.height=2048
 const c=map.getContext('2d'),k=map.width/(2*span)
 c.scale(k,k);c.translate(span,span)
 const obstacles=[],land={map,obstacles,atStop:false}
 let seed=5249
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function poly(p,color,x=0,z=0){
  c.fillStyle=color;c.beginPath()
  for(const [u,v] of p.ring)c.lineTo(u+x,v+z)
  c.closePath();c.fill()
 }
 function stripe(r,width,color){
  c.strokeStyle=color;c.lineWidth=width
  c.beginPath();c.moveTo(r.x,r.z);c.lineTo(r.x+r.len*r.dx,r.z+r.len*r.dz);c.stroke()
 }
 function shade(x,z,w,l){
  c.fillStyle='#27314231';c.beginPath();c.ellipse(x,z,w,l,.2,0,Math.PI*2);c.fill()
 }
 c.fillStyle='#bbac96';c.fillRect(-span,-span,span*2,span*2)
 for(const p of d.green)poly(p,'#89a769')
 c.fillStyle='#bdad94';c.fillRect(-205,-48,285,103)
 for(let i=0;i<4900;i++){
  c.fillStyle=i%2?'#37424e10':'#f8ecda14'
  c.fillRect((rand()-.5)*808,(rand()-.5)*808,.3+rand()*1.6,.4)
 }
 c.lineCap='round'
 for(const r of d.walks)stripe(r,r.width,'#d9cebc')
 for(const r of d.roads)stripe(r,r.width+4.2,'#b3afa4')
 for(const r of d.roads)stripe(r,r.width+3.4,'#ded7c7')
 for(const r of d.roads)stripe(r,r.width+.6,'#4a5258')
 for(const r of d.roads)stripe(r,r.width,r.width>=7?'#646c72':'#7e827f')
 for(const l of d.lots){
  const h=Math.min(l.height,24)
  poly(l,'#25213731',h*.51,h*.26)
  poly(l,'#29273333',1.2,.67)
  poly(l,'#736c63')
 }
 // Sharp road paint follows surveyed centerline segments. No repeating
 // texture across intersections or tile boundaries.
 const pos=[],rgb=[]
 function paint(x,z,dx,dz,length,width,col=0xf1ecd8,y=.018){
  const color=new T.Color(col)
  for(const [h,v] of [[0,-1],[0,1],[1,1],[0,-1],[1,1],[1,-1]]){
   pos.push(x+dx*length*h-dz*v*width*.5,ground+y,z+dz*length*h+dx*v*width*.5)
   rgb.push(color.r,color.g,color.b)
  }
 }
 for(const r of d.roads){
  if(r.len<7||r.width<7||Math.hypot(r.x,r.z)>255)continue
  for(let t=2;t<r.len-3;t+=6)paint(r.x+r.dx*t,r.z+r.dz*t,r.dx,r.dz,2.6,.14)
  for(const s of [-1,1]){
   const b=s*(r.width*.5-.28)
   paint(r.x-r.dz*b+r.dx,r.z+r.dx*b+r.dz,r.dx,r.dz,r.len-2,.11)
  }
 }
 for(const [x,z] of [[-69,-81],[-62.4,-48]]){
  for(let i=-3;i<=3;i++)paint(x+i*.87,z,.05,.999,3.2,.47,0xfff7e1,.036)
 }
 for(let i=0;i<8;i++){
  let z=-37+i*7.2,x=-61.25+.054*(z+37)
  paint(x,z,.054,.998,2.1,.15,0xffc355)
  paint(x,z+2.1,-.68,-.735,1.24,.21,0xffc355)
  paint(x,z+2.1,.74,-.67,1.24,.21,0xffc355)
 }
 paint(-61,25,1,-.05,7,.34)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.computeVertexNormals()
 const lines=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 root.add(lines)
 const parts={box:[],pole:[],crown:[],roof:[]}
 const dummy=new T.Object3D()
 function piece(shape,x,y,z,w,h,l,color,yaw=0,tilt=0){
  dummy.position.set(x,y+ground,z);dummy.scale.set(w,h,l);dummy.rotation.set(0,yaw,tilt,'YXZ');dummy.updateMatrix()
  parts[shape].push([dummy.matrix.clone(),color])
 }
 const box=(...args)=>piece('box',...args),pole=(...args)=>piece('pole',...args)
 const dark=0x233140,light=0xece8dc,amber=0xffb130
 // Group façades into 3 × 3 larger batches for the shared planet renderer.
 // Only the binning bounds change. Geometry uses the original footprint.
 const lots=d.lots.filter(l=>l.e>-395&&l.s>-395&&l.w<395&&l.n<395)
 const cell=(a,b)=>88*Math.round((a+b)/600)+44
 const city=blocks(T,lots.map(l=>({
  ring:l.ring,height:l.height,base:l.base,seed:l.seed,
  w:cell(l.w,l.e),e:cell(l.w,l.e),n:cell(l.n,l.s),s:cell(l.n,l.s)
 })))
 city.position.y=ground;root.add(city)
 // Rows of trees in Esplanadi and across the canal.
 const planted=[]
 for(let i=0;i<2200&&planted.length<140;i++){
  const x=(rand()-.5)*700,z=(rand()-.5)*700
  if(x>-205&&x<120&&z>-190&&z<120||!d.green.some(l=>inside(x,z,l))||d.blocked(x,z))continue
  const near=nearest(x,z,d.roads)
  if(near&&near.d<near.r.width/2+2||planted.some(([u,v])=>Math.hypot(u-x,v-z)<6))continue
  planted.push([x,z]);obstacles.push([x,z,.2]);shade(x+1,z,3,2)
  const h=5+6*rand(),base=[0x678950,0x486845,0x87a04e,0x55805e][i%4]
  pole(x,h*.35,z,.19,h*.7,.19,0x684536)
  for(let j=0;j<4;j++){
   const a=j*2.08+i,b=j===3?0:1.55
   piece('crown',x+b*Math.cos(a),h*(.6+.075*j),z+b*Math.sin(a),1.95,h*.24,1.8,base,a,.2*rand())
  }
 }
 // Helsinki's market stalls use orange and red tarps. Stall locations,
 // lanterns, landing signs and vehicle barriers are illustrative.
 for(let i=0;i<8;i++)for(let j=0;j<4;j++){
  const x=-129+i*6,z=-35+j*11-i*.3
  if(i===0&&j===1||i===2&&j===2||d.blocked(x,z))continue
  const color=[0xd8491e,0xf97830,0xf59d3b,0xa02f19,0xe9dcc2][(i*3+j)%5]
  for(const dx of [-1.85,1.85])for(const dz of [-1.65,1.65])pole(x+dx,1.18,z+dz,.045,2.36,.045,dark)
  piece('roof',x,2.78,z,4.44,.91,4.32,color,-.05)
  box(x,2.23,z,4.44,.28,4.32,color,.05)
  box(x,2.09,z,4.47,.07,4.34,light,.05)
  box(x,.45,z+1.15,3.8,.9,.85,0x925e3e,.05)
  box(x,.96,z+1.15,4,.12,.97,0xe3bc89,.05)
  for(let t=-1;t<2;t++)box(x+t,1.09,z+1.15,.84,.23,.7,[0xc73721,0xe3a939,0x859b37][t+1])
  obstacles.push([x,z,2.1]);shade(x+.6,z+.3,3.65,2.9)
 }
 function lamp(x,z,side){
  obstacles.push([x,z,.17]);shade(x,z,.73,.53)
  pole(x,3.42,z,.093,6.84,.093,dark)
  pole(x,.4,z,.18,.8,.18,dark)
  box(x+.55*side,6.79,z,1.1,.125,.125,dark)
  box(x+1.45*side,6.76,z,.9,.19,.41,dark)
  box(x+1.45*side,6.63,z,.82,.08,.36,0xffdb93)
  box(x,.92,z,.19,.21,.19,amber)
  if(z<-75){
   box(x-.44*side,5.28,z,.8,1.78,.042,0x19507c)
   box(x-.44*side,5.58,z,.812,.16,.044,light)
   box(x-.32*side,5.28,z,.16,1.79,.045,light)
  }
 }
 for(let j=0;j<5;j++){
  const z=-169+20*j
  lamp(-74.5+(z+186)*.053+3.86,z,-1)
 }
 for(const z of [-43,-21,8,29])lamp(-63.8+z*.056,z,1)
 for(let x=-140;x<-13;x+=23)lamp(x,-46-.045*(x+100),1)
 // A ticket booth and two faces of an overhead destination sign.
 box(-50,1.35,22,4.3,2.7,4.1,0x245882)
 box(-50,1.87,22,4.38,1.14,4.2,0x304352)
 box(-50,2.72,22,5.1,.29,4.85,light)
 box(-50,1.26,22,4.48,.085,4.35,0xe84b1e)
 for(let i=-1;i<=1;i++)obstacles.push([-50+i,22,1.65])
 for(let j=0;j<2;j++){
  const x=-60.5+7*j,z=25
  pole(x,2.48,z,.135,4.96,.135,0x27343a)
  for(let i=0;i<5;i++)pole(x,.22+i*.35,z,.21,.35,.21,i%2?dark:amber)
  obstacles.push([x,z,.24])
 }
 const sign=document.createElement('canvas')
 sign.width=1024;sign.height=256
 const s=sign.getContext('2d')
 s.fillStyle='#153b58';s.fillRect(0,0,1024,256);s.strokeStyle='#faf0d7';s.lineWidth=8;s.strokeRect(10,10,1004,236)
 s.textAlign='left';s.font='bold 86px Arial';s.fillStyle='#fff8e3';s.fillText('KAUPPATORI',42,115)
 s.font='bold 49px Arial';s.fillStyle='#ffc34b';s.fillText('SUOMENLINNA  /  FERRY',47,197)
 s.fillStyle='#ffaf2f';s.translate(1663,0);s.scale(-1,1);s.beginPath();s.moveTo(737,118);s.lineTo(870,118);s.lineTo(823,68);s.lineTo(862,68);s.lineTo(926,132);s.lineTo(862,196);s.lineTo(823,196);s.lineTo(870,146);s.lineTo(737,146);s.fill()
 const label=new T.CanvasTexture(sign)
 label.colorSpace=T.SRGBColorSpace;label.anisotropy=4
 const nameplate=new T.Mesh(new T.PlaneGeometry(7.6,1.9),new T.MeshBasicMaterial({map:label}))
 nameplate.rotation.y=Math.PI;nameplate.position.set(-57,ground+4.95,24.87);root.add(nameplate)
 box(-57,4.95,25,7.8,2,.21,dark)
 // Physical quay face follows the same OSM rings as the drivable land.
 for(const p of d.water){
  const ring=p.ring
  for(let i=0;i<ring.length;i++){
   const [a,b]=ring[i],[u,v]=ring[(i+1)%ring.length],len=Math.hypot(u-a,v-b)
   if(len<.15||Math.min(Math.hypot(a,b),Math.hypot(u,v))>345)continue
   const yaw=Math.atan2(b-v,u-a)
   box((a+u)*.5,-.8,(b+v)*.5,len+.08,1.58,.23,0x736e63,yaw)
   box((a+u)*.5,.04,(b+v)*.5,len+.09,.19,.42,0xd2c4ac,yaw)
  }
 }
 // Bollards, rub rails, timber fenders, a low floating landing and handrails.
 for(const [x,z] of [[-39,7],[-32,17],[-37,26],[-37,34],[-12,-15],[-12,-21]]){
  pole(x,.31,z,.25,.62,.25,0x252c33)
  pole(x,.67,z,.33,.12,.33,amber)
  box(x,.095,z,.8,.19,.74,dark)
  obstacles.push([x,z,.42])
 }
 for(let i=0;i<10;i++){
  const x=i<4?-37.6:i<6?-30.9:-35.7,z=i*4-6
  box(x,-.41,z,.62,1.65,.54,dark)
  box(x,.36,z,.69,.21,.59,amber)
 }
 for(let j=0;j<8;j++){
  const x=-109+j*9.55,z=39.55-.043*(x+109)
  box(x,-.53,z,.47,1.56,.52,dark)
  box(x,.3,z,.58,.13,.55,amber)
  if(j<7)box(x+4.75,.27,z-.21,9.55,.12,.09,dark,.043)
 }
 for(let i=0;i<5;i++){
  const x=-31+i*.94
  box(x,-.16,14,.94,.26,3.38,0xad845f)
  for(const z of [12.5,15.5])pole(x,.38,z,.047,.95,.047,dark)
 }
 for(const z of [12.5,15.5])box(-29,.88,z,4.2,.09,.09,amber)
 // Distant mooring points and red, green and white seamarks.
 for(const [x,z,color] of [[-69,90,0xe13f21],[19,119,0x22965c],[-89,170,0xd42d19],[51,226,0x2b955b]]){
  pole(x,-.93,z,.78,.92,.78,color)
  pole(x,.45,z,.13,2.6,.13,color)
  pole(x,1.21,z,.16,.28,.16,light)
  pole(x,1.9,z,.27,.5,.27,color)
 }
 // When the boat is viewed from the fairway, clipped water reveals the
 // mapped coast instead of a blue billboard.
 c.globalCompositeOperation='destination-out'
 for(const p of d.water)poly(p,'#000')
 c.globalCompositeOperation='source-over'
 for(const r of d.roads)if(r.bridge)stripe(r,r.width,'#666d73')
 const texture=new T.CanvasTexture(map)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const surface=new T.Mesh(new T.PlaneGeometry(2*span,2*span),new T.MeshLambertMaterial({map:texture,alphaTest:.42}))
 surface.rotation.x=-Math.PI/2;surface.position.y=ground;surface.receiveShadow=true;root.add(surface)
 const shapes={box:new T.BoxGeometry(),pole:new T.CylinderGeometry(.94,1,1,8),crown:new T.IcosahedronGeometry(1,0),roof:new T.CylinderGeometry(.12,.707,1,4).rotateY(Math.PI/4)}
 for(const [id,list] of Object.entries(parts)){
  if(!list.length)continue
  const inst=new T.InstancedMesh(shapes[id],new T.MeshLambertMaterial(),list.length)
  list.forEach(([m,color],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,new T.Color(color))})
  inst.castShadow=inst.receiveShadow=true;root.add(inst)
 }
 return {root,d,land,spawn:{...spawn},gate,berth,update(time){clock.value=time%3600}}
}
