// Counter Earth • illustrative vessel classes, metres. Local bow is -Z.
// A tapered deck grows from the same stations as the topsides and railings.
export function vessel(T,type){
 const small=type==='Boston ferry',cargo=type==='Cargo'
 const length=small?26:cargo?148:108,beam=small?8.4:cargo?24.6:20
 const L=length/2,B=beam/2,H=small?1.9:cargo?6.6:5.2
 const root=new T.Group(),interior=new T.Group(),pi=Math.PI,V=(...a)=>new T.Vector3(...a)
 root.name=type+' · Atlas'
 const midnight=0x102339,sea=0x0b4861,blue=0x14607a,white=0xf4efda,salt=0xdedbcb,
   steel=0x667a83,tar=0x162432,gray=0x9caeaf,orange=0xfa6022,red=0x9e3328,
   sun=0xffb02c,teak=0xa06a47,deck=0x53716c,glass=0x183447,black=0x101d24
 let seed=83
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const cache=new Map(),sides=[-1,1]
 let pos=[],rgb=[]
 function tri(a,b,c,color,gain=1){
  if(!cache.has(color))cache.set(color,new T.Color(color))
  const t=cache.get(color)
  pos.push(...a,...b,...c)
  for(let i=0;i<3;i++)rgb.push(t.r*gain,t.g*gain,t.b*gain)
 }
 function quad(a,b,c,d,col,gain){tri(a,b,c,col,gain);tri(a,c,d,col,gain)}
 function finish(group,glow=false){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  const M=glow?T.MeshBasicMaterial:T.MeshLambertMaterial
  const mesh=new T.Mesh(g,new M({side:T.DoubleSide,vertexColors:true}))
  mesh.castShadow=!glow;mesh.receiveShadow=!glow
  group.add(mesh);pos=[];rgb=[]
 }
 function box(x,y,z,w,h,d,c){
  const a=x-w/2,b=x+w/2,u=y-h/2,v=y+h/2,i=z-d/2,j=z+d/2
  quad([a,v,i],[a,v,j],[b,v,j],[b,v,i],c)
  quad([a,u,i],[b,u,i],[b,u,j],[a,u,j],c,.66)
  quad([a,u,i],[a,v,i],[b,v,i],[b,u,i],c,.9)
  quad([a,u,j],[b,u,j],[b,v,j],[a,v,j],c,.9)
  quad([a,u,i],[a,u,j],[a,v,j],[a,v,i],c)
  quad([b,u,j],[b,u,i],[b,v,i],[b,v,j],c)
 }
 function pipe(a,b,r,c,n=6,r2=r){
  const v=V(...b).sub(V(...a)).normalize(),q=V(0,Math.abs(v.y)<.95?1:0,Math.abs(v.y)<.95?0:1).cross(v).normalize(),t=v.clone().cross(q)
  const ring=(p,f,u)=>V(...p).addScaledVector(q,f*Math.cos(u)).addScaledVector(t,f*Math.sin(u)).toArray()
  let x=ring(a,r,0),y=ring(b,r2,0)
  for(let i=1;i<=n;i++){
   const u=2*pi*i/n,X=ring(a,r,u),Y=ring(b,r2,u)
   quad(x,X,Y,y,c)
   if(n>=8){tri(a,X,x,c);tri(b,y,Y,c)}
   x=X;y=Y
  }
 }
 const post=(x,y,z,h,r,c,n=8,r2=r)=>pipe([x,y,z],[x,y+h,z],r,c,n,r2)
 const station=[[0,.024],[.019,.25],[.045,.48],[.085,.73],[.14,.92],[.2,1],[.81,1],[.945,.985],[.99,.919],[1,.85]]
 const line=(a,s,y,w=1,cut=0)=>[s*a[1]*B*w,y,(a[0]*2-1)*(L-cut)]
 const loft=[[-H*.82,.65,small?1:3,red],[0,.89,.65,red],[H*.1,.91,.54,tar],[H*.21,.936,.45,cargo?red:blue],[H*.8,.99,.1,cargo?midnight:sea],[H*.87,1,.04,orange],[H,1,0,cargo?sea:white]]
 for(const s of sides){
  for(let j=1;j<station.length;j++){
   const a=station[j-1],b=station[j]
   for(let i=1;i<loft.length;i++){
    const l=loft[i-1],h=loft[i]
    quad(line(a,s,...l),line(b,s,...l),line(b,s,...h),line(a,s,...h),h[3])
    if(i===3&&(j<5||j>=8))for(let k=0;k<4;k++){
     const at=(p,r)=>line([a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p],s,H*(.8-r),.9915-.09*r,.1+.59*r)
     const f=rand()*.91
     tri(at(f,0),at(f+.01,0),at(f+.001,.08+rand()*.27),0x705447)
    }
   }
   quad(line(a,s,H),line(b,s,H),line(b,0,H),line(a,0,H),deck)
   const run=(b[0]-a[0])*length,steps=Math.ceil(run/2.4)
   for(const ht of [.11,.57,1.03])pipe(line(a,s,H+ht),line(b,s,H+ht),ht===.11?.092:.038,ht===.11?blue:white,5)
   for(let k=0;k<steps;k++){
    const u=k/steps
    post(s*B*(a[1]+u*(b[1]-a[1])),H,length*(a[0]+u*(b[0]-a[0]))-L,1.06,.041,salt,5)
   }
  }
 }
 for(const a of [station[0],station.at(-1)]){
  for(let i=1;i<loft.length;i++){
   const l=loft[i-1],h=loft[i]
   quad(line(a,-1,...l),line(a,1,...l),line(a,1,...h),line(a,-1,...h),h[3])
  }
  for(const ht of [.5,1.03])pipe(line(a,-1,H+ht),line(a,1,H+ht),.045,white)
 }
 // Forward windlasses, cable leads, capstans and painted safety boxes.
 const reach=small?7.3:cargo?17:14.6
 const z=-L+reach,F=H+(small?.52:1.84)
 const seat=[0,F+1.68,z],aim=[0,F+.1,z-13]
 const sk=small?.58:1
 for(const s of sides){
  const x=s*sk*1.59,w=-L+reach*.38
  const drum=(u,r,d,c)=>pipe([x+u*sk,H+.68*sk,w],[x+(u+d)*sk,H+.68*sk,w],r*sk,c,14)
  box(x,H+.11*sk,w,2.04*sk,.22*sk,1.48*sk,blue)
  drum(-.96,.27,1.92,steel);drum(-.69,.465,1.38,tar)
  for(let j=-6;j<=6;j++)drum(j*.105-.046,.48,.086,j%2?0xad8051:0xcfaa72)
  for(const dir of sides){
   drum(dir*.68-.047,.6,.094,orange)
   box(x+dir*.82*sk,H+.43*sk,w,.125*sk,.86*sk,.79*sk,salt)
   drum(dir*.93-.048,.23,.096,sun)
  }
  for(const dir of sides)box(x+dir*1.18*sk,H+.011,w,.08*sk,.02,1.91*sk,sun)
  box(x,H+.012,w+sk*.95,2.43*sk,.02,.08*sk,sun)
  const az=-L+reach*.17
  post(x*.68,H,az,.13*sk,.33*sk,tar)
  pipe([x,H+.98*sk,w],[x*.68,H+.1*sk,az],.06*sk,black)
  for(const t of [0,1]){
   const k=s*2.76*sk,zz=w+(2.3+t*.76)*sk
   post(k,H,zz,.09*sk,.4*sk,sea)
   post(k,H+.09*sk,zz,.64*sk,.22*sk,tar)
   post(k,H+.73*sk,zz,.08*sk,.28*sk,sun)
  }
 }
 // Scupper stripe and hatch below the open lookout. All seams sit above
 // the painted deck and remain inside the narrowing sides of the bow.
 for(let i=0;i<5;i++){
  const m=.2+i*.145
  box(0,H+.009,-L+reach*m,(small?2.34:4.8)+i*.73,.012,.033,0x395451)
 }
 const hatch=-L+reach*.598
 box(0,H+.078,hatch,1.8*sk,.16,1.45*sk,sea)
 box(0,H+.175,hatch,1.91*sk,.065,1.56*sk,0x90a593)
 for(const s of sides){
  for(const t of sides)post(s*.77*sk,H+.204,hatch+t*.58*sk,.05,.062,salt,8)
  box(s*.64*sk,H+.235,hatch,.084,.065,1.13*sk,steel)
  const x=s*2.28*sk
  for(let j=0;j<4;j++){
   const u=x+s*j*.2
   const v=-L+reach*.6
   quad([u,H+.016,v],[u+s*.14,H+.016,v],[u+s*.4,H+.016,v+.43],[u+s*.26,H+.016,v+.43],j%2?sun:tar)
  }
  // Brass drum eccentric and guide chain.
  const act=s*1.59*sk,base=-L+reach*.38
  for(let j=0;j<12;j++){
   const a=pi*j/6
   pipe([act-.742*sk,H+(.68+.48*Math.sin(a))*sk,base+.48*sk*Math.cos(a)],
        [act-.767*sk,H+(.68+.48*Math.sin(a))*sk,base+.48*sk*Math.cos(a)],.034*sk,white,8)
  }
 }
 const tip=-L+.49
 post(0,H,tip,2.74,.061,salt,8,.032)
 post(0,H+2.74,tip,.085,.068,sun)
 for(let i=0;i<7;i++){
  const v=i/7,u=(i+1)/7,point=(t,d)=>[t*.75, H+2.57-.07*t-d*(1-t),tip+t*.37+.14*Math.sin(6*t)]
  quad(point(v,0),point(u,0),point(u,.46),point(v,.46),i<2?white:orange)
 }
 // Raised open lookout with wood boards and rubbed brass handrail.
 const side=small?1.87:3.18,rail=z-1.57
 box(0,(H+F)/2-.04,z+.52,side*2,F-H-.08,4.2,white)
 for(let i=-16;i<=16;i++)box(i*side/16.5,F-.042,z+.52,side/16.5-.006,.084,4.2,i%2?0x966243:teak)
 for(const s of sides){
  for(const h of [.25,.55,.82,1.07]){
   pipe([0,F+h,rail],[s*side,F+h,rail],h===1.07?.045:.016,h===1.07?0xb6733c:salt,8)
   pipe([s*side,F+h,rail],[s*side,F+h,z+2.6],h===1.07?.045:.019,h===1.07?teak:salt,8)
  }
  for(const t of [.21,.65,1]){
   post(s*side*t,F,rail,1.088,.034,white)
   post(s*side*t,F,rail,.093,.056,steel)
  }
  post(s*side,F,z+.43,1.08,.034,white)
  const x=s*side
  for(let k=0;k<8;k++){
   const a=k*pi/4,b=(k+1)*pi/4
   pipe([x,F+.57+.28*Math.cos(a),z+.28*Math.sin(a)],[x,F+.57+.28*Math.cos(b),z+.28*Math.sin(b)],.066,k%2?orange:white,8)
  }
 }
 // Promenade levels, bridge wings, ventilation trunks and boat cradles.
 const aft=small?9:cargo?L-8:L-9,forward=cargo?L-29:z+(small?3.8:6.8)
 const rise=small?2.59:3.04,count=small?2:cargo?6:4
 const top=H+rise*count
 let deckFront
 for(let i=0;i<count;i++){
  const bridge=i===count-1,fore=forward+i*(small?.35:1.3)-(bridge?1.8:0),back=aft-i*(small?.8:2)
  const y=H+i*rise,mid=(fore+back)/2,len=back-fore
  const width=B*(bridge?.89:.84-.04*i)
  deckFront=fore
  box(0,y+rise/2,mid,width*2,rise,len,white)
  box(0,y+rise-.1,mid,2*width+.7,.2,len+.7,bridge?midnight:salt)
  box(0,y+rise+.018,mid,2*width+.64,.036,len+.64,gray)
  const bay=small?1.45:2.32,rows=Math.floor(len/bay),cols=Math.floor(2*width/bay)
  const windowH=bridge?1.52:small?1.02:1.17
  for(const s of sides){
   const x=s*(width+.025)
   box(x,y+.42,mid,.067,.21,len,bridge?orange:sea)
   for(let k=0;k<rows;k++){
    const m=mid+(k-(rows-1)*.5)*len/rows
    box(x,y+rise*.58,m,.088,windowH,len/rows*(bridge?.89:.74),rand()>.4?glass:sea)
   }
   for(let k=0;k<cols;k++){
    const xx=(k-(cols-1)*.5)*width*2/cols
    box(xx,y+rise*.58,mid+s*len*.5,width*2/cols*.87,windowH,.09,glass)
   }
   if(bridge){
    box(s*(width+.17),y+.38,fore+.72,.59,.68,2.76,white)
    post(s*(width+.16),y+.72,fore,.34,.137,s===1?0x22c08b:0xf94328)
   }
  }
 }
 if(cargo){
  const palette=[0xb34730,0x326c83,0x438981,0xe2792f,0x849093,0x24445f]
  for(let j=0;j<7;j++)for(let k=-3;k<=3;k++){
   const x=k*2.56,t=z+10+j*13.4
   for(let i=0;i<2+((j+k+3)%3);i++){
    const y=H+1.29+i*2.58,c=palette[Math.floor(rand()*6)]
    box(x,y,t,2.46,2.56,12.1,c)
    if(Math.abs(k)===3)for(let n=-5;n<=5;n++)box(x+Math.sign(x)*1.24,y,t+n*1.05,.065,2.45,.095,tar)
    for(const s of sides)box(x+s*.64,y,t-6.06,.058,2.41,.058,gray)
   }
  }
 }else if(!small){
  for(let i=0;i<5;i++)for(const s of sides){
   const x=s*(B-.8),y=H+4.2,t=i*11.4-20
   for(const u of [-3.1,3.1]){
    box(x-s*.78,y+.44,t+u,.22,3.94,.22,steel)
    box(x-s*.36,y+2.32,t+u,1.11,.22,.22,salt)
    post(x,y+.41,t+u,1.9,.047,black)
   }
   box(x,y,t,1.79,1.37,7.7,orange)
   for(const k of sides)post(x,y-.64,t+3.85*k,1.27,.88,orange)
   box(x,y+.89,t,1.63,.41,7.14,salt)
   box(x+s*.92,y+.23,t,.052,.4,6.83,midnight)
  }
 }
 const stackZ=aft-(small?3:cargo?11.65:21)
 for(const s of sides){
  const x=s*B*.25,r=small?.49:1.65,h=small?1.22:5.14
  post(x,top,stackZ,h*.72,r,orange,12,r*.82)
  post(x,top+h*.72,stackZ,h*.29,r*.82,midnight,12,r*.77)
  post(x,top+h,stackZ,.037,r*.53,black,12)
 }
 // Exposed deck equipment silhouettes identify the different scales.
 if(!cargo){
  for(const s of sides){
   const x=s*B*.43,u=small?.36:1.08,t=small?3.7:-15.2
   post(x,top,t,u*.68,u*.5,steel,10)
   post(x,top+u*.68,t,u*.62,u*.74,salt,12,u*.89)
   post(x,top+u*1.30,t,u*.56,u*.89,white,12,u*.64)
   post(x,top+u*1.86,t,u*.34,u*.64,white,12,.036)
   if(!small){
    for(let j=0;j<4;j++){
     const v=j*5.73-8.7
     box(s*3.11,top+.45,v,2.86,.9,4.76,salt)
     for(let k=0;k<6;k++)box(s*3.11,top+.94,v-1.9+k*.77,2.39,.12,.41,blue)
    }
    const x=s*B*.47
    for(let j=0;j<5;j++){
     const v=-23+10*j
     post(x,top,v,.88,.07,steel)
     if(j)pipe([x,top+.88,v-10],[x,top+.88,v],.05,white)
    }
   }
  }
 }
 const mastZ=deckFront+(small?1.42:3.27),mastH=small?3.66:7.75
 post(0,top,mastZ,mastH,.17,salt,10,.06)
 for(const s of sides){
  pipe([s*B*.27,top,mastZ+1.25],[0,top+mastH*.64,mastZ],.073,white)
  pipe([0,top+mastH*.58,mastZ],[s*B*.3,top+mastH*.58,mastZ],.077,white)
  post(s*B*.3,top+mastH*.58,mastZ,1.03,.034,gray)
 }
 post(0,top+mastH,mastZ,.24,.17,sun)
 const radar=new T.Group()
 const cz=z-1.135
 post(0,F,cz,.74,.08,sea)
 post(0,F,cz,.067,.179,teak,24)
 post(0,F+.807,cz,.098,.205,0xd89540,32,.234)
 post(0,F+.905,cz,.018,.227,black,40)
 for(const s of sides){
  post(s*.2,F+.68,cz,.063,.1,gray)
  post(s*.2,F+.735,cz,.073,.096,s===1?0x16a38e:0xf14620,12,.067)
 }
 for(const s of sides){
  const x=s*.198
  pipe([x,F+.711,cz],[x,F+1.024,rail],.013,steel,8)
  box(x,F+.997,rail,.067,.08,.049,0xdeb068)
  for(let i=0;i<3;i++)post(s*(.17+.032*i),F+1.062,rail,.015,.006,0x5c401f)
 }
 finish(root)
 box(0,0,0,small?1.65:3.65,.19,.29,white)
 finish(radar)
 radar.position.set(0,top+mastH*.84,mastZ)
 root.add(radar)
 // Magnetic-card style repeater. Rotation is course over ground, not a
 // calibrated magnetic heading. The fixed orange index points toward bow.
 const dial=new T.Group()
 const radial=(a,r,y=.001)=>[r*Math.sin(a),y,-r*Math.cos(a)]
 for(let j=0;j<72;j++){
  const a=j*pi/36,major=j%6===0
  const r=major?.164:.184,w=major?.017:.007
  quad(radial(a-w,r),radial(a+w,r),radial(a+w,.207),radial(a-w,.207),white)
 }
 for(let i=0;i<8;i++){
  const a=i*pi/4,r=i%2?.085:.132,c=i===0?orange:salt
  tri([0,.002,0],radial(a-pi/8,.036),radial(a,r),c)
  tri([0,.002,0],radial(a+pi/8,.036),radial(a,r),c,.52)
 }
 // Cardinal letters on the rotating compass card.
 const letters=[
  [[-1,1],[-1,-1],[1,1],[1,-1]],
  [[1,-1],[-1,-1],[-1,0],[.65,0],[-1,0],[-1,1],[1,1]],
  [[1,-1],[-1,-1],[-1,0],[1,0],[1,1],[-1,1]],
  [[-1,-1],[-.56,1],[0,0],[.56,1],[1,-1]]
 ]
 for(let i=0;i<4;i++){
  const a=i*pi*.5,c=Math.cos(a),s=Math.sin(a)
  const pts=letters[i].map(([x,z])=>[.147*s+.009*x*c+.012*z*s,.003,-.147*c+.009*x*s+.012*z*c])
  for(let j=1;j<pts.length;j++)pipe(pts[j-1],pts[j],.0021,i?white:orange,4)
 }
 finish(dial,true)
 dial.position.set(0,F+.925,cz)
 interior.add(dial)
 tri([-.023,F+.932,cz-.226],[.023,F+.932,cz-.226],[0,F+.932,cz-.175],orange)
 finish(interior,true)
 function update({course,time}){
  if(Number.isFinite(course))dial.rotation.y=course*pi/180
  dial.visible=Number.isFinite(course)
  radar.rotation.y=(time||0)*2.51
 }
 return {root,interior,seat,aim,length,beam,radius:L,update}
}
