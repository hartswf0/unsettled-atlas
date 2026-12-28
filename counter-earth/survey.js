// Geographic label layers on the same camera used by the moving vehicles.
import {gap} from './course.js'
import {clamp,wrap,D} from './earth.js'
import {detail} from './detail.js'
export const coordText=p=>p[1].toFixed(4)+'°, '+p[0].toFixed(4)+'°'
export const scaleName=r=>r>4000000?'WORLD':r>440000?'REGION':r>110000?'DISTRICT':r>9000?'CITY':r>1700?'NEIGHBORHOOD':'STREET'
export function placeLabel(o,rows){
 if(!rows.some(r=>r!==o&&r.name===o.name&&r.region===o.region))return o.name
 return o.name+' · '+o.p[1].toFixed(3)+'°, '+o.p[0].toFixed(3)+'°'
}
export function coordinate(q){
 const pair=q.trim().split(/[,\s]+/).map(Number)
 if(pair.length!==2||!pair.every(Number.isFinite)||Math.abs(pair[0])>=84||Math.abs(pair[1])>180||!/^[-+\d.].*\d$/.test(q.trim()))return
 return {p:pair.reverse(),kind:'point',name:coordText(pair),range:4800}
}
export function nearby(rows,p,r,limit=80){
 const lat=r/110000,lon=lat/Math.max(.09,Math.cos(p[1]*D))
 return rows.filter(o=>Math.abs(o.p[1]-p[1])<lat&&Math.abs(wrap(o.p[0]-p[0]))<lon)
  .map(o=>({...o,d:gap(o.p,p)})).filter(o=>o.d<=r).sort((a,b)=>a.d-b.d).slice(0,limit)
}
const empty={points:[],lines:[],buildings:[]}
export function survey(ctx){
 let anchor,job,timer,texture=empty,request,last='',tags=[],busy=false,problem=false,atlas
 let layout=null
 function prepare(p,r){
  clearTimeout(timer)
  job?.abort()
  request={p,r}
  busy=true;problem=false
  timer=setTimeout(async()=>{
   const token=job=new AbortController()
   try{
    const data=await detail(p,r,token.signal)
    if(token.signal.aborted)return
    texture=data;anchor={p,r};layout=null;problem=!!data.partial
   }catch{if(!token.signal.aborted)problem=true}
   finally{if(token===job)busy=false}
  },320)
 }
 function changed(a,p,r,m=.2){return !a||Math.abs(Math.log(a.r/r))>.29||gap(a.p,p)>m*r}
 function update(p,r,aspect){
  if(r<=120000){
   if(changed(request,p,r))prepare(p.slice(),r)
  }else if(request){
   clearTimeout(timer);job?.abort();request=null;busy=false;problem=false
  }
  if(!atlas)return
  const cell=clamp(r/900000,.002,15)
  const key=[Math.round(p[0]/cell),Math.round(p[1]/cell),Math.round(Math.log(r)*12),aspect].join(',')
  if(key===last)return
  last=key
  const bound=r*.88*Math.max(1,aspect)
  const lat=bound/100000,lon=lat/Math.max(.06,Math.cos(D*(Math.abs(p[1])+lat)))
  const include=o=>Math.abs(o.p[1]-p[1])<lat&&Math.abs(wrap(o.p[0]-p[0]))<lon
  tags=atlas.places.filter(o=>o.kind==='country'?r>470000&&include(o):
   r<6400000&&include(o)&&(r<360000||o.capital||o.pop>(r>2000000?450000:65000)))
   .sort((a,b)=>(b.kind==='country')-(a.kind==='country')||Number(b.capital===true)-Number(a.capital===true)||b.pop-a.pop)
   .slice(0,240)
 }
 function data(p,r){return r<=120000&&anchor&&gap(anchor.p,p)<.55*r&&Math.abs(Math.log(r/anchor.r))<.94?texture:empty}
 function trace(items,project){
  ctx.beginPath()
  for(const item of items){
   let pen=false
   for(const p of item.path){
    const xy=project(p)
    if(!xy){pen=false;continue}
    if(pen)ctx.lineTo(...xy);else ctx.moveTo(...xy)
    pen=true
   }
  }
 }
 function draw(p,r,w,h,selected,project,hits,visit){
  const info=data(p,r)
  if(layout&&layout.data===info&&layout.r===r&&layout.w===w&&layout.h===h&&layout.p[0]===p[0]&&layout.p[1]===p[1]&&layout.tags===tags&&layout.selected===selected){
   ctx.drawImage(layout.canvas,0,0,w,h);hits.push(...layout.hits);return
  }
  const dest=ctx
  const canvas=layout?.canvas||document.createElement('canvas')
  const dpr=Math.min(devicePixelRatio,2)
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h)
  const firstHit=hits.length,boxes=hits.map(t=>[t.x-13,t.y-14,t.x+13,t.y+14])
  if(info.buildings?.length&&r<1800){
   trace(info.buildings,project)
   ctx.fillStyle='#ffe8c316';ctx.fill('evenodd');ctx.lineWidth=1;ctx.strokeStyle='#ffefc795';ctx.stroke()
  }
  ctx.lineJoin='round';ctx.lineCap='round'
  for(const [kind,color,size] of [['water','#66d6ff',1.7],['street','#fff4cd',1.2],['rail','#a3c3cb',1.3],['road','#ffbf74',2.3]]){
   const arr=info.lines.filter(o=>o.kind===kind)
   if(!arr.length)continue
   trace(arr,project)
   ctx.globalAlpha=.60;ctx.strokeStyle='#06101b';ctx.lineWidth=size+1.5;ctx.stroke()
   ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke();ctx.globalAlpha=1
  }
  const used=new Set()
  function name(o,focus=false){
   const xy=project(o.p)
   if(!xy||used.has(o.name)||!o.name)return
   const [x,y]=xy
   if(x<7||x>w-7||y<137||y>h-120)return
   const country=o.kind==='country',street=o.kind==='street'
   const text=country?o.name.toUpperCase():o.name
   const color=focus?'#ffbd79':country?'#fff1cb':({water:'#94eaff',park:'#b6f5a0',landmark:'#ffdb93',poi:'#97f6e1',transit:'#95ccff'})[o.kind]||'#fff'
   const size=focus?15:country?14:street?11:12
   ctx.font='bold '+size+'px Arial'
   const b=Math.min(w*.31,ctx.measureText(text).width/2)+7
   const cx=clamp(x,b+5,w-b-5),cy=y-16
   if(cx+b>w-68&&cy<244)return
   if(!focus&&boxes.some(([l,t,r,bottom])=>l<cx+b+4&&r>cx-b-4&&bottom>cy-14&&t<cy+17))return
   boxes.push([cx-b,cy-13,cx+b,cy+20]);used.add(o.name)
   ctx.fillStyle=focus?'#041323ed':'#001122a6'
   ctx.beginPath();ctx.roundRect(cx-b,cy-11,2*b,22,6);ctx.fill()
   ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(text,cx,cy+4,b*2-10)
   ctx.beginPath();ctx.arc(x,y,focus?5:2.8,0,Math.PI*2);ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#001327';ctx.stroke()
   hits.push({x:cx,y:cy+3,b:Math.max(b,16),act:()=>visit(o,Math.max(85,Math.min(o.range||1500,r*.25)),focus)})
  }
  if(selected)name(selected,true)
  const featured=info.points.filter(o=>o.kind==='place'||o.kind==='transit'||o.kind==='landmark')
  const queue=[...tags.slice(0,10),...featured,...info.points,...tags.slice(10)]
  for(const o of queue){
   if(used.size>Math.min(52,Math.ceil(w*h/15500)))break
   name(o)
  }
  layout={p:p.slice(),w,h,r,selected,tags,canvas,data:info,hits:hits.slice(firstHit)}
  ctx=dest;ctx.drawImage(canvas,0,0,w,h)
 }
 return {update,draw,data,set index(a){atlas=a;last=''},get busy(){return busy},get problem(){return problem}}
}
