// Run with Node 24 from this directory. No network or packages required.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {geom,project,unproject,stop,sunlight,solar} from './earth.js'
const context={performance};
runInNewContext(readFileSync(new URL('./stop/routes.js',import.meta.url),'utf8')+';this.runs=[north,south]',context);
const [n,s]=context.runs
assert.equal(n.after[1].gap,160)
assert.equal(s.after[1].gap,0)
assert.equal(n.after[0].gap,0)
assert.equal(s.after[0].gap,130)
assert.equal(n.before[0][1].gap,622)
assert.equal(n.before[1][1].gap,0)
assert.equal(n.before[2][1].gap,0)
assert.ok(Math.abs(n.G.nx[10642]*360-180-stop[0])<1e-7)
assert.ok(Math.abs(Math.atan(Math.sinh(Math.PI*(1-2*n.G.ny[10642])))*180/Math.PI-stop[1])<1e-7)
let max=0,total=0
for(const z of [1.99,3,4.25,4.3,4.9,5,5.6,6,10,17,20])for(const lat of [0,33,60,74,83,-74])for(const lon of [-179,45,177]){
 const g=geom({z,lat,lon},400,500)
 for(let x=10;x<400;x+=25)for(let y=15;y<500;y+=35){
  const p=unproject(x,y,g)
  if(!p)continue
  const [u,v]=project(p,g)
  max=Math.max(max,Math.hypot(u-x,v-y));total++
 }
}
assert.ok(max<.001)
const sun=solar(new Date('2026-06-21T17:40:00Z'))
assert.ok(Math.abs(sunlight(sun,stop).alt-79.7)<.5)
assert.ok(sunlight(solar(new Date('2026-06-21T05:45:00Z')),stop).alt<0)
console.log('Stop coordinates, routes and solar model passed.',total,'projection round trips. Max error in CSS pixels',max)

import {aircraft,vessels,ferries,position,fresh} from './traffic.js'
const now=Date.now(),vector=['abc123','DAL123 ',null,now/1000,null,179.998,10,6440,false,200,90]
const rows=aircraft({states:[vector,vector.with(8,true),vector.with(1,'N123'),vector.with(3,now/1000-124),vector.with(5,null)],lost:[vector]},now)
assert.equal(rows.length,1)
const plane=rows[0]
assert.equal(plane.name,'DAL123')
assert.ok(position(plane,now+5000)[0]<-179)
assert.deepEqual(position(plane,now+45000),position(plane,now+61000))
assert.equal(fresh(plane,now+130000),false)
const ais=(mmsi,coordinates,sog)=>({geometry:{coordinates},properties:{mmsi,sog,cog:0,timestampExternal:now}})
const shipRows=vessels({features:[ais(1,[20,59],18),ais(2,[20,59],15),ais(3,[32.55,57.68],38),ais(4,[23,60],40)]},
 [1,2,3,4].map((mmsi,j)=>({mmsi,shipType:[61,33,70,71][j],name:'Vessel'})),now)
assert.equal(shipRows.length,1)
assert.ok(position(shipRows[0],now+25000)[1]>59)
assert.deepEqual(position(shipRows[0],now+90000),position(shipRows[0],now+240000))
assert.equal(ferries({data:[]},now).length,0)
const cameras=JSON.parse(readFileSync(new URL('cameras.json',import.meta.url),'utf8'))
assert.equal(cameras.length,new Set(cameras.map(o=>o.id)).size)
for(const o of cameras){
 assert.ok(o.refresh>=60&&Math.abs(o.lat)<85&&Math.abs(o.lon)<=180)
 assert.ok(o.image.startsWith('https://')&&(!o.video||o.video.startsWith('https://')))
}
console.log('Commercial filters, expired fixes, dateline, motion caps, AIS bounds and',cameras.length,'camera sites passed.')

import {frameAt,projectOn,startPose} from './district.js'
import {move,contact,parking} from './motion.js'
for(const ll of [stop,[179.999,72],[-179.999,-65],[0,0],[-.13484,51.5096]]){
 const frame=frameAt(ll)
 for(const pos of [[0,0],[-322,156],[344,-291]]){
  const back=frame.local(frame.geo(pos))
  assert.ok(Math.hypot(pos[0]-back[0],pos[1]-back[1])<.001)
 }
}
const street={dx:1,dz:0,x:-77,z:1,width:10,len:160,cls:'secondary'}
const area={roads:[street],blocked:(x,z)=>x< -50}
assert.equal(projectOn(0,0,street).d,1)
assert.equal(projectOn(100,1,street).x,83)
const origin=startPose(area)
assert.equal(origin.x,30)
assert.equal(origin.accel,0)
assert.equal(origin.z,1)
for(const hz of [10,30,60,120]){
 const car={...origin},assist={},land={atStop:true,sx:0,sz:0}
 for(let i=0;i<6*hz;i++)move(car,{throttle:1,turn:0,brake:parking(car,land,assist)||assist.done},1/hz,area,[])
 assert.ok(assist.done&&car.speed===0&&car.x>2&&car.x<5)
 for(let i=0;i<hz;i++)move(car,{throttle:-1,turn:1},1/hz,area,[])
 assert.ok(car.x>5&&car.speed<0&&car.yaw<origin.yaw)
 const crash={...origin}
 for(let i=0;i<10*hz;i++)move(crash,{throttle:1,turn:0},1/hz,area,[])
 assert.ok(crash.speed===0&&crash.hit==='wall'&&crash.x>=-48.15)
}
assert.equal(contact(345,0,0,area,[]),'edge')
assert.equal(contact(10,0,0,area,[[10,1,.3]]),'tree')
console.log('Driving coordinates, stop assist, steering, reverse and collisions passed.')

import {advance} from './motion.js'
const road={roads:[{...street,x:-500,len:1000}],blocked:()=>false}
const distances=[]
for(const hz of [.5,1,5,30,60,120]){
 const car={...origin},keys=new Map([[1,'go']]),land={atStop:true,sx:0,sz:0,obstacles:[]}
 const run={...origin},assist={}
 for(let i=0;i<10*hz;i++){
  advance(car,1/hz,road,land,assist,keys,new Map())
  advance(run,1/hz,road,{atStop:false,obstacles:[]},{},keys,new Map())
 }
 assert.ok(car.x>3&&car.x<5&&car.speed===0)
 assert.ok(Math.abs(run.odo-(14.5*10-14.5**2/(2*4.8)))<.15)
 distances.push(run.odo)
}
assert.ok(Math.max(...distances)-Math.min(...distances)<.1)
console.log('10 seconds at 0.5 to 120 frames/s, distance in m',distances.map(m=>m.toFixed(2)))

import {routeFit} from './passage.js'
import {tilePosition} from './horizon.js'
import {transfer} from './district.js'
const crossing=routeFit([{at:1000,p:[179.95,48]},{at:710000,p:[-179.99,48]},{at:735000,p:[-179.96,48]}],[-179.95,48])
assert.ok(crossing.span<.001)
assert.deepEqual(crossing.path.map(v=>v[2]),[false,false,true])
assert.equal(routeFit([{at:100,p:stop}],stop).span,0)
for(const origin of [[179.999,36],[-179.999,55],stop,[0,0]]){
 const z=12,p=tilePosition(origin,z,0,1800)
 assert.ok(p.every(Number.isFinite))
 if(Math.abs(origin[0])>170)assert.ok(Math.abs(p[0])<125)
 const old=frameAt(origin),next=frameAt(old.geo([235,41]))
 const trace=[[0,0],[74.38,33.8],[230,44]]
 const move=transfer(old,next,{x:243,z:43},trace)
 const delta=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 assert.ok(delta(old.geo([243,43]),next.geo([move.x,move.z]))<1e-9)
 for(const [i,q] of move.trace.entries())assert.ok(delta(old.geo(trace[i]),next.geo(q))<1e-9)
}
console.log('Air and sea route gaps, antimeridian and rolling street coordinates passed.')

import {journey} from './journey.js'
{
 const {select,receive,rides}=journey()
 const a={id:'a',k:0,at:2,p:[0,0]},b={id:'b',k:1,at:4,p:[1,1]}
 const sea=new Map([['b',[{at:1,p:[1,.5]},b]]])
 let resolveHistory
 const first=select(a,sea,()=>new Promise(resolve=>resolveHistory=resolve),()=>{})
 first.inside=true
 const ship=select(b,sea)
 assert.ok(receive({...a,at:6,p:[0,1]}))
 assert.ok(receive({...b,at:7,p:[1,2]}))
 assert.equal(receive({...b,at:7}),false)
 assert.equal(receive({...a,at:5}),false)
 resolveHistory([{at:1,p:[-1,0]},a])
 await Promise.resolve()
 assert.equal(select(a,sea),first)
 assert.equal(first.inside,true)
 assert.equal(rides[0].o.at,6)
 assert.deepEqual(first.path.map(x=>x.at),[1,2,6])
 assert.deepEqual(ship.path.map(x=>x.at),[1,4,7])
 assert.equal(select({...a,id:'replacement'},sea,async()=>[],()=>{}).inside,false)
 assert.equal(receive({...a,at:10}),false)
 assert.equal(rides[1],ship)
 console.log('Ride identity, seat, interleaved reports, late flight history and replacement passed.')
}

import {gap,arc,transfer as fly,turn} from './course.js'
import {harbor,gate,spawn,approach} from './quay.js'
{
 const d=harbor(),road=d.frame.geo([spawn.x,spawn.z]),berth=d.frame.geo(gate)
 assert.ok(Math.abs(gap(road,berth)-197)<.25)
 for(const hz of [1,10,24,60,120]){
  const car={...spawn,speed:0,steer:0,accel:0,odo:0}
  for(let i=0;i<18*hz;i++){
   for(let t=1/hz;t>1e-9;t-=1/45){
    const {turn,brake}=approach(car,{spawn,gate})
    move(car,{throttle:brake?0:1,turn,brake},Math.min(1/45,t),d,[])
   }
  }
  assert.ok(Math.hypot(car.x-gate[0],car.z-gate[1])<2.2)
  assert.equal(car.speed,0)
 }
 const pose=(p,r,alt,yaw,pitch)=>({p,r,alt,yaw,pitch,x:0,z:0})
 const globe=pose([15,43],24842000,0,0,1.56),plane=pose([24.8,60.33],92,3000,5.7,.36)
 const car=pose(road,9.2,2.7,3.05,.295),ship=pose(d.frame.ll,54,2,.33,.36)
 const pairs=[[globe,car],[globe,plane],[plane,car],[pose(berth,20,2.7,1.3,.42),ship],[ship,globe],[globe,pose([-165,-43],50,0,2,.36)]]
 for(const [a,b] of pairs){
  const span=gap(a.p,b.p)+Math.abs(a.alt-b.alt)
  let last=a
  for(let i=0;i<=600;i++){
   const f=fly(a,b,i/600,span)
   assert.ok(Object.values(f).flat().every(Number.isFinite))
   if(a===globe&&b===car)assert.ok(gap(f.p,b.p)<f.r*.1)
   assert.ok(f.r>0&&Math.abs(Math.log(f.r/last.r))<.12)
   assert.ok(Math.abs(turn(f.yaw-last.yaw))<.02)
   assert.ok(Math.abs(f.pitch-last.pitch)<.06)
   last=f
  }
  assert.ok(gap(last.p,b.p)<1e-5&&Math.abs(last.r-b.r)<1e-5)
  assert.ok(Math.abs(turn(last.yaw-b.yaw))<1e-7)
 }
 assert.ok(Math.abs(arc([179,25],[-179,25],.5)[0])>179.99)
 console.log('Orbit, flight, road and ship camera paths, pier braking and heading continuity passed.')
}

import * as navCheck from './navigation.js'
import {ports} from './ports.js'
import {lenses} from './lenses.js'
import {observations} from './vessels-live.js'
import {avio} from './traffic.js'
{
 const directory=await lenses()
 assert.equal(new Set(directory.map(o=>o.id)).size,1340)
 assert.ok(directory.every(o=>o.image.startsWith('https://')))
 assert.equal(ports.length,3396)
 for(const [p,name] of [[[-71.0565,42.3597],'Boston'],[[139.767,35.681],'Tokyo Ko'],[[-73.1082,40.6344],'Patchogue']]){
  assert.equal(navCheck.orderPorts(ports,p)[0].name,name)
 }
 const now=Date.now(),p=[-71.05,42.35],port={name:'Boston',p}
 const obs=(age,type=60)=>({geometry:{coordinates:p},properties:{name:'Test',type,kind:'vessel',
  source:'aishub',position_at:new Date(now-age).toISOString(),mmsi:123456789,sog:0}})
 const ships=observations({features:[obs(300000),obs(0,30),obs(8000)]},now)
 assert.equal(ships.length,1)
 assert.equal(navCheck.docked(port,navCheck.reports(ships)).o,ships[0])
 assert.equal(navCheck.docked({p:[0,0]},navCheck.reports(ships)),null)
 const ac={hex:'cab123',flight:'JBU546',lat:40,lon:-73,alt_baro:4100,gs:310,seen_pos:2}
 assert.equal(avio({ac:[ac,{...ac,seen_pos:121}],now},now).length,1)
 const frame=frameAt(p)
 const make=(steps=[])=>({code:'Ok',routes:[{legs:[{steps}],geometry:{coordinates:[[0,0],[0,-80],[140,-80],[140,140]].map(q=>frame.geo(q))}}]})
 assert.throws(()=>navCheck.buildRoute(make([{mode:'ferry'}]),p,port),/ferry/)
 assert.throws(()=>navCheck.buildRoute(make(),[0,0],port),/100 km/)
 assert.throws(()=>navCheck.buildRoute(make(),p,{p:[0,0]}),/coastal/)
 for(const dt of [.05,1/60,1/120]){
  const route=navCheck.buildRoute(make(),p,port),car={speed:0,yaw:0,odo:0}
  for(let j=0;j<120/dt&&!route.arrived;j++){
   navCheck.guide(car,route,frame,true,dt)
   assert.ok(Math.min(Math.abs(car.x),Math.abs(car.z+80),Math.abs(car.x-140))<.005)
  }
  assert.ok(route.arrived&&car.speed===0&&Math.abs(car.odo-route.meters)<.001)
  assert.ok(gap(frame.geo([car.x,car.z]),route.end)<.001)
 }
 console.log('Local drop, port ranking, road turns, braking, ferry rejection, cameras and report age passed.')
}

import {placeIndex} from './gazetteer.js'
import {coordinate,nearby as withinRadius} from './survey.js'
import {geojson} from './field.js'
{
 const db=placeIndex(Array.from({length:13},(_,i)=>readFileSync(new URL('world-'+String(i).padStart(2,'0')+'.tsv',import.meta.url),'utf8')))
 assert.equal(db.places.length,35445)
 assert.equal(db.places.filter(o=>o.kind==='country').length,250)
 assert.equal(new Set(db.places.map(o=>o.id)).size,35445)
 for(const o of db.places)assert.ok(Math.abs(o.p[0])<=180&&Math.abs(o.p[1])<=90&&Number.isFinite(o.range))
 const place=db.search('Knoxville, Tennessee')[0]
 assert.equal(place.id,db.search('Knoxville TN')[0].id)
 assert.equal(place.region,'Tennessee')
 assert.equal(db.search('Honduras')[0].capital,'Tegucigalpa')
 assert.equal(db.search('Cuba')[0].capital,'Havana')
 assert.equal(db.search('La Habana')[0].code,'CU')
 assert.equal(db.search('Chamelecon')[0].code,'HN')
 assert.equal(db.search('San Pedro Sula')[0].code,'HN')
 assert.equal(coordinate('88,99'),undefined)
 assert.deepEqual(coordinate('35.9, -83.9').p,[-83.9,35.9])
 assert.equal(withinRadius([{p:[179.99,0]}],[-179.99,0],3000).length,1)
 const path=[[1,1],[2,1],[2,2],[1,1]]
 const doc={place,cities:[db.search('Tegucigalpa')[0]],lines:[{path}],buildings:[{path,height:12}],weather:{current:{temperature_2m:14}}}
 const collection=JSON.parse(JSON.stringify(geojson(doc)))
 assert.equal(collection.type,'FeatureCollection')
 assert.equal(collection.features[0].properties.weather.current.temperature_2m,14)
 assert.deepEqual(collection.features.map(f=>f.geometry.type),['Point','Point','LineString','Polygon'])
 assert.deepEqual(collection.features[0].geometry.coordinates,place.p)
 assert.deepEqual(collection.features.at(-1).geometry.coordinates,[path])
 console.log('Place index, aliases, antimeridian search, and GeoJSON serialization passed.')
}

import {links as imageryLinks,checks as photoSites,closestCheck} from './compare.js'
{
 const expected=['35.960640,-83.920740','23.133020,-82.383040','15.505850,-88.025880']
 for(const [i,site] of photoSites.entries()){
  const urls=imageryLinks(site.p,510,814)
  const map=new URL(urls.satellite).searchParams,pano=new URL(urls.street).searchParams
  assert.equal(map.get('center'),expected[i])
  assert.equal(map.get('zoom'),'18')
  assert.equal(map.get('basemap'),'satellite')
  assert.equal(pano.get('viewpoint'),expected[i])
  assert.equal(pano.has('heading'),false)
  assert.equal(closestCheck(site.p),site)
  const data=geojson({place:site,comparison:urls})
  assert.deepEqual(data.comparison,urls)
 }
 assert.equal(closestCheck([0,0]),undefined)
 for(const [angle,heading] of [[-Math.PI/2,'270'],[-.001,'0'],[Math.PI*4.5,'90']]){
  const urls=imageryLinks(photoSites[0].p,400,814,angle)
  assert.equal(new URL(urls.street).searchParams.get('heading'),heading)
 }
 console.log('Comparison coordinates, view scale, bearings and export passed.')
}

import {trials as walkSites,parkTrial,beginWalk,walkStep,streetAt,dist as walkDist} from './streets-walk.js'
import {section,applyStreets,metres} from './lanes.js'
import {decodeStreets} from './street-source.js'
import {decode as decodeFoot,restoreContext} from './district.js'
import {plan as footPlan} from './footpath.js'
{
 assert.equal(section({}).lanes,null)
 assert.equal(section({width:'7.4'}).widthSource,'mapped')
 assert.ok(Math.abs(metres("10'6\"")-3.2004)<1e-5)
 const road=section({lanes:'4','median:width':'2','lanes:forward':'2','width:lanes':'3|3|3.2|3.2','turn:lanes:backward':'left|through','turn:lanes:forward':'through|right'})
 assert.equal(road.widthSource,'lanes')
 assert.ok(Math.abs(road.width-14.4)<1e-8)
 assert.deepEqual(road.layout.map(l=>l.turn),['through','left','through','right'])
 assert.equal(road.median,2)
 for(const [i,site] of walkSites.entries()){
  const file=new URL('./streets-'+site.slug+'.json',import.meta.url)
  const data=decodeStreets(JSON.parse(readFileSync(file,'utf8')))
  const d=applyStreets(restoreContext(frameAt(site.p),data.context),data)
  assert.ok(d.lots.length>100)
  const s=parkTrial(d,site),parked={...s},land={obstacles:[]}
  assert.ok(s)
  const a=beginWalk({s,yaw:s.yaw,trial:site,patch:{d,land}})
  assert.equal(a.target.id,site.id)
  const st=streetAt(d,a.s)
  assert.equal(st.r.lanes,[2,3,null][i])
  assert.equal(st.r.widthSource,'estimated')
  if(!i)assert.ok(st.cross?.signals&&st.cross.marked)
  for(const goal of [a.target,a.door]){
   a.path=footPlan(d,land,s,a.s,goal)
   assert.ok(a.path.length>1)
   a.index=1;a.target=goal;a.autowalk=true;a.arrived=false
   for(let j=0;j<900&&!a.arrived;j++)walkStep(a,.1,()=>false,0)
   assert.ok(a.arrived&&walkDist(a.s,a.path.at(-1))<1e-5)
   if(goal===a.door||!goal.terminal)assert.ok(walkDist(a.s,goal)<.5)
   else assert.ok(walkDist(a.s,goal)<10&&!d.blocked(a.s.x,a.s.z))
   assert.deepEqual(s,parked)
  }
  console.log(site.slug,'street section and round trip passed.')
 }
}

// Manual takeover invalidates the route. Leaving the stop clears arrival,
// and returning to the car must never advance the parked vehicle.
{
 const site=walkSites[0],d=applyStreets(decodeFoot(frameAt(site.p),[]),decodeStreets(JSON.parse(readFileSync(new URL('./streets-knoxville.json',import.meta.url),'utf8'))))
 const s=parkTrial(d,site),land={obstacles:[]},parked={...s}
 const a=beginWalk({s,yaw:s.yaw,trial:site,patch:{d,land}})
 a.path=footPlan(d,land,s,a.s,a.target)
 a.autowalk=true
 for(let j=0;j<900&&!a.arrived;j++)walkStep(a,.1,()=>false,0)
 assert.ok(a.arrived)
 walkStep(a,.72,k=>k==='back',0)
 assert.ok(a.dirty&&!a.arrived&&!a.autowalk)
 assert.deepEqual(s,parked)
 const fallback=decodeFoot(frameAt(site.p),[])
 fallback.tileStops=[{id:'tile-test',tags:{highway:'bus_stop'},p:site.p}]
 fallback.roads=[{x:-50,z:0,dx:1,dz:0,len:100,width:7}]
 applyStreets(fallback,null)
 assert.equal(fallback.stops[0].kind,'tile')
 assert.equal(fallback.roads[0].lanes,null)
 assert.equal(fallback.roads[0].widthSource,'estimated')
 console.log('Manual departure and tile-only transit fallback passed.')
}
