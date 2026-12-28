// Observation times always come from the provider. No simulated fallback dots.
import {lenses} from './lenses.js?v=coast2'
import {jobs as vesselJobs,watchPort} from './vessels-live.js'
import {D,wrap,clamp} from './earth.js'
const commercial=/^(AAL|DAL|FFT|SWA|UAL|JBU|EIN|BAW|DLH|FIN|UAE|AFR|QFA|ACA|ANA|ASA|SAS|EZY|RYR|KLM|THY|JAL|SIA|QTR|ETD|CPA|CAL|CES|CCA|CSN|KAL|AAR|TAP|IBE|VLG|WZZ|EZU|NKS|WJA|SKW|RPA|ENY|EDV|JIA|PDT|JZA|HAL|VOZ|JST|ANZ|AXM|MAS|THA|AIC|IGO|ETH|SAA|KQA|RAM|MSR|SVA|AVA|CMP|TAM|LAN|GLO|AZU|AMX|VOI|VIV|SWR|AUA|LOT|BEL|ICE|VIR|NOS|EVA|VJC|HVN|AEE|TVF|KAC|FDB|UAX|SXS|PGT|FDX|UPS)[0-9]/
export const names=['Planes','Ships','Cameras'],colors=['#ffdb69','#74ddff','#ff9dcc']
export const paths=[
 'M0 -13 Q2 -13 2 -5 L12 2 12 4 2 1 1.6 8 5 10 5 12 0 11 -5 12 -5 10 -1.6 8 -2 1 -12 4 -12 2 -2 -5 Q-2 -13 0 -13',
 'M0 -13 L7 -5 7 10 -7 10 -7 -5 Z M-4 3V7H4V3Z',
 'M-12 -7H-6L-4 -10H4L6 -7H12V9H-12Z M5 1A5 5 0 1 0 -5 1A5 5 0 1 0 5 1'
]
const valid=p=>p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=84
const course=n=>Number.isFinite(n)&&n>=0&&n<360?n:null
export function fresh(o,now=Date.now()){return o.k===2||Number.isFinite(o.at)&&now-o.at<(o.k?300000:120000)&&o.at<=now+30000}
export function aircraft(j,now=Date.now()){
 const rows=[]
 for(const r of j.states){
  const name=r[1]?.trim(),p=[r[5],r[6]]
  if(!commercial.test(name)||r[8]||!valid(p)||!/^\w{6}$/.test(r[0]))continue
  const o={k:0,id:'air-'+r[0]+'-'+name,code:r[0],name,p,at:r[3]*1000,alt:r[7]??r[13],ms:r[9],course:course(r[10]),type:r[18],from:r[19],to:r[20]}
  if(fresh(o,now))rows.push(o)
 }
 return rows
}
// Anonymous, quota-limited AvioADSB fallback. Retain the actual observation
// time, and never let an old response refresh a target by arrival time.
export function avio(j,now=Date.now()){
 const rows=[]
 for(const a of j.ac){
  const name=a.flight?.trim(),p=[a.lon,a.lat]
  if(!commercial.test(name)||!valid(p)||!Number.isFinite(a.seen_pos)||a.seen_pos<0||
     !/^[a-f0-9]{6}$/i.test(a.hex)||a.alt_baro==='ground')continue
  const alt=a.alt_baro??a.alt_geom
  if(!Number.isFinite(alt)||alt<1)continue
  const o={k:0,id:'air-'+a.hex+'-'+name,code:a.hex,name,p,at:j.now-a.seen_pos*1000,
   alt:alt*.3048,ms:Number.isFinite(a.gs)?a.gs*.514444:null,course:course(a.track),
   type:a.t,provider:'AvioADSB'}
  if(fresh(o,now))rows.push(o)
 }
 return rows
}
export function vessels(j,meta,now=Date.now()){
 const byId=new Map(meta.filter(v=>v.shipType>=60&&v.shipType<80).map(v=>[v.mmsi,v]))
 return j.features.flatMap(f=>{
  const a=f.properties,v=byId.get(a.mmsi),p=f.geometry?.coordinates
  if(!v?.name||!p||!valid(p))return []
  // Limit this receiver network to its northern Baltic study area.
  // Inland outliers occurred in live AIS data. This is not a water mask.
  if(p[0]<16||p[0]>30.5||p[1]<58||p[1]>66.5)return []
  if(a.sog<102.3&&a.sog>(v.shipType>=70?30:55))return []
  const o={k:1,id:'ais-'+a.mmsi,name:v.name.trim(),type:v.shipType<70?'Passenger':'Cargo',p,at:a.timestampExternal,
   course:course(a.cog),heading:course(a.heading),ms:a.sog>=0&&a.sog<102.3&&a.sog!=null?a.sog*.514444:null}
  return fresh(o,now)?[o]:[]
 })
}
export function ferries(j,now=Date.now()){
 return j.data.flatMap(({id,attributes:a})=>{
  const o={k:1,id:'mb-'+id,name:a.label||'MBTA',type:'Boston ferry',at:Date.parse(a.updated_at),p:[a.longitude,a.latitude],course:course(a.bearing),ms:a.speed}
  return valid(o.p)&&fresh(o,now)?[o]:[]
 })
}
// Only the selected target is extrapolated. Limit the estimate to 45/90 seconds.
export function position(o,now=Date.now()){
 if(o.k===2||o.course==null||!(o.ms>.15))return o.p
 const s=o.ms*clamp((now-o.at)/1000,0,o.k?90:45)/6371000,a=o.course*D,b=o.p[1]*D
 const lat=Math.asin(Math.sin(b)*Math.cos(s)+Math.cos(b)*Math.sin(s)*Math.cos(a))
 const lon=o.p[0]+Math.atan2(Math.sin(a)*Math.sin(s)*Math.cos(b),Math.cos(s)-Math.sin(b)*Math.sin(lat))/D
 return [wrap(lon),lat/D]
}
export function age(at){
 if(!at)return 'Time unknown'
 const s=Math.max(0,Math.floor((Date.now()-at)/1000))
 return (s<60?s+'s':s<3600?Math.floor(s/60)+'m':Math.floor(s/3600)+'h')+' ago'
}
export function details(o){
 if(o.k===2)return o.provider+(o.video?' · Rolling clip':' · Still image')
 return [o.type,o.alt!=null?Math.round(o.alt*3.28084).toLocaleString('en-US')+' ft':'',o.ms!=null?Math.round(o.ms/.514444)+' kt':'',age(o.at)].filter(Boolean).join(' · ')
}
async function get(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(22000),referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error(r.status)
 return r.json()
}
const air='https://planedata.io/api/',sea='https://meri.digitraffic.fi/api/ais/v1/'
export async function trail(o){
 const d=await get(air+'tracks/all?icao24='+encodeURIComponent(o.code))
 if(d.callsign?.trim()!==o.name)return []
 return d.path.map(r=>({at:r[0]*1000,p:[r[2],r[1]]})).filter(x=>valid(x.p)&&x.at<=o.at)
}
export function traffic(change,observing){
 let meta,expires=0
 const groups=[],failed=new Set(),busy=new Set(),times=[]
 const output={rows:[[],[],[]],status:[],retry:()=>tick(true)}
 output.watchPort=p=>watchPort(p,rows=>{groups.extra=rows;rebuild(1)})
 let extra=[],primary=true,next=0,world=0
 const recent=()=>extra.filter(o=>fresh(o))
 async function flights(){
  const rows=await get(air+'states/all').then(j=>aircraft(j)).catch(()=>[])
  primary=rows.length>0
  if(primary)return rows
  return alternate()
 }
 async function alternate(){
  if(primary||Date.now()<next)return recent()
  const p=output.center?.()
  // Use a global A320 sample first, then fill the current 100 nm window.
  const global=!p||Date.now()-world>76000
  const query=global?'type/A320':'point/'+p[1].toFixed(2)+'/'+p[0].toFixed(2)+'/100'
  next=Date.now()+35000
  try{
   const r=await fetch('https://avioadsb.org/v1/'+query,{signal:AbortSignal.timeout(15000)})
   if(!r.ok){
    if(r.status===429)next=Date.now()+Math.max(65,+r.headers.get('Retry-After')||120)*1000
    throw Error(r.status)
   }
   const rows=avio(await r.json())
   if(global)world=Date.now()
   const merged=new Map(recent().map(o=>[o.id,o]))
   for(const o of rows)if(!merged.has(o.id)||merged.get(o.id).at<o.at)merged.set(o.id,o)
   extra=[...merged.values()]
  }catch{if(!recent().length)throw Error('No current flights')}
  return recent()
 }
 const jobs=[
  ...vesselJobs(),
  [2,3600000,lenses],
  [0,40000,flights],
  [1,60000,async()=>{
   if(!meta||Date.now()>expires){meta=await get(sea+'vessels');expires=Date.now()+900000}
   return vessels(await get(sea+'locations'),meta)
  }],
  [1,30000,async()=>ferries(await get('https://api-v3.mbta.com/vehicles?filter%5Broute_type%5D=4'))],
  [2,3600000,async()=>(await get('cameras.json')).map(o=>({...o,p:[o.lon,o.lat],k:2}))],
  [2,90000,async()=>{
   const d=await get('https://api.data.gov.sg/v1/transport/traffic-images')
   return d.items[0].cameras.filter(c=>c.image.startsWith('https://images.data.gov.sg/')).map(c=>({
    k:2,id:'sg-'+c.camera_id,name:'Singapore · '+c.camera_id,provider:'LTA',p:[c.location.longitude,c.location.latitude],at:Date.parse(c.timestamp),refresh:90,image:c.image
   }))
  }]
 ]
 function rebuild(k){
  let pending=false,bad=false
  output.rows[k]=jobs.flatMap(([kind],i)=>{
   if(kind!==k)return []
   pending||=busy.has(i);bad||=failed.has(i)
   return (groups[i]||[]).filter(o=>fresh(o))
  })
  if(k===1){
   const unique=new Map()
   for(const o of output.rows[k].concat(groups.extra||[])){
    if(fresh(o)&&(!unique.has(o.id)||unique.get(o.id).at<o.at))unique.set(o.id,o)
   }
   output.rows[k]=[...unique.values()]
  }
  output.status[k]=output.rows[k].length?(bad?'Partial coverage':''):pending?'Connecting…':bad?'Feed unavailable':'No recent fixes'
  change(k)
 }
 function tick(force=false){
  if(document.hidden||!observing())return
  jobs.forEach(async([k,period,read],i)=>{
   const now=Date.now()
   const interval=k===2&&failed.has(i)?Math.min(period,60000):period
   if(busy.has(i)||now-times[i]<(force?10000:interval))return
   times[i]=now;busy.add(i)
   try{groups[i]=await read();failed.delete(i)}catch{failed.add(i)}
   finally{busy.delete(i);rebuild(k)}
  })
 }
 output.resume=()=>tick()
 setInterval(()=>tick(),5000)
 document.addEventListener('visibilitychange',()=>tick())
 tick()
 return output
}
export async function cameraFrame(o,clip=false){
 let url=clip?o.video:o.image
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(16000),referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error(r.status)
 const data=await r.blob()
 return {url:URL.createObjectURL(data),at:o.at||Date.parse(r.headers.get('last-modified'))}
}
