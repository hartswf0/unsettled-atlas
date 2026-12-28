// Official Maps URLs. Images remain with their provider. The Atlas uses
// [longitude, latitude], while Maps parameters expect latitude first.
import {clamp,D} from './earth.js'
import {gap} from './course.js'
export const checks=[
 {slug:'knoxville',name:'Knoxville',p:[-83.92074,35.96064],note:'The median and crossing match Street View. The 3D drive omits overhead signals and balconies.'},
 {slug:'havana',name:'Havana',p:[-82.38304,23.13302],note:'Look east of Avenida Universidad for the oval stadium and the curved, pale grandstand. The atlas outlines omit some stadium structures.'},
 {slug:'san-pedro-sula',name:'San Pedro Sula',p:[-88.02588,15.50585],note:'Look southeast for Parque Central. The street grid matches, but many small roofs lack separate outlines.'}
]
export const headingDegrees=angle=>Math.round((angle/D%360+360)%360)%360
export function links(p,r,h,angle){
 const point=p[1].toFixed(6)+','+p[0].toFixed(6)
 const mpp=2*Math.tan(27*D)*r/Math.max(1,h)
 const zoom=clamp(Math.round(Math.log2(156543.033928*Math.cos(p[1]*D)/mpp)),1,20)
 function url(params){return 'https://www.google.com/maps/@?'+new URLSearchParams({api:1,...params})}
 const camera=Number.isFinite(angle)?{heading:headingDegrees(angle)}:{}
 return {
  satellite:url({map_action:'map',center:point,zoom,basemap:'satellite'}),
  street:url({map_action:'pano',viewpoint:point,...camera,pitch:0,fov:80})
 }
}
export function closestCheck(p){
 return checks.find(x=>gap(p,x.p)<35)
}
export function compareLinks(container,urls){
 for(const [name,url] of [['Google satellite ↗',urls.satellite],['Street View ↗',urls.street]]){
  const a=document.createElement('a')
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=name
  container.append(a)
 }
}
