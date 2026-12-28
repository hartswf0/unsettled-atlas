// Reach below the mill, in metres. The main channel runs toward +Z.
// Station marks count from the footbridge centre at z=2.
window.downstream=function downstream(g){
 const T=THREE,{cos,sin,PI,abs,min,max}=Math, root=new T.Group()
 root.name='Mill race · downstream';g.world.add(root)
 let seed=191047
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pick=a=>a[Math.floor(rand()*a.length)]
 const ink=0x253c45,cream=0xffefd0,red=0xcd4725,steel=0x426361,gold=0xffb832,wood=0x835138,stone=0xb5aa93,roof=0x245763
 const cube=new T.BoxGeometry(),round=new T.IcosahedronGeometry(1,0),tube=new T.CylinderGeometry(1,1,1,9)
 const o=new T.Object3D(),color=new T.Color(),up=new T.Vector3(0,1,0),axis=new T.Vector3(),batches=new Map()
 const solid=new T.MeshLambertMaterial()
 function add(geo,c){
  if(!batches.has(geo))batches.set(geo,[])
  o.updateMatrix();batches.get(geo).push([o.matrix.clone(),c])
 }
 function put(geo,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);add(geo,c)
 }
 const box=(...a)=>put(cube,...a),ball=(...a)=>put(round,...a)
 function pole(c,x,y,z,r,h){put(tube,c,x,y,z,r,h,r)}
 function limb(c,x,y,z,a,b,d,r){
  axis.set(a-x,b-y,d-z);o.position.set((a+x)/2,(b+y)/2,(d+z)/2);o.scale.set(r,axis.length(),r)
  o.quaternion.setFromUnitVectors(up,axis.normalize());add(tube,c)
 }
 // Match the three exposed layers and terminal bank cross-section of ground.js.
 const seam=3.92+.35*sin(14*.58)+.5*sin(14*.98)+.18*cos(14*2.1)
 function edge(z){return 4.12+(seam-4.12)*max(0,1-(z-14)/2)}
 const bankGeometry=new T.BufferGeometry(),points=[],colors=[]
 function face(a,b,c,d,col){
  color.setHex(col)
  for(let p of [a,b,c,a,c,d]){points.push(...p);colors.push(color.r,color.g,color.b)}
 }
 for(let s of [-1,1]){
  for(let [bottom,top,color,lip] of [[-2.7,-1.12,0xad6c49,0],[-1.12,-.19,0xd29260,-.07],[-.19,0,0xc2be78,-.12]]){
   for(let [a,b] of [[14,16],[16,210]]){
    let x=s*(edge(a)+lip),X=s*(edge(b)+lip),outer=s*20
    face([x,top,a],[X,top,b],[outer,top,b],[outer,top,a],color)
    face([x,bottom,a],[X,bottom,b],[X,top,b],[x,top,a],color)
    face([outer,top,a],[outer,top,b],[outer,bottom,b],[outer,bottom,a],color)
    if(a>14)face([X,bottom,b],[outer,bottom,b],[outer,top,b],[X,top,b],color)
   }
  }
 }
 bankGeometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 bankGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));bankGeometry.computeVertexNormals()
 let banks=new T.Mesh(bankGeometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));banks.receiveShadow=true;root.add(banks)
 box(0x885337,0,-2.1,112,10,1.19,196.02)
 // Dark, wet stones stop beneath the lip so the entire landing strip is clear.
 for(let s of [-1,1]){
  for(let i=0;i<118;i++){
   let z=14.2+rand()*37.6,r=.09+rand()*.22,x=(edge(z)+.025+rand()*.13)*s
   ball(pick([0xa08066,0x887867,0xaea787,0x55887b]),x,-.22-r*.52,z,r,r*.91,r*1.5,.38,rand(),.18)
  }
  for(let i=0;i<106;i++){
   let z=14.32+rand()*37.34,x=s*(5.46+rand()*.48)
   if(abs(z-19)<1.6||abs(z-31)<1.6)continue
   let c=pick([0x819944,0x929f43,0xb7ad56,0xce9140]),r=.05+rand()*.125
   ball(c,x,0,z,r,r*1.36,r*1.46,.3,rand(),.35)
  }
  // Continuous towpath and shaded verge.
  box(0xd9c39b,s*7,.009,112,2.08,.032,196)
  for(let i=1;i<131;i++)box(0xb7a891,s*7,.026,14+i*1.5,2.08,.004,.021)
  for(let x of [6,8])box(0xe8d2b1,s*x,.03,112,.061,.016,196)
  for(let z of [19,31]){
   box(0xd2ad78,5.51*s,.021,z,.9,.063,2.56)
   for(let j=-4;j<=4;j++)box(wood,5.51*s,.055,z+j*.267,.89,.01,.022)
   // Two steel uprights, a weatherproof red cabinet and a four-band lifebuoy.
   for(let x of [5.4,5.95])pole(ink,s*x,.94,z-.74,.054,1.88)
   box(red,s*5.675,1.25,z-.74,.79,.94,.23)
   box(cream,s*5.675,1.75,z-.74,.86,.06,.31)
   box(ink,s*5.675,1.25,z-.611,.67,.76,.031)
   for(let i=0;i<16;i++){
    let a=i*PI/8
    box(i%4===0?cream:0xfa6329,s*5.675+.237*cos(a),1.25+.237*sin(a),z-.544,.108,.099,.105,0,0,a)
   }
   pole(ink,5.6*s,.46,z+1.03,.078,.92)
   pole(gold,5.6*s,.89,z+1.03,.084,.235)
  }
 }
 function meter(s,z,n){
  // Seven-segment enamel distance plates inset in the walkway.
  const digits=String(n),special=[38,80,124,160].includes(n)
  let X=s*(special?6.4:7),w=.51*digits.length+.22
  box(ink,X,.043,z,w,.03,.87)
  box(special?red:gold,X,.062,z+.405,w,.008,.055)
  for(let i=0;i<digits.length;i++){
   let v=+digits[i],x=X+(i-(digits.length-1)/2)*.508
   const mask=[63,6,91,79,102,109,125,7,127,111][v]
   for(let j=0;j<7;j++)if(mask&(1<<j)){
    let [dx,dz]=[[0,-1],[1,-.5],[1,.5],[0,1],[-1,.5],[-1,-.5],[0,0]][j]
    box(cream,x+.148*dx,.063,z+.288*dz,dx?.052:.29,.01,dx?.29:.057)
   }
  }
 }
 for(let n=15;n<=45;n+=5)meter(n%10?-1:1,n+2,n)
 function tree(x,z,h,c){
  let X=x+(rand()-.5)*.19,Z=z+(rand()-.5)*.16
  ball(0x94a54d,x,.006,z,.32*h,.011,.26*h,.0,.49)
  limb(wood,x,-.03,z,X,h*.67,Z,h*.046)
  for(let j=0;j<7;j++){
   let a=j*2.4+rand()*.67,r=j===0?0:h*(.105+rand()*.153)
   let bx=X+cos(a)*r,bz=Z+sin(a)*r,by=h*(j===0?.86:.58+rand()*.24)
   limb(wood,X,.36*h,Z,bx,by,bz,h*.022)
   let w=h*(.172+rand()*.102),tint=color.setHex(c).offsetHSL(.035*rand()-.017,.03,.12*rand()-.068).getHex()
   ball(tint,bx,by,bz,w,1.14*w,w*.94,.41,rand()*PI,.25)
   ball(tint,bx+w*.44,by+w*.35,bz+w*.39,w*.64,w*.72,w*.61,.21,rand()*PI)
  }
 }
 let palette=[0xc25c20,0xf89a21,0x749442,0x296658,0xdca02c,0x527135,0x9da537]
 for(let [x,z,h,j] of [[-10,16,3.7,4],[-13,17,4.5,3],[-17,15.7,3.6,0],[-18.2,21,4.6,5],[-9.9,23.5,3.6,1],[-15,29,4.1,2],[-17.6,34,4.6,1],[-10.1,32.3,4.15,3],[-12,36.4,2.85,4],[-16,39,3.1,0],[-9.6,43,3.3,2],[-18,46,4,4],[-12.35,48,4.7,5],[10,16.4,3.4,2],[10.35,24.65,3.38,3],[10.2,28,3.45,0],[16.6,45.2,4.1,3],[10,48.6,4.3,1],[13.6,49.4,3.48,4]])tree(x,z,h,palette[j])
 for(let i=0;i<115;i++){
  let x=-9.6-9.8*rand(),z=14.4+37*rand()
  if(abs(z-24)<3.1||abs(z-42)<2.6)continue
  ball(pick([0x9ca955,0xb3ad5b,0x879744]),x,.015,z,.17,.06,.21)
 }
 function bench(x,z){
  for(let s of [-1,1]){
   box(ink,x,.22,z+s*.68,.52,.43,.059)
   box(ink,x-.21,.57,z+s*.68,.066,.53,.066)
  }
  for(let j=-1;j<=1;j++)box(wood,x+j*.16,.45,z,.148,.083,1.82)
  for(let y of [.63,.796])box(wood,x-.2,y,z,.09,.138,1.82)
 }
 for(let z of [20.4,27.65,38.64,46.8])bench(-8.65,z)
 // Covered picnic shelter. Slopes meet at a shared ridge above diagonal braces.
 box(stone,-14,.066,24,4.7,.133,5.8)
 for(let s of [-1,1]){
  for(let k of [-1,1]){
   let x=-14+s*1.88,z=24+k*2.33
   pole(wood,x,1.33,z,.086,2.66)
   limb(wood,x,1.91,z,x-s*.56,2.45,z,.065)
  }
  box(wood,-14,2.46,24+s*2.33,4.21,.15,.149)
  box(roof,-14+s*1.15,2.87,24,2.468,.128,5.84,0,0,-s*.339)
  for(let j=0;j<8;j++)box(steel,-14+s*1.15,2.942,21.45+j*.73,2.47,.056,.035,0,0,-s*.339)
  box(wood,-14+s*.79,.58,24,.37,.105,2.44)
  for(let k of [-1,1])limb(ink,-14+s*.81,.153,24+k*.86,-14+s*.3,.93,24+k*.86,.059)
 }
 box(wood,-14,.96,24,.88,.113,2.48)
 // Pump house and sluice pipes, east bank.
 box(stone,14.8,.042,35.6,10.4,.092,12.17)
 box(0xb65237,15.45,1.71,35.6,6.3,3.35,8.1)
 box(0xde7743,15.45,3.37,35.6,6.53,.21,8.32)
 box(ink,15.45,3.56,35.6,6.77,.22,8.55)
 for(let j=0;j<4;j++){
  let z=32.72+j*1.89
  box(cream,12.25,1.94,z,.18,1.63,1.32)
  box(ink,12.149,1.94,z,.05,1.456,1.161)
  box(cream,12.11,1.94,z,.05,.059,1.24)
  box(cream,12.11,1.94,z,.05,1.45,.055)
 }
 for(let k of [-1,1]){
  let x=15.45+k*1.46
  box(cream,x,1.36,39.68,2.43,2.6,.21)
  box(steel,x,1.29,39.835,2.19,2.43,.135)
  for(let y=.29;y<=2.5;y+=.22)box(ink,x,y,39.91,2.12,.03,.042)
  pole(ink,x,3.958,36,.49,.62)
  pole(steel,x,4.31,36,.56,.11)
  for(let i=0;i<6;i++)box(ink,x,4.38,36,.98,.051,.053,0,i*.524)
 }
 for(let z of [32.75,34,35.25]){
  limb(steel,12.3,.65,z,9.4,.65,z,.21)
  pole(steel,9.4,.362,z,.211,.7)
  for(let x of [9.74,11.6])limb(red,x-.076,.65,z,x+.076,.65,z,.252)
  ball(steel,9.4,.65,z,.237,.24,.235)
 }
 for(let x of [12,15,18])for(let z of [20.7,23.37]){
  pole(ink,x,.14,z,1.29,.28)
  pole(0xc6c2a9,x,1.24,z,1.17,2.1)
  for(let y of [.38,1.88,2.32])pole(red,x,y,z,1.198,.107)
  pole(steel,x+.44,2.45,z,.28,.215)
 }
 // Lower mill race. No collision bodies on the low-bank strip (4 to 5.4 m).
 const walls=[[50,82],[98,126]]
 for(let sign of [-1,1]){
  for(let n of [38,80,124,160])meter(sign,n+2,n)
  for(let [start,end] of walls){
   const len=end-start,mid=(end+start)/2
   // Iron ties and two courses of masonry against a continuous retaining wall.
   box(0x4a5c60,sign*4.29,.175,mid,.55,1.07,len)
   for(let row=0;row<2;row++){
    for(let a=start;a<end;){
     let b=min(end,a+(a===start&&row?.8:1.58+rand()*.14))
     box(pick(row?[0x8c8980,0xa29a88,0x918c83]:[0x676d66,0x7d8074,0x768382]),sign*4.137,.02+.436*row,(a+b)/2,.272,.416,max(.003,b-a-.01))
     a=b
    }
   }
   box(0xd0bd9a,sign*4.31,.739,mid,.62,.116,len)
   for(let z=start+2;z<end;z+=4){
    box(ink,4.24*sign,.844,z,.33,.093,.21)
    box(ink,4.07*sign,.86,z,.125,.128,.11)
   }
   for(let z of [start+.17,end-.17]){
    box(ink,sign*4.39,1.13,z,.119,.74,.146)
    for(let i=0;i<3;i++)box(i===1?cream:red,sign*4.39,1.24+i*.115,z,.13,.11,.153)
   }
  }
  // White outward chevrons on sea-green enamel mark the low landings.
  for(let z of [46,86,92,131,140,153,167]){
   box(0x006757,sign*5.95,.054,z,.99,.04,1.7)
   for(let j of [-1,1])for(let k of [-1,1])
    box(cream,sign*(5.95+.196*k),.08,z+j*.28,.099,.013,.726,0,-.54*sign*j,0)
  }
  for(let i=0;i<172;i++){
   const z=52+rand()*156,r=.08+rand()*.16
   if(walls.some(([a,b])=>z>=a&&z<=b)){
    ball(pick([0x718643,0xb49949,0xaeae5c]),sign*(4.94+rand()*.64),.04,z,r*1.6,r*2.1,r*1.66,0,rand(),.2)
   }else{
    ball(pick([0x659475,0xa8a58b,0x89836e]),sign*4.16,-.205,z,.236,.186,r*1.58,.06,rand(),.13)
   }
  }
  // Managed poplars along the race, then less regular wetland woods.
  for(let z=54+rand()*4;z<206;z+=4.2+rand()*3.5){
   let x=9.6+rand()*8
   if(sign===1&&abs(z-72)<9||sign===-1&&abs(z-158)<10)continue
   tree(x*sign,z,2.7+rand()*2.32,pick(palette))
   if(z>128&&x<13)tree(sign*17,z+rand()*1.7,2.3+rand()*2.15,pick(palette))
  }
 }
 for(let n=50;n<196;n+=10)if(n!==80&&n!==160)meter(n%20?-1:1,n+2,n)
 for(let z of [55,89,115,140,172])bench(-8.54,z)
 // Twin surge tanks, overhead feed, shutoff wheels.
 box(stone,14,.065,72,10,.13,12.5)
 for(let z of [69.5,74.5]){
  pole(steel,14,.28,z,2.04,.39)
  pole(cream,14,2.25,z,1.78,3.65)
  for(let y of [.54,2.9,3.22,4.05])pole(y>3.5?ink:red,14,y,z,1.81,.177)
  pole(steel,14,4.25,z,.61,.26)
  limb(steel,10,1.1,z,13,1.1,z,.255)
  pole(steel,10,.62,z,.257,1.08)
  ball(steel,10,1.1,z,.309,.309,.309)
  pole(ink,10.78,1.38,z,.1,.72)
  pole(red,10.78,1.761,z,.375,.096)
 }
 limb(ink,14,3.65,69.5,14,3.65,74.5,.22)
 // Open launch shed with keel blocks, timber rafters and two stored skiffs.
 box(0xc2a37c,-13,.08,158,8.18,.16,11.2)
 for(let j=0;j<=30;j++)box(wood,-13,.167,152.6+j*.36,8.14,.015,.028)
 for(let sign of [-1,1]){
  for(let z of [153,158,163]){
   pole(wood,-13+sign*3.5,1.58,z,.115,3.16)
   limb(wood,-13+sign*3.5,2.48,z,-13+sign*2.57,3.12,z,.078)
   limb(wood,-13+sign*3.8,3.09,z,-13,4.4,z,.114)
  }
  box(wood,-13+sign*3.49,3.1,158,.179,.181,10.52)
  box(roof,-13+sign*2,3.85,158,4.256,.126,11.6,0,0,-sign*.331)
  for(let j=0;j<=10;j++)box(steel,-13+sign*2,3.929,152.46+j*1.11,4.24,.047,.06,0,0,-sign*.331)
  let x=-13+sign*1.8
  for(let z of [156,160])box(ink,x,.374,z,1.62,.418,.24)
  for(let i=-7;i<=7;i++){
   let w=.82-.011*i*i,y=.64+.004*i*i,z=158+.35*i
   box(sign>0?red:gold,x,y,z,w*2,.41,.35)
   box(cream,x,y+.212,z,w*2+.033,.102,.35)
   box(steel,x,y+.268,z,w*2-.13,.028,.35)
   if(!(i%4))box(wood,x,y+.315,z,w*2-.03,.065,.224)
  }
 }
 for(let z of [153,158,163])box(wood,-13,3.076,z,7.2,.143,.149)
 // Catch net at station 170. Anchors are outside the usable bank.
 for(let s of [-1,1]){
  pole(ink,5.56*s,.51,172,.145,1.02)
  pole(gold,5.56*s,1.02,172,.159,.126)
  limb(ink,5.56*s,.91,172,4*s,.27,172,.047)
 }
 meter(1,172,170)
 meter(-1,202,200)
 for(let [geo,all] of batches){
  // Frustum-cull whole sections before submitting hundreds of distant instances.
  const sections=new Map()
  for(let item of all){
   const k=Math.floor(item[0].elements[14]/32)
   if(!sections.has(k))sections.set(k,[])
   sections.get(k).push(item)
  }
  for(let list of sections.values()){
  let batch=new T.InstancedMesh(geo,solid,list.length)
  list.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,color.setHex(c))})
  batch.castShadow=batch.receiveShadow=true;root.add(batch)
  }
 }
 batches.clear()
 // The reach shares the upstream surface elevation. Flow is reconstructed from
 // absolute travel, so rewinding restores each ripple and fragment exactly.
 const moving=new T.Group();root.add(moving)
 let stream=new T.Mesh(cube,new T.MeshLambertMaterial({color:0x238b93}))
 stream.scale.set(10,1.46,196);stream.position.set(0,-.73,112);stream.receiveShadow=true;moving.add(stream)
 function dynamic(geo,n,palette,material=solid){
  const m=new T.InstancedMesh(geo,material,n);m.frustumCulled=false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);for(let i=0;i<n;i++)m.setColorAt(i,color.setHex(palette[i%palette.length]))
  moving.add(m);return m
 }
 const streaks=dynamic(cube,170,[0x69c7bb,0x69c7bb,0x5bc5b8,0x429f9d,0x9fe3cc],new T.MeshBasicMaterial())
 const foam=dynamic(round,117,[0xe1f8e5,0x7bd1c4,0x52b7b2,0xbdf1e1,0x92cec5])
 const logs=dynamic(cube,21,[wood,0xc58753,0x66372f])
 const seeds=Array.from({length:streaks.count+foam.count+7},()=>[rand()*2-1,rand()*38,rand(),rand(),rand(),rand()])
 function move(m,i,x,y,z,w,h,d,rx,ry,rz){
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix();m.setMatrixAt(i,o.matrix)
 }
 // Two halves share the centre knot until the net parts. Each 25 cm panel
 // swings about its own bank, with the free end yielding first.
 const meshCord=dynamic(tube,128,[0x243339])
 const headRope=dynamic(cube,32,[cream,0xd83d1a,0xd83d1a,0xd83d1a])
 const spindrift=dynamic(round,44,[cream,0xcde9d5,0x7cdedf])
 meshCord.name='Catch mesh';headRope.name='Catch floats'
 function net(t,w,state){
  let age=state&&state.tear>=0?t-state.tear:-1
  let tension=age>=0?1:(state?.netLoad||0)
  let cord=0,cap=0
  for(let side of [-1,1]){
   let x=side*4,z=172,y=.29-w
   for(let j=0;j<16;j++){
    let u=(j+1)/16
    let f=min(1,max(0,(age-.23*(1-u)-.02*(1+side))/1.1))
    let turn=(1-(1-f)**3)*(1.51+.032*sin(3*t+4*u+side))
    let X=side*(4-4*u*cos(turn))
    let Z=172+.58*tension*u*(2-u)*cos(turn)+4*u*sin(turn)
    let Y=(.29-w)*(1-f*u)+u*(.035*sin(t*3+5*u+side*(1-u))+f*.065)-.09*u*tension*(1-f)
    for(let k=0;k<2;k++)for(let a of [0,1]){
     let low=y-(k+a)*.435,high=Y-(k+1-a)*.435
     axis.set(X-x,high-low,Z-z)
     o.scale.set(.0145,axis.length(),.0145)
     o.position.set((x+X)*.5,(low+high)*.5,(z+Z)*.5)
     o.quaternion.setFromUnitVectors(up,axis.normalize())
     o.updateMatrix();meshCord.setMatrixAt(cord++,o.matrix)
    }
    axis.set(X-x,Y-y,Z-z)
    o.scale.set(.11,axis.length()+.002,.118)
    o.position.set((x+X)*.5,(y+Y)*.5+.03,(z+Z)*.5)
    o.quaternion.setFromUnitVectors(up,axis.normalize())
    o.updateMatrix();headRope.setMatrixAt(cap++,o.matrix)
    x=X;y=Y;z=Z
   }
  }
  meshCord.instanceMatrix.needsUpdate=headRope.instanceMatrix.needsUpdate=true
  spindrift.visible=age>0&&age<1.7
  if(spindrift.visible){
   for(let i=0;i<44;i++){
    let a=max(0,age-.011*i),u=min(1,a/(.48+.015*i))
    let r=.058*(1-u*u)
    move(spindrift,i,(i%2?1:-1)*(i%6*.09+2.8*u)*(.64+.33*cos(i*3)),.04+2.8*u*(1-u),172.5+1.79*u+.16*sin(i*4),r,.69*r,2*r,.3,i,.4)
   }
   spindrift.instanceMatrix.needsUpdate=true
  }
 }
 // A bounded ring of 40 m patches. Its phase is tied to absolute chainage,
 // not frame count. Returning to a patch restores every reed and sign.
 const tile=40,slots=[],base=210
 const reeds=[0x8d9c3d,0x77893d,0x527238,0xbca440,0xcab857]
 const copses=[0x386c50,0x799c44,0x477b62,0x7b8539,0xe0963c]
 const scrub=[0x779443,0x84973d,0x9a9a49,0x567648]
 function marsh(id){
  let index=id%7,slot=slots[index]
  if(id<0||slot?.id===id)return
  if(!slot){
   let group=new T.Group();group.name='Meadow';root.add(group)
   let river=new T.Mesh(cube,stream.material)
   river.receiveShadow=true;river.scale.set(10,1.46,tile)
   moving.add(river)
   slot=slots[index]={group,river,parts:new Map()}
  }
  slot.id=id
  const start=base+tile*id
  slot.group.position.z=start;slot.river.position.set(0,-.73,start+tile*.5)
  seed=(Math.imul(id+13,134775813)+4534871)>>>0
  box(0x885337,0,-2.1,20,10,1.19,tile)
  for(let sign of [-1,1]){
   for(let [bottom,top,c,inner] of [[-2.7,-1.12,0xad6c49,4.12],[-1.12,-.19,0xd29260,4.05],[-.19,0,0xc2be78,4]]){
    box(c,sign*(20+inner)/2,(top+bottom)/2,20,20-inner,top-bottom,tile)
   }
   box(0xd9c39b,sign*7,.009,20,2.08,.032,tile)
   for(let z=1;z<tile;z+=2)box(0xb7a891,sign*7,.026,z,2.08,.004,.022)
   for(let x of [6,8])box(0xe8d2b1,sign*x,.03,20,.061,.016,tile)
   // Silhouettes of woods behind the wetland.
   for(let i=0;i<5;i++){
    let z=8*i+rand()*5
    ball(pick([0x5a8473,0x759b81,0x56817b]),sign*(23+5*rand()),-.85,z,9,3+rand()*5.2,8+rand()*5,.07,rand(),0)
   }
   for(let i=0;i<4;i++){
    const z=5+9.8*i+1.5*(rand()-.5)
    let channel=sin((start+z)*.061+sign*2)
    if(channel>.32){
     ball(0x779147,sign*13,.009,z,4.4,.021,5)
     ball(0x549992,sign*13,.033,z,3.61,.02,4.45)
     for(let j=0;j<10;j++){
      let x=sign*(11+rand()*4),Z=z+rand()*5-2.5
      ball(pick(scrub),x,.055,Z,.25+rand()*.3,.018,.26)
     }
    }else{
     tree(sign*(11+rand()*5.7),z,3.1+rand()*3.55,pick(copses))
    }
   }
   for(let j=0;j<14;j++){
    let z=1+rand()*38,x=sign*(8.7+rand()*.75)
    ball(pick(scrub),x,.06,z,.26,.21,.57)
    for(let k=0;k<6;k++){
     let h=.47+rand()*.72,X=x+rand()*.45-.22,Z=z+rand()-.5
     let sway=.34*rand()-.08
     box(pick(reeds),X,h*.45,Z,.042,h,.049,sway,0,-.19)
     if(k<2)box(wood,X+.094*h,h*.938,Z+sway*.46*h,.058,.208,.069,sway,0,-.19)
    }
    let q=rand()*40
    ball(pick([0xa18d69,0x82765a,0x819765]),sign*4.12,-.21,q,.228,.149,.28,.15,rand())
   }
  }
  // Readable at the waterline, rotated toward the centre channel.
  for(let n=0;n<4;n++){
   let m=start+n*10,z=n*10+2,sign=m%20?1:-1
   meter(sign,z,m)
   if(sign>0)continue
   let x=sign*5.72
   pole(ink,x,.75,z,.044,1.5)
   box(gold,x,1.05,z,.11,.082,.66)
   let digits=String(m)
   box(ink,x,1.404,z,.11,.64,.35*digits.length+.19)
   for(let i=0;i<digits.length;i++){
    // Facing west from the river, north is on the right.
    let Z=z-(i-(digits.length-1)*.5)*.35,mask=[63,6,91,79,102,109,125,7,127,111][+digits[i]]
    for(let j=0;j<7;j++)if(mask&(1<<j)){
     let [dx,dy]=[[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]][j]
     box(cream,x+.062,1.404+.21*dy,Z-dx*.113,.021,dx?.21:.035,dx?.035:.227)
    }
   }
  }
  for(let [geo,list] of batches){
   let m=slot.parts.get(geo)
   if(!m){
    m=new T.InstancedMesh(geo,solid,geo===cube?768:320)
    m.castShadow=m.receiveShadow=true
    slot.group.add(m);slot.parts.set(geo,m)
   }
   m.count=list.length
   list.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color.setHex(c))})
   m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
   m.computeBoundingSphere()
  }
  batches.clear()
 }
 const glints=dynamic(cube,1160,[0x67baa7,0xf0f5ce,0x4fa9a6,0x8dd7c4],new T.MeshBasicMaterial())
 const waterSeeds=Array.from({length:glints.count},()=>[2*rand()-1,rand()*216,rand(),rand()])
 function extend(z,tailTravel,flush){
  const center=Math.floor((z-base)/tile)
  for(let i=center-3;i<=center+3;i++)marsh(i)
  glints.visible=z>=base-108||flush>0&&z>50
  if(!glints.visible)return
  let count=0
  for(let [u,v,a,b] of waterSeeds){
   const raw=v+tailTravel*(1-.53*u*u)*(.94+a*.1)
   const Z=raw-216*Math.floor((raw-z+108)/216)
   if(Z<base&&(Z<158||!flush))continue
   let x=3.73*u+.164*sin(.63*Z+v),fade=Z>=base?min(1,(Z-base)*2+flush):flush*min(1,(Z-158)/9)
   move(glints,count++,x,.009,Z,fade*(.039+b*.076),.012,fade*(.116+.71*a),0,.094*cos(.63*Z+v),.01)
  }
  glints.count=count;glints.instanceMatrix.needsUpdate=true
 }
 // Invert the travel integral once. Flecks decelerate with the current
 // in the last 26 m and never drift or teleport during a rewind.
 function taper(z){
  let t=min(1,max(0,(z-140)/26))
  let b=min(1,max(0,(z-172)/14))
  return 1-.87*t*t*(3-2*t)+.67*b*b*(3-2*b)
 }
 const trace=[52],step=.125
 while(trace[trace.length-1]<210){
  let z=trace[trace.length-1];trace.push(z+step*taper(z))
 }
 const tail=dynamic(cube,1220,[0x5cb6b1,0x8fd6c4,0x48a4a5,0x6ecaae,0xe3f3d9],new T.MeshBasicMaterial())
 const flecks=Array.from({length:tail.count},(_,i)=>{
  let u=rand()*2-1
  return [u,rand()*(trace.length-1),(1-.53*u*u)*(.9+rand()*.1)/step,rand(),rand(),rand()*6.28]
 })
 function update(time,water,travel,state,focusZ=2){
  net(time,water,state)
  let flush=state&&state.tear>=0?min(1,max(0,(time-state.tear)/.85)):0
  extend(focusZ,state?.tailTravel??travel*.8,flush)
  moving.position.y=water
  for(let i=0;i<seeds.length;i++){
   let [u,v,a,b,k,h]=seeds[i],isLog=i>=287
   let rate=(1-.53*u*u)*(.91+.1*k),q=(v+travel*rate)%38,z=14+q
   let fade=max(.0001,min(1,q*1.8,(38-q)*1.8)),phase=h*6.28+z*.8
   let x=(isLog?2.93:3.78)*u+.129*sin(phase),angle=.115*cos(phase)
   if(i<170){
    let shore=abs(u)>.77
    move(streaks,i,x,.007,z,(shore?.095:.038)*(.4+b),.007,fade*(.14+a*(shore?1.33:.69)),0,angle,0)
   }else if(!isLog){
    let h0=.65+.31*sin(time*3.3+k*6.28)
    move(foam,i-170,x,.018,z,fade*(.027+a*.072),.045*h0*fade,fade*(.043+b*.205),0,angle,.07)
   }else{
    let j=(i-287)*3,theta=(k-.5)*1.3+.52*sin(time*1.65+phase),len=fade*(.53+.63*b),r=.053+.035*a
    move(logs,j,x,.031,z,fade*r*2,fade*r*1.91,len,0,theta,0)
    move(logs,j+1,x+.47*len*sin(theta),.034,z+.47*len*cos(theta),r*2.02*fade,r*1.94*fade,.037*fade,0,theta,0)
    move(logs,j+2,x-.066*fade,.105,z,.041*fade,.185*fade,.043*fade,0,theta,.67)
   }
  }
  for(let i=0;i<flecks.length;i++){
   let [u,v,rate,a,b,k]=flecks[i],q=(v+travel*rate)%(trace.length-1),j=q|0
   let z=trace[j]+(trace[j+1]-trace[j])*(q-j),slack=taper(z),theta=k+z*.66
   let x=3.78*u+.143*sin(theta),shore=abs(u)>.77
   const fade=max(.001,min(1,(z-52)*1.7,(210-z)*1.7,slack*2.9-b+.39)*(1-flush*min(1,max(0,(z-158)/9))))
   let len=(i%5===4?.11:.33)*(1+a*1.88)*(shore?1.3:1)*(.42+.58*slack)*fade
   move(tail,i,x,.007+.001*(i%4),z,(.032+.066*b)*fade,.009,len,0,.096*cos(theta),0)
  }
  for(let m of [streaks,foam,logs,tail])m.instanceMatrix.needsUpdate=true
 }
 update(0,-.55,0)
 return {update}
}
