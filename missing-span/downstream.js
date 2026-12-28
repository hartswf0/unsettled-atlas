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
   for(let [a,b] of [[14,16],[16,52]]){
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
 box(0x885337,0,-2.1,33,10,1.19,38.02)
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
  box(0xd9c39b,s*7,.009,33,2.08,.032,38)
  for(let i=1;i<25;i++)box(0xb7a891,s*7,.026,14+i*1.5,2.08,.004,.021)
  for(let x of [6,8])box(0xe8d2b1,s*x,.03,33,.061,.016,38)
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
  let X=s*7
  box(ink,X,.031,z,1.24,.015,.87)
  box(gold,X,.041,z+.405,1.24,.008,.055)
  for(let i=0;i<2;i++){
   let v=i?n%10:Math.floor(n/10),x=X+(i?1:-1)*.254
   const mask=[63,6,91,79,102,109,125,7,127,111][v]
   for(let j=0;j<7;j++)if(mask&(1<<j)){
    let [dx,dz]=[[0,-1],[1,-.5],[1,.5],[0,1],[-1,.5],[-1,-.5],[0,0]][j]
    box(cream,x+.148*dx,.041,z+.288*dz,dx?.052:.29,.01,dx?.29:.057)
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
 for(let [geo,list] of batches){
  let batch=new T.InstancedMesh(geo,solid,list.length)
  list.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,color.setHex(c))})
  batch.castShadow=batch.receiveShadow=true;root.add(batch)
 }
 batches.clear()
 // The reach shares the upstream surface elevation. Flow is reconstructed from
 // absolute travel, so rewinding restores each ripple and fragment exactly.
 const moving=new T.Group();root.add(moving)
 let stream=new T.Mesh(cube,new T.MeshLambertMaterial({color:0x238b93}))
 stream.scale.set(10,1.46,38);stream.position.set(0,-.73,33);stream.receiveShadow=true;moving.add(stream)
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
 function update(time,water,travel){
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
  for(let m of [streaks,foam,logs])m.instanceMatrix.needsUpdate=true
 }
 update(0,-.55,0)
 return {update}
}
