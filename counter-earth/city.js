import {model} from './models.js'
// Preserve the same Web Mercator anchor across both renderers.
// Atlas uses a 256 px tile, MapLibre has a 512 px zoom convention.
import {clamp,wrap,D} from './earth.js'
import {colors,paths} from './traffic.js'
const cdn='https://cdn.jsdelivr.net/npm/maplibre-gl@5.12.0/dist/maplibre-gl'
let lib
export function prepare(){
 if(!lib)lib=new Promise((resolve,reject)=>{
  const css=document.createElement('link'),js=document.createElement('script')
  css.rel='stylesheet';css.href=cdn+'.css';js.src=cdn+'.js'
  js.onload=()=>resolve(window.maplibregl);js.onerror=()=>{lib=null;reject(Error('Map library unavailable'))}
  document.head.append(css,js)
 })
 return lib
}
const style={
 version:8,
 sky:{'sky-color':'#73adcf','horizon-color':'#ffe6cb','fog-color':'#c1d6de','fog-ground-blend':.6,'horizon-fog-blend':.8,'sky-horizon-blend':.65},
 light:{anchor:'map',position:[1.25,210,42],intensity:.62,color:'#ffefd7'},
 sources:{
  imagery:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19},
  city:{type:'vector',url:'https://tiles.openfreemap.org/planet'},
  elevation:{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:12}
 },

 layers:[
  {id:'sea',type:'background',paint:{'background-color':'#19415b'}},
  {id:'ortho',type:'raster',source:'imagery',paint:{'raster-saturation':-.15,'raster-brightness-max':.86,'raster-fade-duration':190}},
  {id:'streets',type:'line',source:'city','source-layer':'transportation',minzoom:13,
   filter:['in','class','motorway','trunk','primary','secondary','tertiary','minor','service','path'],
   paint:{'line-color':['match',['get','class'],['motorway','trunk','primary'],'#ffcc70','#ffefcb'],'line-width':['interpolate',['linear'],['zoom'],13,.5,18,3],'line-opacity':.48}},
  {id:'blocks',type:'fill-extrusion',source:'city','source-layer':'building',minzoom:13,
   filter:['!=',['get','hide_3d'],true],
   paint:{'fill-extrusion-color':['interpolate',['linear'],['coalesce',['get','render_height'],8],0,'#efe7d2',25,'#edcb9e',70,'#b6d4e3',190,'#79b4cd'],
    'fill-extrusion-height':['coalesce',['get','render_height'],8],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],
    'fill-extrusion-opacity':.96,'fill-extrusion-vertical-gradient':true}}
 ]
}
export function makeCity(gl,root,cam,target,redraw,release,problem,short){
 const map=new gl.Map({container:root,style,center:[cam.lon,cam.lat],zoom:clamp(cam.z-1,10,19),
  minZoom:8,maxZoom:20,maxPitch:78,attributionControl:false,pixelRatio:Math.min(1.65,devicePixelRatio),maxTileCacheSize:100,renderWorldCopies:true,
  dragRotate:true,touchPitch:true,canvasContextAttributes:{antialias:false}})
 const marker=document.createElement('div')
 marker.className='pin3'
 if(target){
  marker.style.color=colors[target.k]
  marker.innerHTML='<svg viewBox="-16 -16 32 32"><path fill="currentColor" fill-rule="evenodd" d="'+paths[target.k]+'"/></svg>'
 }else marker.innerHTML='<b></b>'
 const glyph=target&&target.k!==2?model(target):null
 let heading=target?.course??target?.heading??0
 if(glyph){
  marker.className='model3';marker.replaceChildren(glyph.el)
  const orient=()=>glyph.draw(heading-map.getBearing(),map.getPitch())
  map.on('move',orient);orient()
 }
 const pin=new gl.Marker({element:marker,rotationAlignment:'viewport',pitchAlignment:'viewport'}).setLngLat(target?.p||[cam.lon,cam.lat]).addTo(map)
 let entering=true,held=null,t0=0,disposed=false,lastError=0
 function moved(){
  const p=map.getCenter()
  cam.lon=wrap(p.lng);cam.lat=p.lat;cam.z=map.getZoom()+1
  redraw()
 }
 map.on('move',moved)
 map.on('error',e=>{
  if(Date.now()-lastError>15000){lastError=Date.now();problem('Some 3D tiles are unavailable')}
  console.warn(e.error?.message)
 })
 map.on('dragstart',release)
 // Load relief only for regional flight tracks. Close street views use
 // local level ground to avoid terrain occluding the camera on tile arrival.
 let raised=false,cut='',cutAt=0
 function ground(){
  if(disposed||!map.getLayer('blocks'))return
  const zoom=map.getZoom(),now=performance.now()
  if(raised&&zoom>15){raised=false;map.setTerrain(null)}
  if(zoom<=17.5){
   if(cut){cut='';map.setFilter('blocks',['!=',['get','hide_3d'],true])}
   return
  }
  if(now-cutAt<140)return
  // Exclude structures around the camera eye. The selected point stays
  // fixed while the camera approaches from behind it.
  const a=map.getBearing()*D,p=map.getCenter(),cos=Math.cos(p.lat*D)
  const d=1.5*root.clientHeight*Math.sin(map.getPitch()*D)*cos*360/(512*2**zoom)
  const eye=[p.lng-Math.sin(a)*d/cos,p.lat-Math.cos(a)*d]
  const key=eye.map(v=>v.toFixed(5)).join()
  if(cut===key)return
  cutAt=now;cut=key
  map.setFilter('blocks',['all',['!=',['get','hide_3d'],true],['>',['distance',{type:'Point',coordinates:eye}],Math.max(14,d*111320*.47)]])
 }
 // On open water even a valid aerial tile can be solid blue.
 // Anchor a metric chart on the last reported fix so movement is readable.
 let lastFix=null
 function chart(ob){
  if(!map.getSource('range')||lastFix===ob.at)return
  lastFix=ob.at
  const origin=ob.p,features=[]
  const point=(x,y)=>[origin[0]+x/(111320*Math.cos(origin[1]*D)),origin[1]+y/111320]
  const line=(points,color,opacity,width)=>features.push({type:'Feature',properties:{color,opacity,width},geometry:{type:'LineString',coordinates:points}})
  const step=ob.k===1?100:1000
  for(let i=-18;i<=18;i++)for(const d of [0,1]){
   line([-18*step,18*step].map(v=>d?point(v,i*step):point(i*step,v)),'#96e3fc',(i%5?.18:.36)*(ob.k===1?1:.58),.75)
  }
  for(const r of (ob.k===1?[100,250,500,1000]:[]))line(Array.from({length:121},(_,i)=>point(r*Math.cos(i*Math.PI/60),r*Math.sin(i*Math.PI/60))),'#92e4ec',.58,1)
  if(ob.course!=null&&ob.ms>.15){
   const seconds=ob.k?90:45
   const a=ob.course*D
   line([origin,point(Math.sin(a)*ob.ms*seconds,Math.cos(a)*ob.ms*seconds)],'#ffdf8c',.75,2)
  }
  map.getSource('range').setData({type:'FeatureCollection',features})
 }
 map.on('load',()=>{
  if(target&&target.k!==2){
   map.addSource('range',{type:'geojson',data:{type:'FeatureCollection',features:[]}})
   map.addLayer({id:'rings',type:'line',source:'range',paint:{'line-color':['get','color'],'line-opacity':['get','opacity'],'line-width':['get','width']}})
   chart(target)
  }
  if(target?.k===0&&map.getZoom()<14.7){raised=true;map.setTerrain({source:'elevation',exaggeration:1})}
  ground();redraw()
 })
 map.on('move',ground)
 map.on('moveend',()=>{cutAt=0;ground()})
 const duration=short?0:1250
 map.once('moveend',()=>{entering=false})
 map.easeTo({pitch:62,bearing:(target?.course??target?.heading??0)-27,zoom:target?.k===0?13.1:target?.k===1?15.3:Math.max(16.4,map.getZoom()),duration})
 function steer(t){
  if(!held||disposed)return
  const dt=Math.min(.08,(t-t0)/1000);t0=t
  if(held==='walk')map.panBy([0,-dt*145],{duration:0})
  else map.setBearing(map.getBearing()+(held==='left'?-1:1)*dt*52)
  requestAnimationFrame(steer)
 }
 function stop(){held=null}
 const pad=document.getElementById('drive')
 for(const b of pad.querySelectorAll('[data-move]')){
  b.onpointerdown=e=>{
   if(held)return
   b.setPointerCapture(e.pointerId);map.stop();held=b.dataset.move
   if(held==='walk')release()
   t0=performance.now()-75;steer(t0+75)
  }
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=stop
  b.onclick=e=>{if(e.detail===0){if(b.dataset.move==='walk'){release();map.panBy([0,-85])}else map.rotateTo(map.getBearing()+(b.dataset.move==='left'?-30:30))}}
 }
 window.addEventListener('blur',stop)
 document.getElementById('low').onclick=()=>{
  release();const low=map.getZoom()>18
  map.easeTo({zoom:low?16:19.1,pitch:low?57:71,duration:short?0:1100})
 }
 return {
  zoom(delta){map.zoomTo(map.getZoom()+delta,{duration:short?0:320})},
  resize(){map.resize()},
  aim(p,bearing,lock,ob){
   if(ob.k!==2&&ob.at!==lastFix)chart(ob)
   pin.setLngLat(p);heading=bearing??0;glyph?.draw(heading-map.getBearing(),map.getPitch())
   if(lock&&!entering&&!map.isZooming()&&!map.isRotating()&&!held&&map.getCenter().distanceTo({lng:p[0],lat:p[1]})>.15)map.setCenter(p)
  },
  destroy(){disposed=true;stop();window.removeEventListener('blur',stop);pin.remove();map.remove()}
 }
}
