// Visual model shared by browser and film exporter.
function reach(scene){
 const T=THREE,g=makeGround(scene),rig=buildRig(g),channel=downstream(g),actors=buildSwimmers(g.world,30)
 const {sin,cos,abs,max,min,PI}=Math
 const prism=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,9),M=new T.Object3D(),up=new T.Vector3(0,1,0),d=new T.Vector3()
 const colors=new Map(),world=g.world
 function batch(geo,num,bright=false){
 let layer=new T.InstancedMesh(geo,bright?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),num)
 layer.frustumCulled=false;layer.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(layer);return layer
 }
 let bits=batch(tube,180),glow=batch(prism,168,true),float=batch(new T.TorusGeometry(.35,.072,7,20).rotateX(PI/2),4,true)
 function mark(m,color,x,y,z,w,h,l,a=0){
 M.position.set(x,y,z);M.scale.set(w,h,l)
 if(typeof a==='number')M.rotation.set(0,a,0)
 else M.quaternion.setFromUnitVectors(up,a)
 M.updateMatrix();if(!colors.has(color))colors.set(color,new T.Color(color))
 m.setMatrixAt(m.count,M.matrix);m.setColorAt(m.count++,colors.get(color))
 }
 function line(m,color,x,y,z,X,Y,Z,r){
 d.set(X-x,Y-y,Z-z);let L=d.length()
 if(L>.0001)mark(m,color,(X+x)/2,(Y+y)/2,(Z+z)/2,r,L,r,d.normalize())
 }
 // Below the downstream rail, the truss panels rotate out of the current.
 let torn=[]
 for(let p of rig.parts){
 let rail=p.children[0],m=new T.Matrix4()
 for(let i=0;i<rail.count;i++){rail.getMatrixAt(i,m);if(m.elements[14]>.96&&m.elements[13]>.06)torn.push([rail,i,m.clone()])}}
 let rot=new T.Matrix4(),tmp=new T.Matrix4()
 function update(s,focus){
 let t=s.time,w=s.water
 g.update(s.travel,10.7,1,1,2026,'rig',0)
 rig.apply({...s,x:0,y:0,z:0,pitch:0,tilt:0,spin:0,drop:-1},{mass:0})
 rig.cart.visible=false
 for(let ob of rig.obj.children)if(ob.material?.isMeshBasicMaterial)ob.visible=false
 // Sun follows the active reach without changing the incoming angle.
 let wet=s.people.filter(v=>v.mode==='swim'||v.mode==='haul')
 let mid=wet.length?wet.reduce((r,v)=>r+v.z,0)/wet.length:2
 let bias=Math.floor((focus??mid)/12)*12
 g.sun.target.position.z=bias;g.sun.position.z+=bias;g.sun.target.updateMatrixWorld()
 let frac=min(1,max(0,(s.impact-.11)/.31))
 rot.makeTranslation(0,0,1.03).multiply(tmp.makeRotationX(frac*2.26)).multiply(tmp.makeTranslation(0,0,-1.03))
 for(let [rail,i,m] of torn){rail.setMatrixAt(i,tmp.multiplyMatrices(rot,m));rail.instanceMatrix.needsUpdate=true}
 actors.update(s.player||s.landed?[...s.people,s.player||s.landed]:s.people,t,w,s.chair);channel.update(t,w,s.travel)
 bits.count=glow.count=float.count=0
 let p=s.player
 if(p){
  const b=River.subject(s,p.tow)
  if(b&&p.mode==='swim')line(glow,0xff6924,p.x,p.y+.19,p.z,b.x,w+.16,b.z,.086)
  for(let i=0;i<8;i++){
   let a=i*PI/4
   mark(glow,0xffed36,p.x+.57*cos(a),p.y+.062,p.z+.57*sin(a),.21,.045,.076,-a-PI/2)
  }
 }
 for(let v of s.people){
 if(v.link>v.id){
 let b=s.people[v.link]
 line(glow,0xffdf60,v.x,w+.15,v.z,b.x,w+.15,b.z,.063)
 }
 if(v.mode==='haul'){
 let u=min(1,(t-v.thrown)/.32),X=4.53*v.side,Y=.47,Z=v.anchor
 let x=X+(v.x-X)*u,y=Y+(w+.1-Y)*u+sin(u*PI)*1.04,z=Z+(v.z-Z)*u
 if(u<1)mark(float,0xff4c13,x,y,z,1,1,1)
 mark(bits,0x253c45,X,.29,Z,.105,.58,.105)
 mark(bits,0xffbf22,X,.59,Z,.133,.13,.133)
 line(glow,0xfff1b1,X,.51,Z,x,y,z,.057)
 }
 }
 if(s.boom>=0){
 let ratio=min(1,(t-s.boom)/1.05),prev
 for(let i=0;i<=30;i++){
 let u=i/30,side=u<.5?-1:1,x=(u-.5)*8.65,y=w+.082,z=21+s.bend*sin(u*PI)
 if(s.broken){z+=abs(x)<4.3?(4.3-abs(x))*.84:0;x=side*(2.62+abs(x)*.4)}
 if(u>ratio)break
 if(i===0||i===30)mark(bits,0x193039,x,.35,z,.13,.84,.13)
 if(prev&&!(i===15&&s.broken))line(glow,i%3===0?0xfff9d9:0xff6c13,...prev,x,y,z,.15)
 prev=[x,y,z]
 }}
 for(let l of s.logs)if(l.z<172&&l.z>-12){
 let x=l.r*cos(l.a),z=l.r*sin(l.a)
 line(bits,0x603a25,l.x-x,w+.04,l.z-z,l.x+x,w+.04,l.z+z,.129)
 for(let i of [-1,1])line(bits,0xffb364,l.x+x*i*.75,w+.04,l.z+z*i*.75,l.x+x*i*.87,w+.04,l.z+z*i*.87,.14)
 }
 for(let i of [-1,1]){
 mark(bits,0x223543,i*4.49,.66,40,.071,1.32,.071)
 mark(bits,0xf85519,i*4.49,1.28,40,.14,.21,.14)
 }
 for(let i=0;i<21;i++)mark(glow,0xffe396,-4+i*.4,w+.03,40,.21,.033,.054)
 for(let layer of [bits,glow,float]){layer.visible=layer.count>0;layer.instanceMatrix.needsUpdate=true;if(layer.instanceColor)layer.instanceColor.needsUpdate=true}
 }
 return {g,rig,update}
}
