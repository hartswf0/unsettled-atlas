// Guided test visits start beside an actual OSM stop. Ordinary drops always
// keep the requested location, regardless of the availability of stop data.
import {projectOn,nearest} from './district.js'
import {blocked,plan,exitDoor} from './footpath.js'

import {turn} from './course.js'
export const trials=[
 {slug:'knoxville',name:'Knoxville',id:7756119122,p:[-83.9195072,35.9606173],road:49831083,side:1,along:-5},
 {slug:'havana',name:'Havana',id:2689787779,p:[-82.3864761,23.13419],road:360412672,side:-1,along:0},
 {slug:'san-pedro-sula',name:'San Pedro Sula',id:5228355124,p:[-88.0215132,15.5048038],road:50737277,side:1,along:0}
]
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function parkTrial(d,site){
 const q=nearest(0,0,d.roads.filter(r=>r.id===site.road))
 if(!q)return null
 const {r}=q
 for(const offset of [site.along,0,4,-4,8,-8]){
  const v=site.side*(r.width/2-1.1)
  const x=q.x+r.dx*offset-r.dz*v,z=q.z+r.dz*offset+r.dx*v
  if([-2,0,2].some(a=>d.blocked(x+r.dx*a,z+r.dz*a)))continue
  return {x,z,yaw:Math.atan2(r.dx,-r.dz),speed:0,steer:0,odo:0,accel:0}
 }
 return null
}
export const terminal=o=>o?.tags?.amenity==='bus_station'
const toward=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
export function localStops(d,s){
 return (d.stops||[]).filter(o=>Math.max(Math.abs(o.x),Math.abs(o.z))<333)
  .sort((a,b)=>dist(a,s)-dist(b,s))
}
export function beginWalk(owner){
 const {d,land}=owner.patch,s=exitDoor(d,land,owner.s)
 if(!s)return
 const stops=localStops(d,s)
 const target=stops.find(o=>o.id===owner.trial?.id&&dist(o,s)<60)||stops[0]
 return {k:6,owner,patch:owner.patch,s,p:d.frame.geo([s.x,s.z]),yaw:owner.yaw,
  alt:3.12,name:'On foot',step:0,meters:0,pace:1,target,door:{...s},stops,path:[],index:1,autowalk:false}
}
function ribbon(T,root,path){
 const a=[]
 for(let i=1;i<path.length;i++){
  const u=path[i-1],v=path[i],l=dist(u,v)
  if(l<.001)continue
  const x=(v.x-u.x)/l,z=(v.z-u.z)/l
  function vertex(t,k){a.push(u.x+x*t-z*k,1.583,u.z+z*t+x*k)}
  for(let t=0;t<l;t+=.93){
   const e=Math.min(l,t+.52)
   vertex(t,-.09);vertex(t,.09);vertex(e,0)
   vertex(t,.09);vertex(e,0);vertex(e,.09)
   vertex(t,-.09);vertex(e,0);vertex(e,-.09)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(a,3))
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x33ffcd}))
 root.add(m)
 return m
}
export function clearPath(a){
 if(a.line){a.line.removeFromParent();a.line.material.dispose();a.line.geometry.dispose();a.line=null}
}
// Aim ahead through short turns without cutting the collision-tested path.
function headingAhead(a){
 let last=a.s,remaining=5
 for(let i=a.index;i<a.path.length;i++){
  const b=a.path[i],n=dist(last,b)
  if(n>remaining)return toward(a.s,{x:last.x+(b.x-last.x)*remaining/n,z:last.z+(b.z-last.z)*remaining/n})
  last=b;remaining-=n
 }
 return toward(a.s,last)
}
export function routeTo(T,a,target,returning=false){
 clearPath(a)
 a.paused=false;a.returning=returning;a.target=target;a.autowalk=false;a.arrived=false;a.blocked=false
 a.path=target?plan(a.patch.d,a.patch.land,a.owner.s,a.s,target):[]
 a.index=1
 a.dirty=false
 if(a.path.length>1){
  a.line=ribbon(T,a.patch.root,a.path)
  a.yaw=headingAhead(a)
 }else if(target)a.yaw=toward(a.s,target)
}
export function walkStep(a,seconds,held,look){
 const {d,land}=a.patch
 const advance=+held('go')-held('back'),rotate=+held('right')-held('left')
 if(advance||rotate)a.autowalk=false
 a.blocked=false
 let traveled=0
 for(let t=seconds;t>0;t-=.04){
  const dt=Math.min(.04,t)
  let x,z
  if(a.autowalk){
   const b=a.path[a.index]
   if(!b){a.autowalk=false;break}
   const n=dist(a.s,b)
   if(n<1e-7){a.index++;continue}
   const f=Math.min(1,a.pace*dt/n)
   a.yaw+=turn(headingAhead(a)-a.yaw)*(1-Math.exp(-dt*6))
   x=a.s.x+(b.x-a.s.x)*f;z=a.s.z+(b.z-a.s.z)*f
  }else{
   if(rotate)a.yaw+=rotate*dt*1.58
   if(!advance)break
   const k=a.yaw+look
   x=a.s.x+Math.sin(k)*advance*dt*a.pace;z=a.s.z-Math.cos(k)*advance*dt*a.pace
   a.paused=false;a.arrived=false
   if(!a.dirty){a.dirty=true;clearPath(a)}
  }
  if(blocked(d,land,a.owner.s,x,z)){
   a.autowalk=false;a.blocked=true;a.dirty=true;break
  }
  traveled+=Math.hypot(x-a.s.x,z-a.s.z)
  a.s.x=x;a.s.z=z
  if(a.trialBand){
   const b=a.trialBand
   const delta=(x-b.x)*b.nx+(z-b.z)*b.nz
   const here=Math.abs(delta)<b.width/2&&Math.abs((x-b.x)*b.nz-(z-b.z)*b.nx)<4
   if(here&&!b.inside&&a.autowalk){a.autowalk=false;a.paused=true}
   b.inside=here
  }
 }
 a.meters+=traveled
 a.step+=traveled*5.1
 a.p=d.frame.geo([a.s.x,a.s.z])
 if(!a.dirty&&a.index>=a.path.length&&a.path.length>1)a.autowalk=false
 if(a.target&&(!a.dirty&&a.index>=a.path.length&&a.path.length>1||!a.autowalk&&dist(a.s,a.path.at(-1)||a.target)<.48)){
  a.arrived=true;a.autowalk=false
 }
 return traveled
}
export function streetAt(d,p){
 const q=nearest(p.x,p.z,d.roads)
 if(!q)return
 const r=q.r,t=(p.z-r.z)*r.dx-(p.x-r.x)*r.dz
 const lane=q.d<=r.width/2?(r.layout||[]).findIndex(l=>Math.abs(l.offset-t)<=l.width/2):-1
 const cross=(d.crossings||[]).filter(c=>c.r===r||r.id&&c.r?.id===r.id).sort((a,b)=>dist(a,p)-dist(b,p))[0]
 return {r,q,t,lane,cross:cross&&dist(p,cross)<35?cross:null}
}
export const widthText=r=>(['mapped','lanes'].includes(r.widthSource)?'':'~')+Number(r.width.toFixed(2))+' m'
export const countText=r=>r.lanes?r.lanes+(r.lanes===1?' lane':' lanes'):'Lanes unknown'
export function bandAt({r,q,cross}){
 // Hypothesis only. The outside curbs and OSM attributes never move.
 const lanes=r.layout||[]
 if(lanes.length<2||r.median||cross?.island||r.cls==='motorway')return
 const lane=lanes[Math.floor((lanes.length-1)/2)]
 const center=cross&&dist(cross,q)<9?cross:q,nx=-r.dz,nz=r.dx
 return {road:r,width:lane.width,x:center.x+nx*lane.offset,z:center.z+nz*lane.offset,nx,nz,
  longest:r.width/2+Math.abs(lane.offset)-lane.width/2,lane}
}
export function trialMesh(T,a,band){
 removeTrial(a)
 if(!band)return
 const root=new T.Group()
 root.position.set(band.x,1.5,band.z)
 root.rotation.y=Math.atan2(-band.nz,band.nx)
 const box=(x,y,z,w,h,l,color)=>{
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,l),new T.MeshLambertMaterial({color}))
  mesh.position.set(x,y,z);root.add(mesh)
 }
 box(0,.034,0,band.width,.048,8,0xeba252)
 for(const sign of [-1,1]){
  box(0,.124,sign*2.82,band.width,.22,2.36,0xffd085)
  box(0,.25,sign*2.82,band.width*.84,.06,2,0x4b9c68)
  box(0,.72,sign*1.96,.13,1.16,.13,0xff8534)
  box(0,1.13,sign*1.96,.14,.16,.14,0xffffff)
 }
 a.patch.root.add(root);a.islandMesh=root;a.trialBand=band
}
export function removeTrial(a){
 const root=a.islandMesh
 if(root){root.removeFromParent();root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})}
 a.trialBand=a.islandMesh=null;a.paused=false
}
