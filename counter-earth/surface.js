import {D,mx,my,clamp} from './earth.js'

// A single analytical sphere. Use height above the ellipsoid-sized sphere
// rather than subtracting two squared Earth radii in a float at street level.
// The depth output matches Three's logarithmic perspective projection.
const vertex=`
varying vec3 ray;
void main(){
 vec2 xy=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
 ray=transpose(mat3(viewMatrix))*vec3(xy,-1.);
 gl_Position=vec4(position.xy,0.,1.);
}`
const fragment=`
uniform highp sampler2DArray photos;
uniform sampler2D marble,lookup;
uniform vec4 grid[8];
uniform vec3 radial,east,north,sun;
uniform float altitude,logDepthBufFC,ready;
uniform vec2 poles;
uniform vec4 ship,sea;
uniform vec2 waveOrigin;
varying vec3 ray;
const float R=6378137.,pi=3.141592654,tau=6.283185307;
float noise(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
// Short waves are anchored in the local east/north frame. Keep charted land
// visible, with a narrow wake that follows only fresh moving reports.
vec3 water(vec3 base,vec2 point,float distanceM){
 vec2 fromHull=point-ship.xy;
 vec2 abeam=vec2(ship.w,-ship.z);
 float along=dot(fromHull,ship.zw);
 float across=abs(dot(fromHull,abeam));
 float behind=max(0.,-along-sea.y*.44);
 float range=length(fromHull);
 float weight=1.-smoothstep(270.,1300.,range);
 float blue=smoothstep(-.024,.019,base.b-base.r);
 weight*=max(blue*(1.-smoothstep(.25,.57,base.r)),1.-smoothstep(65.,240.,range));
 vec2 p=point+waveOrigin;
 float t=sea.x;
 float u=dot(p,vec2(.81,.59));
 float v=dot(p,vec2(-.59,.81));
 float swell=sin(u*1.3+t+sin(.7*v+.45*t))*cos(.21*v-.27*t);
 float fine=sin(u*4.6+2.5*t+sin(v+u*.6+t))*sin(v*1.6-t);
 float glint=swell*.6+fine*.4*(1.-smoothstep(60.,180.,distanceM));
 vec3 tint=mix(vec3(.009,.055,.093),vec3(.069,.25,.31),.52+glint*.48);
 tint+=vec3(.59,.65,.69)*smoothstep(.49,.92,glint);
 float seam=abs(across-(sea.z*.43+behind*.26));
 float foam=(1.-smoothstep(0.,2.4+.045*behind,seam))*(1.-smoothstep(0.,200.,behind));
 foam*=1.-smoothstep(-.5,.02,along/sea.y);
 tint+=vec3(.44,.62,.66)*foam*(.63+.37*glint)*sea.w;
 return mix(base,tint,.995*weight);
}
vec3 space(vec3 d,float edge){
 vec3 p=d*270.,q=fract(p)-.5;
 float r=noise(floor(p));
 float stars=smoothstep(.992,1.,r)*exp(-dot(q,q)*11.);
 return vec3(.0014,.003,.007)+vec3(.53,.72,.91)*stars+
        vec3(.051,.27,.59)*exp(-max(0.,edge)/71000.);
}
// Offset from the camera foot in Mercator turns. The local expansion
// avoids loss of northing precision in the final kilometre of descent.
vec2 offset(vec3 delta,vec3 normal){
 float a=dot(delta,east),b=dot(delta,north);
 float lon=atan(a,(R+altitude+dot(delta,radial))*poles.x-b*poles.y);
 float dy;
 if(dot(delta,delta)<9.e6*poles.x*poles.x){
  dy=-(b+.5*poles.y/poles.x*(b*b-a*a)/R)/(R*poles.x);
 }else{
  float v=clamp(normal.y,-.999999,.999999);
  dy=.5*log((1.+poles.y)*(1.-v)/((1.-poles.y)*(1.+v)));
 }
 return vec2(lon,dy)/tau;
}
vec3 detail(vec3 base,vec2 delta,float range){
 for(int i=0;i<8;i++){
  vec4 g=grid[i];
  if(g.w<=0.)continue;
  vec2 t=delta*g.z+g.xy;
  if(min(t.x,t.y)<0.||max(t.x,t.y)>=4.)continue;
  vec2 cell=floor(t),f=fract(t);
  vec4 slot=texelFetch(lookup,ivec2(cell.x,cell.y+4.*float(i)),0);
  if(slot.g<=0.)continue;
  int edges=int(slot.b*255.+.5);
  float cut=1.;
  if((edges&1)!=0)cut=min(cut,f.x);
  if((edges&2)!=0)cut=min(cut,1.-f.x);
  if((edges&4)!=0)cut=min(cut,f.y);
  if((edges&8)!=0)cut=min(cut,1.-f.y);
  float weight=g.w*slot.g*smoothstep(0.,.10,cut);
  weight*=1.-smoothstep(3.0,5.6,range*g.z/(R*tau*poles.x));
  vec3 tile=texture(photos,vec3(f,floor(slot.r*255.+.5))).rgb;
  base=mix(base,tile,weight);
 }
 return base;
}
void main(){
 vec3 dir=normalize(ray);
 float h=max(.03,altitude),v=dot(radial,dir);
 float b=-(R+h)*v,c=h*(2.*R+h),disc=b*b-c;
 float spaceMix=smoothstep(16000.,155000.,h);
 vec3 color;
 if(b<=0.||disc<=0.){
  float height=sqrt(max(0.,1.-v*v))*(R+h)-R;
  float facing=clamp(dot(dir,sun),0.,1.);
  vec3 zenith=mix(vec3(.084,.36,.69),vec3(.018,.11,.34),smoothstep(0.,15000.,h));
  vec3 sky=mix(vec3(.725,.837,.916),zenith,1.-exp(-4.8*max(0.,v+.018)));
  sky+=vec3(1.,.7,.38)*(.26*pow(facing,12.)+1.45*pow(facing,640.));
  color=mix(sky,space(dir,v>0.?h:height),spaceMix);
  gl_FragDepth=1.;
 }else{
  float distanceM=c/(b+sqrt(disc));
  vec3 delta=dir*distanceM;
  vec3 n=normalize(radial*(R+h)+delta);
  vec2 uv=vec2(.5+atan(-n.z,n.x)/tau,.5+asin(clamp(n.y,-1.,1.))/pi);
  vec3 base=mix(vec3(.012,.11,.21),texture2D(marble,uv).rgb,ready);
  base=pow(base,vec3(.88))*1.12+vec3(.003,.011,.022);
  if(h<3.8e6)base=detail(base,offset(delta,n),distanceM);
  if(sea.y>0.&&h<1300.&&distanceM<2600.){
   vec2 point=vec2(dot(delta,east),dot(delta,north));
   base=mix(water(base,point,distanceM),base,smoothstep(200.,1100.,h));
  }
  float edge=1.-clamp(-dot(dir,n),0.,1.);
  vec3 orbit=base*(.51+.63*max(0.,dot(n,sun)))+vec3(.05,.24,.4)*pow(edge,2.7)+vec3(.37,.55,.68)*pow(edge,12.);
  float lateral=sqrt(max(0.,1.-v*v))*distanceM;
  float mist=1.-exp(-lateral/(mix(2350.,510.,sea.y>0.?1.-smoothstep(100.,1000.,h):0.)+3.5*h));
  vec3 local=mix(base*1.19,vec3(.725,.837,.916),mist);
  color=mix(local,orbit,spaceMix);
  gl_FragDepth=clamp(log2(1.+distanceM/length(ray))*logDepthBufFC*.5,0.,1.);
 }
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`

const url='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'
const limit=64,size=256,bytes=size*size*4
export function surface(T,scene){
 const radial=new T.Vector3(),east=new T.Vector3(),north=new T.Vector3(),sun=new T.Vector3()
 const poles=new T.Vector2(),altitude={value:0},ready={value:0}
 const grid=Array.from({length:8},()=>new T.Vector4(0,0,0,0))
 const layers=new Uint8Array(limit*bytes),indices=new Uint8Array(4*4*32)
 const photos=new T.DataArrayTexture(layers,size,size,limit)
 photos.minFilter=photos.magFilter=T.LinearFilter
 photos.colorSpace=T.SRGBColorSpace
 photos.needsUpdate=true
 const lookup=new T.DataTexture(indices,4,32)
 lookup.needsUpdate=true
 const marble=new T.TextureLoader().load(new URL('blue-marble.webp',import.meta.url).href,()=>ready.value=1)
 marble.colorSpace=T.SRGBColorSpace;marble.wrapS=T.RepeatWrapping
 const ship=new T.Vector4(),sea=new T.Vector4(0,0,0,0),waveOrigin=new T.Vector2()
 const uniforms={altitude,ready}
 for(const [k,value] of Object.entries({radial,east,north,sun,poles,ship,sea,waveOrigin,grid,photos,lookup,marble}))uniforms[k]={value}
 const sheet=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,vertexShader:vertex,fragmentShader:fragment,depthTest:true,depthWrite:true
 }))
 sheet.frustumCulled=false;sheet.renderOrder=-5000
 scene.add(sheet)
 scene.background=new T.Color(0x050d19)
 scene.fog=new T.FogExp2(0xddebf5,.00048)

 // Eight overlapping 4x4 windows. A texture array lets a new image update
 // exactly one 256px slice. Keep lower resolution coverage during travel.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const cached=new Map(),pending=new Set(),missing=new Map()
 let time=0,tick=-1
 function load(key){
  pending.add(key)
  const img=new Image()
  img.crossOrigin='anonymous';img.referrerPolicy='no-referrer'
  const timer=setTimeout(()=>{img.onload=img.onerror=null;img.src='';fail()},13000)
  const fail=()=>{clearTimeout(timer);missing.set(key,time+70);pending.delete(key)}
  img.onerror=fail
  img.onload=()=>{
   clearTimeout(timer);pending.delete(key)
   if(img.width<128)return fail()
   let pic
   try{
    ctx.drawImage(img,0,0,size,size)
    pic=ctx.getImageData(0,0,size,size)
   }catch{return fail()}
   let id=cached.size
   if(id===limit){
    const first=cached.keys().next().value
    id=cached.get(first).id
    cached.delete(first)
   }
   cached.set(key,{id,at:time})
   layers.set(pic.data,id*bytes)
   photos.addLayerUpdate(id);photos.needsUpdate=true
   tick=-1
  }
  img.src=url+key+'?blankTile=false'
 }
 let lastMove=0,oldLevel=-100,oldU=0,oldV=0
 const previous=new T.Vector3()
 function update(camera,ll,height,dt=1/60,boat=null){
  const [lon,lat]=ll,a=D*lon,b=D*lat,cos=Math.cos(b),sin=Math.sin(b)
  radial.set(cos*Math.cos(a),sin,-cos*Math.sin(a))
  east.set(-Math.sin(a),0,-Math.cos(a));north.crossVectors(radial,east)
  sun.copy(radial).multiplyScalar(.52).addScaledVector(east,-.50).addScaledVector(north,.70).normalize()
  poles.set(Math.max(.000001,cos),clamp(sin,-.999999,.999999))
  const h=altitude.value=Math.max(0,height)
  if(boat&&h<1300){
   const d=boat.base.position.clone().sub(camera.position)
   ship.set(d.dot(east),d.dot(north),Math.sin(boat.yaw),Math.cos(boat.yaw))
   const motion=camera.position.clone().sub(previous)
   if(motion.length()<2500){
    waveOrigin.x+=motion.dot(east);waveOrigin.y+=motion.dot(north)
   }else waveOrigin.set(0,0)
   previous.copy(camera.position)
   const speed=Date.now()-boat.o.at<90000?boat.o.ms||0:0
   sea.set(time,boat.model.length,boat.model.beam,clamp(speed/4,0,1))
  }else sea.y=0
  scene.fog.density=1/(1600+h*3.3)
  time+=dt
  const u=mx(lon),v=my(clamp(lat,-89,89))
  const level=Math.log2(40075016.686*cos/Math.max(28,h*.53))
  const scan=time>=tick,requests=[]
  if(scan){
   if(Math.abs(level-oldLevel)>.33||Math.hypot(u-oldU,v-oldV)*2**Math.min(19,level)>.65)lastMove=time
   oldU=u;oldV=v;oldLevel=level;tick=time+.09
   indices.fill(0)
   for(const [key,until] of missing)if(time>until)missing.delete(key)
  }
  for(let i=0;i<grid.length;i++){
   const z=5+2*i,n=2**z,p=u*n,q=v*n
   const x0=Math.floor(p)-1,y0=Math.floor(q)-1
   const weight=Math.abs(lat)>85?0:clamp((level-z+1.55)/.95,0,1)
   const g=grid[i]
   // Only move the lookup window when updating its matching indices.
   if(scan){
    g.x0=x0;g.y0=y0
   }
   g.set(p-g.x0,q-g.y0,n,weight)
   if(!scan||!weight)continue
   const base=i*64
   for(let j=0;j<16;j++){
    const x=x0+j%4,y=y0+(j>>2)
    if(y<0||y>=n)continue
    const key=z+'/'+y+'/'+((x%n+n)%n),entry=cached.get(key)
    if(entry){
     const at=base+j*4
     indices[at]=entry.id
     indices[at+1]=Math.round(clamp((time-entry.at)*3.5,0,1)*255)
     cached.delete(key);cached.set(key,entry)
    }else if(level-z<6&&!pending.has(key)&&!missing.has(key)){
     const d=Math.hypot(x+.5-p,y+.5-q)
     if(d<(time-lastMove<.21 ? .89 : 1.89))
      requests.push({key,cost:d+.18*Math.abs(level-z-1)})
    }
   }
   for(let j=0;j<16;j++){
    const at=base+j*4
    if(!indices[at+1])continue
    if(j%4===0||!indices[at-3])indices[at+2]|=1
    if(j%4===3||!indices[at+5])indices[at+2]|=2
    if(j<4||!indices[at-15])indices[at+2]|=4
    if(j>11||!indices[at+17])indices[at+2]|=8
   }
  }
  if(scan){
   lookup.needsUpdate=true
   requests.sort((a,b)=>a.cost-b.cost)
   for(const job of requests){if(pending.size>=6)break;load(job.key)}
  }
 }

 // Start the destination's central imagery as soon as a long dive begins.
 // Never stall the camera for a pending or missing result.
 update.prime=([lon,lat],height=0)=>{
  if(Math.abs(lat)>85)return
  const level=Math.log2(40075016.686*Math.cos(lat*D)/Math.max(28,height*.53))
  const z=clamp(2*Math.round((level-1)/2)+1,5,19)
  for(const depth of new Set([7,9,11,z-2,z,z-4].filter(i=>i<=z))){
   if(depth<5)continue
   const n=2**depth,x=mx(lon)*n,y=my(lat)*n
   const dx=x%1>.5?1:-1,dy=y%1>.5?1:-1
   const nearby=depth===z||depth===z-2?[[0,0],[dx,0],[0,dy],[dx,dy]]:[[0,0]]
   for(const [du,dv] of nearby){
    const j=Math.floor(y)+dv,i=(Math.floor(x)+du+n)%n
    const key=depth+'/'+j+'/'+i
    if(pending.size>=12)return
    if(j>=0&&j<n&&!pending.has(key)&&!cached.has(key)&&!missing.has(key))load(key)
   }
  }
 }
 return update
}
