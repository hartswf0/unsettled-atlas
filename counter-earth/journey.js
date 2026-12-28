// One slot for each live ride. Only provider reports enter the trail.
// Camera choices belong to the vehicle and survive view changes.
export function journey(){
 const rides=[null,null]
 function receive(o){
  const slot=rides[o.k]
  if(!slot||slot.o.id!==o.id||slot.o.at>=o.at)return false
  slot.o=o
  slot.path.push({at:o.at,p:o.p})
  if(slot.path.length>1500)slot.path.shift()
  return true
 }
 function select(o,seaLog,trail,render){
  if(rides[o.k]?.o.id===o.id){
   receive(o)
   return rides[o.k]
  }
  const slot=rides[o.k]={o,inside:false,path:[]}
  if(o.k===1&&seaLog.has(o.id))slot.path.push(...seaLog.get(o.id).filter(x=>x.at<o.at))
  slot.path.push({at:o.at,p:o.p})
  if(o.k===0)trail(o).then(points=>{
   if(rides[o.k]!==slot)return
   const earlier=points.filter(x=>x.at<slot.path[0].at).slice(slot.path.length-1500)
   slot.path.unshift(...earlier)
   render()
  }).catch(()=>{})
  return slot
 }
 return {rides,receive,select}
}
