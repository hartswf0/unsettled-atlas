function buildRig(g){
 const T=THREE,pi=Math.PI, {cos,sin,min,max}=Math
 function group(par,x=0,y=0,z=0){let a=new T.Group;par.add(a);a.position.set(x,y,z);return a}
 let obj=group(g.world),cart=group(obj),effects=floodFX(obj),cube=new T.BoxGeometry,pipe=new T.CylinderGeometry(1,1,1,16),mats={},wheel=[],crates=[],lamps=[]
 function block(p,col,x,y,z,w,h,d,rz=0,cylinder=false){
 let a=new T.Mesh(cylinder?pipe:cube,mats[col]??=new T.MeshLambertMaterial({color:col}));a.scale.set(w,h,d);a.position.set(x,y,z);a.rotation.z=rz;a.castShadow=a.receiveShadow=true;p.add(a);return a
 }
 function batch(o){
 for(let geo of [cube,pipe]){
 let arr=o.children.filter(m=>m.geometry===geo)
 if(!arr.length)continue
 let b=new T.InstancedMesh(geo,new T.MeshLambertMaterial(),arr.length);b.castShadow=b.receiveShadow=true
 arr.forEach((a,i)=>{a.updateMatrix();b.setMatrixAt(i,a.matrix);b.setColorAt(i,a.material.color);o.remove(a)});o.add(b)
 }}
 const black=0x17232a,gold=0xffb30e,hot=0xed4220,white=0xfff4db
 // Matched one-metre panels articulate at their ends.
 let parts=[]
 for(let i=0;i<8;i++){
 let p=group(obj,i-3.5,.41,2);parts.push(p)
 for(let k=0;k<4;k++)block(p,k%3===i%2?0xbe663a:0xe29354,-.375+k/4,-.061,0,.244,.12,2.16)
 block(p,black,0,-.16,0,.12,.09,2.17)
 for(let s of [-1,1]){
 block(p,hot,0,-.22,s*.92,1,.26,.17)
 for(let y of [.97,.41])block(p,hot,0,y,s*1.03,1,y>.6?.112:.052,.088)
 for(let k of [-1,1]){
 block(p,hot,k*.466,.43,s*1.03,.065,1.14,.09)
 block(p,black,k*.43,.02,s*1.085,.09,.12,.025)
 }
 block(p,hot,0,.47,s*1.03,1.32,.067,.065,i%2?.78:-.78)
 }
 batch(p)
 }
 const sleeves=group(obj)
 for(let s of [-1,1]) for(let k of [-1,1]){
 let m=block(sleeves,white,0,0,0,.26,.172,.146)
 m.material=new T.MeshBasicMaterial({color:0xffef88})
 m.userData={s,k}
 }
 // Battery tug with a visible load stack. Axle spacing 1.16 m.
 block(cart,black,0,.282,0,1.76,.255,.966)
 block(cart,gold,0,.463,0,1.94,.208,1.27)
 block(cart,black,0,.595,0,1.69,.06,1.125)
 for(let s of [-1,1]){
 for(let i=-3;i<=3;i++)block(cart,black,i*.231,.467,s*.642,.092,.207,.021,-.5)
 for(let k of [-1,1]){
 let w=group(cart,s*.58,.235,k*.564);wheel.push(w)
 function hub(radius,z,d,c){block(w,c,0,0,k*z,radius,d,radius,0,true).rotation.x=pi/2}
 hub(.235,0,.184,black);hub(.147,.095,.03,0x5a6c77);hub(.11,.117,.03,gold);hub(.052,.137,.012,black)
 for(let j=0;j<8;j++){let b=j*pi/4;block(w,white,.11*cos(b),.11*sin(b),k*.137,.024,.024,.024)}
 batch(w)
 block(cart,s>0?white:hot,s*.974,.459,k*.445,.031,.105,.158)
 }
 }
 block(cart,black,-.88,.96,-.47,.051,.99,.051)
 block(cart,gold,-.88,1.5,-.47,.09,.155,.09,0,true);batch(cart)
 for(let i=0;i<6;i++){
 let b=group(cart,(i%2?1:-1)*.39,.81+Math.floor(i/2)*.398,0);crates.push(b)
 block(b,i%2?0x24777c:0x16535e,0,0,0,.74,.36,1.012)
 for(let k of [-1,1]){
 block(b,black,0,k*.166,0,.75,.038,1.04)
 block(b,0xdce2cc,.05,.016,k*.511,.29,.15,.018)
 block(b,black,.04,.02,k*.525,.196,.04,.012)
 block(b,gold,k*.283,0,0,.04,.389,1.045)
 }
 batch(b)
 }
 let flash=block(obj,0xff4400,0,0,0,.078,.129,.078,0,true);flash.material=new T.MeshBasicMaterial({color:0xff4400})
 function toggle(show){
 obj.visible=show;g.deck.visible=!show
 if(!show){g.waterGroup.position.y=g.ripples.position.y=0;g.inundation.visible=false}
 }
 function apply(p,c){
 toggle(true)
 let delta=p.water+.9
 g.waterGroup.position.y=g.ripples.position.y=delta;g.inundation.visible=p.water>.0001
 g.inundation.position.y=p.water-.5
 g.sun.intensity*=1-.49*p.rain;g.sun.color.lerp(new T.Color(0xcadcf9),p.rain)
 effects.update(p)
 for(let i=0;i<8;i++){
 let a=parts[i],x=i-3.5
 if(p.failed){
 let s=Math.sign(x),d=(4-Math.abs(x))
 a.position.set(s*(4-d*cos(p.fall)),.41-d*sin(p.fall),2);a.rotation.z=s*p.fall;a.scale.x=1
 }else{
 let L=-p.def*cos((x-.5)*pi/8),R=-p.def*cos((x+.5)*pi/8)
 a.position.set(x,.41+(L+R)/2,2);a.rotation.z=Math.atan(R-L);a.scale.x=Math.hypot(1,R-L)
 }}
 sleeves.visible=!g.cleanFilm&&(p.failed?p.impact<.69:p.load>.82)
 if(sleeves.visible)for(let m of sleeves.children){
 let {s,k}=m.userData,part=parts[s>0?4:3]
 m.position.set(-s*.37,.97,k*1.03).applyQuaternion(part.quaternion).add(part.position)
 m.rotation.z=part.rotation.z
 m.material.color.setHex(p.failed?0xfff9da:0xffd014)
 }
 cart.position.set(p.x,p.y,p.z);cart.rotation.set(p.tilt,0,p.pitch,'ZXY')
 wheel.forEach(w=>w.rotation.z=-p.spin)
 crates.forEach((b,i)=>b.visible=i<Math.ceil(c.mass/125))
 flash.visible=p.time*4%1<.58;flash.position.set(-.88,1.52,-.47).applyQuaternion(cart.quaternion).add(cart.position)
 }
 toggle(false);return {obj,cart,parts,apply,toggle}
}
