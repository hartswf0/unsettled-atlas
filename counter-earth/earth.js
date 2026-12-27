// Inverse orthographic ray intersections on the unit sphere. At close range
// the image and every mark converge on the same Web Mercator tile grid.
export const D=Math.PI/180,T=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),
 wrap=x=>((x+540)%360+360)%360-180,
 my=lat=>.5-Math.asinh(Math.tan(lat*D))/T,ilat=y=>Math.atan(Math.sinh((.5-y)*T))/D,
 mercLon=x=>wrap(x*360-180), mx=lon=>(lon+180)/360;
export const stop=[-84.393972,33.78151703826554];
export function geom(cam,w,h){
 const world=256*2**cam.z,lon=cam.lon,lat=cam.lat,virtual=lat*(1-clamp((cam.z-2.7)/2.6,0,1)),ca=Math.cos(virtual*D),sa=Math.sin(virtual*D);
 const r=world/T,flat=clamp((cam.z-4.25)/1.75,0,1);
 return {w,h,world,lon,lat,virtual,vy:my(virtual),ca,sa,r,flat,cy:my(lat),cx:mx(lon)}
}
export function project(p,g){
 const {w,h,world,lon,ca,sa,r,flat,cy}=g;
 const dl=wrap(p[0]-lon),a=ilat(g.vy+my(p[1])-cy)*D;
 const u=world*dl/360,v=world*(my(p[1])-cy);
 if(flat>=1)return [w/2+u,h/2+v];
 const x=Math.cos(a)*Math.sin(dl*D),d=Math.cos(a)*Math.cos(dl*D),y=ca*Math.sin(a)-sa*d,z=sa*Math.sin(a)+ca*d;
 if(z<=0)return null;
 if(flat===0)return [w/2+x*r,h/2-y*r];
 // Solve against the rays used by both renderers rather than interpolating
 // projected points, which puts the markers off their features near the poles.
 let xx=w/2+(1-flat)*x*r+flat*u,yy=h/2-(1-flat)*y*r+flat*v;
 if(Math.abs(xx-w/2)>w*1.6||Math.abs(yy-h/2)>h*1.7)return null;
 for(let i=0;i<8;i++){
  const q=unproject(xx,yy,g),a=unproject(xx+.01,yy,g),b=unproject(xx,yy+.01,g);
  if(!q||!a||!b)return null;
  const lx=wrap(a[0]-q[0]),ly=wrap(b[0]-q[0]),ax=a[1]-q[1],ay=b[1]-q[1],det=lx*ay-ly*ax;
  if(Math.abs(det)<1e-15)return null;
  const da=p[1]-q[1],dl=wrap(p[0]-q[0]);
  const dx=(dl*ay-da*ly)*.01/det,dy=(da*lx-dl*ax)*.01/det;
  xx+=dx;yy+=dy;
  if(Math.abs(dx)+Math.abs(dy)<.015)return [xx,yy]
 }
 return null
}
export function unproject(x,y,g){
 const {w,h,world,lon,cx,cy,ca,sa,r,flat}=g;
 const u=(x-w/2)/r,v=(h/2-y)/r;
 if(flat===1)return [mercLon(cx+(x-w/2)/world),ilat(cy+(y-h/2)/world)];
 if(u*u+v*v>1)return null;
 const z=Math.sqrt(Math.max(0,1-u*u-v*v));
 let p=[wrap(lon+Math.atan2(u,z*ca-v*sa)/D),Math.asin(clamp(v*ca+z*sa,-1,1))/D];
 p[1]=ilat(cy+my(p[1])-g.vy);
 if(flat>0) {
  p[0]=wrap(lon+(1-flat)*wrap(p[0]-lon)+flat*(x-w/2)*360/world);
  p[1]=p[1]*(1-flat)+flat*ilat(cy+(y-h/2)/world)
 }
 return p;
}
export function solar(date){
 const rad=D,day=(date-Date.UTC(date.getUTCFullYear(),0,1))/86400000;
 const phase=T/(new Date(Date.UTC(date.getUTCFullYear(),1,29)).getUTCDate()===29?366:365)*(day-.5);
 const co=Math.cos,si=Math.sin,g=phase;
 const e=229.18*(.000075+.001868*co(g)-.032077*si(g)-.014615*co(2*g)-.040849*si(2*g));
 const d=.006918-.399912*co(g)+.070257*si(g)-.006758*co(2*g)+.000907*si(2*g)-.002697*co(3*g)+.00148*si(3*g);
 return [wrap(180-((day%1)*1440+e)/4),d/rad]
}
export function sunlight(sun,p){
 const d=sun[1]*D,a=p[1]*D,t=wrap(p[0]-sun[0])*D;
 const east=-Math.cos(d)*Math.sin(t),north=Math.cos(a)*Math.sin(d)-Math.sin(a)*Math.cos(d)*Math.cos(t);
 const up=Math.sin(d)*Math.sin(a)+Math.cos(d)*Math.cos(a)*Math.cos(t);
 return {east,north,up,alt:Math.asin(clamp(up,-1,1))/D,az:(Math.atan2(east,north)/D+360)%360}
}
const vs='attribute vec2 p; varying vec2 uv;void main(){gl_Position=vec4(p,0.,1.);uv=p;}';
const fs=`precision highp float;
varying vec2 uv;
uniform vec2 wh,camera,sun;
uniform float r,blend,world,cy,vy,showSun;
uniform sampler2D earth;
const float pi=3.141592653589793;
void main(){
 vec2 p=uv*wh*0.5/r;
 float d=dot(p,p);
 if(d>1.){
  float h=exp(-(sqrt(d)-1.)*27.);
  gl_FragColor=vec4(.18,.50,.92,.47*h); return;
 }
 float z=sqrt(1.-d);
 float lat=asin(clamp(p.y*cos(camera.y)+z*sin(camera.y),-1.,1.));
 lat=2.*atan(exp(log(tan(.785398163+lat*.5))+(vy-cy)*2.*pi))-pi*.5;
 float lon=atan(p.x,z*cos(camera.y)-p.y*sin(camera.y));
 float m=(.5-cy+uv.y*wh.y*.5/world)*2.*pi;
 lat=mix(lat,2.*atan(exp(m))-pi*.5,blend);
 lon=mix(lon,uv.x*wh.x*pi/world,blend)+camera.x;
 vec3 tex=texture2D(earth,vec2(fract(.5+lon/(2.*pi)),.5-lat/pi)).rgb;
 float day=sin(lat)*sin(sun.y)+cos(lat)*cos(sun.y)*cos(lon-sun.x);
 float light=mix(.76+.33*z+.14*p.y-.15*p.x,.24+.92*smoothstep(-.12,.18,day),showSun);
 vec3 col=pow(tex,vec3(.84))*light+vec3(.012,.045,.055);
 col+=vec3(.14,.36,.56)*pow(1.-z,2.)+vec3(.36,.59,.71)*pow(1.-z,9.);
 col+=vec3(.78,.31,.07)*showSun*exp(-abs(day)*36.);
 gl_FragColor=vec4(col,1.);
}`;
function gpu(el,img){
 const gl=el.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
 if(!gl)throw Error('canvas');
 const prog=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(prog,shader)
 }
 gl.linkProgram(prog);gl.useProgram(prog);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const location=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
 const at=name=>gl.getUniformLocation(prog,name);
 return (g,sun,show)=>{
  gl.viewport(0,0,el.width,el.height);
  gl.uniform2f(at('wh'),g.w,g.h);gl.uniform2f(at('camera'),g.lon*D,g.virtual*D);gl.uniform2f(at('sun'),sun[0]*D,sun[1]*D);
  for(let [n,val] of Object.entries({r:g.r,blend:g.flat,world:g.world,cy:g.cy,vy:g.vy,showSun:+show}))gl.uniform1f(at(n),val);
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
function cpu(el,img){
 const tmp=document.createElement('canvas');tmp.width=2048;tmp.height=1024;
 const ctx=tmp.getContext('2d');ctx.drawImage(img,0,0,2048,1024);
 const src=ctx.getImageData(0,0,2048,1024).data,out=el.getContext('2d');
 return (g,sun,show,fast)=>{
  const scale=Math.min(1.6,(fast?350:1070)/Math.max(g.w,g.h));
  const w=Math.ceil(g.w*scale),h=Math.ceil(g.h*scale);tmp.width=w;tmp.height=h;
  const im=ctx.createImageData(w,h),dst=im.data;
  const {ca,sa,r,lon,flat,world,cy}=g;
  for(let y=0,i=0;y<h;y++){
   const v=(g.h/2-y/scale)/r,fl=ilat(cy-v*r/world);
   for(let x=0;x<w;x++,i+=4){
    const u=(x/scale-g.w/2)/r,d=u*u+v*v;if(d>1)continue;
    const z=Math.sqrt(1-d),lat=(1-flat)*ilat(cy+my(Math.asin(v*ca+z*sa)/D)-g.vy)+flat*fl;
    const l=lon+(1-flat)*Math.atan2(u,z*ca-v*sa)/D+flat*u*r*360/world;
    const j=4*((Math.floor((l+180)*2048/360)&2047)+2048*clamp(Math.floor((90-lat)*1024/180),0,1023));
    let b=1+.34*z+.14*v-.15*u;
    if(show)b=.32+1.04*clamp((Math.sin(lat*D)*Math.sin(sun[1]*D)+Math.cos(lat*D)*Math.cos(sun[1]*D)*Math.cos((l-sun[0])*D)+.12)/.30,0,1);
    const edge=(1-z)**3;
    dst[i]=src[j]*b+4+75*edge;dst[i+1]=src[j+1]*b+16+142*edge;dst[i+2]=src[j+2]*b+22+208*edge;dst[i+3]=255
   }
  }
  ctx.putImageData(im,0,0);out.clearRect(0,0,el.width,el.height);out.drawImage(tmp,0,0,el.width,el.height)
 }
}
export async function renderer(el,refresh){
 const img=new Image();img.src=new URL('blue-marble.webp',import.meta.url);await img.decode();
 const backup=()=>{const c=el.cloneNode();el.replaceWith(c);el=c;return cpu(el,img)};
 let render;try{render=gpu(el,img);el.addEventListener('webglcontextlost',()=>{render=backup();refresh()})}catch{render=backup()}
 return (...a)=>render(...a)
}
