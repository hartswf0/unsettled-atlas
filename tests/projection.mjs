// Run the same Atlas engine, EDL and link interpreter used by the projection.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {check,embed,describe} from '../workshop/sources.mjs'

const read=name=>readFileSync(new URL('../workshop/'+name,import.meta.url),'utf8')
const app=read('index.html'), ledger=JSON.parse(read('cuts.json'))
check(ledger)
assert(embed(app,ledger)===app,'Stale embedded source ledger')
assert(new Set(Object.values(ledger.sources).map(r=>r.id)).size>=9)
assert(Object.keys(ledger.sources).length>=12 && ledger.shots.length>=15)
const broken=structuredClone(ledger)
broken.shots[0].to=8000
assert.throws(()=>check(broken))
const invalid=structuredClone(ledger)
invalid.shots[0].links=['mystery','bad']
assert.throws(()=>embed(app,invalid))
const testDoc={id:ledger.sources.w0.manifest,type:'Manifest',items:['w0','w1'].map(key=>{
 const r=ledger.sources[key]
 return {duration:r.duration,items:[{items:[{motivation:'painting',body:{type:'Video',format:'video/mp4',id:r.media}}]}]}
})}
assert.deepEqual(describe(testDoc).sources.map(r=>[r.canvas,r.media]),[[1,ledger.sources.w0.media],[2,ledger.sources.w1.media]])
const js=app.split('<script>')[1].split('</script>')[0]
new Function(js)
const block=(a,b)=>{const l=js.indexOf(a),r=js.indexOf(b,l+1);assert(l>=0&&r>l);return js.slice(l,r)}
const prog=[
 js.slice(0,js.indexOf('const cache=')),
 block('function asTraveler(', 'function auditions('),
 block('function recalc(', 'function edit('),
 block('function replayLink(', 'let single='),
 'let profile=0,historyCuts=[];const location={href:"https://example.org/workshop/"};',
 'const testCases='+projection.toString()+';testCases()'
].join('\n')
runInNewContext(prog,{assert,console,atob,btoa,TextDecoder},{timeout:30000})
function projection(){
 assert.equal(G.n,16214);assert.equal(G.e,20585);assert.equal(graphXY.length,G.n)
 assert.equal(ICO.FACES.length,20);assert.equal(face,2)
 ICO.compileSurface()
 assert(ICO.SURFACE.land[face].length)
 for(const [,p] of sites){
   assert.match(p.cell,/^F02/)
   assert(p.stops.every(n=>n>=0&&n<G.n))
   for(const x of [0,.25,.5,1]){
     ICO.updateFold(x)
     assert(ICO.worldOfPoint(ICO.fromLonLat(p.lon,p.lat)).every(Number.isFinite))
   }
 }
 const kinds=new Set()
 let attempts=0,gaps=0
 for(const s of shots){
   const seen=new Set([s.id])
   for(const id of seen)for(const next of shotById[id].links)seen.add(next)
   assert.equal(seen.size,shots.length,'Dead end from '+s.id)
   for(const target of shots)for(let i=0;i<3;i++){
     let prev=0
     for(let pip=1;pip<=6;pip++){
       const cut=makeCut(s,target,i,pip),q=cut.plan
       if(s.links.includes(target.id))attempts++
       assert(q.reach>=0&&q.reach<=1&&q.reach>=prev)
       prev=q.reach
       assert(q.segment.nodes.length&&q.segment.nodes.every((n,j)=>n===q.full.nodes[j]))
       assert(cut.duration>=Math.min(6,span(target))&&cut.duration<=span(target))
       assert(cut.to<=target.to && cut.from===target.from)
       if(loc(s)===loc(target))assert.equal(cut.to,target.to)
       if(q.gap>0){gaps++;assert(q.reach<1)}
       kinds.add(q.kind)
     }
   }
 }
 assert(gaps>0&&kinds.has('chute')&&kinds.has('ladder'))
 const c=shotById.crib, a=shotById.truck
 historyCuts=[makeCut(null,a,0,4),makeCut(a,c,0,4)]
 const projections=[0,1,2].map(i=>asTraveler(i)[1])
 assert.equal(projections.map(o=>Math.round(o.plan.segment.dist)).join(','),'824,663,2320')
 assert.equal(projections.map(o=>o.duration).join(','),'7.88,8.265,13.649')
 assert.equal(historyCuts[1].duration,7.88)
 const hash=replayLink().split('#').at(-1),reconstructed=readLink('#'+hash)
 assert.equal(JSON.stringify(listData(reconstructed)),JSON.stringify(listData(historyCuts)))
 assert.equal(readLink('#edit=missing.0.4').length,0)
 assert.equal(readLink('#edit=crib.3.6').length,0)
 assert.equal(readLink('#edit=crib.0.0').length,0)
 assert.equal(readLink('#edit='+Array(25).fill('crib.0.5').join('~')).length,0)
 historyCuts.reverse();recalc()
 assert.equal(historyCuts[0].duration,span(c))
 assert.equal(historyCuts[1].origin,'crib')
 assert.equal(historyCuts[1].plan.die,4)
 console.log('Verified '+attempts+' offered cuts, '+shots.length**2*3*6+' possible pairings with rolls and travelers, graph, folds, sources, counterfactuals and replay links.')
}
