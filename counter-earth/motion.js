import {clamp} from './earth.js'
import {span,projectOn} from './district.js'
export function onRoad(state,d){
 for(const r of d.roads)if(projectOn(state.x,state.z,r).d<r.width*.5+.6)return true
 return false
}
export function contact(x,z,yaw,d,obstacles){
 const dx=Math.sin(yaw),dz=-Math.cos(yaw)
 if(Math.max(Math.abs(x),Math.abs(z))>span-60)return 'edge'
 for(const s of [-1.85,0,1.85]){
  const u=x+dx*s,v=z+dz*s
  if(d.blocked(u,v)||d.blocked(u+dz*.84,v-dx*.84)||d.blocked(u-dz*.84,v+dx*.84))return 'wall'
 }
 for(const [u,v,r] of obstacles){
  if(Math.abs(u-x)>3||Math.abs(v-z)>3)continue
  if(Math.abs((u-x)*dz-(v-z)*dx)<.89+r&&Math.abs((u-x)*dx+(v-z)*dz)<2.06+r)return 'tree'
 }
 return ''
}
// Rear-axle kinematic bicycle integrated at up to 1/90 s per step.
// Inverse steering authority at speed caps lateral acceleration.
export function move(s,input,dt,d,obstacles){
 const start=s.speed
 const road=onRoad(s,d)
 const n=Math.max(1,Math.ceil(dt*90)),t=dt/n
 for(let i=0;i<n;i++){
  const braking=input.brake||s.speed*input.throttle<0
  const maxSteer=Math.min(.59,Math.atan(2.56*7/(s.speed*s.speed+.01)))
  const target=maxSteer*input.turn
  s.steer+=clamp(target-s.steer,-t*2.25,t*2.25)
  if(!input.throttle||braking){
   const amount=t*(braking?9:road?2.8:5.5)
   s.speed-=Math.sign(s.speed)*Math.min(Math.abs(s.speed),amount)
  }else{
   const limit=input.throttle<0?-4.5:road?14.5:4
   s.speed+=clamp(limit-s.speed,-6*t,4.8*t)
  }
  const ds=s.speed*t
  if(!ds)continue
  const yaw=s.yaw+ds*Math.tan(s.steer)/2.56
  const x=s.x+ds*Math.sin((s.yaw+yaw)*.5)+1.28*(Math.sin(yaw)-Math.sin(s.yaw))
  const z=s.z-ds*Math.cos((s.yaw+yaw)*.5)-1.28*(Math.cos(yaw)-Math.cos(s.yaw))
  const hit=contact(x,z,yaw,d,obstacles)
  if(hit){s.hit=hit;s.speed=0;break}
  s.x=x;s.z=z;s.yaw=yaw;s.odo+=ds;s.hit=''
 }
 s.accel=clamp((s.speed-start)/Math.max(.001,dt),-12,12)
}

// The first approach to the study has a parking assist. Only engage when
// moving toward the pin on a path that passes within the arrival circle.
export function parking(s,land,assist){
 if(!land.atStop||assist.done)return false
 if(!assist.braking){
  const x=land.sx-s.x,z=land.sz-s.z
  const front=x*Math.sin(s.yaw)-z*Math.cos(s.yaw)
  const side=x*Math.cos(s.yaw)+z*Math.sin(s.yaw)
  if(s.speed<=0||front<0||front>4+s.speed*s.speed/18||Math.abs(side)>12)return false
  assist.braking=true
 }
 if(!s.speed)assist.done=true
 return true
}

// Keep a separate time base for controls. Flush at each input edge as well
// as on render, so a slow frame does not lose a whole press or release.
export function advance(s,seconds,d,land,assist,down,pulses){
 const active=k=>[...down.values()].includes(k)||pulses.has(k)
 let distance=0
 for(let left=seconds;left>1e-6;){
  const h=Math.min(left,1/30)
  const brake=parking(s,land,assist)||assist.done&&!assist.released
  if(assist.done&&!down.size)assist.released=true
  const turn=+active('right')-active('left')
  const throttle=brake?0:+active('go')-active('back')
  const start=s.odo
  move(s,{throttle,turn,brake},h,d,land.obstacles)
  distance+=Math.abs(s.odo-start)
  for(const [k,sec] of pulses)if(sec<=h)pulses.delete(k);else pulses.set(k,sec-h)
  left-=h
 }
 return distance
}
