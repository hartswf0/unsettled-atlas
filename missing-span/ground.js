function makeGround(scene){
const T=THREE,V=T.Vector3, pi=Math.PI, {sin,cos}=Math
let seed=9472,rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const group=(p,x=0,y=0,z=0)=>{let g=new T.Group;p.add(g);g.position.set(x,y,z);return g}
const world=group(scene),old=group(world),late=group(world),deck=group(world,-4,.41,2),ramp=group(world),steps=group(world),dial=group(world)
let parent=world
const mats={},standard=new T.MeshLambertMaterial({color:0xffffff}),boxG=new T.BoxGeometry(),round=new T.IcosahedronGeometry(1,0),soft=new T.IcosahedronGeometry(1,1),pipeG=new T.CylinderGeometry(1,1,1,12),geoCache={}
function put(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
 let m=new T.Mesh(g,mats[c]??=new T.MeshLambertMaterial({color:c}));m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);m.castShadow=m.receiveShadow=true;parent.add(m);return m
}
const box=(...a)=>put(boxG,...a),ball=(...a)=>put(round,...a),pole=(c,x,y,z,r,h,rt=r)=>put(geoCache[rt/r]??=new T.CylinderGeometry(rt/r,1,1,16),c,x,y,z,r,h,r)
function beam(c,x,y,z,X,Y,Z,r){let v=new V(X-x,Y-y,Z-z),m=put(pipeG,c,(x+X)/2,(y+Y)/2,(z+Z)/2,r,v.length(),r);m.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());return m}
function batch(p){
 let l=new Map()
 for(let m of p.children.slice()){if(!m.isMesh||m.isInstancedMesh||!m.material.isMeshLambertMaterial)continue;let a=l.get(m.geometry)||[];a.push(m);l.set(m.geometry,a);p.remove(m)}
 for(let [g,a] of l){let mesh=new T.InstancedMesh(g,standard,a.length);a.forEach((m,i)=>{m.updateMatrix();mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,m.material.color)});mesh.castShadow=mesh.receiveShadow=true;p.add(mesh)}
}
let ink=0x253c45,cream=0xffefd0,red=0xcd4725,steel=0x426361,yellow=0xffb832,timber=0x835138,road=0x657077,stone=0xb5aa93
function coast(z){return 3.92+(.35*sin(z*.58)+.5*sin(z*.98)+.18*cos(z*2.1))*Math.min(1,Math.abs(z-2)*.34)}
function bank(side,y,h,c,shift=0){
 let shape=new T.Shape();shape.moveTo(side*20,-14);shape.lineTo(side*20,14)
 for(let j=0;j<=112;j++){let z=-14+j/4;shape.lineTo(side*(coast(z)+shift),-z)}
 shape.closePath();let g=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});g.rotateX(-pi/2);put(g,c,0,y,0,1,1,1)
}
for(let s of [-1,1]){
 bank(s,-2.7,1.58,0xad6c49);bank(s,-1.12,.93,0xd29260,-.07);bank(s,-.19,.19,0xc2be78,-.12)
 for(let i=0;i<170;i++){
 let z=rand()*27.5-13.75,x=(coast(z)-.24-rand()*.64)*s,r=.15+rand()*.47
 ball([0x8c8171,0x64645b,0xc2a482,0x999580][i%4],x,-1.02+rand()*.45,z,r*1.25,r,r*.92,0,rand()*6,.2)
 }
 for(let i=0;i<340;i++){
 let x=s*(4.8+rand()*15),z=rand()*27-13.5
 if(Math.abs(z-2)<1.65||Math.abs(z+9)<2.9||s===1&&z>3.5&&x<15)continue
 let r=.06+rand()*.26;ball([0xb2ad58,0xddd377,0x858f4d,0xf9d47b][i%4],x,0,z,r,.045,r*.63,0,rand()*3)
 }
}
box(0x885337,0,-2.1,0,10,1.19,27.99)
const waterGroup=group(world);parent=waterGroup
box(0x238b93,0,-1.63,0,10,1.46,28)
for(let i=0;i<110;i++){let z=rand()*27.6-13.8,s=i%2?1:-1;box(0x69c7bb,s*(coast(z)-.7-rand()*.5),-.898,z,.06+rand()*.26,.006,.55+rand()*1.1,0,.17*sin(z))}
batch(waterGroup);parent=world
let inundation=box(0x379899,0,0,0,40,1,28);inundation.visible=false;inundation.castShadow=false;inundation.material=new T.MeshPhongMaterial({color:0x3a979a,shininess:12})
let ripples=new T.InstancedMesh(boxG,new T.MeshBasicMaterial(),145),drops=[],ob=new T.Object3D;world.add(ripples);ripples.frustumCulled=false
for(let i=0;i<145;i++){drops.push([rand()*6-3,rand()*28,.6+rand()*1.1,.18+rand()*1.35]);ripples.setColorAt(i,new T.Color([0x89dfd6,0xe2f6e4,0x5ec4be,0x5ec4be][i%4]))}
// upper motor viaduct
box(road,0,.058,-9,40,.12,4.7)
for(let i=-19;i<20;i+=2)box(cream,i,.121,-9,1,.008,.08)
for(let s of [-1,1]){
 box(ink,0,-.26,-9+s*1.94,11,.48,.27)
 box(cream,0,.12,-9+s*2.1,40,.02,.095)
 for(let x=-6;x<=6;x+=1.2)box(steel,x,.49,-9+s*2.28,.085,.77,.085)
 box(steel,0,.85,-9+s*2.28,12.2,.12,.12)
 for(let z of [-10.6,-7.4])pole(stone,3*s,-.74,z,.34,1.37)
 for(let x of [-13,12]){pole(ink,x,1.9,-9+s*2.5,.057,3.8);beam(ink,x,3.78,-9+s*2.5,x,4,-9+s*1.7,.05);box(cream,x,4,-9+s*1.62,.28,.13,.53)}
}
// pedestrian crossing. exposed top is .41 m
for(let s of [-1,1]){
 box(0xe2c9a1,s*14.4,.022,2,11.2,.055,2.8)
 box(stone,s*4.2,-.36,2,.4,1.54,2.9)
 for(let i=0;i<11;i++)box(0xc5aa87,s*(9.3+i),.05,2,.018,.004,2.79)
 for(let dz of [-1.2,1.2]){pole(ink,4.2*s,.92,2+dz,.096,1.03);pole(yellow,4.2*s,1.5,2+dz,.124,.18)}
}
function slope(s){
 let a=Math.atan(.36/4.4)
 box(0xf6c75d,s*6.6,.154,2,Math.hypot(.36,4.4),.15,2.46,0,0,-s*a)
 for(let i=0;i<10;i++){let p=i*.44+.22;box(0xc68c46,s*(4.4+p),.234+.18-p*.36/4.4,2,.023,.009,2.45,0,0,-s*a)}
 for(let dz of [-1.18,1.18]){
 for(let i=0;i<=4;i++)pole(steel,s*(4.4+1.1*i),.81-i*.09,2+dz,.037,.87)
 beam(steel,s*4.4,1.24,2+dz,s*8.8,.88,2+dz,.05)
 }}
slope(1);parent=ramp;slope(-1);parent=steps
for(let i=0;i<3;i++){let h=.17+i*.12;box(0xb0a38e,-8.6+i*.4,h/2,2,.4,h,2.6);box(cream,-8.755+i*.4,h,2,.078,.01,2.6)}
box(0xc8b59c,-6,.202,2,3.2,.41,2.6)
for(let z of [.8,3.2]){for(let i=0;i<5;i++)pole(ink,-8.6+i, .84-(i===0?.3:0),z,.04,.92);beam(ink,-8.6,1,z,-7.6,1.3,z,.054);beam(ink,-7.6,1.3,z,-4.5,1.3,z,.054)}
parent=deck
for(let i=0;i<32;i++)box(i%3===0?0xbe663a:0xe29354,.125+.25*i,-.061,0,.24,.12,2.16)
for(let s of [-1,1]){
 box(red,4,-.22,s*.92,8,.26,.17)
 box(red,4,.97,s*1.03,8,.115,.105)
 box(red,4,.42,s*1.03,8,.05,.054)
 for(let i=0;i<=8;i++)box(red,i,.43,s*1.03,.078,1.14,.09)
 for(let i=0;i<8;i++)beam(red,i,.01,s*1.03,i+1,.95,s*1.03,.038)
 for(let i=0;i<8;i++)box(ink,i+.5,-.16,0,.1,.09,2.18)
 beam(ink,0,0,s*.94,0,0,s*1.39,.2);beam(yellow,0,0,s*1.39,0,0,s*1.42,.13)
}
parent=world
// cotton mill with sawtooth north lights
function windows(x,y,z,w,h){
 box(cream,x,y,z,w+.18,h+.18,.16);box(ink,x,y,z+.1,w,h,.09)
 for(let i of [-1,1])box(0x688582,x+i*w*.23,y+h*.18,z+.153,w*.41,h*.52,.02)
 box(cream,x,y,z+.18,.05,h,.035);box(cream,x,y-.08,z+.18,w,.056,.035)
 box(0xb75031,x,y-h*.5-.16,z,w+.44,.19,.39)
}
function mill(x,z,w,h){
 box(0xbc5636,x,h/2,z,w,h,5.3)
 for(let i=0;i<2;i++){box(0xe18954,x,h-.16-i*.24,z,w+.22,.13,5.56);box(0x99432c,x,h/2,z+(i?2.59:-2.59),w+.18,h,.15)}
 for(let i=0;i<w-1;i+=2){
 let X=x-w/2+i+1;box(0xdd7244,X-.88,h/2,z+2.74,.21,h,.32)
 for(let j=0;j<Math.floor(h/2.5);j++)windows(X,j*2.48+1.45,z+2.77,1.12,1.6)
 for(let k of [-1,1]){let a=new T.BufferGeometry();a.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,.8,0,1,0,0,1,0,0,1,.8,0,-1,0,0],3));a.computeVertexNormals();put(a,0xa74429,X,h,z+k*2.64,1,1,1)}
 box(ink,X,h+.42,z,2.23,.155,5.6,0,0,.38)
 box(0x87a8a7,X+.92,h+.36,z,.08,.78,5.28)
 for(let k=-2.48;k<2.6;k+=.85)box(cream,X+.98,h+.38,z+k,.05,.85,.05)
 }
 for(let s of [-1,1])for(let k=-1.8;k<=1.9;k+=1.8)for(let j=0;j<Math.floor(h/2.5);j++){
 box(cream,x+s*(w/2+.04),1.48+j*2.45,z+k,.1,1.83,1.19);box(ink,x+s*(w/2+.11),1.48+j*2.45,z+k,.12,1.65,1.04)
 box(cream,x+s*(w/2+.18),1.48+j*2.45,z+k,.04,.052,1.07)
 }
}
mill(11,-3.52,10,5.25)
box(0xae452e,16.8,4.1,-2.55,3.2,8.2,3.3)
for(let j=0;j<3;j++)windows(16.8,1.46+j*2.57,-.85,1.43,1.74)
for(let y of [7.92,8.27])box(cream,16.8,y,-2.55,3.6,.18,3.7)
pole(0x3e5854,16.8,9.2,-2.55,2.5,1.69,.02).geometry=new T.CylinderGeometry(.01,1,1,4,1,false,pi/4)
pole(ink,16.8,10.6,-2.55,.05,1.5)
box(red,17.45,11.06,-2.55,1.27,.55,.035)
pole(0xba5133,7.2,5.3,-4.9,.83,10.6,.53)
for(let j=0;j<4;j++)pole(j===3?ink:cream,7.2,8.8+j*.61,-4.9,.625-j*.014,.32)
box(0xe2c9a1,13.75,.021,-.07,2.32,.058,1.43)
for(let k of [-1,1]){box(cream,13.75+k*1.03,1.02,-.475,.17,2.05,.41);box(0x99663c,13.75+k*.96,.055,.47,.103,.012,1.56)}
let lobby=box(0xffbd45,13.75,1.04,-.51,1.98,2.08,.14)
lobby.material=new T.MeshBasicMaterial({color:0xffcb62})
let doors=[]
for(let k of [-1,1]){
 parent=group(world,13.75,.05,-.36);doors.push(parent)
 box(0x165053,0,.98,0,.96,1.96,.14)
 box(0x83b2ae,0,1.37,.08,.72,.86,.025)
 box(cream,0,1.37,.097,.044,.86,.035);box(cream,0,1.37,.097,.72,.045,.035)
 box(yellow,-k*.32,.76,.14,.055,.32,.09)
 batch(parent)
}
parent=world
box(0x347163,13.75,2.24,-.02,2.39,.13,1.01,.23)
function house(x,z,c){
 box(c,x,1.53,z,4.5,3.06,4)
 for(let s of [-1,1]){box(ink,x,3.47,z+s*1.1,4.87,.18,2.54,s*.46);windows(x+s*1.43,1.42,z+2,.84,1.29)}
 for(let k of [-1,1]){let a=new T.BufferGeometry();a.setAttribute('position',new T.Float32BufferAttribute([0,3,-2.11,0,4.014,0,0,3,2.11,0,3,2.11,0,4.014,0,0,3,-2.11],3));a.computeVertexNormals();put(a,c,x+k*2.25,0,z,1,1,1)}
 box(steel,x,.99,z+2.1,.96,1.98,.12);box(cream,x,2.37,z+2.51,4.95,.11,1.48,.17)
 for(let i=-2;i<=2;i+=1.33)pole(cream,x+i,1.16,z+3.08,.065,2.33)
 box(red,x-1.36,3.99,z-.85,.5,1.74,.49)
}
house(-15.7,-3.6,0xf2c577);house(-9.8,-3.5,0xece4c9)
parent=old;house(-9.75,7.3,0xb4d7c1);parent=late
for(let x=-12;x<-7;x+=1.7){box(0x82928d,x,.095,7.5,1.45,.19,4.9);box(cream,x,.19,7.5,.04,.02,4.8)}
parent=world
// Water tower, riveted tank
let tx=-17.45,tz=7.45
for(let s of [-1,1])for(let k of [-1,1]){
 beam(steel,tx+s*1.5,0,tz+k*1.5,tx+s*1.06,5.45,tz+k*1.06,.098)
 for(let j=0;j<2;j++){
 let a=1.48-j*.22,b=a-.22
 beam(steel,tx+s*a,j*2.65,tz+k*a,tx-s*b,j*2.65+2.65,tz+k*b,.04)
 beam(steel,tx+s*a,j*2.65,tz+k*a,tx+s*b,j*2.65+2.65,tz-k*b,.04)
 }}
pole(steel,tx,2.7,tz,.18,5.4)
pole(0xf2e4be,tx,6.47,tz,1.86,2.49)
for(let j=0;j<5;j++)pole(j===2?red:ink,tx,5.29+j*.6,tz,1.9,j===2?.41:.066)
pole(steel,tx,8.15,tz,2.13,.98,.08)
for(let s of [-1,1])pole(ink,tx+s*.26,3.95,tz+1.96,.034,7.9)
for(let i=0;i<21;i++)box(ink,tx,.32+i*.37,tz+1.96,.54,.041,.06)
// foliage
function tree(x,z,h,c){
 pole(timber,x,h*.32,z,h*.061,h*.64,h*.026)
 for(let i=0;i<7;i++){let a=i*2.4+rand()*.55,r=i===0?0:h*(.13+rand()*.15),X=x+cos(a)*r,Z=z+sin(a)*r,Y=h*(i===0?.91:.58+rand()*.24),w=h*(.19+rand()*.103)
 beam(timber,x,h*.34,z,X,Y,Z,h*.029)
 let col=new T.Color(c).offsetHSL(rand()*.036-.018,0,rand()*.11-.05)
 put(round,col.getHex(),X,Y,Z,w,w*(1.05+rand()*.52),w,.65,rand()*5,.4)
 for(let j=0;j<3;j++)ball(col.clone().offsetHSL(0,0,.065).getHex(),X+(rand()-.5)*w*1.45,Y+w*.72,Z+(rand()-.5)*w*1.28,w*.45,w*.44,w*.48)
 }}
let palette=[0xc25c20,0xf89a21,0x749442,0x296658,0xdca02c,0x527135,0x9da537]
for(let s of [-1,1]){
 for(let i=0;i<8;i++)tree(s*(5.2+1.9*i),-12.6+rand()*.8,2+rand()*4,palette[Math.floor(rand()*7)])
}
for(let [x,z,h,i] of [[-5.95,-3.1,4,1],[-18.9,-2,4.1,3],[-13.15,-.5,2.6,4],[-5.7,7.5,2.9,0],[-6.6,11.5,3.6,3],[-13.9,11.9,3.4,4],[-18.3,11.7,3.6,1],[18.7,5.4,4,1],[16.7,9.2,4.2,3],[18.6,11.6,4.9,0],[6.2,11.8,3,4],[5.7,5.9,2.25,3],[19,-5,3,2]])tree(x,z,h,palette[i])
for(let i=0;i<70;i++){let s=i%2?-1:1,z=rand()*26-13,x=s*(coast(z)+.1+rand()*.6);if(Math.abs(z-2)<2||Math.abs(z+9)<2.7)continue
 ball(palette[i%7],x,.2,z,.31+rand()*.6,.3+rand()*.44,.37+rand()*.36,0,i,0)}
// solar court, three metre gnomon
const X=11,Z=9.4
put(new T.CylinderGeometry(3.6,3.6,.034,80),0xe4d2a4,X,.017,Z,1,1,1)
pole(ink,X,1.54,Z,.083,3)
for(let i=0;i<6;i++)pole(i%2?cream:red,X,.29+i*.5,Z,.095,.49)
for(let i=0;i<48;i++){let a=i*pi/24;box(ink,X+3.37*sin(a),.039,Z+3.37*cos(a),.045,.008,i%4?.14:.34,0,a)}
parent=dial
const [dx,dz]=M.shadow(14.5)
for(let i=1;i<=9;i++)pole(red,X+dx*i/10,.048,Z+dz*i/10,.05,.011)
let ring=new T.Mesh(new T.RingGeometry(.19,.28,48),new T.MeshBasicMaterial({color:0xe6461a,side:T.DoubleSide}));ring.rotation.x=-pi/2;ring.position.set(X+dx,.057,Z+dz);dial.add(ring)
let shade=group(dial,X,.061,Z),line=new T.Mesh(boxG,new T.MeshBasicMaterial({color:0x142737}));shade.add(line)
parent=world
for(let z of [0.46,3.54]){box(ink,-4.63,.4,z,.56,.8,.62);beam(ink,-4.63,.63,z,-4,.41,z,.13);pole(yellow,-4.63,.85,z,.165,.22)}
for(let x of [-11.9,10.7]){
 pole(ink,x,1.34,.32,.05,2.68);box(ink,x,2.54,.32,.78,.83,.1)
 for(let j=0;j<2;j++)box(cream,x,2.45+j*.2,.38,.57-j*.22,.063,.02)
}
for(let p of [world,old,late,ramp,steps,deck,dial])batch(p)
let sun=new T.DirectionalLight(0xffefd5,2.18);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-26,right:26,top:23,bottom:-23,near:1,far:100});sun.shadow.mapSize.set(innerWidth<750?1024:2048,innerWidth<750?1024:2048);sun.shadow.bias=-.00023;sun.shadow.normalBias=.025
world.add(sun,new T.HemisphereLight(0xfff9f0,0xc6cada,1.85));world.add(sun.target)
function update(t,h,span,approach,year,mode,door=0){
 doors.forEach((m,i)=>{m.position.x=13.75+(2*i-1)*(.48+door*.96)})
 let v=M.sun(h);sun.position.set(...v).multiplyScalar(48);sun.intensity=2.1+v[1]*.35;sun.color.set(0xffdfb4).lerp(new T.Color(0xfff4e3),v[1])
 let [a,b]=M.shadow(h);line.scale.set(.113,.012,Math.hypot(a,b));line.position.set(a*.5,0,b*.5);line.rotation.y=Math.atan2(a,b);dial.visible=mode==='shadow'
 deck.rotation.z=(1-span)*1.14;ramp.visible=approach>.001;ramp.scale.y=Math.max(.001,approach);steps.visible=approach<.999;steps.scale.y=Math.max(.001,1-approach)
 old.visible=year===1986;late.visible=!old.visible
 drops.forEach(([x,z,s,l],i)=>{let f=(z+t*s)%28-14;ob.position.set(x+.15*sin(f*.79+x),-.877,f);ob.scale.set(.035+.011*s,.009,Math.min(l,(14-Math.abs(f))*1.85));ob.rotation.y=.09*cos(f*.79+x);ob.updateMatrix();ripples.setMatrixAt(i,ob.matrix)});ripples.instanceMatrix.needsUpdate=true
}
return {world,update,deck,ramp,sun,ripples,waterGroup,inundation}
}
