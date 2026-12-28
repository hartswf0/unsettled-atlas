// Atlas twinjet, an illustrative narrowbody. +Y up, -Z nose, metres.
// The flight deck is a separate cutaway to keep the view clear through
// the windshield at both portrait and landscape aspect ratios.
export function jet(T){
 const root=new T.Group(),interior=new T.Group()
 const seat=[-.39,.74,-16.1],aim=[seat[0],seat[1]-2.94,seat[2]-10]
 const ink=0x182a3b,deep=0x101921,black=0x090f15,glass=0x112a39,
       white=0xfff5de,milk=0xe9edee,alloy=0x98acb8,hot=0xfa581c,
       sun=0xffa637,slate=0x334454,steel=0x5d737e,blue=0x4bd2ea
 const pi=Math.PI,tau=2*pi,V=(...p)=>new T.Vector3(...p)
 const paints={
  air:new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.13,side:T.DoubleSide}),
  panel:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
  lamp:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 }
 let mode='air'
 const batches=new Map()
 function add(g,c,m=mode){
  if(!batches.has(m))batches.set(m,{positions:[],colors:[],normals:[]})
  const {positions,colors,normals}=batches.get(m)
  const {position:p,normal:n}=g.attributes,rgb=new T.Color(c)
  for(let i=0;i<(g.index?.count??p.count);i++){
   const j=g.index?g.index.getX(i):i
   positions.push(p.getX(j),p.getY(j),p.getZ(j))
   normals.push(n.getX(j),n.getY(j),n.getZ(j))
   colors.push(rgb.r,rgb.g,rgb.b)
  }
  g.dispose()
 }
 function flush(parent){
  for(const [k,b] of batches){
   const g=new T.BufferGeometry()
   for(const [id,data] of [['position',b.positions],['normal',b.normals],['color',b.colors]])
    g.setAttribute(id,new T.Float32BufferAttribute(data,3))
   const mesh=new T.Mesh(g,paints[k])
   mesh.castShadow=parent===root&&k==='air'
   mesh.name=k
   parent.add(mesh)
  }
  batches.clear()
 }
 function box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0,m=mode){
  add(new T.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),c,m)
 }
 function rod(a,b,w,h,c,m=mode){
  const d=V(...b).sub(V(...a)),mid=V(...b).lerp(V(...a),.5)
  const g=new T.BoxGeometry(w,h,d.length())
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),d.normalize()))
  add(g.translate(...mid.toArray()),c,m)
 }
 function tube(a,b,r,c,end=r,m=mode,n=12){
  const d=V(...b).sub(V(...a)),mid=V(...b).lerp(V(...a),.5)
  const g=new T.CylinderGeometry(end,r,d.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
  add(g.translate(...mid.toArray()),c,m)
 }
 function faces(list,c){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(list.flat(2),3))
  g.computeVertexNormals()
  add(g,c)
 }
 function quad(a,b,c,d,col){faces([[a,b,c],[a,c,d]],col)}
 function loft(rings,c){
  const list=[]
  for(let i=1;i<rings.length;i++){
   const a=rings[i-1],b=rings[i]
   for(let j=0;j<a.length;j++){
    const k=(j+1)%a.length
    list.push([a[j],b[j],b[k]],[a[j],b[k],a[k]])
   }
  }
  for(const a of [rings[0],rings.at(-1)])
   for(let j=2;j<a.length;j++)list.push([a[0],a[j-1],a[j]])
  faces(list,c)
 }
 // Vary the centre height of each circumferential station so that the
 // radome sits below the cabin and the tail cone rises above the wing.
 const sections=[[-19.6,.02,-.51],[-19.47,.43,-.51],[-19.1,.85,-.51],
   [-18.41,1.21,-.45],[-17.74,1.43,-.37],[-16.8,1.68,-.2],[-15.83,1.87,-.05],
   [-14.35,1.95,0],[11.8,1.95,0],[13.4,1.82,.1],[15.5,1.42,.36],[17.2,.91,.62],
   [19.1,.43,.92],[19.72,.24,.98]]
 for(const [lo,hi,color] of [[0,1.81,white],[1.81,1.88,sun],[1.88,2.02,hot],[2.02,pi,ink]]){
  for(const s of [-1,1]){
   const count=Math.ceil((hi-lo)*7)
   const pts=[],idx=[]
   for(const [z,r,y] of sections)for(let k=0;k<=count;k++){
    const a=lo+(hi-lo)*k/count,i=pts.length/3
    pts.push(r*s*Math.sin(a),y+r*Math.cos(a),z)
    if(i>count&&k){
     const j=i-count-1
     idx.push(j-1,j,i,i,i-1,j-1)
    }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   g.setIndex(idx);g.computeVertexNormals();add(g,color)
  }
 }
 tube([0,.98,19.72],[0,.98,19.88],.24,steel,.19)
 tube([0,.98,19.88],[0,.98,19.9],.145,deep)
 for(const s of [-1,1]){
  // Windshield panels, window rows, doors and hatch surrounds.
  // Conformal patches sampled around the changing nose section.
  function skin(z,a,extra){
   const i=sections.findIndex(([k])=>k>=z)
   const [z0,r0,y0]=sections[i-1],[z1,r1,y1]=sections[i]
   const t=(z-z0)/(z1-z0),r=r0+(r1-r0)*t+extra
   return [s*Math.sin(a)*r,y0+(y1-y0)*t+Math.cos(a)*r,z]
  }
  function patch(z1,z2,z3,z4,a,b,c,d,color,pad=.019){
   const at=(u,v)=>skin((1-u)*(z1+(z4-z1)*v)+u*(z2+(z3-z2)*v),
                          (1-u)*(a+(d-a)*v)+u*(b+(c-b)*v),pad)
   for(let i=0;i<6;i++)for(let j=0;j<6;j++)
    quad(at(i/6,j/6),at(i/6,(j+1)/6),at((i+1)/6,(j+1)/6),at((i+1)/6,j/6),color)
  }
  patch(-17.76,-16.86,-16.1,-16.94,.035,.97,.715,.032,glass)
  patch(-16.81,-15.81,-15.65,-16.04,1.025,1.21,.94,.754,glass)
  for(let i=0;i<41;i++){
   const z=-12.64+i*.62
   if(Math.abs(z-1)<.58)continue
   box(1.938*s,.23,z,.042,.32,.206,glass,0,0,s*.11)
  }
  for(const z of [-13.6,1,12.7]){
   const panel=(w,a,b,col,d)=>patch(z-w,z+w,z+w,z-w,a,a,b,b,col,d)
   panel(.47,1.04,2.04,steel,.018)
   panel(.43,1.063,2.016,milk,.026)
   panel(.12,1.36,1.52,glass,.033)
  }
  // Stations along the span: leading edge, trailing edge, dihedral,
  // thickness. The trailing flaps and wingtip fence follow the same sweep.
  function wing(rows,color){
   loft(rows.map(([x,a,b,y,h])=>[[x*s,y,a],[x*s,y+h*.54,a+(b-a)*.28],
    [x*s,y+h*.12,b],[x*s,y-h*.27,b-.08],[x*s,y-h*.45,a+.12]]),color)
  }
  wing([[1.25,-4.8,3.95,-.97,1.04],[5.8,-2.71,4.13,-.72,.72],
   [16.66,2.44,4.79,.32,.21],[17.47,2.91,4.86,.56,.18]],milk)
  wing([[17.47,2.91,4.86,.56,.18],[17.94,3.58,4.93,1.53,.14],[18.17,4.19,4.98,2.47,.08]],hot)
  rod([s*5.8,-.71,-2.73],[s*16.68,.33,2.41],.1,.1,alloy)
  rod([s*6.4,-.47,3.23],[s*16.45,.39,4.14],.052,.05,steel)
  for(const x of [7.5,10.5,13.5]){
   const y=-.72+(x-5.8)*.095
   tube([x*s,y-.18,2.97],[x*s,y-.16,4.95],.22,alloy,.14)
   tube([x*s,y-.16,4.95],[x*s,y-.11,5.53],.14,milk,.022)
  }
  wing([[.25,12.64,17.6,.82,.37],[6.98,16.8,18.52,1.64,.16]],white)
  box(s*17.49,.61,3.08,.13,.17,.31,s<0?0xff3831:0x76ffad,0,0,0,'lamp')
  // Engine pylon, flared intake lip, inner fan and hot-section cone.
  const x=5.64*s,y=-2.11
  rod([x,-.75,-1.1],[x,-1.44,-3.69],.63,.71,alloy)
  function casing(profile,c){
   const g=new T.LatheGeometry(profile.map(([z,r])=>new T.Vector2(r,z)),32)
   add(g.rotateX(pi/2).translate(x,y,0),c)
  }
  casing([[-5.03,1.11],[-4.87,1.22],[-4.32,1.25],[-2.34,1.16],[-1.79,1.06]],hot)
  casing([[-4.74,.99],[-5.04,1.01],[-5.1,1.08],[-5.03,1.12],[-4.85,1.23]],milk)
  casing([[-4.76,.99],[-4.24,.98]],steel)
  casing([[-1.79,1.06],[-1.68,1.02],[-1.68,.66],[-.83,.6]],steel)
  casing([[-.83,.61],[-.72,.6],[-.72,.35]],black)
  tube([x,y,-.77],[x,y,-.21],.36,ink,.15)
  tube([x,y,-4.22],[x,y,-4.32],.98,black,.98,'air',28)
  for(let i=0;i<20;i++){
   const p=(r,a)=>[x+r*Math.sin(a+i*tau/20),y+r*Math.cos(a+i*tau/20),-4.34]
   quad(p(.14,0),p(.98,.25),p(.98,.42),p(.14,.26),steel)
  }
  tube([x,y,-4.37],[x,y,-4.82],.22,alloy,.03)
 }
 // Swept vertical fin and contrasting sunburst.
 const fin=(a,b,y,d)=>[[-d,y,a],[d,y,a],[.4*d,y,b],[-.4*d,y,b]]
 loft([fin(9.6,18.45,1.21,.29),fin(12.4,18.58,2.72,.22),fin(16.97,19.53,8.37,.081)],hot)
 for(const s of [-1,1]){
  quad([s*.263,3.21,12.86],[s*.245,3.21,18.68],[s*.183,4.27,18.78],[s*.215,4.27,13.62],sun)
  quad([s*.19,4.5,13.9],[s*.13,4.5,15.58],[s*.09,8.15,19.44],[s*.12,8.15,18.3],white)
 }
 box(0,1.98,-3,.13,.15,.29,0xff3219,0,0,0,'lamp')
 flush(root)

 // Interior dimensions are measured from the captain's eye point.
 mode='panel'
 const cab=new T.Group()
 cab.position.set(...seat);interior.add(cab)
 box(.39,-1.046,-.786,3.03,1.25,.088,ink)
 box(.39,-.399,-.772,3.14,.09,.05,black)
 box(.39,-.416,-.74,3.12,.035,.03,slate)
 for(let j=-3;j<=4;j++){
  const x=.372*j
  box(x,-.382,-.744,.356,.047,.018,deep)
  box(x-.127,-.382,-.732,.043,.007,.008,sun,0,0,0,'lamp')
  for(let i=0;i<3;i++){
   tube([x+i*.05,-.382,-.74],[x+i*.05,-.382,-.716],.014,steel)
   box(x+i*.05,-.375,-.714,.003,.009,.002,white)
  }
 }
 box(.39,.56,-.61,3.04,.21,2.65,slate)
 box(.39,.399,-1.16,3.06,.075,.219,ink)
 box(.39,.412,-1.11,2.52,.127,.32,deep)
 box(.39,.344,-1.18,2.45,.018,.19,steel)
 for(let i=-10;i<=17;i++){
  box(i*.075,.373,-1,.059,.059,.086,ink)
  box(i*.075,.37,-.951,.034,.016,.008,i%4?0x6cb5bf:sun,0,0,0,'lamp')
 }
 // Splayed window posts and a recessed glare shield.
 for(const x of [-.346,.346,1.28]){
  rod([x*.92,-.49,-.85],[x*.83,.495,-1.065],.091,.08,ink)
  rod([x*.92,-.49,-.806],[x*.83,.495,-1.021],.046,.045,slate)
 }
 for(const s of [-1,1]){
  const x=.39+s*1.42
  box(x,-.96,.1,.18,1.15,1.78,slate)
  rod([x,-.42,.17],[x,.63,.17],.17,.12,slate)
  rod([x,-.41,-.06],[x,-.41,-.77],.13,.07,ink)
 }
 flush(cab)
 const tray=new T.Group();cab.add(tray)
 tray.scale.set(.748,.77,.7)
 tray.position.y=-.142
 // Four instrument trays. Buttons are unlit unless they carry telemetry.
 for(const x of [-.633,0,.633,1.266]){
  box(x,-.589,-1.031,.619,.416,.109,deep)
  box(x,-.588,-.973,.593,.397,.025,slate)
  box(x,-.561,-.954,.546,.293,.027,black)
  for(const s of [-1,1]){
   for(let j=0;j<6;j++)box(x+s*.281,-.444-j*.047,-.952,.018,.027,.013,alloy)
   for(let j=0;j<2;j++)
    tube([x+s*.274,-.406-j*.362,-.961],[x+s*.274,-.406-j*.362,-.954],.005,steel)
   tube([x+s*.237,-.747,-.964],[x+s*.237,-.747,-.924],.027,black)
   tube([x+s*.237,-.747,-.924],[x+s*.237,-.747,-.921],.021,steel)
   box(x+s*.237,-.733,-.917,.004,.011,.004,white)
  }
  for(let j=-3;j<=3;j++)box(x+j*.051,-.747,-.952,.042,.025,.02,steel)
 }
 flush(tray)
 const canvas=typeof document==='undefined'?null:document.createElement('canvas')
 let update=()=>{}
 if(canvas){
  canvas.width=960;canvas.height=480
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map,toneMapped:false})
  for(const x of [0,1.266]){
   const display=new T.Mesh(new T.PlaneGeometry(.514,.257),mat)
   display.position.set(x,-.56,-.936);tray.add(display)
  }
  function auxiliary(x){
   const c=document.createElement('canvas');c.width=640;c.height=320
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
   const screen=new T.Mesh(new T.PlaneGeometry(.514,.257),new T.MeshBasicMaterial({map:tex,toneMapped:false}))
   screen.position.set(x,-.56,-.936);tray.add(screen)
   return [c.getContext('2d'),tex]
  }
  const [rose,rTex]=auxiliary(-.633),[tape,tTex]=auxiliary(.633)
  function instruments(track,speed,alt){
   for(const c of [rose,tape]){
    c.fillStyle='#071321';c.fillRect(0,0,640,320);c.textAlign='center'
   }
   // A true course card. No invented bank angle, airspeed or engine data.
   if(track!==null){
    rose.save();rose.translate(320,245)
    for(let n=0;n<360;n+=5){
     rose.save();rose.rotate((n-track)*pi/180)
     rose.fillStyle=cyan;rose.fillRect(-2,-230,4,n%30?12:25)
     if(n%30===0){
      rose.font='bold 22px monospace'
      rose.fillText(({0:'N',90:'E',180:'S',270:'W'})[n]||n,0,-180)
     }
     rose.restore()
    }
    rose.fillStyle=amber;rose.fillRect(-2,-178,4,163)
    rose.beginPath();rose.moveTo(0,-29);rose.lineTo(-21,19);rose.lineTo(0,8);rose.lineTo(21,19);rose.fill()
    rose.restore()
   }
   for(const [x,value,label,unit] of [[161,speed,'GROUND / KT',10],[479,alt,'ALT / FT',100]]){
    tape.fillStyle='#16333f';tape.fillRect(x-129,14,258,290)
    tape.fillStyle=cyan;tape.font='bold 27px monospace';tape.fillText(label,x,48)
    if(!Number.isFinite(value))continue
    for(let i=-2;i<=2;i++){
     const y=183+i*48,n=value-i*unit
     tape.fillStyle=i?cyan:amber;tape.fillRect(x-110,y-10,24,4);tape.fillRect(x+86,y-10,24,4)
     if(n<0&&x===161)continue
     tape.font=i?'24px monospace':'bold 39px monospace'
     tape.fillText(n,x,y)
    }
   }
   rTex.needsUpdate=tTex.needsUpdate=true
  }
  const amber='#ffbe61',cyan='#72eaff',pale='#e1f3fa'
  const text=(str,x,y,size,color=pale)=>{
   ctx.fillStyle=color;ctx.font='bold '+size+'px monospace'
   ctx.textAlign='center';ctx.fillText(str,x,y)
  }
  let last=''
  update=({speed,alt,course})=>{
   const kts=Number.isFinite(speed)?Math.round(speed*1.94384):'—'
   const feet=Number.isFinite(alt)?Math.round(alt/.3048).toLocaleString('en-US'):'—'
   const track=Number.isFinite(course)?((Math.round(course)%360+360)%360):null
   const key=[kts,feet,track].join('/')
   if(key===last)return
   last=key
   instruments(track,kts,Number.isFinite(alt)?Math.round(alt/.3048):null)
   ctx.fillStyle='#071321';ctx.fillRect(0,0,960,480)
   if(track!==null){
    ctx.fillStyle='#1f3543';ctx.fillRect(0,0,960,131)
    for(let i=-50;i<51;i++){
     const n=(track+i+360)%360,x=480+10*i
     if(n%5)continue
     ctx.fillStyle=pale;ctx.fillRect(x,0,3,n%10?17:31)
     if(n%10===0)text(({0:'N',90:'E',180:'S',270:'W'})[n]||n,x,73,32,cyan)
    }
    ctx.fillStyle=amber;ctx.beginPath();ctx.moveTo(480,79);ctx.lineTo(457,128);ctx.lineTo(503,128);ctx.fill()
   }
   ctx.fillStyle='#24384e';ctx.fillRect(0,151,960,2)
   ctx.fillRect(284,171,3,210);ctx.fillRect(601,171,3,210)
   text('GS / KT',144,218,40,cyan);text(kts,144,321,88)
   text('TRK',442,218,40,amber);text(track===null?'—':String(track).padStart(3,'0')+'°',442,321,83,amber)
   text('ALT / FT',780,218,40,cyan);text(feet,780,321,75)
   ctx.fillStyle='#1d3447';ctx.fillRect(0,391,960,89)
   text('A T L A S     /     F L I G H T',480,452,35,cyan)
   map.needsUpdate=true
  }
  update({})
 }
 return {root,interior,seat,aim,radius:20,update}
}
