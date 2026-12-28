import {nearIndex} from './lanes.js'
import {span,inside,nearest} from './district.js'
import {stop} from './earth.js'
const tau=Math.PI*2
// Local ground is deliberately flat. Mapped centerlines determine pavement,
// the street layer adds tagged OSM road sections. Furniture is illustrative.
export function avenue(T,d,root){
 const map=document.createElement('canvas'),c=map.getContext('2d')
 map.width=map.height=2048
 const k=map.width/(span*2)
 c.scale(k,k);c.translate(span,span)
 let state=713
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 c.fillStyle='#a7b87c';c.fillRect(-span,-span,span*2,span*2)
 function polygon(l,paint){
  c.fillStyle=paint;c.beginPath();l.ring.forEach(([x,z])=>c.lineTo(x,z));c.closePath();c.fill()
 }
 for(const l of d.green)polygon(l,'#83ac68')
 for(const l of d.lots)polygon(l,'#808577')
 c.lineJoin=c.lineCap='round'
 function stripe(r,w,col,offset=0,inset=0){
  if(r.len<inset*2)return
  let x=r.x-r.dz*offset,z=r.z+r.dx*offset
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x+r.dx*inset,z+r.dz*inset)
  c.lineTo(x+(r.len-inset)*r.dx,z+(r.len-inset)*r.dz);c.stroke()
 }
 const {roads}=d
 for(const r of d.walks)stripe(r,r.width||1.6,'#dfcda5')
 for(const l of d.water)polygon(l,'#489fa7')
 for(const r of roads)stripe(r,r.width+4.3,'#a89d8d')
 for(const r of roads)stripe(r,r.width+3.9,'#dfd1b8')
 for(const r of roads)stripe(r,r.width+.6,'#625e58')
 for(const r of roads)stripe(r,r.width,r.width>=7?'#666b70':'#777a75')
 if(d.crossings){
  for(const r of roads)if(r.median)stripe(r,r.median,'#a8aa85',r.medianOffset)
  for(const a of d.areas)polygon(a,'#d2c9ab')
 }
 // Segment joins in the vector tile can occur anywhere along a street.
 // Only draw zebra bars where another full-sized road crosses at an angle.
 // Batch paint as raised quads to keep 14 cm lines sharp down to street level.
 const coords=[],colors=[],ivory=new T.Color(0xf4eee0),yellow=new T.Color(0xffbf42)
 function paint(r,a,b,u,v,col){
  for(const [t,q] of [[a,u],[a,v],[b,v],[a,u],[b,v],[b,u]]){
   coords.push(r.x+r.dx*t-r.dz*q,.012,r.z+r.dz*t+r.dx*q)
   colors.push(col.r,col.g,col.b)
  }
 }
 // The legacy study has its own illustrative crossings. New street patches
 // use mapped nodes or crossing footways only. Unmarked remains unmarked.
 const nodes=[]
 if(d.crossings){
  const junctions=new Map()
  for(const r of roads)for(const a of [0,r.len]){
   const x=r.x+a*r.dx,z=r.z+a*r.dz,key=Math.round(x*5)+','+Math.round(z*5)
   let hit=junctions.get(key)
   if(!hit){hit={x,z,n:0,size:0};junctions.set(key,hit)}
   hit.n++;hit.size=Math.max(hit.size,r.width*.52)
  }
  for(const n of junctions.values())if(n.n>2)nodes.push(n)
  for(const o of d.crossings){
   nodes.push({...o,size:2.15})
   if(!o.marked)continue
   const r={...o.r,x:o.x,z:o.z},half=r.width/2-.12
   const marks=o.tags['crossing:markings']
   if(marks==='lines'||marks==='ladder'||!marks||marks==='yes'){
    for(const u of [-1.46,1.46])paint(r,u-.08,u+.08,-half,half,ivory)
   }
   if(marks==='lines'||marks==='yes'||!marks&&o.tags.crossing!=='zebra')continue
   const n=Math.max(2,Math.round(2*half/.96)),step=2*half/n
   for(let i=0;i<n;i++){
    const v=-half+step*(i+.5)
    paint(r,-1.27,1.27,v-step*.28,v+step*.28,ivory)
   }
  }
 }else for(const r of roads){
  if(r.width<7||r.cls==='motorway')continue
  for(const s of roads){
   if(s===r||s.width<7||s.bridge!==r.bridge)continue
   const det=r.dx*s.dz-r.dz*s.dx
   if(Math.abs(det)<.66)continue
   const x=s.x-r.x,z=s.z-r.z,u=(x*s.dz-z*s.dx)/det,v=(x*r.dz-z*r.dx)/det
   if(u<-.4||u>r.len+.4||v<-.4||v>s.len+.4)continue
   const px=r.x+u*r.dx,pz=r.z+u*r.dz
   if(nodes.some(q=>Math.hypot(q.x-px,q.z-pz)<10))continue
   nodes.push({x:px,z:pz})
   for(const [a,b,t] of [[r,s,u],[s,r,v]]){
    for(const sign of [1,-1]){
     if((sign===1?a.len-t:t)<b.width/2+5)continue
     const lead=t+sign*(b.width/2+2.65)
     for(let j=-a.width/2+.65;j<a.width/2-.3;j+=1.04)paint(a,lead-1.25,lead+1.25,j,j+.53,ivory)
    }
   }
  }
 }
 // Draw a single set of lane arrows per directed approach. Coordinates
 // in the arrow are longitudinal and transverse in the driver's frame.
 function arrows(r,t,l){
  const dir=l.dir
  const stroke=(a,u,b,v,w=.16)=>{
   const len=Math.hypot(b-a,v-u),s=(b-a)*dir/len,q=(v-u)*dir/len
   const x=r.x+r.dx*(t+a*dir)-r.dz*(l.offset+u*dir)
   const z=r.z+r.dz*(t+a*dir)+r.dx*(l.offset+u*dir)
   paint({x,z,dx:r.dx*s-r.dz*q,dz:r.dz*s+r.dx*q},0,len,-w/2,w/2,ivory)
  }
  function tip(a,u,da,du){
   for(const s of [-1,1])stroke(a,u,a-.46*da+s*.24*du,u-.46*du-s*.24*da,.17)
  }
  const turns=l.turn.split(';').filter(v=>v==='through'||v.includes('left')||v.includes('right'))
  if(!turns.length)return
  stroke(-1.65,0,.15,0,.21)
  for(const turn of turns){
   if(turn==='through'){
    stroke(.08,0,1.56,0,.21);tip(1.56,0,1,0)
   }else{
    const side=turn.includes('left')?-1:1
    if(turn.startsWith('slight')||turn.startsWith('merge')){
     stroke(.04,0,1.05,side*.85);tip(1.05,side*.85,.77,side*.65)
    }else{
     stroke(.08,0,.08,side*1.06,.2);tip(.08,side*1.06,0,side)
    }
   }
  }
 }
 const approaches=new Map()
 c.lineCap='butt'
 for(const r of roads){
  if(r.width<7&&!r.lanes)continue
  const near=nodes.filter(n=>Math.abs(n.x-r.x)<r.len+40&&Math.abs(n.z-r.z)<r.len+40&&Math.abs((n.x-r.x)*r.dz-(n.z-r.z)*r.dx)<(n.size||7.8))
  const skip=t=>near.some(n=>(n.x-r.x-r.dx*t)**2+(n.z-r.z-r.dz*t)**2<(n.size||7.8)**2)
  for(let t=0;t<r.len;t+=3){
   const end=Math.min(t+3,r.len)
   if(skip((t+end)*.5))continue
   for(const dir of [-1,1]){
    const q=dir*(r.width/2-.29)
    paint(r,t,end,q-.07,q+.07,ivory)
   }
  }
  if(d.crossings){
   for(let i=1;i<r.layout.length;i++){
    const a=r.layout[i-1],b=r.layout[i]
    const split=a.dir!==b.dir,q=b.offset-b.width/2
    if(split&&r.median)continue
    const interval=split?1.8:6
    for(let t=0;t<r.len;t+=interval){
     const end=Math.min(t+(split?interval:2.5),r.len)
     if(!skip((t+end)/2))paint(r,t,end,q-.075,q+.075,split?yellow:ivory)
    }
   }
   if(r.len>5)for(const l of r.layout)if(l.dir&&l.turn){
    const key=r.id+'/'+l.dir
    for(let a=Math.min(14,r.len*.5);a>=2;a-=2){
     const t=l.dir>0?r.len-a:a
     if(skip(t)||skip(t-1.65)||skip(t+1.65))continue
     if(l.dir>0||!approaches.has(key))approaches.set(key,{r,t,dir:l.dir})
     break
    }
   }
  }else for(let t=0;t<r.len;t+=7)if(!skip(t+1.5))paint(r,t,Math.min(t+3,r.len),-.09,.09,r.one?ivory:yellow)
 }
 for(const {r,t,dir} of approaches.values())for(const l of r.layout)if(l.dir===dir&&l.turn)arrows(r,t,l)
 const paintMesh=new T.BufferGeometry()
 paintMesh.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 paintMesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 paintMesh.computeVertexNormals()
 const lines=new T.Mesh(paintMesh,new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
 lines.receiveShadow=true;root.add(lines)
 const groundTex=new T.CanvasTexture(map)
 groundTex.colorSpace=T.SRGBColorSpace;groundTex.anisotropy=4
 const ground=new T.Mesh(new T.PlaneGeometry(span*2,span*2),new T.MeshLambertMaterial({map:groundTex}))
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;root.add(ground)
 // Instance irregular clusters, offset crowns and split leaders.
 const parts={wood:[],leaf:[],box:[],pole:[]},trees=[],obstacles=[]
 const dummy=new T.Object3D()
 function piece(type,x,y,z,w,h,l,color,yaw=0,tilt=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,l);dummy.rotation.set(0,yaw,tilt,'YXZ')
  dummy.updateMatrix();parts[type].push([dummy.matrix.clone(),color])
 }
 if(d.crossings)streetFurniture(d,piece,obstacles)
 const nearRoad=nearIndex(roads,42)
 const greens=[0x466f46,0x62864a,0x91a94b,0x35725a,0x809943,0xafaf4e,0x669447]
 function space(x,z,road=true){
  if(x*x+z*z>318**2||d.blocked(x,z))return false
  if(d.stops?.some(s=>(s.x-x)**2+(s.z-z)**2<8)||d.crossings?.some(s=>(s.x-x)**2+(s.z-z)**2<(s.r.width/2+2)**2))return false
  const near=nearRoad(x,z)
  return (!road||!near||near.d>near.r.width*.5+1.15)&&!trees.some(q=>Math.hypot(q[0]-x,q[1]-z)<5)
 }
 function tree(x,z){
  const tall=5+rand()*5,breadth=1.5+rand()*1.3
  trees.push([x,z]);obstacles.push([x,z,.28])
  piece('wood',x,tall*.33,z,.19,tall*.66,.19,0x61473a)
  const color=greens[Math.floor(rand()*greens.length)],skew=rand()*tau
  for(let i=0;i<5;i++){
   const a=i*2.399+skew,y=tall*(.61+.05*i),v=i===4?0:breadth*.63
   const r=breadth*(.57+rand()*.36)
   if(i<3)piece('wood',x+Math.cos(a)*v*.48,y*.76,z+Math.sin(a)*v*.48,.095,Math.hypot(v,y*.43),.09,0x71503d,-a,-Math.atan2(v,y*.43))
   piece('leaf',x+Math.cos(a)*v,y,z+Math.sin(a)*v,r,r*(1.04+rand()*.55),r*.95,color,a,rand()*.4)
  }
 }
 for(const r of roads)if(r.width>=7&&r.cls!=='motorway'&&!r.bridge){
  state=r.seed??state
  for(const s of [-1,1])for(let t=8;t<r.len-3;t+=13+rand()*8){
   const v=s*(r.width/2+2.85),x=r.x+r.dx*t-r.dz*v,z=r.z+r.dz*t+r.dx*v
   if(!space(x,z))continue
   if(rand()<.24){
    const yaw=Math.atan2(-r.dz,r.dx)
    piece('pole',x,3.25,z,.085,6.5,.085,0x233745)
    piece('box',x+r.dz*s*.85,6.5,z-r.dx*s*.85,.15,.13,1.8,0x233745,yaw)
    piece('box',x+r.dz*s*1.88,6.46,z-r.dx*s*1.88,.53,.19,.8,0xffdfa2,yaw)
    obstacles.push([x,z,.12])
   }else tree(x,z)
  }
 }
 for(let i=0;i<1200&&trees.length<440;i++){
  const x=(rand()-.5)*600,z=(rand()-.5)*600
  if((rand()<.18||d.green.some(l=>inside(x,z,l)))&&space(x,z))tree(x,z)
 }
 // A canopy is a modeled landmark in the Atlanta study, beside the real pin.
 const [sx,sz]=d.frame.local(stop),atStop=!!roads.length&&Math.hypot(sx,sz)<300
 let shelter
 if(atStop){
  const r=nearest(sx,sz,roads),a=Math.atan2(-r.r.dz,r.r.dx)
  function part(u,v,y,w,h,l,color){piece('box',r.x+r.r.dx*u-r.r.dz*v,y,r.z+r.r.dz*u+r.r.dx*v,w,h,l,color,a)}
  const v=r.r.width*.5+1.35
  for(const u of [-2,2])part(u,v,1.32,.13,2.64,.14,0x172e3a)
  shelter=[r.x-r.r.dz*v,r.z+r.r.dx*v]
  for(let u=-2;u<=2;u+=.5)obstacles.push([r.x+r.r.dx*u-r.r.dz*v,r.z+r.r.dz*u+r.r.dx*v,.47])
  part(0,v,2.72,5,.22,2.42,0xf27329)
  part(0,v,.53,3.6,.15,.66,0xf8952c)
  part(0,v+.48,1.35,3.8,1.8,.12,0x315063)
  for(let i=-1;i<2;i++)part(i*1.25,v+.38,1.44,1.1,1.27,.04,0x97d2cb)
  part(3,v,1.6,.1,3.2,.1,0x1e3948)
  part(3,v,2.8,.82,.8,.12,0xffb03b)
 }
 const shapes={leaf:new T.IcosahedronGeometry(1,0),wood:new T.CylinderGeometry(.62,1,1,6),pole:new T.CylinderGeometry(.7,1,1,6),box:new T.BoxGeometry()}
 for(const [id,rows] of Object.entries(parts)){
  if(!rows.length)continue
  const mesh=new T.InstancedMesh(shapes[id],new T.MeshLambertMaterial(),rows.length)
  rows.forEach(([m,color],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(color))})
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
 }
 return {map,obstacles,atStop,sx,sz,shelter}
}

// Roadside pieces share the existing instancing pools and the local metre frame.
// Signals are unlit. Neither the installation geometry nor the phase is live.
function streetFurniture(d,piece,obstacles){
 const dark=0x162839,cream=0xf9f5df,steel=0x56606b,teal=0x006b85
 for(const o of d.stops){
  const near=nearest(o.x,o.z,d.roads),a=near?Math.atan2(-near.r.dz,near.r.dx):0
  const dx=Math.cos(a),dz=-Math.sin(a)
  let x=o.x,z=o.z
  if(near&&o.terminal&&d.blocked(x,z)){
   // Preserve the OSM centroid, but place the visible sign on its street side.
   const n=Math.max(1,near.d)
   for(let t=.4;t<n;t+=.2){
    const a=o.x+(near.x-o.x)*t/n,b=o.z+(near.z-o.z)*t/n
    if(!d.blocked(a,b)){x=a;z=b;break}
   }
  }
  if(near&&!o.pin&&o.tags.public_transport==='stop_position'&&near.d<2){
   x=near.x-dz*(near.r.width/2+.6);z=near.z+dx*(near.r.width/2+.6)
  }
  obstacles.push([x,z,.07])
  const bus=(u,y,w,h,l,color)=>piece('box',x+u*dx,y,z+u*dz,w,h,l,color,a)
  piece('pole',x,1.33,z,.085,2.66,.085,dark)
  bus(0,2.56,.78,.97,.11,cream)
  bus(0,2.56,.7,.89,.13,teal)
  bus(0,2.56,.49,.58,.15,cream)
  bus(0,2.63,.415,.24,.17,dark)
  for(const s of [-1,1]){
   bus(s*.16,2.23,.1,.13,.15,cream)
   bus(s*.15,2.37,.075,.065,.17,teal)
  }
  if(o.tags.shelter==='yes'){
   for(let k=-3.55;k<=-1;k+=.42)obstacles.push([x+k*dx,z+k*dz,.26])
   for(const k of [-3.55,-1])bus(k,1.28,.1,2.56,.12,dark)
   bus(-2.28,2.62,3.2,.17,1.85,teal)
   bus(-2.28,.49,2.46,.13,.5,steel)
   for(const k of [-3.2,-1.35])bus(k,.22,.1,.44,.36,dark)
  }
 }
 for(const r of d.barriers||[]){
  const a=Math.atan2(-r.dz,r.dx),guard=r.tags.barrier==='guard_rail'
  piece('box',r.x+.5*r.dx*r.len,guard?.62:.36,r.z+.5*r.dz*r.len,r.len,guard?.28:.72,r.width,guard?0x929da2:0xbcb7ae,a)
  for(let i=0;i<r.len;i+=.44)obstacles.push([r.x+r.dx*i,r.z+r.dz*i,r.width*.5])
  if(guard)for(let i=.3;i<r.len;i+=3.4)piece('pole',r.x+r.dx*i,.3,r.z+r.dz*i,.08,.6,.09,steel)
 }
 const placements=[]
 for(const o of [...d.signals,...d.crossings.filter(c=>c.signals),...d.signs]){
  if(placements.some(p=>(o.x-p.x)**2+(o.z-p.z)**2<20))continue
  placements.push(o)
  const r=o.r,a=Math.atan2(-r.dz,r.dx),side=r.one===-1?-1:1,v=side*(r.width*.5+.52)
  const isStop=o.tags.highway==='stop'
  function box(y,q,w,h,l,col){piece('box',o.x-r.dz*q,y,o.z+r.dx*q,w,h,l,col,a)}
  const height=isStop?2.5:5.55
  piece('pole',o.x-r.dz*v,height/2,o.z+r.dx*v,.105,height,.105,steel)
  obstacles.push([o.x-r.dz*v,o.z+r.dx*v,.09])
  if(isStop){
   box(2.4,v,.08,.75,.75,cream);box(2.4,v,.1,.65,.65,0xbd312c);box(2.4,v,.11,.1,.41,cream)
  }else{
   const q=v*.47
   box(5.51,(v+q)/2,.1,.1,Math.abs(v-q)+.46,steel)
   box(4.99,q,.34,1.08,.42,dark)
   for(let i=0;i<3;i++)box(5.3-i*.31,q,.36,.2,.2,[0x61291d,0x67512c,0x224637][i])
  }
 }
 for(const o of [...d.islands,...d.crossings.filter(o=>o.island&&!o.r.one)]){
  const r=o.r,a=Math.atan2(-r.dz,r.dx)
  for(const s of [-1,1]){
   const x=o.x+s*r.dx*3.02,z=o.z+s*r.dz*3.02
   obstacles.push([x,z,.15])
   piece('box',x,.086,z,2.75,.17,1.45,0xd5c8ad,a)
   piece('pole',x,.65,z,.1,.99,.1,0xd5913f)
  }
 }
}
