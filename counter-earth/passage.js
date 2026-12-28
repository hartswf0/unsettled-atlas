import {D,wrap,clamp,mx,my,mercLon,ilat} from './earth.js'
import {age,position,fresh} from './traffic.js'

// A route is made of fixes only. Unwrap adjacent longitudes before measuring
// extent and separate stretches when coverage was lost for more than 6 min.
export function routeFit(reports,p){
 const path=[]
 let lastX=mx(p[0]),lastTime=null,minX=lastX,maxX=lastX,minY=my(p[1]),maxY=minY
 for(let i=reports.length-1;i>=0;i--){
  const r=reports[i],x=lastX+wrap((mx(r.p[0])-lastX)*360)/360,y=my(r.p[1])
  minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)
  path.push([x,y,lastTime!=null&&lastTime-r.at>360000]);lastX=x;lastTime=r.at
 }
 return {x:(minX+maxX)/2,y:(minY+maxY)/2,span:Math.max(maxX-minX,maxY-minY),path}
}
export function status(o){
 const elapsed=Date.now()-o.at
 return !fresh(o)?'Stale · held':position(o)===o.p?'Reported':elapsed>(o.k?90000:45000)?'Estimate held':'Estimated'
}
export function plot(canvas,signal,land){
 let point
 canvas.addEventListener("click",e=>{
  if(!point)return
  const rect=canvas.getBoundingClientRect()
  const p=point((e.clientX-rect.left)*512/rect.width,(e.clientY-rect.top)*512/rect.height)
  if(Math.abs(p[1])<=84)land(p)
 },{signal})
 const c=canvas.getContext('2d'),tiles=new Map()
 const base='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'
 function paint(o,history,p){
  if(signal.aborted)return
  const fit=routeFit(history,p)
  const z=clamp(Math.floor(Math.log2(1.32/fit.span)),1,o.k?15:10)
  const n=2**z,k=n*256,x0=256-fit.x*k,y0=256-fit.y*k
  point=(x,y)=>[mercLon((x-x0)/k),ilat((y-y0)/k)]
  c.fillStyle='#11354e';c.fillRect(0,0,512,512)
  const wanted=new Set()
  for(let x=Math.floor(-x0/256);x<=Math.floor((512-x0)/256);x++)
  for(let y=Math.floor(-y0/256);y<=Math.floor((512-y0)/256);y++){
   if(y<0||y>=n)continue
   const src=base+z+'/'+y+'/'+((x%n+n)%n)
   wanted.add(src)
   if(!tiles.has(src)){
    const im=new Image();im.referrerPolicy='no-referrer';im.src=src+'?blankTile=false';tiles.set(src,im)
   }
   const img=tiles.get(src)
   if(img.naturalWidth)c.drawImage(img,Math.round(x*256+x0),Math.round(y*256+y0),256,256)
  }
  for(const key of tiles.keys())if(!wanted.has(key))tiles.delete(key)
  c.fillStyle='#020b1880';c.fillRect(0,0,512,512)
  c.strokeStyle='#cef2ff36';c.lineWidth=1;c.beginPath()
  for(let i=1;i<8;i++){c.moveTo(i*64,0);c.lineTo(i*64,512);c.moveTo(0,i*64);c.lineTo(512,i*64)}
  c.stroke()
  const color=o.k?'#6ef5ff':'#ffcb4b'
  c.lineJoin='round';c.beginPath()
  for(const [x,y,gap] of fit.path)c[gap?'moveTo':'lineTo'](x*k+x0,y*k+y0)
  c.strokeStyle='#061125';c.lineWidth=11;c.stroke();c.strokeStyle=color;c.lineWidth=5;c.stroke()
  for(const [x,y] of fit.path){c.fillStyle=color;c.beginPath();c.arc(x*k+x0,y*k+y0,4,0,Math.PI*2);c.fill()}
  const x=mx(p[0])*k+x0,y=my(p[1])*k+y0,fix=fit.path[0]
  if(fix){
   c.beginPath();c.moveTo(x,y);c.lineTo(fix[0]*k+x0,fix[1]*k+y0)
   c.setLineDash([10,9]);c.strokeStyle='#fff';c.lineWidth=4;c.stroke();c.setLineDash([])
  }
  c.save();c.translate(x,y);c.rotate((o.course??o.heading??0)*D)
  c.fillStyle='#fff';c.strokeStyle='#091b2e';c.lineWidth=4;c.beginPath();c.moveTo(0,-20);c.lineTo(15,16);c.lineTo(0,10);c.lineTo(-15,16);c.closePath();c.fill();c.stroke();c.restore()
  const m=40075017*Math.cos(p[1]*D)/k,unit=10**Math.floor(Math.log10(m*110)),scale=[5,2,1].find(v=>v*unit<=m*110)*unit
  c.fillStyle='white';c.shadowColor='black';c.shadowBlur=5;c.font='bold 19px monospace'
  c.fillText('N ↑',17,32);c.fillText(scale>=1000?scale/1000+' km':scale+' m',17,480)
  c.fillRect(17,488,scale/m,3);c.shadowBlur=0
  const utc=t=>new Date(t).toISOString().slice(11,19)
  return history.length>1?history.length+' fixes · '+utc(history[0].at)+' – '+utc(o.at)+' UTC':'First fix · '+age(o.at)+' · Collecting track'
 }
 return paint
}
