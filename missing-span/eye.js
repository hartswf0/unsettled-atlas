// Camera and sound use the same local velocity, entry impulse and stroke phase as the swimmer.
function makeEye(scene){
 const T=THREE,{PI,sin,cos,atan2,hypot,min,max,exp}=Math
 const clamp=(a,l,h)=>min(h,max(l,a)),angle=(a,b)=>atan2(sin(a-b),cos(a-b))
 const eye=new T.PerspectiveCamera(74,1,.035,98),arms=makeArms(eye)
 scene.add(eye);eye.visible=false
 const sky=new T.Mesh(new T.SphereGeometry(91,32,16),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 dir;void main(){
  vec3 d=normalize(dir);float sun=max(0.,dot(d,normalize(vec3(-.55,.41,.72))));
  vec3 c=mix(vec3(.84,.9,.82),vec3(.15,.52,.77),smoothstep(-.06,.56,d.y));
  c+=vec3(1.,.77,.42)*(.24*pow(sun,12.)+.9*pow(sun,720.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`}))
 sky.renderOrder=-2;sky.visible=false;scene.add(sky)
 let heading=0,pitch=0,last=null,tilt=0,manual=false
 const fog=new T.Fog(0xe9f2e5,14,83)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function reset(){last=null;manual=false;tilt=0}
 function look(x,y){heading-=x*.005;tilt=clamp(tilt-y*.004,-.68,.45);manual=true}
 function align(){manual=false;tilt=0}
 function vector(x,y){return [-x*cos(heading)-y*sin(heading),x*sin(heading)-y*cos(heading)]}
 function off(){sky.visible=eye.visible=false;scene.fog=null;reset()}
 function draw(s,W,H,mid){
  const p=s.player,g=River.subject(s,p.goal),t=s.time
  sky.visible=eye.visible=true;scene.fog=fog
  let f=River.current(s,p.x,p.z),dt=last===null?0:t-last
  let snap=last===null||dt<0||dt>.55
  let desired=heading,aimPitch=-.075
  if(p.mode==='jump'||p.assist&&g){
    let x=g.x-p.x,z=g.z-p.z,dist=hypot(x,z)
    desired=atan2(x,z)
    aimPitch=-Math.atan2(p.mode==='jump'?1.23+p.y-s.water:.1,max(.68,dist))
  }else if(p.mode==='climb'){desired=p.side*PI/2;aimPitch=-.24}
  else if(p.returning){desired=p.side*(River.wall(p.z)?.36:1.14);aimPitch=-.13}
  else if(p.tow!==-1&&!manual){desired=0}
  if(!manual||p.returning||p.assist||p.mode==='climb'){
   heading+=snap?angle(heading,desired):clamp(angle(heading,desired)*(1-exp(-dt*5)),-3.1*dt,3.1*dt)
  }
  pitch+=snap?aimPitch-pitch:(aimPitch-pitch)*(1-exp(-dt*7))
  let immersion=p.mode==='jump'?1.24:p.mode==='climb'?.28+1.05*p.progress:.28
  let a=p.stroke,rough=(reduced?.18:1)*min(1,f/5),k=p.mode==='swim'?1:0
  let bob=k*(.033*sin(2*a-.4)*p.effort+.035*sin(t*5+p.z*.92)*rough+.014*sin(t*9.7))
  let splash=k*max(0,1-(t-p.wetAt)*3.2)
  let bank=rough*(p.sway*.07+.018*sin(a+.6)-p.vx*.007)
  const height=p.y+immersion+bob-.122*splash
  eye.position.set(p.x,height,p.z)
  sky.position.copy(eye.position)
  eye.fov=W/H<.72?83:74
  eye.setViewOffset(W,H,0,H/2-mid,W,H)
  eye.rotation.set(pitch+tilt+rough*.018*sin(a*2),heading+PI,bank,'YXZ')
  eye.updateMatrixWorld();arms(s);last=t
 }
 return {camera:eye,off,draw,align,look,reset,vector}
}
// Filtered noise for turbulence. No recorded audio or music.
function waterAudio(ctx){
 let src=ctx.createBufferSource(),b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),v=b.getChannelData(0)
 for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1
 let filter=ctx.createBiquadFilter(),level=ctx.createGain(),pan=ctx.createStereoPanner()
 filter.type='lowpass';filter.Q.value=.45;level.gain.value=0
 src.buffer=b;src.loop=true;src.connect(filter).connect(pan).connect(level).connect(ctx.destination);src.start()
 return function(s,live){
  const p=s.player,t=ctx.currentTime
  let flow=p?River.current(s,p.x,p.z):s.flow
  let effort=p?.effort||0,pull=effort*(.5+.5*Math.sin(2*(p?.stroke||0)))**4
  let surge=s.tear<0?0:Math.max(0,1-(s.time-s.tear)/1.5)
  let dip=p?.mode==='swim'?Math.max(0,1-(s.time-p.wetAt)*2):0
  filter.frequency.setTargetAtTime(290+flow*78+1100*pull+1800*surge+1450*dip,t,.046)
  pan.pan.setTargetAtTime(p?Math.sin(p.stroke)*.32:0,t,.1)
  level.gain.setTargetAtTime(live?Math.min(.41,(p?.13:.029)+flow*(p?.019:.004)+.08*pull+surge*.23+dip*.14):0,t,.045)
 }
}
