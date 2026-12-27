import {clamp} from './earth.js'
export const editions=[
 {id:0,name:'Latest',date:'Esri World Imagery'},
 {id:10,name:'2014',date:'20 Feb 2014',capture:'28 Dec 2011 · Microsoft'},
 {id:17825,name:'2022',date:'10 Aug 2022',capture:'12 Feb 2022 · Maxar'},
 {id:12718,name:'2026',date:'17 Dec 2026',capture:'23 Oct 2025 · Nearmap'}
];
const tileURL=(id,z,x,y)=>(id?'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/'+id:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile')+'/'+z+'/'+y+'/'+x;
const key=(d,z,x,y)=>d+'/'+z+'/'+((x+2**z)%2**z)+'/'+y;
export function photos(ctx,redraw){
 const cache=new Map();let queue=[],warm=[],pending=0;
 function pump(){
  while((queue.length||warm.length)&&pending<10){
   const [d,z,x,y]=queue.shift()||warm.shift(),id=key(d,z,x,y);
   if(cache.has(id))continue;
   const img=new Image(),item={img,state:0,last:Date.now()};
   cache.set(id,item);pending++;
   const finish=state=>{if(item.state)return;clearTimeout(timer);item.state=state;pending--;pump();redraw()};
   const timer=setTimeout(()=>finish(-1),14500);
   img.onload=()=>finish(img.naturalWidth>=256?1:-1);img.onerror=()=>finish(-1);
   img.referrerPolicy='no-referrer';img.crossOrigin='anonymous';img.src=tileURL(editions[d].id,z,(x+2**z)%2**z,y);
  }
 }
 function draw(g,edition,split,request=true){
  queue=[];
  const {w,h,world,cx,cy}=g,Z=Math.log2(world/256),z=clamp(Math.floor(Z+.15),3,19);
  let total=0,loaded=0,failed=0,parents=0;
  function side(d,xMin,xMax){
   if(xMax<=xMin)return;
   const n=2**z,s=world/n,ox=w/2-cx*world,oy=h/2-cy*world;
   ctx.save();ctx.beginPath();ctx.rect(xMin,0,xMax-xMin,h);ctx.clip();
   for(let y=Math.floor(-oy/s);y<(h-oy)/s;y++)for(let x=Math.floor((xMin-ox)/s);x<(xMax-ox)/s;x++){
    if(y<0||y>=n)continue;
    const id=key(d,z,x,y),item=cache.get(id),l=ox+s*x,t=oy+s*y;
    total++;
    if(!item&&request)queue.push([d,z,x,y,Math.hypot(l+s/2-w/2,t+s/2-h/2)]);
    if(item?.state===-1)failed++;
    let ok=false;
    for(let k=0;k<=Math.min(14,z-3);k++){
     const m=2**k,parent=cache.get(key(d,z-k,Math.floor(x/m),Math.floor(y/m)));
     if(parent?.state!==1)continue;
     const q=parent.img.naturalWidth/m;
     ctx.drawImage(parent.img,((x%m+m)%m)*q,(y%m)*q,q,q,l,t,s+.75,s+.75);
     parent.last=Date.now();if(k)parents++;else loaded++;ok=true;break
    }
    if(!ok&&Z>=6){
     ctx.fillStyle='#101d27';ctx.fillRect(l,t,s+1,s+1);
     ctx.strokeStyle='#203343';ctx.lineWidth=1;ctx.strokeRect(l,t,s,s);
     ctx.fillStyle='#68869b';ctx.font='12px monospace';ctx.fillText(item?.state===-1?'No tile':'·',l+s/2,t+s/2)
    }
   }
   ctx.restore()
  }
  side(edition,0,w*split);side(0,w*split,w);
  if(cache.size>165){
   const entries=[...cache].filter(([,e])=>e.state!==0).sort((a,b)=>a[1].last-b[1].last);
   for(const [id] of entries.slice(0,cache.size-155))cache.delete(id)
  }
  queue.sort((a,b)=>a[4]-b[4]);pump();
  return {loaded,failed,total,parents,z}
 }
 // Request only tiles along the requested camera path. A coarse parent
 // under the point of interest stays visible until its children arrive.
 function prime(g,edition,split,fromZ){
  queue=[];warm=[];
  const destZ=Math.min(19,Math.floor(Math.log2(g.world/256)+.15));
  if(destZ<6)return;
  const levels=[5,8,11,14,17,19].filter(z=>z<destZ&&z>fromZ-1);
  for(const z of [...levels,destZ]){
   const n=2**z,px=(z===destZ?256*2**(Math.log2(g.world/256)-z):1400);
   const nx=g.cx*n,ny=g.cy*n;
   const row=[];
   for(let y=Math.floor(ny-.5*g.h/px);y<ny+.5*g.h/px;y++)for(let x=Math.floor(nx-.5*g.w/px);x<nx+.5*g.w/px;x++){
    if(y<0||y>=n)continue;
    if(x<nx+(split-.5)*g.w/px)row.push([edition,z,x,y,Math.hypot(nx-x-.5,ny-y-.5)]);
    if(split<1&&x+1>nx+(split-.5)*g.w/px)row.push([0,z,x,y,Math.hypot(nx-x-.5,ny-y-.5)])
   }
   row.sort((a,b)=>a[4]-b[4]);warm.push(...row)
  }
  pump()
 }
 return {draw,prime,cancel(){warm=[]},retry(){for(const [id,e] of cache)if(e.state<0)cache.delete(id);redraw()}}
}
export const usgs='https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',nws='https://api.weather.gov/stations/KPDK/observations/latest';
export const feeds={quakes:[],generated:0,station:null};
let fetching=false;
export async function refresh(callback){
 if(fetching)return;
 fetching=true;
 async function update(url,apply,field){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000);
  try{
   const r=await fetch(url,{signal:controller.signal,cache:'no-store',referrerPolicy:'no-referrer'});
   if(!r.ok)throw Error(r.status);
   apply(await r.json());feeds[field]='ok'
  }catch{feeds[field]='unavailable'}
  finally{clearTimeout(timer);callback()}
 }
 await Promise.all([update(usgs,json=>{
   feeds.quakes=json.features.filter(f=>f.geometry?.type==='Point'&&Number.isFinite(f.properties.mag)).map(f=>({p:f.geometry.coordinates,mag:f.properties.mag,place:f.properties.place,time:f.properties.time,url:f.properties.url,id:f.id}));feeds.generated=json.metadata.generated
 },'quakeStatus'),update(nws,json=>{
   const w=json.properties;feeds.station={time:Date.parse(w.timestamp),t:w.temperature?.value,sky:w.textDescription,p:json.geometry.coordinates}
 },'weatherStatus')]);
 fetching=false
}
