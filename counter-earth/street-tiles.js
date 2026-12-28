// Extract only transit POIs from the already loaded OpenFreeMap PBF tiles.
// These are tile features, not guaranteed OSM object IDs or stop entrances.
// No additional requests. Missing lane fields never imply a lane count.
import {mercLon,ilat} from './earth.js'
export function tileStops(frame,tiles){
 const stops=[],seen=new Set(),n=16384
 for(const {i,j,tile} of tiles){
  const pois=tile.layers.poi
  if(!pois)continue
  for(let k=0;k<pois.length;k++){
   const f=pois.feature(k),m=f.properties,kind=m.subclass
   if(f.type!==1||!(kind==='bus_stop'||kind==='bus_station'))continue
   const tags=kind==='bus_stop'?{highway:kind}:{amenity:kind}
   const name=m.name||m['name:en']
   if(name)tags.name=name
   for(const pts of f.loadGeometry()){
    const {x,y}=pts[0],u=i+x/f.extent,v=j+y/f.extent
    if(Math.hypot(u-frame.u,v-frame.v)*frame.size>404)continue
    const p=[mercLon(u/n),ilat(v/n)],id='tile-'+p.map(q=>q.toFixed(6)).join(',')
    if(seen.has(id))continue
    seen.add(id)
    stops.push({id,p,tags})
   }
  }
 }
 return stops
}
