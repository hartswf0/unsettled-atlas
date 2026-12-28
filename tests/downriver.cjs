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
  assert.equal(n.safe+n.water+n.deck+n.out,s.people.length)
  assert(R.lines(s)<=3)
  for(let p of s.people){
   assert(Number.isFinite(p.x+p.y+p.z+p.speed+p.energy+p.yaw+p.pitch))
   assert(p.energy>=0&&p.energy<=1&&p.z<=R.limit)
   if(p.link>=0){assert.equal(s.people[p.link].link,p.id);assert.notEqual(p.link,p.id)}
   if(p.mode==='out')assert.equal(p.link,-1)
  }
 }
}
let count=0
for(let [i,c] of R.cases.entries()){
 for(let k=0;k<12;k++){
  let s=R.start(i)
  if(k===2||k>=4&&k%2===1){advance(s,k===2?0:k*13,0);R.act(s,'warn')}
  if(k===1||k>=3)R.act(s,'boom')
  advance(s,295,k)
  let cp=R.copy(s)
  advance(s,R.hz*R.duration,k);advance(cp,R.hz*R.duration,k)
  assert.deepStrictEqual(cp,s)
  let n=R.count(s)
  if(k===2)assert(!s.failed&&n.safe===c.n)
  if(i===1&&k===0)assert(n.safe===14&&n.out===13&&s.lifts===6)
  if(i===1&&k===1)assert(n.safe===21&&n.out===6&&s.broken)
  if(i===0&&k===1)assert(n.safe===24)
  if(k<3)console.log(c.title,['watch','lines','alert'][k],n.safe,'ashore,',n.out,'beyond,',n.water,'in water,',s.lifts,'pairs')
  count++
 }
}
console.log(count,'scenarios passed accounting, constraint and replay checks')
