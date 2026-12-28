// Open Waters AIS. Non-commercial anonymous area queries, directly from
// the browser. Keep the upstream source and credits with each observation.
// https://openwaters.io/api/ais/   https://openwaters.io/ais/faq/license/
const api='https://ais.openwaters.io/v1/vessels'
const names=new Map([
 ['aishub','AISHub'],['station','volunteers'],['udp','volunteers'],
 ['kystverket','Kystverket'],['barentswatch','BarentsWatch'],['digitraffic','Fintraffic']
])
const links={
 volunteers:'Contains information from the <a href="https://openwaters.io/ais/">Open Waters AIS volunteer database</a>, available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License (ODbL) 1.0</a>.',
 AISHub:'Data from <a href="https://www.aishub.net/">AISHub contributors</a> under the <a href="https://www.aishub.net/terms">AISHub terms</a>.',
 Kystverket:'Contains data under the <a href="https://data.norge.no/nlod/en/2.0">Norwegian Licence for Open Government Data 2.0</a> distributed by the <a href="https://www.kystverket.no/sjotransport-og-havn/ais/tilgang-pa-ais-data/">Norwegian Coastal Administration</a>.',
 BarentsWatch:'Data delivered by <a href="https://www.barentswatch.no/en/articles/api-terms-and-conditions/">BarentsWatch</a>.',
 Fintraffic:'Source <a href="https://www.digitraffic.fi/en/terms-of-service/">Fintraffic / digitraffic.fi</a> under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.'
}
const credits=new Set()
function credit(rows){
 const before=credits.size
 for(const row of rows){
  const name=names.get(row.source.split(':')[0])
  if(name==='BarentsWatch')credits.add('Kystverket')
  credits.add(name)
 }
 if(before===credits.size||typeof document==='undefined')return
 const el=document.getElementById('vesselCredits')
 if(!el)return
 // Only local strings from the map above are used as markup.
 el.innerHTML='<h2>Ship data sources</h2><p><a href="https://openwaters.io/ais/">Open Waters AIS</a> · <a href="https://openwaters.io/ais/faq/license/">Source terms</a>. Passenger and cargo reports are filtered for age. The globe estimates movement between reports.</p>'+
  [...credits].map(name=>'<p>'+links[name]+'</p>').join('')
}
const angle=x=>Number.isFinite(x)&&x>=0&&x<360?x:null
const exclude=/\b(USS|USNS|HMS|HMAS|HNLMS|NATO|WARSHIP|NAVAL|NAVY|MILITARY|COAST ?GUARD|USCG\w*|POLICE|PILOT|YACHT|PRIVATE)\b/i
export function observations(data,now=Date.now()){
 const rows=[]
 for(const f of data.features){
  const a=f.properties,p=f.geometry?.coordinates
  if(!a||a.kind!=='vessel'||!Number.isInteger(a.type)||a.type<60||a.type>=80)continue
  if(!Array.isArray(p)||!p.every(Number.isFinite)||p.length<2||Math.abs(p[0])>180||Math.abs(p[1])>84)continue
  const name=String(a.name??'').replace(/@+$/,'').trim()
  if(!name||exclude.test(name)||!/^\d{9}$/.test(a.mmsi))continue
  const source=a.source,provider=names.get(source?.split(':')[0])
  if(!provider)continue
  // Static messages may update "seen" without a new position.
  const at=Date.parse(a.position_at)
  if(!Number.isFinite(at)||now-at>=300000||at-now>30000)continue
  const cargo=a.type>=70
  const sog=Number.isFinite(a.sog)&&a.sog>=0&&a.sog<102.3?a.sog:null
  if(sog>(cargo?36:55))continue
  rows.push({k:1,id:'ais-'+a.mmsi,name,p,at,source,provider:'Open Waters · '+provider,
   type:cargo?'Cargo':'Passenger',small:!cargo&&a.length>0&&a.length<55,
   course:angle(a.cog),heading:angle(a.heading),ms:sog===null?null:sog*.514444})
 }
 return rows
}
// One small multi-box query seeds the globe. The selected harbor always
// gets its own local coverage, including ports outside this initial sample.
const sample=[[-74,40.7],[-122.38,37.79],[-122.34,47.59],[-43.2,-22.9],
 [-.06,51.50],[4.3,51.94],[28.98,41.0],[10.75,59.9],[18.43,-33.91],
 [151.2,-33.86],[139.78,35.6],[103.8,1.3],[114.15,22.29],[72.84,18.95]]
function bounds([x,y],r){
 const w=x-r,e=x+r
 const box=(a,b)=>[y-r,a,y+r,b].map(n=>n.toFixed(3)).join(',')
 if(w< -180)return [box(w+360,180),box(-180,e)]
 if(e>180)return [box(w,180),box(-180,e-360)]
 return [box(w,e)]
}
let pauseUntil=0
async function query(boxes){
 if(Date.now()<pauseUntil)throw Error('AIS rate limit')
 const url=api+'?max_age=260&type=60-79&kind=vessel&bbox='+boxes.join('&bbox=')
 const r=await fetch(url,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(16000)})
 if(r.status===429)pauseUntil=Date.now()+Math.max(Number(r.headers.get('Retry-After'))||60,30)*1000
 if(!r.ok)throw Error('AIS '+r.status)
 const rows=observations(await r.json())
 credit(rows)
 return rows
}
let current=null,earliest=0
async function refresh(target){
 if(!target||target!==current||target.pending||Date.now()<earliest)return
 earliest=Date.now()+5500
 target.pending=true
 try{
  const rows=await query(target.boxes)
  if(current===target){
   target.rows=rows
   target.accept(rows)
  }
 }finally{target.pending=false}
}
// Coalesce changes during rapid navigation. A planner may await the initial
// set. The callback also receives later reports from the regular polling job.
export async function watchPort(p,accept=()=>{}){
 if(!p||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>84)return []
 if(current&&Math.abs(current.p[0]-p[0])<.07&&Math.abs(current.p[1]-p[1])<.07){
  const same=current
  await same.ready
  return same===current?same.rows:[]
 }
 const target=current={p:[...p],boxes:bounds(p,.24),accept,rows:[]}
 target.ready=(async()=>{
  while(target===current&&Date.now()<earliest){
   await new Promise(resolve=>setTimeout(resolve,earliest-Date.now()))
  }
  try{await refresh(target)}
  catch{if(current===target)accept([])}
 })()
 await target.ready
 return current===target?target.rows:[]
}
export function jobs(){
 return [
  [1,90000,()=>query(sample.flatMap(p=>bounds(p,.09)))],
  [1,30000,async()=>{if(current)await current.ready;await refresh(current);return []}]
 ]
}
