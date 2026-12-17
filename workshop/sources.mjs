// Node 20+. Read public IIIF Presentation 3 manifests, without fetching movies.
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const local = name => new URL(name,import.meta.url)
const catalogURL = id => 'https://dlg.usg.edu/record/ugabma_wsbn_wsbn'+id
const manifestURL = id => catalogURL(id)+'/presentation/manifest.json'
const contiguous = value => (Array.isArray(value)?value:[value]).filter(Boolean)
const en = value => contiguous(value?.en || value?.none || Object.values(value||{})[0]).join('\n')

export function describe(manifest){
  const match = manifest.id?.match(/^https:\/\/dlg\.usg\.edu\/record\/ugabma_wsbn_wsbn(\d+)\/presentation\/manifest\.json$/)
  assert(match && manifest.type==='Manifest','Expected a DLG WSB-TV Presentation 3 manifest')
  const id=match[1], sources=[]
  for (const [index,canvas] of manifest.items.entries()){
    for(const page of canvas.items||[])for(const item of page.items||[]){
      if(item.motivation!=='painting')continue
      for(const part of contiguous(item.body)){
        for(const body of part.type==='Choice'?part.items:[part]){
          if(body.type==='Video' && (body.format==='video/mp4'||/\.mp4$/i.test(body.id))){
            sources.push({id,media:body.id,duration:body.duration??canvas.duration,canvas:index+1,
              catalog:catalogURL(id),manifest:manifest.id})
          }
        }
      }
    }
  }
  assert(sources.length,'The record has no MP4 video annotations')
  const metadata = Object.fromEntries((manifest.metadata||[]).map(m=>[en(m.label),en(m.value)]))
  return {title:en(manifest.label),rights:manifest.rights,attribution:en(manifest.requiredStatement?.value),
    date:metadata.Date,extent:metadata.Extent,description:metadata.Description,sources}
}

async function lookup(arg){
  const match=arg.match(/^(?:(?:https:\/\/dlg\.usg\.edu\/record\/ugabma_wsbn_)?wsbn)?(\d{1,12})$/i)
  assert(match,'Use a record number including leading zeroes, WSBN number or DLG catalog URL')
  const url=manifestURL(match[1])
  const response=await fetch(url,{signal:AbortSignal.timeout(18000)})
  if(!response.ok)throw Error(url+' returned HTTP '+response.status)
  return describe(await response.json())
}

export function check(score){
  const {shots,sources,places}=score
  function plain(v){
    assert.equal(typeof v,'string')
    assert(v.trim().length&&!/[<>]/.test(v),'Write plain text without tags')
  }
  for(const key of ['credit','rights','title','rightsURI'])plain(score[key])
  for(const [key,p] of Object.entries(places)){
    assert(/^[a-z0-9]+$/.test(key))
    plain(p.name);plain(p.note)
    assert(Number.isFinite(p.lon)&&Number.isFinite(p.lat)&&Math.abs(p.lon+84.39)<.18&&Math.abs(p.lat-33.755)<.18,'Check Atlanta reference '+key)
  }
  for(const [key,r] of Object.entries(sources)){
    assert(/^[a-z0-9]+$/.test(key)&&/^\d+$/.test(r.id))
    assert.equal(r.catalog,catalogURL(r.id));assert.equal(r.manifest,manifestURL(r.id))
    assert(/^https:\/\/dlg\.usg\.edu\/[a-zA-Z0-9_./-]+\.mp4$/.test(r.media),'Check MP4 URL for '+key)
    assert(Object.hasOwn(places,r.place)&&Number.isFinite(r.duration)&&r.duration>0&&Number.isInteger(r.canvas)&&r.canvas>=1)
    assert.equal(typeof r.sound,'boolean');plain(r.context);plain(r.date)
  }
  const ids=new Set(shots.map(s=>s.id))
  assert.equal(ids.size,shots.length,'Duplicate cue name')
  for(const s of shots){
    assert(/^[a-z]+$/.test(s.id)&&Object.hasOwn(sources,s.source),'Check cue ID and source')
    for(const k of ['verb','caption','question'])plain(s[k])
    assert(Number.isFinite(s.from)&&Number.isFinite(s.to)&&s.from>=0&&s.to>s.from&&s.to<=sources[s.source].duration,'Check cue times for '+s.id)
    assert(s.links.length===2&&new Set(s.links).size===2&&s.links.every(id=>id!==s.id&&ids.has(id)),'Check both choices in '+s.id)
  }
  assert(shots.find(s=>s.id===score.opening.first)?.links[0]===score.opening.second,'First museum cut must be on the gold die')
  assert(Number.isInteger(score.opening.roll)&&score.opening.roll>=1&&score.opening.roll<=6)
  const seen=new Set([shots[0].id])
  for(const id of seen)for(const next of shots.find(s=>s.id===id).links)seen.add(next)
  assert.equal(seen.size,ids.size,'A shot cannot be reached from the opening')
}

export function embed(html,score){
  check(score)
  const start=html.indexOf('const SCORE = ')
  const end=html.indexOf(';\n// A shot is an editorial window',start)
  assert(start>=0&&end>start,'Embedded score boundaries missing')
  return html.slice(0,start)+'const SCORE = '+JSON.stringify(score,null,2).replaceAll('<','\\u003c')+html.slice(end)
}

async function main(args){
  if(!args.length){
    console.log('node workshop/sources.mjs WSBN56197   |   --check   |   --sync   |   --audit')
    return
  }
  if(!args[0].startsWith('--')){
    for(const arg of args)console.log(JSON.stringify(await lookup(arg),null,2))
    return
  }
  const score=JSON.parse(await readFile(local('cuts.json'),'utf8'))
  const html=await readFile(local('index.html'),'utf8')
  const next=embed(html,score)
  if(args[0]==='--sync'){
    if(next!==html)await writeFile(local('index.html'),next)
  }else{
    assert(next===html,'Embedded cues differ. Run node workshop/sources.mjs --sync after editing cuts.json.')
    assert(['--check','--audit'].includes(args[0]),'Use --check, --sync, --audit or a record ID')
  }
  if(args[0]==='--audit'){
    const entries=Object.values(score.sources)
    for(const id of new Set(entries.map(e=>e.id))){
      const {sources,rights,attribution}=await lookup(id)
      assert.equal(rights,score.rightsURI,'Rights changed for '+id)
      for(const r of entries.filter(e=>e.id===id)){
        assert(sources.some(s=>s.media===r.media&&s.canvas===r.canvas&&Math.abs(s.duration-r.duration)<.01),'Verify the video for '+id+', canvas '+r.canvas)
      }
      console.log('WSBN'+id,attribution)
    }
  }
  console.log(score.shots.length+' excerpts, '+Object.keys(score.sources).length+' streams. Score checked.')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1})
}
