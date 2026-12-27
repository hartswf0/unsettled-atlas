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
