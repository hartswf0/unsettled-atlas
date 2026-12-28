// Named travellers use the cart's clock, road grade and flood elevation.
// Only present and earlier observations may affect decisions.
(function(root){
const {min,max,abs,sin,cos,atan2,PI,sqrt}=Math, clamp=(x,a,b)=>max(a,min(x,b)),dt=1/120
const hill=x=>.05+.34*clamp((-x-13)/4.4,0,1)
const road=x=>.12+.31*clamp((-x-8)/6,0,1)
const path=x=>x<-13?hill(x):.05+.36*clamp((8.8-abs(x))/4.4,0,1)
function solve(trial,warn=Infinity){
 let X=-13,V=1.32,returning=false,rot=0,dist=0
 let sidestep=0,U=4.57,S=1.16,D=-16.9,B=4.25-1.43*trial.c.storm/100,stop=false,hold=false
 function toward(v,to,a,b){return clamp(to,v-b*dt,v+a*dt)}
 let frames=trial.frames.map(p=>{
 let t=p.time,lag=t-warn,w=p.water
 // Mara waits for a clear span and pulls up short of either the joint or a stopped load.
 if(!returning&&((X< -9.02&&(lag>=.36||p.braking&&p.x< -6.2))||p.action==='Traction lost'||p.v<-.03&&!p.failed))returning=true
 let blocked=p.failed||p.x<5.35||w>-.16
 let edge=min(blocked?-4.99:12.05,p.x-1.92)
 if(!p.failed&&p.x>5.35&&X> -4.99)edge=min(12.05,p.x-1.92)
 if(returning){
 V=toward(V,rot>=PI?-min(1.87,sqrt(max(0,3.3*(X+18.4)))):0,1.7,1.85)
 if(abs(V)<.01)rot=min(PI,rot+3.2*dt)
 }else{
 let target=min(2.06,sqrt(max(0,3.5*(edge-X))))
 V=toward(V,target,X<-4.4&&X>-8.8?.63:1.28,2.4)
 }
 let old=X
 X=returning?max(-18.4,X+V*dt):min(X+V*dt, max(X,edge))
 dist+=abs(X-old);V=(X-old)/dt
 let yy=path(X),mWet=yy<w,atRefuge=X<=-18.39
 let mState=atRefuge?'High ground':mWet?'In water':returning?rot<PI?'Turning':'Uphill':X>4?'Across':X> -4?'Crossing':abs(V)<.02?p.failed?'Cut off':p.x<-3.1?'Blocked':'Waiting':'Approach'
 let mLine=atRefuge?'Mara reached the west refuge.':mWet?'Water has reached Mara’s wheels.':returning?'Mara turns back for high ground.':mState==='Cut off'?'Mara is dry, but the span is gone.':mState==='Waiting'?'Mara waits for a clear deck.':mState==='Blocked'?'The cart blocks Mara’s ramp.':X>4?'Mara made it to the far bank.':'Mara follows the cart to the mill.'
 let slope=atan2(path(X+.26)-path(X-.26),.52)
 let mara={x:X,y:yy,z:2,yaw:rot,pitch:slope*cos(rot),speed:abs(V),d:dist,state:mState,line:mLine,danger:mWet||mState==='Cut off'||mState==='Blocked'}
 // Theo follows the pavement around the bend to a raised mill stoop.
 let alarm=lag>=.28
 if(w>.05&&U<13.88)hold=true
 let goal=14.77
 S=toward(S,hold?0:min(alarm?2.42:1.16,sqrt(max(0,5*(goal-U)))),1.6,hold?3.6:2.65)
 U=min(goal,U+S*dt)
 let bend=max(0,U-13.1),turn=min(PI/2,bend/.65),Z=2-.65*(1-cos(turn))-max(0,bend-.65*PI/2)
 if(hold&&U>9&&U<13.15&&p.x>U-4.65)sidestep=min(1.17,sidestep+dt*1.35)
 Z-=sidestep
 let Y=path(U)+.33*clamp((1.74-Z-sidestep)/.86,0,1)
 let inside=U>14.74
 let theo={x:bend?13.1+.65*sin(turn):U,y:Y,z:Z,yaw:turn,pitch:0,speed:S,d:U-4.57+sidestep,state:inside?'Sheltered':Y<w?'In water':hold?'Cut off':alarm?'Hurrying':'Walking',line:inside?'Theo reached the raised mill steps.':Y<w?'The flood caught Theo short of the door.':hold?'Water cuts off the mill entrance.':alarm?'Theo hurries toward the mill.':'Theo is walking home from the span.',danger:hold||Y<w}
 // Jo is already moving. Whether the stop is dry depends on the final axle positions.
 if((lag>=.48&&D< -8)||w>.12&&D<14.95||D>=14.95)stop=true
 let g=atan2(road(D+1.29)-road(D-1.29),2.58)
 let decel=clamp(9.81*trial.c.grip+.32+9.81*sin(g),.65,4.3)
 if(stop)B=max(0,B-dt*decel)
 D=min(17.28,D+B*dt);if(D>=17.28)B=0
 let low=road(D+1.29),jWet=w>low,parked=B<.01
 let jo={low,x:D,y:(low+road(D-1.29))/2,z:-8,yaw:0,pitch:g,speed:B,d:D+16.9,state:parked?jWet?'Stranded':D>8?'Across':'Stopped':stop?'Braking':D<-6?'Driving':D<6?'On bridge':'Far side',line:parked?jWet?'Jo is stuck in the car on the viaduct.':D>8?'Jo crossed the river by road.':'Jo stopped on the high approach.':stop?'Jo brakes on wet pavement.':D<-6?'Jo takes the upper road.':'Jo is driving across the river.',danger:jWet,braking:stop}
 return {mara,theo,jo,warned:lag>=0}
 })
 return {frames,warn,at:t=>frames[clamp(Math.round(t*120),0,frames.length-1)]}
}
function build(parent){
 let T=THREE,world=new T.Group();parent.add(world)
 let cast={mara:makeActor('chair'),theo:makeActor('walk'),jo:makeActor('car')}
 let mat=new T.MeshLambertMaterial(),box=new T.BoxGeometry(),blocks=[]
 function add(c,x,y,z,w,h,d,a=0){
 let m=new T.Object3D();m.position.set(x,y,z);m.rotation.z=a;m.scale.set(w,h,d);m.updateMatrix();blocks.push([c,m.matrix])
 }
 // West refuge with a sloping approach and an open turning area.
 let ink=0x193d46,cream=0xf4db9d,yellow=0xffaf1b,teal=0x167460
 add(cream,-15.2,.172,2,4.42,.10,2.44,-Math.atan(.34/4.4))
 add(teal,-18.7,.192,2,2.6,.396,2.66)
 for(let side of [-1,1]){
 let z=2+1.18*side
 for(let x of [-13.15,-15.3,-17.4,-19.7])add(ink,x,(hill(x)+.82)/2,z,.063,hill(x)+.82,.063)
 add(yellow,-15.2,1.04,z,4.45,.065,.075,-Math.atan(.34/4.4));add(yellow,-18.57,1.21,z,2.41,.065,.075)
 }
 add(ink,-19.72,1.19,2,.07,.08,2.36)
 for(let x of [-13.85,-14.6,-16,-17.34])add(ink,x,(hill(x)-.098)/2,2,.09,hill(x)-.098,2.2)
 for(let x of [-18.05,-18.73])for(let s of [-1,1])add(cream,x,.398,2+.18*s,.48,.012,.08)
 // Road approach gains 31 cm above the viaduct.
 for(let [x,y,len,a] of [[-17,.43,6,0],[-11,.275,6.009,-Math.atan(.31/6)]]){
 add(0x657077,x,y-.19,-9,len,.38,4.69,a)
 for(let k of [-1,1])add(cream,x,y+.009,-9+k*2.09,len,.014,.09,a)
 for(let q of [-2,0,2])add(cream,x+q,road(x+q)+.013,-9,.94,.014,.089,a)
 }
 for(let j=0;j<3;j++){
 let h=.16+.11*j
 add(0xe6cca4,13.75,h/2,1.58-j*.32,1.87,h,.33)
 add(yellow,13.75,h+.006,1.716-j*.32,1.87,.014,.055)
 }
 add(0xe6cca4,13.75,.19,.25,1.85,.38,1.1)
 let mesh=new T.InstancedMesh(box,mat,blocks.length)
 blocks.forEach(([c,m],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))})
 mesh.castShadow=mesh.receiveShadow=true;world.add(mesh)
 for(let actor of Object.values(cast)){world.add(actor);actor.traverse(m=>m.castShadow=true)}
 let lamps=[]
 for(let sign of [-1,1]){
 let lamp=new T.Mesh(box,new T.MeshBasicMaterial({color:0xff2600}));lamp.scale.set(.035,.127,.18);lamp.position.set(-2.027,.736,sign*.65);cast.jo.add(lamp);lamps.push(lamp)
 }
 function pose(frame,t){
 for(let [key,actor] of Object.entries(cast)){
 let p=frame[key];actor.position.set(p.x,p.y,p.z);actor.rotation.set(0,p.yaw,p.pitch,'YXZ');actor.pose(p.d,p.speed,t)
 }
 for(let lamp of lamps)lamp.visible=frame.jo.braking&&(!frame.jo.danger||t%1<.5)
 }
 return {world,cast,pose}
}
root.People={solve,build}
})(typeof window==='undefined'?module.exports:window)
