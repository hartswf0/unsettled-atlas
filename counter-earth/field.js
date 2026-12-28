import {links,compareLinks} from './compare.js'
// The snapshot belongs to a single point and instant, even if the globe
// moves or newer traffic arrives while the field sheet is open.
import {clamp} from './earth.js'
import {coordText,nearby,placeLabel} from './survey.js'
import {fresh} from './traffic.js?v=coast2'
import {ports} from './ports.js'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})
const dist=n=>n<1000?Math.round(n)+' m':fmt(n/1000)+' km'
const enc=encodeURIComponent
const sources={
 places:'GeoNames CC BY 4.0 · https://www.geonames.org/',harbors:'NGA World Port Index',
 streets:'OpenFreeMap · © OpenStreetMap contributors ODbL · https://www.openstreetmap.org/copyright',
 weather:'Open-Meteo · CC BY 4.0 · https://open-meteo.com/',
 air:'CAMS atmospheric forecasts via Open-Meteo · CC BY 4.0',
 articles:'Wikipedia contributors · CC BY-SA 4.0',quakes:'USGS Earthquake Hazards Program',
 statistics:'World Bank World Development Indicators · https://data.worldbank.org/',
 traffic:'Reported positions only. Counts reflect current partial coverage. See Counter Earth credits for each provider.'
}
function create(parent,tag,text,cls){
 const n=document.createElement(tag)
 if(text!=null)n.textContent=text
 if(cls)n.className=cls
 parent.append(n);return n
}
function link(parent,title,url){
 const a=create(parent,'a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer'
 return a
}
function row(parent,name,value,go){
 const el=create(parent,go?'button':'div',null,'fact')
 create(el,'span',name);create(el,'b',value)
 if(go)el.onclick=go
 return el
}
async function read(url,signal){
 const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(18000)])})
 if(!r.ok)throw Error('Unavailable')
 return r.json()
}
export async function widerSearch(q,signal){
 const [name,...rest]=q.split(',').map(x=>x.trim())
 const res=await read('https://geocoding-api.open-meteo.com/v1/search?name='+enc(name)+'&count=50&language=en&format=json',signal)
 return (res.results||[]).map(o=>({id:o.id,name:o.name,region:o.admin1,country:o.country,code:o.country_code,p:[o.longitude,o.latitude],range:15000,kind:'place',pop:o.population}))
  .filter(o=>Math.abs(o.p[1])<84&&rest.every(word=>[o.region,o.country,o.code].join(' ').toLowerCase().includes(word.toLowerCase()))).slice(0,16)
}
export function geojson(doc){
 const features=[]
 const add=(layer,p,properties,type='Point')=>features.push({type:'Feature',geometry:{type,coordinates:p},properties:{layer,...properties}})
 const {p,...place}=doc.place
 add('center',p,{...place,weather:doc.weather,air:doc.air,statistics:doc.statistics})
 for(const layer of ['cities','harbors','articles','quakes','planes','ships','cameras','map']){
  for(const {p,...rest} of doc[layer]||[])add(layer,p,rest)
 }
 for(const {path,...rest} of doc.lines||[])if(path.length>1)add('line',path,rest,'LineString')
 for(const {path,...rest} of doc.buildings||[])if(path.length>3)add('building',[path],rest,'Polygon')
 return {type:'FeatureCollection',features,url:doc.url,comparison:doc.comparison,captured:doc.captured,radiusMeters:doc.radius,sources:doc.sources,requests:doc.requests,status:doc.status,mapSample:doc.mapSample}
}
export function openField({place,r,atlas,chart,feeds,visit,via,here}){
 const modal=$('field'),body=$('facts'),ctl=new AbortController()
 const p=place.p.slice(),[lon,lat]=p.map(n=>n.toFixed(5))
 const country=place.kind==='country',code=place.code
 const radius=Math.round(clamp(r*.47,1000,650000))
 const comparison=links(p,r,window.innerHeight)
 const doc={comparison,place:{...place,p},radius,captured:new Date().toISOString(),sources,requests:{},status:{}}
 const url=new URL(location.href)
 url.hash='map='+lat+','+lon+','+Math.round(r)+(place.id?','+place.id:'')
 doc.url=url.href
 body.replaceChildren()
 $('fieldtitle').textContent=place.name
 $('fieldpoint').textContent=coordText(p)
 const footer=$('download')
 footer.replaceChildren()
 const save=create(footer,'a','Gathering…')
 save.id='save'
 let blobUrl
 $('closefield').onclick=()=>modal.close()
 modal.onclose=()=>{ctl.abort();if(blobUrl)setTimeout(()=>URL.revokeObjectURL(blobUrl),30000)}
 modal.showModal();modal.scrollTop=0
 const section=title=>{
  const block=create(body,'section');create(block,'h2',title)
  return create(block,'div')
 }
 function note(parent,text){return create(parent,'p',text)}
 function jump(o){modal.close();visit(o)}
 const top=section(country?'Country profile':[place.region,place.country!==place.name?place.country:null].filter(Boolean).join(' · ')||'Selected point')
 if(place.pop)row(top,'Population · GeoNames',fmt(place.pop))
 if(country){
  if(place.capital)row(top,'Capital',place.capital)
  if(place.area)row(top,'Area',fmt(place.area)+' km²')
  if(place.currency)row(top,'Currency',place.currency)
  if(place.languages)row(top,'Language codes',place.languages)
 }
 if(place.id)link(top,'GeoNames record ↗','https://www.geonames.org/'+place.id)
 if(place.kind==='street'||place.category)row(top,'Mapped feature',place.category||place.kind)
 const actions=create(top,'div',null,'fieldButtons')
 const closer=create(actions,'button',r>1800?'Zoom closer':'Drive here')
 closer.onclick=()=>{modal.close();if(r>1800)visit(place,Math.max(320,r*.12));else here(p)}
 const share=create(actions,'button','Copy map link')
 share.onclick=async()=>{try{await navigator.clipboard.writeText(url.href);share.textContent='Link copied'}catch{const i=create(top,'input');i.value=url.href;i.select()}}
 const photos=section('Compare imagery')
 compareLinks(create(photos,'div',null,'compareLinks'),comparison)
 note(photos,'Google Maps opens separately. A panorama may be nearby or unavailable.')
 const tasks=[]
 function query(key,title,url,fn){
  const box=section(title)
  doc.requests[key]=url
  note(box,'Checking source…')
  tasks.push(read(url,ctl.signal).then(res=>{
   if(ctl.signal.aborted)return
   box.replaceChildren()
   const out=fn(res,box)
   if(out==null||Array.isArray(out)&&!out.length){doc.status[key]='no results';note(box,'No matching records returned.')}
   else{doc[key]=out;doc.status[key]='received'}
  }).catch(()=>{
   if(!ctl.signal.aborted){box.replaceChildren();note(box,'Source unavailable. Reopen to retry.');doc.status[key]='unavailable'}
  }).finally(()=>{if(!ctl.signal.aborted)link(box,'Source data ↗',url)}))
 }
 let countryBox
 if(code){
  const indicators='SP.POP.TOTL;SP.DYN.LE00.IN;NY.GDP.PCAP.CD;EN.POP.DNST;IT.NET.USER.ZS'
  query('statistics','National figures · '+(place.country||place.name),'https://api.worldbank.org/v2/country/'+enc(code)+'/indicator/'+indicators+'?source=2&format=json&mrnev=1',(j,b)=>{
   const labels={'SP.POP.TOTL':['Population',''],'SP.DYN.LE00.IN':['Life expectancy',' yr'],'NY.GDP.PCAP.CD':['GDP per capita',' USD'],'EN.POP.DNST':['People per km²',''],'IT.NET.USER.ZS':['Internet use','%']}
   const items=(j[1]||[]).filter(s=>s.value!=null&&s.country.id===code)
   for(const s of items){
    const [name,unit]=labels[s.indicator.id]
    row(b,name+' · '+s.date,fmt(s.value)+unit)
   }
   note(b,'World Bank · Latest published year varies by indicator.')
   return items
  })
  countryBox=body.lastElementChild
 }
 const loc='?latitude='+lat+'&longitude='+lon
 query('weather','Weather at the pin','https://api.open-meteo.com/v1/forecast'+loc+'&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,precipitation&timezone=auto',(j,b)=>{
  const a=j.current
  row(b,'Temperature',fmt(a.temperature_2m)+' °C / '+fmt(a.temperature_2m*1.8+32)+' °F')
  row(b,'Wind',fmt(a.wind_speed_10m)+' km/h')
  row(b,'Humidity',a.relative_humidity_2m+'%')
  row(b,'Precipitation',fmt(a.precipitation)+' mm')
  row(b,'Grid elevation',fmt(j.elevation)+' m')
  note(b,'Open-Meteo model · '+a.time.replace('T',' ')+' · '+j.timezone)
  return j
 })
 query('air','Air quality at the pin','https://air-quality-api.open-meteo.com/v1/air-quality'+loc+'&current=us_aqi,pm2_5,pm10',(j,b)=>{
  const a=j.current
  for(const [k,n] of [['us_aqi','US AQI'],['pm2_5','PM₂.₅'],['pm10','PM₁₀']])if(a[k]!=null)row(b,n,fmt(a[k])+(k==='us_aqi'?'':' µg/m³'))
  note(b,'CAMS atmospheric model via Open-Meteo · '+a.time.replace('T',' ')+' UTC')
  return j
 })
 const candidates=atlas?.places.filter(o=>o.kind==='city'&&o.id!==place.id)||[]
 doc.cities=country?candidates.filter(o=>o.code===code).sort((a,b)=>b.pop-a.pop):nearby(candidates,p,radius,300)
 function list(title,rows,display){
  if(!rows.length)return
  const b=section(title)
  let i=0
  function more(){
   for(const o of rows.slice(i,i+6))display(o,b)
   i+=6
   if(rows.length>i){
    const next=create(b,'button','More · '+(rows.length-i),'next')
    next.onclick=()=>{next.remove();more()}
   }
  }
  more()
 }
 list(country?'Indexed places in '+place.name:'Cities within '+dist(radius),doc.cities,(o,b)=>row(b,placeLabel(o,doc.cities),country?(o.pop?fmt(o.pop):'Explore'):dist(o.d),()=>jump(o)))
 const local=section('Reports within '+dist(radius))
 note(local,'Current sample only. Zero means no records in the loaded feeds. Camera sites can be offline.')
 for(const [k,key] of ['planes','ships','cameras'].entries()){
  const arr=nearby(feeds.rows[k].filter(o=>fresh(o)),p,radius,Infinity)
  doc[key]=arr.map(o=>({name:o.name,p:o.p,d:o.d,at:o.at,course:o.course,speedMps:o.ms,altitudeMeters:o.alt,provider:o.provider||(k===0?'planedata.io / OpenSky':o.id.startsWith('mb-')?'MBTA':'Fintraffic'),source:o.source,type:o.type}))
  row(local,['Aircraft','Ships','Camera sites'][k],fmt(arr.length))
  list(['Flights','Vessels','Cameras'][k],arr,(o,b)=>row(b,o.name,dist(o.d),()=>{modal.close();via(o)}))
 }
 doc.harbors=nearby(ports.map(([name,x,y])=>({name,p:[x,y],kind:'harbor',range:3800})),p,radius,Infinity)
 list('Harbors within '+dist(radius)+' · NGA',doc.harbors,(o,b)=>row(b,o.name,dist(o.d),()=>jump(o)))
 function mapped(){
  const m=chart.data(p,r)
  doc.map=m.points;doc.lines=m.lines;doc.buildings=m.buildings||[]
  doc.mapSample={tileZoom:m.z,limits:{map:200,lines:240,buildings:320}}
  doc.status.map=chart.problem?'partial or unavailable':chart.busy?'pending':'tile sample'
  const b=section('Mapped detail')
  row(b,'Named features',fmt(doc.map.length));row(b,'Line segments',fmt(doc.lines.length));row(b,'Building footprints',fmt(doc.buildings.length))
  if(chart.busy||chart.problem)note(b,'Some tiles are missing. Reopen to check again.')
  if(Object.entries(doc.mapSample.limits).some(([k,v])=>doc[k].length>=v))note(b,'Sample limit reached. Up to 200 names, 240 lines and 320 footprints per view. Zoom or move the pin for a different sample.')
  note(b,'OpenFreeMap · © OpenStreetMap contributors · Tiles near the pin. Building heights may be estimates.')
  list('Explore the map',doc.map,(o,b)=>row(b,o.name,o.category||o.kind,()=>jump({...o,range:430})))
 }
 if(r<=120000)tasks.push((async()=>{
  const end=Date.now()+12000
  while(chart.busy&&Date.now()<end&&!ctl.signal.aborted)await new Promise(resolve=>setTimeout(resolve,150))
  if(!ctl.signal.aborted)mapped()
 })())
 else note(local,'Zoom to city scale to gather streets and landmarks.')
 query('articles','Nearby articles · 10 km','https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord='+lat+'%7C'+lon+'&gsradius=10000&gslimit=30&format=json&origin=*',(j,b)=>{
  const items=j.query.geosearch.map(a=>({name:a.title,p:[a.lon,a.lat],d:a.dist,url:'https://en.wikipedia.org/?curid='+a.pageid}))
  for(const a of items.slice(0,8))link(b,a.name+' · '+dist(a.d)+' ↗',a.url)
  note(b,'English Wikipedia contributors · CC BY-SA 4.0')
  return items
 })
 const radiusQ=Math.max(100000,radius)
 query('quakes','Earthquakes · 7 days · '+dist(radiusQ),'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson',(j,b)=>{
  const arr=nearby(j.features.map(({geometry:g,properties:a})=>({p:g.coordinates.slice(0,2),name:a.place,magnitude:a.mag,at:a.time,depthKm:g.coordinates[2],url:a.url})),p,radiusQ,Infinity)
  for(const a of arr.slice(0,6))if(a.url?.startsWith('https://earthquake.usgs.gov/'))link(b,'M'+a.magnitude+' · '+a.name+' ↗',a.url)
  note(b,'USGS · updated '+new Date(j.metadata.generated).toISOString().slice(0,16)+' UTC')
  return arr
 })
 if(countryBox&&!country)body.append(countryBox)
 const extra=section('Investigate further')
 link(extra,'OpenStreetMap ↗','https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=16/'+lat+'/'+lon)
 const pad=clamp(r/180000,.015,15)
 link(extra,'NASA Worldview · dated imagery ↗','https://worldview.earthdata.nasa.gov/?v='+[+lon-pad,+lat-pad,+lon+pad,+lat+pad].join(','))
 if(place.kind!=='point')link(extra,'Wikipedia · '+place.name+' ↗','https://en.wikipedia.org/wiki/Special:Search?search='+enc([place.name,place.region].filter(Boolean).join(' ')))
 note(extra,'The download contains the sampled data, coordinates, source links and retrieval status. No photos or video are copied.')
 Promise.allSettled(tasks).then(()=>{
  if(ctl.signal.aborted)return
  const collection=geojson(doc)
  const data=JSON.stringify(collection)
  blobUrl=URL.createObjectURL(new Blob([data],{type:'application/geo+json'}))
  save.href=blobUrl
  save.download='Atlas-'+place.name.replace(/[^\p{L}\d]+/gu,'-')+'-'+doc.captured.slice(0,10)+'.geojson'
  save.textContent='Save GeoJSON · '+fmt(collection.features.length)
  const show=create(footer,'button','View')
  const raw=document.createElement('textarea')
  raw.id='rawdata';raw.readOnly=true;raw.spellcheck=false
  raw.setAttribute('aria-label','GeoJSON text')
  raw.hidden=true;footer.prepend(raw)
  show.onclick=()=>{
   raw.hidden=!raw.hidden
   show.textContent=raw.hidden?'View':'Hide'
   if(!raw.hidden){raw.value=data;raw.focus();raw.select()}
  }
  const copy=create(footer,'button','Copy')
  copy.id='copydata'
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(data);copy.textContent='Copied'}
   catch{
    if(raw.hidden)show.click()
    raw.focus();raw.select()
   }
  }
 })
}
