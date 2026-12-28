// From the repo root use node tests/downriver.cjs
const {River:R}=require('../missing-span/current.js'), assert=require('node:assert/strict')
function advance(s,until,policy){
 while(s.frame<until){
  R.step(s)
  if(policy===1&&s.frame>=260&&s.frame%36===0){
   for(let p of s.people.filter(p=>p.mode==='swim').sort((a,b)=>a.strength-b.strength)){
    if(R.act(s,'throw',p.id))break
   }
  }
  if(policy>=3&&s.frame%(17+policy)===0){
   let p=s.people[(s.frame*11+policy)%s.people.length]
   R.act(s,'throw',p.id)
  }
  let n=R.count(s)
  if(s.tear<0)assert.equal(n.through,0)
  if(s.entry<0){
   assert.equal(n.safe,0)
   assert.equal(n.water,s.ever)
   assert(s.people.every(p=>p.mode!=='climb'))
  }
  if(s.frame===s.entry&&s.entry>0){
   assert(s.people.every(p=>p.wetAt>=0&&['swim','haul'].includes(p.mode)))
  }
  if(s.frame===s.entry+R.settleFrames&&s.entry>0){
   assert.equal(n.water,s.people.length)
   assert(s.people.every(p=>p.mode==='swim'||p.mode==='haul'))
   if(policy===2)assert(R.act(s,'throw',0))
  }
  assert.equal(n.safe+n.water+n.deck,s.people.length)
  assert(R.lines(s)<=3)
  for(let p of s.people){
   assert(Number.isFinite(p.x+p.y+p.z+p.speed+p.energy+p.yaw+p.pitch))
   assert(p.energy>=0&&p.energy<=1&&(s.tear>=0||!['swim','haul'].includes(p.mode)||p.z<=R.front(s,p.x)+.00001))
   if(p.link>=0){assert.equal(s.people[p.link].link,p.id);assert.notEqual(p.link,p.id)}
   assert.notEqual(p.mode,'out')
   if(p.mode==='safe')assert(!R.wall(p.z))
  }
 }
}
let count=0
for(let [i,c] of R.cases.entries()){
 for(let k=0;k<12;k++){
  let s=R.start(i)
  assert.equal(R.act(s,'warn'),false)
  if(k===2||k>=4&&k%2===1) {
   advance(s,k===2?0:k*13,0)
   assert.equal(R.act(s,'throw',0),false)
   if(k!==2)advance(s,k*16,0)
  }
  if(k===1||k>=3)R.act(s,'boom')
  advance(s,295,k)
  let cp=R.copy(s)
  advance(s,R.hz*R.duration,k);advance(cp,R.hz*R.duration,k)
  assert.deepStrictEqual(cp,s)
  let n=R.count(s)
  if(s.tear<0)assert.equal(n.through,0)
  assert(s.failed&&s.entry>0&&s.ever===c.n&&s.people.every(p=>p.wetAt>=0))
  if(i===1&&k===0)assert(n.passed>=13)
  if(i===1&&k===1)assert(s.broken&&n.safe>=21)
  if(i===0&&k===1)assert(n.safe===24)
  if(k<3)console.log(c.title,['watch','lines','early ring'][k],n.safe,'ashore,',n.passed,'past marker,',n.water,'in water,',s.lifts,'pairs')
  count++
 }
}
console.log(count,'scenarios passed accounting, constraint and replay checks')
// Keep control, contact and cumulative counts well past the old stop.
function until(s,condition,maxSteps=1800){
 for(let i=0;i<maxSteps&&!condition();i++)R.step(s)
 assert(condition(),JSON.stringify([s.time,s.player]))
}
const worst=R.cases.findIndex(c=>c.extreme),s=R.start(worst)
until(s,()=>s.people[s.mara].passed)
assert.equal(s.people[s.mara].mode,'swim')
assert(s.chair.z<s.people[s.mara].z)
const replay=R.copy(s)
function recover(s,id,manual){
 assert(R.act(s,'jump',id))
 until(s,()=>s.player?.tow===id)
 if(manual){
  assert(R.act(s,'stroke',[s.player.x>0?1:-1,0]))
 }else assert(R.act(s,'bank'))
 until(s,()=>!s.player)
 let v=R.subject(s,id)
 assert.equal(v.mode,'safe')
 assert(!R.wall(v.z))
 if(id!==-2)assert.equal(v.why,'tow')
}
for(let w of [s,replay]){
 recover(w,w.mara,true)
 recover(w,-2,false)
}
assert.deepStrictEqual(s,replay)
console.log('Mara and chair ashore',s.people[s.mara].z-2,s.chair.z-2)
const r=R.start(worst)
advance(r,600,0)
assert(R.act(r,'jump',r.mara))
until(r,()=>r.player?.tow===r.mara)
assert(R.act(r,'letgo'))
advance(r,r.frame+90,0);assert.equal(r.player.tow,-1)
assert(R.act(r,'stroke',[1,0]))
until(r,()=>!r.player||r.player.tow!==-1,600)
if(r.player)assert.equal(r.player.dx,1)
const end=R.start(worst)
for(let t of [10,20,30,60,90]){
 advance(end,t*60,0)
 let n=R.count(end)
 console.log(t+'s',n.safe,'ashore,',n.water,'in water,',n.passed,'passed 38 m')
}
assert(end.people.some(v=>v.mode==='swim'))
for(let a of end.people.filter(p=>p.mode==='swim')){
 let test=R.copy(end)
 recover(test,a.id,false)
}
recover(end,-2,false)
console.log('Control, release, long follow, post-net rescue and recovery passed')
// Lighter loads stay in the net. Under the double crest the stream continues.
assert(end.tear>35&&end.tear<40)
assert(R.count(end).through>=10)
assert(Math.max(...end.people.map(v=>v.z))>410)
let low=R.start(1)
advance(low,60*90,0)
assert.equal(low.tear,-1)
assert.equal(R.count(low).through,0)
for(let at of [39,70]){
 let s=R.start(worst)
 advance(s,at*60,0)
 let copy=R.copy(s)
 for(let v of [s,copy]){
  assert(!R.act(v,'bring'))
  recover(v,v.mara,false);recover(v,-2,false)
  if(at===70)assert(v.people[v.mara].x*v.chair.x<0)
  assert(R.act(v,'bring'))
  assert(!R.act(v,'seat'))
  until(v,()=>v.returnTrip.stage==='ready')
  assert(R.act(v,'seat'));until(v,()=>v.seated)
  let m=v.people[v.mara],c=v.chair
  assert.equal(m.x,c.x);assert.equal(m.z,c.z);assert.equal(m.yaw,c.yaw)
  assert.equal(m.seat,1)
  assert(!R.act(v,'bring'))
 }
 assert.deepStrictEqual(s,copy)
 console.log('Post-tear recovery and seat',at,s.people[s.mara].z-2)
}
let drift=R.start(worst)
advance(drift,50*60,0)
R.act(drift,'jump',drift.mara)
until(drift,()=>drift.player.mode==='swim')
R.act(drift,'stroke',[0,0])
let startZ=drift.player.z
advance(drift,drift.frame+120,0)
assert(drift.player.z>startZ+3)
console.log('Hands off displacement',drift.player.z-startZ)
