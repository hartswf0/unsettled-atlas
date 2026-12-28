// Geocentric metres, geographic angles in degrees. Camera azimuth increases eastward.
import {D,wrap,clamp} from './earth.js'
export const R=6378137
export const mix=(a,b,u)=>a+(b-a)*u
export const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
export const turn=x=>Math.atan2(Math.sin(x),Math.cos(x))
export function gap(a,b){
 const h=Math.sin((b[1]-a[1])*D/2)**2+Math.cos(a[1]*D)*Math.cos(b[1]*D)*Math.sin((b[0]-a[0])*D/2)**2
 return 2*R*Math.asin(Math.sqrt(Math.min(1,h)))
}
export function arc(a,b,t){
 if(t<=0)return a
 if(t>=1)return b
 const f=a[1]*D,g=b[1]*D,l=wrap(b[0]-a[0])*D
 const d=gap(a,b)/R
 if(d<.00001||Math.PI-d<.0001)return [wrap(a[0]+l*t/D),mix(a[1],b[1],t)]
 const A=Math.sin((1-t)*d),B=Math.sin(t*d)
 const x=A*Math.cos(f)+B*Math.cos(g)*Math.cos(l),y=B*Math.cos(g)*Math.sin(l)
 return [wrap(a[0]+Math.atan2(y,x)/D),Math.atan2(A*Math.sin(f)+B*Math.sin(g),Math.hypot(x,y))/D]
}
// Outward and inward travel in logarithmic distance. Move along the
// great circle only when there is enough clearance to see the crossing.
export function transfer(a,b,t,span){
 const peak=Math.max(a.r,b.r,span*.84,1)
 const up=Math.log(peak/a.r),down=Math.log(peak/b.r),sum=up+down
 const pivot=clamp(up/Math.max(.001,sum),.08,.92)
 let r,shift
 if(sum<.01||Math.min(up,down)<.12){
  r=a.r*Math.exp(Math.log(b.r/a.r)*ease(t))
  // Keep the remaining ground distance proportional to the visible field.
  // A time-only pan can still be hundreds of km off target below cloud level.
  const u=ease(t)
  shift=up<down?1-(1-u)*(r/a.r)**1.45:u*(r/b.r)**1.45
 }else{
  r=peak*Math.exp(t<pivot?-up*(1-ease(t/pivot)):-down*ease((t-pivot)/(1-pivot)))
  const pad=clamp(1/Math.sqrt(sum*2),.13,.33)
  const l=Math.max(0,pivot-pad),h=Math.min(1,pivot+pad)
  shift=ease((t-l)/(h-l))
 }
 const pitch=mix(a.pitch,b.pitch,ease(t))
 const loft=ease((r/Math.max(1,Math.min(a.r,b.r))-1)/6)*ease(Math.min(t,1-t)*6)
 return {p:arc(a.p,b.p,shift),wide:mix(a.wide||0,b.wide||0,ease(t)),alt:mix(a.alt,b.alt,shift),r,
  yaw:a.yaw+turn(b.yaw-a.yaw)*ease(t),pitch:mix(pitch,1.50,loft),
  x:mix(a.x,b.x,shift),z:mix(a.z,b.z,shift)}
}
