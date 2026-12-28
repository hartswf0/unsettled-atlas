// Moving, locally metric Mercator origin. X east, -Z north, Y up in metres.
// Vehicle and landscape get separate depth ranges to keep the instruments
// crisp while seeing tens of kilometres out the windshield.
import {mx,my,D,wrap,clamp} from './earth.js'
const sat='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'
const planet='https://tiles.openfreemap.org/planet'
export function tilePosition(p,z,x,y){
 const n=2**z, size=40075016.686*Math.cos(p[1]*D)/n
 return [wrap(x/n*360-180-p[0])/360*n*size,(y-my(p[1])*n)*size,size]
}
async function coastTools(signal){
 const [info,{VectorTile},{default:Pbf}]=await Promise.all([
  fetch(planet,{signal}).then(r=>r.json()),
  import('https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.4/+esm'),
  import('https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm')
 ])
 const url=info.tiles[0]
 if(new URL(url).origin!=='https://tiles.openfreemap.org')throw Error('Map provider unavailable')
 return async (x,y,z)=>{
  const r=await fetch(url.replace('{x}',x).replace('{y}',y).replace('{z}',z),{signal})
  if(!r.ok)throw Error('Coast unavailable')
  const tile=new VectorTile(new Pbf(await r.arrayBuffer()))
  const draw=document.createElement('canvas'),ctx=draw.getContext('2d')
  draw.width=draw.height=512
  ctx.fillStyle='#fff';ctx.fillRect(0,0,512,512)
  ctx.fillStyle='#000'
  const water=tile.layers.water
  for(let i=0;i<(water?.length||0);i++){
   const f=water.feature(i),s=512/f.extent
   if(f.type!==3)continue
   ctx.beginPath()
   for(const ring of f.loadGeometry()){
    for(const pt of ring)ctx.lineTo(pt.x*s,pt.y*s)
    ctx.closePath()
   }
   ctx.fill('evenodd')
  }
  return draw
 }
}
const skyVert=`varying vec3 skyDir;
void main(){skyDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const skyFrag=`varying vec3 skyDir;
uniform vec3 sun;
uniform float flying;
void main(){
 vec3 d=normalize(skyDir);
 float a=max(.0,d.y+.018);
 float l=max(0.,dot(d,sun));
 vec3 horizon=mix(vec3(.78,.88,.93),vec3(1.,.79,.57),pow(l,6.));
 vec3 blue=mix(vec3(.115,.45,.78),vec3(.024,.155,.42),flying);
 vec3 color=mix(horizon,blue,1.-exp(-a*4.5));
 color+=vec3(1.,.77,.51)*(.34*pow(l,21.)+.85*pow(l,580.)+1.8*smoothstep(.99984,.9999,l));
 color=mix(color,vec3(.71,.82,.87),smoothstep(.0,.1,-d.y));
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`
const landVert=`
varying vec2 sampleUV;
varying vec3 wp;
uniform sampler2D coast;
uniform float air;
void main(){
 sampleUV=uv;
 wp=(modelMatrix*vec4(position,1.)).xyz;
 if(air>0.5) wp.y-=dot(wp.xz,wp.xz)/12742000.;
 else wp.y+=texture2D(coast,uv).r*9.-.45;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const landFrag=`
uniform sampler2D photo,coast;
uniform float air,hasPhoto,reach;
varying vec2 sampleUV;
varying vec3 wp;
void main(){
 float dist=length(wp.xz);
 if(air<.5&&texture2D(coast,sampleUV).r<.5)discard;
 vec3 col=mix(vec3(.096,.185,.118),texture2D(photo,sampleUV).rgb*1.35,hasPhoto);
 float haze=pow(smoothstep(.22,1.,dist/reach),1.8);
 col=mix(col,vec3(.71,.82,.87),haze*.975+.025);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`
const oceanFrag=`
uniform vec3 sun;
uniform float seconds,speed,shipLength,beam,bearing;
uniform vec2 scroll;
varying vec3 wp;
float hash(vec2 p){
 vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
}
float grain(vec2 p){
 vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
void main(){
 vec2 p=wp.xz+scroll;
 vec3 v=normalize(cameraPosition-wp);
 float t=seconds;
 float farD=length(cameraPosition-wp);
 float a=grain(p*.48+vec2(t*.48,t*.22));
 float b=grain(p*.118-vec2(t*.13,t*.18));
 float c=grain(p*vec2(1.35,2.9)+vec2(.0,t*.7));
 float rough=1.-smoothstep(42.,330.,farD);
 vec3 n=normalize(vec3((a-.5)*.22+(b-.5)*.29,1.,(b-.5)*.23+(c-.5)*.32*rough+.058*sin(.64*p.y+.18*p.x-t)));
 float f=pow(1.-max(0.,dot(n,v)),3.);
 float shine=pow(max(0.,dot(reflect(-v,n),sun)),165.);
 vec3 water=mix(vec3(.008,.085,.136),vec3(.045,.32,.395),a*.33+b*.5);
 water=mix(water,vec3(.39,.67,.77),f*.69)+vec3(1.,.89,.62)*shine*1.9;
 vec2 local=mat2(cos(bearing),-sin(bearing),sin(bearing),cos(bearing))*wp.xz;
 float u=abs(local.x),stern=local.y-shipLength*.44,bow=local.y+shipLength*.48;
 float wave=abs(u-(beam*.18+bow*.23+b*2.));
 float foam=(1.-smoothstep(.1,1.4+max(0.,bow)*.055,wave))*smoothstep(-2.,6.,bow)*(1.-smoothstep(25.,shipLength*3.5,bow));
 foam+=smoothstep(-4.,1.,stern)*(1.-smoothstep(.0,beam*.7+max(stern,0.)*.18,u))*(1.-smoothstep(12.,shipLength*4.,stern));
 foam+=smoothstep(-1.,7.,bow)*(1.-smoothstep(-4.,5.,stern))*(1.-smoothstep(.1,2.,abs(u-beam*.5)));
 float footprint=max(u-beam*.46,abs(local.y)-shipLength*.49);
 water*=.49+.51*smoothstep(.0,beam*.5,footprint);
 water=mix(water,vec3(.87,.97,.98),clamp(foam*(a+c*.7)*min(1.,speed*.135),0.,1.));
 water=mix(water,vec3(.72,.84,.89),smoothstep(250.,4850.,farD));
 gl_FragColor=vec4(water,1.);
 #include <colorspace_fragment>
}`
export function horizon(T,scene,air,model,signal){
 const sun=new T.Vector3(-.47,.38,-.796).normalize()
 const sky=new T.Mesh(new T.SphereGeometry(1,32,18),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,vertexShader:skyVert,fragmentShader:skyFrag,
  uniforms:{sun:{value:sun},flying:{value:air?1:0}}
 }))
 sky.renderOrder=-10;scene.add(sky)
 const seaUniforms={sun:{value:sun},seconds:{value:0},bearing:{value:0},scroll:{value:new T.Vector2()},speed:{value:0},shipLength:{value:model.length||1},beam:{value:model.beam||1}}
 let ocean
 if(!air){
  ocean=new T.Mesh(new T.PlaneGeometry(17000,17000).rotateX(-Math.PI/2),new T.ShaderMaterial({
   uniforms:seaUniforms,vertexShader:'varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',fragmentShader:oceanFrag
  }))
  scene.add(ocean)
 }
 const coast=air?null:coastTools(signal).catch(()=>null)
 const cache=new Map(),loader=new T.TextureLoader(),blank=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
 blank.needsUpdate=true
 const geometry=new T.PlaneGeometry(1,1,air?16:80,air?16:80).rotateX(-Math.PI/2).translate(.5,0,.5)
 function retire(tile){
  tile.dead=true;scene.remove(tile.mesh)
  for(const u of [tile.uniforms.photo,tile.uniforms.coast])if(u.value!==blank)u.value.dispose()
  tile.mesh.material.dispose()
 }
 signal.addEventListener('abort',()=>{cache.forEach(retire);blank.dispose();geometry.dispose()},{once:true})
 function spawn(key,x,y,z){
  const uniforms={air:{value:+air},photo:{value:blank},hasPhoto:{value:0},coast:{value:blank},reach:{value:1}}
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader:landVert,fragmentShader:landFrag,side:T.DoubleSide}))
  mesh.visible=false;scene.add(mesh)
  const tile={mesh,x,y,z,uniforms}
  cache.set(key,tile)
  const photo=()=>loader.load(sat+z+'/'+y+'/'+x+'?blankTile=false',tex=>{
   if(tile.dead)return tex.dispose()
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
   uniforms.photo.value=tex;uniforms.hasPhoto.value=1;mesh.visible=true
  },undefined,()=>{tile.missing=true})
  if(air)photo()
  else coast.then(async draw=>{
   if(!draw||tile.dead){tile.missing=true;return}
   const img=await draw(x,y,z)
   if(tile.dead)return
   uniforms.coast.value=new T.CanvasTexture(img);mesh.visible=true
   // Skip ocean imagery when the whole tile is water.
   const data=img.getContext('2d').getImageData(0,0,512,512).data
   for(let i=0;i<data.length;i+=16)if(data[i]){photo();break}
  }).catch(()=>{tile.missing=true})
  return tile
 }
 let prev=null,zoom
 function frame(p,alt,bearing,speed,time,camera){
  const metres=40075017*Math.cos(p[1]*D)
  const z=clamp(Math.round(Math.log2(metres/(air?Math.max(5200,alt*2.55):3300))),6,14)
  if(zoom==null||Math.abs(Math.log2(metres/Math.max(5200,alt*2.55))-zoom)>.88)zoom=z
  const n=2**zoom,u=mx(p[0])*n,v=my(p[1])*n,size=metres/n,reach=air?size*1.94:4800
  const keep=new Set()
  for(let a=0;a<(air?25:9);a++){
   const k=air?5:3,dx=a%k-(k>>1),dy=Math.floor(a/k)-(k>>1)
   const x=(Math.floor(u)+dx+n)%n,y=Math.floor(v)+dy,key=zoom+'/'+x+'/'+y
   if(y<0||y>=n)continue
   keep.add(key)
   const tile=cache.get(key)||spawn(key,x,y,zoom)
   const [px,pz]=tilePosition(p,zoom,x,y)
   tile.mesh.position.set(px,0,pz);tile.mesh.scale.set(size,1,size)
   tile.uniforms.reach.value=reach
  }
  for(const [key,tile] of cache)if(!keep.has(key)){retire(tile);cache.delete(key)}
  sky.position.copy(camera.position);sky.scale.setScalar(camera.far*.79)
  if(!air){
   if(prev){
    const s=seaUniforms.scroll.value
    s.x+=wrap(p[0]-prev[0])*metres/360;s.y+=(my(p[1])-my(prev[1]))*metres
   }
   seaUniforms.seconds.value=time;seaUniforms.speed.value=speed;seaUniforms.bearing.value=bearing
  }
  prev=p
  const here=cache.get(zoom+'/'+Math.floor(u)+'/'+Math.floor(v))
  return here?.mesh.visible?'':here?.missing?'Tiles offline':'Loading tiles'
 }
 return frame
}
