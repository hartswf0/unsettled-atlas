// Test rig. SI units. Stock, friction and strength are invented study values.
(function(root){
const {min,max,sin,cos,abs,sqrt,PI}=Math, cap=(v,l,h)=>max(l,min(h,v)), g=9.81, hz=120, dt=1/hz, duration=12
const cases=[
 ['Dry crossing',180,.62,0,100,null],
 ['Heavy load',560,.59,0,100,null],
 ['Wet climb',360,.022,38,100,null],
 ['Dry stop',360,.60,0,100,-5.2],
 ['Wet skid',360,.13,50,100,-5.2],
 ['Weak joint',560,.5,0,59,null],
 ['Flash flood',300,.29,100,100,null],
 ['Worst case',750,.21,100,68,null],
 ['Early brake',750,.21,100,68,-7],
 ['Reinforced',750,.21,100,155,null]
].map(([name,mass,grip,storm,strength,brake])=>({name,mass,grip,storm,strength,brake}))
const ease=v=>(v=cap(v,0,1),v*v*(3-2*v))
function solve(c){
 const {mass,grip,storm,strength,brake}=c, rain=storm/100
 let frames=[],events=[],x=-10.2,v=1.7,travel=0,y=.05,z=2,spin=0,pitch=0,drift=0,tilt=0,tiltRate=0,def=0,rate=0,fall=0,omega=0,vy=0,impact=-1,drop=-1,hitX=0,stopX=null,braking=false,distance=0,startBrake=0,failed=false,parked=false,peak=0,worst=0,slid=false,waterHit=false,over=false
 const stiffness=95000*sqrt(strength/100),dead=460, damping=2*.087*sqrt(stiffness*dead)
 let action='Approach',time=0
 function event(name){action=name;events.push({name,time})}
 function surface(X){
 if(abs(X)>=4)return .05+.36*cap((8.8-abs(X))/4.4,0,1)
 return .41-(failed?min(4*sin(fall),(4-abs(X))*Math.tan(fall)):def*cos(PI*X/8))
 }
 for(let i=0;i<=duration*hz;i++){
 time=i*dt
 let flow=.8+rain*(1.45+3.55*ease((time-1.5)/5)),water=-.9+rain*(.18+.94*ease((time-1.7)/6.1))
 travel+=dt*flow
 let A=surface(x-.58),B=surface(x+.58),grade=Math.atan2(B-A,1.16)
 let drive=0,ax=0,slip=false
 if(!failed||abs(x)>=4){
 if(!braking&&((c.brakeAt!=null&&time>=c.brakeAt)||(brake!=null&&x>=brake)||x>=10.7||water>=.05&&abs(x)>4)){braking=true;startBrake=x;event(water>=.05?'Flood stop':x>10?'Arrival brake':'Brakes applied')}
 let normal=g*cos(grade),limit=grip*normal,loss=.019*normal,gravity=g*sin(grade)
 let ask=braking?cap(-v/dt+gravity,-4.9,4.9):cap(3.3*(2.63-v)+gravity+loss,-3.2,690/mass)
 drive=cap(ask,-limit,limit);slip=abs(ask)>limit+.001
 ax=drive-gravity
 let free=v+ax*dt
 v=Math.sign(free)*max(0,abs(free)-loss*dt)
 if(v<.001&&v>-.001&&braking){v=0;if(!parked){parked=true;stopX=x;event(water>=.05?'Bank flooded':x>10?'Delivered':x< -4.6?'Stopped on bank':'Stopped on deck')}}
 if(parked&&abs(v)>.01){parked=false;stopX=null;event("Sliding downhill")}
 if(slippable()&&!slid){slid=true;event(braking?'Wheels sliding':'Traction lost')}
 function slippable(){return slip&&(braking||grade>.023&&brake==null)}
 if(!braking&&v<-.01&&action!=='Rollback'){event('Rollback')}
 if(!braking&&x>=-4&&action==='Approach')event('On the span')
 if(!braking&&x>4&&action==='On the span')event('Far bank')
 if(braking)distance+=abs(v)*dt; x+=v*dt;spin+=dt*(braking&&slip?0:slip?2.9:v)/.235
 if(!failed){
 let loadShare=cap(.5-.55*ax/(1.16*g),.22,.78)
 let phi=X=>abs(X)<4?cos(PI*X/8):0
 let factor=(1-loadShare)*phi(x-.58)+loadShare*phi(x+.58)
 let q=mass*g*factor
 let modalMass=dead+mass*factor*factor
 rate+=dt*(q-damping*rate-stiffness*def)/modalMass; def+=dt*rate
 let submerged=cap((water-.06)/.35,0,1), lift=0.5*1000*flow*flow*submerged*.45
 let demand=Math.hypot(stiffness*def,lift)
 let capacity=7800*strength/100*(1-.26*rain*ease(time/4))
 let ratio=demand/capacity;peak=max(peak,ratio);worst=max(worst,abs(def))
 if(ratio>=1&&!failed){
 failed=true;impact=time;fall=Math.asin(cap(def/4,0,.1));omega=rate/4;vy= -rate*factor;event('Centre joint breaks')
 }
 }
 }
 if(failed){
 // Uniform half-spans released at the centre. Angular inertia about each outer bearing.
 let wet=cap((water-.41+4*sin(fall))/1.25,0,1)
 omega+=dt*(3*g*cos(fall)/8-(.16+wet*2.25)*omega)
 fall+=omega*dt
 if(fall>.48){fall=.48;omega=-.12*omega}
 if(!waterHit&&.41-4*sin(fall)<water){waterHit=true;event('Deck hits water')}
 if(abs(x)<4){
 let depth=cap((water-y)/.9,0,1)
 vy+=dt*(-g+depth*(g*265/mass-3.7*vy))
 v+=dt*(-v*(.25+depth*4)-sin(grade)*g*.45);x+=dt*v
 y+=vy*dt
 let support=Math.max(-1.5,(surface(x-.57)+surface(x+.57))/2)
 if(y<support){y=support;vy=Math.max(0,-.09*vy)}
 pitch+=(grade-pitch)*dt*6
 if(y<=water&&drop<0){hitX=x;drop=time;event('Cargo takes water')}
 drift+=dt*(depth*.27*flow*flow*(310/mass)-3.1*drift)
 z=min(2.52,z+dt*drift)
 tiltRate+=dt*(depth*flow*flow*.09-3.7*tiltRate-2.6*tilt);tilt=cap(tilt+tiltRate*dt,0,.68)
 spin+=dt*v/.235
 }else{y=surface(x);pitch=grade}
 }
 if(!failed){A=surface(x-.58);B=surface(x+.58);y=(A+B)*.5;pitch=Math.atan2(B-A,1.16)}
 if(water>.12&&!over){over=true;event('Both routes flooded')}
 else if(failed&&time-impact>1.75&&action!=='Both routes flooded'&&action!=='Span lost'){event('Span lost')}
 frames.push({time,action,x,y,z,pitch,tilt,spin,def,fall,failed,flow,water,rain,travel,v,braking,slip,impact:impact<0?-1:time-impact,drop:drop<0?-1:time-drop,hitX,peak,worst,stopX,brakeDist:distance,load:failed?peak:Math.hypot(stiffness*def,.5*1000*flow*flow*cap((water-.06)/.35,0,1)*.45)/(7800*strength/100*(1-.26*rain*ease(time/4)))})
 }
 return {frames,events,c,breakTime:impact<0?Infinity:impact,at:t=>frames[cap(Math.round(t*hz),0,frames.length-1)]}
}
root.Load={cases,solve,duration,hz}
})(typeof window==='undefined'?module.exports:window)
