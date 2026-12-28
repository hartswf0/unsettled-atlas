// Public station directory, sampled on 2026-12-28. No imagery is mirrored.
// Each tuple stores a provider key, site label, longitude and latitude.
// The sample starts with stations listed as active or recently updated.
// Greedy farthest-point selection by geographic coverage within each
// provider avoids filling the mobile scene with neighboring views.
// The refresh field is the app's minimum request interval, not a promise
// that the publisher has a new frame. cameraFrame reads Last-Modified.
const providers={
 us:{
  provider:'USGS',source:'https://apps.usgs.gov/hivis/',prefix:'USA · ',refresh:900,
  image:id=>'https://usgs-nims-images.s3.amazonaws.com/720/'+id+'/'+id+'_newest.jpg'
 },
 uk:{
  provider:'TfL',source:'https://tfl.gov.uk/traffic/status/',prefix:'London · ',refresh:120,
  image:id=>'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/'+id+'.jpg',
  video:id=>'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/'+id+'.mp4'
 },
 fi:{
  provider:'Fintraffic',source:'https://www.digitraffic.fi/en/road-traffic/',prefix:'Finland · ',refresh:300,
  image:id=>'https://weathercam.digitraffic.fi/'+id+'.jpg'
 },
 hk:{
  provider:'Hong Kong Transport Department',prefix:'Hong Kong · ',refresh:120,
  source:'https://data.gov.hk/en-data/dataset/hk-td-tis_2-traffic-snapshot-images',
  image:id=>'https://tdcctv.data.one.gov.hk/'+id+'.JPG'
 },
 // Contains information licensed under the Open Government Licence – British Columbia.
 bc:{
  provider:'DriveBC',source:'https://catalogue.data.gov.bc.ca/dataset/bc-highwaycams',
  prefix:'British Columbia · ',refresh:600,
  image:id=>'https://www.drivebc.ca/images/'+id+'.jpg'
 },
 ca:{
  provider:'Caltrans',source:'https://cwwp2.dot.ca.gov/closed-circuit-television-cameras.html',
  prefix:'California · ',refresh:300,
  image:id=>{
   const sep=id.indexOf('.'),district=id.slice(0,sep),key=id.slice(sep+1)
   return 'https://cwwp2.dot.ca.gov/data/'+district+'/cctv/image/'+key+'/'+key+'.jpg'
  }
 }
}

export function stations(directory){
 const out=[]
 for(const [code,group] of Object.entries(directory)){
  if(!Object.hasOwn(providers,code)||!Array.isArray(group))continue
  const {provider,source,prefix,refresh,image,video}=providers[code]
  for(const [key,title,lon,lat] of group){
   if(!/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(key)||!title||
      !Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>84)continue
   out.push({k:2,id:'lens-'+code+'-'+key,name:prefix+title,p:[lon,lat],lon,lat,
    provider,source,refresh,image:image(key),video:video?.(key)})
  }
 }
 return out
}
export async function lenses(){
 const r=await fetch(new URL('./lenses.json',import.meta.url),{signal:AbortSignal.timeout(16000)})
 if(!r.ok)throw Error('Station directory unavailable')
 return stations(await r.json())
}
