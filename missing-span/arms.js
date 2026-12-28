// Eye-level swimmer. Metres in the local frame of the eye camera, looking down -Z.
// Sample by simulation phase, including after a rewind. No frame-dependent trails.
window.makeArms=function makeArms(camera){
 const T=THREE,{sin,cos,min,max,PI,sqrt}=Math
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion()
 const M=new T.Matrix4(),size=V(),mid=V(),line=V(),up=V().set(0,1,0)
 const rot=Q(),hand=Q(),tilt=Q(),straight=Q(),euler=new T.Euler()
 const palette=new Map(),batches=[]
 const skin=[0x8a492d,0xf3bc87,0xb66c44,0x663820,0xdb8b5c,0xf1ac79]
 const ink=0x162c39,cuff=0x31495b,vest=0xdcff00,strap=0xff6326,ivory=0xfff4de
 const matte=new T.MeshLambertMaterial({flatShading:true,fog:false})
 function layer(geometry,count,material=matte){
  let mesh=new T.InstancedMesh(geometry,material,count)
  mesh.name='Swimmer · eye view'
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,new T.Color(ink));mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.count=0;camera.add(mesh);batches.push(mesh);return mesh
 }
 const ball=layer(new T.SphereGeometry(1,9,6),28)
 const rod=layer(new T.CylinderGeometry(.91,1,1,9),42)
 const box=layer(new T.BoxGeometry(),14)
 const spray=layer(new T.IcosahedronGeometry(1,0),48,new T.MeshBasicMaterial({
   transparent:true,opacity:.76,depthWrite:false,fog:false
 }))
 function put(batch,col,point,q,w,h,d){
  if(!palette.has(col))palette.set(col,new T.Color(col))
  const i=batch.count++
  batch.setMatrixAt(i,M.compose(point,q,size.set(w,h,d)))
  batch.setColorAt(i,palette.get(col))
 }
 function bar(color,a,b,width){
  line.subVectors(b,a);let d=line.length()
  if(d<.00001)return
  rot.setFromUnitVectors(up,line.multiplyScalar(1/d))
  put(rod,color,mid.lerpVectors(a,b,.5),rot,width,d+.0015,width)
 }
 let root=V(),elbow=V(),point=V(),A=V(),B=V(),C=V(),D=V(),E=V()
 const rel=(out,x,y,z)=>out.set(x,y,z).applyQuaternion(hand).add(root)
 const oval=(color,x,y,z,w,h,d)=>put(ball,color,rel(point,x,y,z),hand,w,h,d)
 const lengths=[.078,.087,.082,.066]
 const unit=x=>min(1,max(0,x))
 function draw(s){
  let p=s.player
  for(let b of batches)b.count=0
  if(!p)return
  // Recover vertical FOV and aspect after a projection offset.
  const aspect=Math.abs(camera.projectionMatrix.elements[5]/camera.projectionMatrix.elements[0])
  const tan=Math.tan(camera.fov*PI/360),wide=unit((aspect-.46)/.71)
  const t=s.time,phase=Number.isFinite(p.stroke)?p.stroke:t*4.9
  const effort=unit(p.effort??.65),load=unit(Math.hypot(p.vx,p.vz)/7)
  const air=p.mode==='jump',land=p.mode==='climb'
  const power=(.35+.65*effort)*(.67+.33*p.energy)
  const tone=skin[(p.id*7+(p.id>>2))%skin.length]||skin[0]
  for(let side of [-1,1]){
   const hook=p.tow!==-1&&side===-1&&!land
   const a=phase+(side===1?0:PI)
   const reach=air?.93:land?.6:hook?.04:cos(a)*power
   const rise=air?.22:land?.74:hook?.11*sin(t*3.2):-sin(a)*power
   const depth=.435+.107*reach
   // The reaching hand comes forward inside the shoulder. The pull goes wide
   // and down through the surface before the bent elbow recovers.
   const dx=.267+.143*wide-.049*reach-.023*rise+.013*sin(a+.4)
   const dy=-.339+.093*rise+.033*reach+.008*sin(a*2)
   root.set(side*depth*tan*dx,depth*tan*dy,-depth)
   elbow.set(side*(.241+wide*.11),-.288+.041*rise,-.104+.04*reach)
   hand.setFromEuler(euler.set(hook?-.32:-.24+.21*reach+.235*rise,side*(.205+.073*reach),side*(hook?-.78:.11-.45*rise),'YXZ'))
   // High-visibility sleeve, wet cuff and reflective band.
   A.lerpVectors(root,elbow,.092);B.lerpVectors(root,elbow,.21)
   C.lerpVectors(root,elbow,.265);D.lerpVectors(root,elbow,.30)
   E.lerpVectors(root,elbow,.04)
   bar(vest,elbow,D,.052);bar(ink,D,C,.049)
   bar(ivory,C,B,.047);bar(ink,B,A,.046)
   bar(cuff,A,E,.041);bar(tone,E,root,.032)
   oval(tone,0,-.001,-.011,.034,.024,.032)
   oval(tone,0,0,-.052,.045,.024,.060)
   // Four articulated digits, and a separate opposed thumb.
   for(let k=0;k<4;k++){
    const x=side*(k-1.5)*.0202,spread=(k-1.5)*side*(hook?.0006:.003+.0017*rise)
    const curl=hook?.97:land?.34:.22-.12*reach-.083*rise
    const L=lengths[k],z=-.080+.004*Math.abs(k-1.45),r=.0115-.00047*k
    rel(A,x,.0015,z)
    let y=-sin(curl)*L*.51,h=z-cos(curl)*L*.51
    rel(B,x+spread,y,h)
    y-=sin(curl*2.05)*L*.49;h-=cos(curl*2.05)*L*.49
    rel(C,x+spread*1.32,y,h)
    bar(tone,A,B,r);bar(tone,B,C,r*.93)
    put(ball,tone,B,hand,r,r,r);put(ball,tone,C,hand,r*.86,r*.86,r*.86)
   }
   rel(A,-side*.023,-.005,-.029)
   rel(B,-side*.046,-.01,-.053)
   rel(C,-side*(hook?.037:.058),hook?-.034:-.012,hook?-.074:-.088)
   bar(tone,A,B,.018);bar(tone,B,C,.014);put(ball,tone,C,hand,.012,.012,.012)
   if(hook){
    // Orange handhold and the line trailing under the near shoulder.
    rel(A,-.048,-.024,-.091);rel(B,.048,-.024,-.091)
    rel(C,0,-.072,-.098)
    bar(ink,A,B,.012);bar(strap,A,C,.006);bar(strap,C,B,.006)
    D.set(-.22,-.24,-.155);bar(strap,C,D,.005)
   }
   if(side<0){
    // Buckle secured on top of the left cuff.
    point.lerpVectors(root,elbow,.141);point.y+=.043
    tilt.setFromEuler(euler.set(.32,.36,.09))
    put(box,strap,point,tilt,.048,.012,.031)
    point.y+=.006;put(box,ink,point,tilt,.036,.007,.021)
    point.y+=.004;put(box,ivory,point,tilt,.017,.002,.003)
   }
   if(air||land)continue
   // Flecks thrown up by each recovery. The fast water adds peripheral spray.
   const intensity=power*(hook?.36:1)
   for(let i=0;i<16;i++){
    const pulse=i<9
    const f=((pulse?a/(2*PI)+.072+i*.019:t*(1.38+.016*i)+.672*i)%1+1)%1
    if(pulse&&f>.45)continue
    const u=pulse?f/.45:f
    const jump=4*u*(1-u),d=.22+.024*(i%5)-.064*u
    const x=pulse?.226+.021*(i%4)+.10*u:.39+.035*(i%4)-.082*u
    const y=pulse?-.38+jump*(.08+.026*(i%5))*intensity:-.54+jump*(.19+.27*load)
    const r=(pulse?.0041*intensity:.0029*load)*jump*(.6+.4*cos(i*4))
    if(r<.00015)continue
    point.set(side*x*tan*d*(1+wide),y*tan*d,-d)
    put(spray,i%3===1?0x8edfd7:0xf3ffff,point,straight,r,r*(1.1+Math.abs(1-2*u)),r)
   }
  }
  for(let b of batches){b.instanceMatrix.needsUpdate=true;b.instanceColor.needsUpdate=true}
 }
 return draw
}
