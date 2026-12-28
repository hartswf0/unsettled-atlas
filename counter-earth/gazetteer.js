// GeoNames, CC BY 4.0 https://www.geonames.org/ https://creativecommons.org/licenses/by/4.0/
// 28 Dec 2026 snapshot, https://download.geonames.org/export/dump/
// All cities15000 + cities500 in Cuba, Honduras and Tennessee + HN Chamelecón.
// Country and region facts from countryInfo and admin1CodesASCII (retired CS/AN excluded).
// Population figures are estimates of varying dates. Zero can mean unavailable.
// Natural Earth public domain 1:50m Admin 0 countries for Spanish aliases and
// approximate label points. https://www.naturalearthdata.com/
// Camera centers and ranges are editorial and do not define boundaries.
// world-00.tsv starts with C (countries), R (regions). Remaining rows across
// all chunks are towns by population: name, region index, lon/lat × 1e5,
// population, GeoNames ID (! for national capital), numeric fields in base 36.
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 .replaceAll('ø','o').replaceAll('ł','l').replaceAll('ß','ss')
 .replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const aliases={
 US:'America|United States of America|U S A',GB:'UK|Britain|Great Britain|England',
 MX:'Méjico',TR:'Türkiye',CZ:'Czech Republic',KR:'Republic of Korea',
 NL:'Holland|The Netherlands',CI:'Ivory Coast',MM:'Burma',
 3553478:'La Habana|Habana',3601782:'SPS',3600949:'Tegus',5128581:'NYC|New York',
 5368361:'LA',3530597:'Ciudad de México|CDMX',2950159:'Berlín',3169070:'Roma',
 292223:'Dubayy',2643743:'Londres',1850147:'東京|Tokio',2988507:'París'
}
const b36=n=>parseInt(n,36)
function* build(chunks){
 const places=[],countries=new Map(),regions=[],index=[]
 for(const chunk of chunks){
  for(const line of chunk.split('\n')){
   if(!line)continue
   const f=line.split('\t')
   if(f[0]==='R'&&f.length===3){
    const [code,sub]=f[1].split('.')
    regions.push([code,f[2],code==='US'?sub:''])
    continue
   }
   let item,extra='',area=''
   if(f[0]==='C'&&f.length===14){
    const [,code,name,x,y,r,pop,capital,currency,km,languages,id,iso3,es]=f
    item={name,code,region:'',country:name,p:[+x,+y],range:+r*1000,pop:+pop,kind:'country',
     capital,currency,area:+km,languages,id:+id}
    extra=[iso3,es,aliases[code]||''].filter(Boolean).join('|')
    countries.set(code,{item,lookup:fold([name,code,iso3,es,aliases[code]||''].join(' '))})
   }else{
    const [name,r,x,y,size,ref]=f
    const [code,region,sub]=regions[b36(r)]
    const {item:parent,lookup}=countries.get(code)
    const pop=b36(size),id=b36(ref)
    const range=Math.round(Math.min(96000,Math.max(4800,Math.sqrt(pop)*48)))
    item={name,code,region,country:parent.name,p:[b36(x)/1e5,b36(y)/1e5],pop,range,
     kind:'city',capital:ref.endsWith('!'),id}
    extra=aliases[id]||''
    area=fold(region+' '+sub)+' '+lookup
   }
   const name=fold(item.name)
   const alt=extra?extra.split('|').map(fold):[]
   if(places.length&&places.length%1000===0)yield
   places.push(item)
   index.push({item,name,alt,full:' '+[name,...alt,area].join(' ')})
  }
 }
 const roots=index.filter(r=>r.item.kind==='country')
 function search(query,limit=25){
  const q=fold(query)
  if(!q)return places.slice(0,limit)
  const terms=q.split(' ').map(t=>' '+t),matches=[]
  const focus=roots.find(r=>r.name===q||r.alt.includes(q)||r.item.code.toLowerCase()===q)?.item.code
  for(const row of index){
   const {item,name,alt,full}=row
   if(item.code===focus){
    matches.push({item,score:item.kind==='country'?201:item.capital?156:155})
    continue
   }
   if(!terms.every(t=>full.includes(t)))continue
   const country=item.kind==='country'
   const score=(name===q||alt.includes(q)?100:country&&q===item.code.toLowerCase()?98:
     name.startsWith(q)||alt.some(a=>a.startsWith(q))?80:
     q.startsWith(name+' ')||alt.some(a=>q.startsWith(a+' '))?75:
     name.includes(' '+q)?60:full.startsWith(terms[0])?50:20)
    +(country?3:item.capital?1:0)
   matches.push({item,score})
  }
  return matches.sort((a,b)=>b.score-a.score||b.item.pop-a.item.pop).slice(0,limit).map(r=>r.item)
 }
 return {places,search}
}
// Yield during indexing so graphics and input can keep running on slower phones.
export function placeIndex(chunks){
 const iterator=build(chunks)
 for(;;){
  const result=iterator.next()
  if(result.done)return result.value
 }
}
async function incremental(chunks){
 const iterator=build(chunks)
 for(;;){
  const result=iterator.next()
  if(result.done)return result.value
  await new Promise(next=>setTimeout(next,0))
 }
}
let pending
async function chunk(i){
 const file='world-'+String(i).padStart(2,'0')+'.tsv'
 const r=await fetch(new URL(file,import.meta.url))
 if(!r.ok)throw Error(file+' unavailable')
 return r.text()
}
export async function gazetteer(){
 return pending??=Promise.all(Array.from({length:13},(_,i)=>chunk(i)))
  .then(incremental).catch(e=>{pending=null;throw e})
}
