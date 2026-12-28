// Deterministic surface and ballistic effects. Distances are metres, river runs toward +Z.
// Optional travel = time integral of centreline flow, for a changing hydrograph.
window.floodFX=function floodFX(world){
  const T=THREE,group=new T.Group(),m=new T.Object3D(),unitY=new T.Vector3(0,1,0),vel=new T.Vector3()
  world.add(group)
  const {sin,cos,max,min,exp,PI}=Math, tau=PI*2
  let seed=33451
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const seeds=Array.from({length:850},()=>Array.from({length:8},rand))
  const sat=x=>min(1,max(0,x)),wrap=(a,l)=>a-l*Math.floor(a/l)
  const pebble=new T.IcosahedronGeometry(1,0),brick=new T.BoxGeometry(),shard=new T.OctahedronGeometry(1)
  const paint=new T.MeshLambertMaterial(),bright=new T.MeshBasicMaterial()
  function batch(name,geometry,capacity,palette,mat=paint){
    const mesh=new T.InstancedMesh(geometry,mat,capacity)
    mesh.name=name; mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for(let i=0;i<capacity;i++)mesh.setColorAt(i,new T.Color(palette[i%palette.length]))
    group.add(mesh)
    return mesh
  }
  const white=[0x84dacb,0xd7fff6,0xf6ffff,0x66bfb9,0xbfe0d6,0xeff9ec]
  const foam=batch('Whorls',pebble,168,white)
  const grain=batch('Driftwood',brick,24,[0x844728,0xdeb476,0x613722])
  const litter=batch('Loose debris',shard,19,[0xf6a332,0x694624,0xe67826,0xa2793d,0x392928])
  const rain=batch('Rain',shard,190,[0xd3edea,0x9fbdc3,0xd3e4df],bright)
  const splashes=batch('Rain crowns',pebble,44,[0x9acbd4,0xe9f2ed,0x76b5c5],bright)
  const spray=batch('Impact water',pebble,290,white)
  const crests=batch('Spreading waves',pebble,108,white)
  function place(mesh,i,x,y,z,w,h,d,rx=0,ry=0,rz=0,direction=null){
    m.position.set(x,y,z);m.scale.set(w,h,d)
    if(direction)m.quaternion.setFromUnitVectors(unitY,direction.normalize())
    else m.rotation.set(rx,ry,rz)
    m.updateMatrix();mesh.setMatrixAt(i,m.matrix)
  }
  function update(p){
    const t=p.time,water=p.water,f=p.flow,b=sat(p.rain),dist=p.travel??(t*f),high=sat((water+.9)/1.03)
    const rough=sat(.12*b+.14*(f-1)+.42*high),over=sat(water*10)
    const impact=p.impact>=0?p.impact-.14:-1
    // Run the fastest streaks in the middle. Eddies originate behind the piers.
    const effect=rough>.001
    foam.count=effect?168:0
    for(let i=0;i<foam.count;i++){
      const [u,v,h,a,k,j,phase,l]=seeds[i]
      const side=i%2?-1:1
      let z,x,angle
      if(i<80){
        x=side*(.1+u*2.7)
        z=wrap(v*28+dist*(1-.27*u*u),28)-14
        x+=.17*sin(.8*z+phase*tau)
        angle=.1*cos(.8*z+phase*tau)
      }else if(i<142){
        const wake=i<112
        z=(wake?-7.1:3.2)+wrap(v*(wake?5:6)+dist*(.46+.15*j),wake?5:6)
        let d=z-(wake?-7.1:3.2)
        x=side*((wake?2.94:3.6)-u*.62-d*.1+.23*sin(d*2+phase*tau))
        angle=side*(-.17+.28*cos(d*2+phase*tau))
      }else{
        z=wrap(v*28+dist*.28,28)-14
        x=side*(4.55+u*13.8)
        angle=.34*sin(phase*tau+z*.46)
      }
      let amp=rough*sat((14-Math.abs(z))*2)*(.67+.3*sin(5*t+tau*phase))
      if(i>=142)amp*=over
      if(i>=80&&i<142)amp*=sat((i<112?(-2.1-z):(9.2-z))*2)*sat((i<112?(z+7.1):(z-3.2))*2)
      place(foam,i,x,water+.013,z,amp*(.043+.165*k),amp*(.02+.077*a),amp*(.15+.48*l),.018,angle+.11*sin(t*2.3+j*tau))
    }
    // Debris drifts into view below the roadway and leaves at the downstream edge.
    grain.count=effect?24:0
    for(let i=0;i<grain.count/3;i++){
      const [u,v,h,a,k,j,phase,l]=seeds[210+i]
      const near=i<3,run=near?6.2:9
      const z=(near?-6.35:4.15)+wrap(v*run+dist*(.64+.19*j),run)
      const len=(.67+.93*l)*sat(rough*2.2)*sat((z-(near?-6.35:4.15))*2)*sat(((near?-.15:13.15)-z)*2)
      const angle=(a-.5)*1.6+.49*sin(1.8*t+tau*h)+.15*z
      const x=4.48*(u-.5)+.32*sin(.9*z+tau*phase),y=water+.037+.027*sin(5*t+phase*tau)
      const r=.065+.042*k,tilt=.044*sin(t*3.8+i)
      place(grain,i*3,x,y,z,2*r,len>0?1.84*r:0,len,tilt,angle)
      place(grain,i*3+1,x+sin(angle)*len*.482,y-.48*tilt*len,z+cos(angle)*len*.482,2.03*r,1.86*r,.044*len,tilt,angle)
      place(grain,i*3+2,x+.15*len*sin(angle),y+.077,z+.15*len*cos(angle),.046,.18*len,.065,-.44,angle,.34)
    }
    litter.count=effect?19:0
    for(let i=0;i<litter.count;i++){
      const [u,v,h,a,k,j,phase,l]=seeds[i+241]
      const z=-6.7+wrap(v*20.3+dist*(.64+.28*h),20.3)
      const x=4.8*(u-.5)+.17*sin(z+a*tau)
      const r=(.085+.14*k)*rough*sat((z+6.7)*2)*sat((13.6-z)*2)
      place(litter,i,x,water+.034+.024*sin(6*t+l*tau),z,r,.27*r,r*(.7+j),.23*sin(5*t+i),t*j+z*.42)
    }
    // A slanted, stratified rain field. Drops brighten at water contact.
    rain.count=Math.round(b*190)
    for(let i=0;i<rain.count;i++){
      const [u,v,h,a,k,j,phase]=seeds[i+263]
      const y=wrap(h*9-t*(8.8+2.2*j),9)
      const x=(u-.5)*(i%3?15:35)-.25*y,z=(v-.5)*(i%3?16:25)+1.3-.114*y
      const r=(.008+.011*k)*sat(y*3)*sat(9-y)
      place(rain,i,x,water+y,z,r,(.1+.17*a)*sat(y*2),r,-.114,0,.245)
    }
    splashes.count=Math.round(b*44)
    for(let i=0;i<splashes.count;i++){
      const [u,v,h,a,k,j,phase]=seeds[i+458]
      const age=wrap(phase+t*(2.88+j),1)
      const r=(.044+k*.07)*sin(PI*age)
      place(splashes,i,(u-.5)*(i%3?5.4:5.2+over*24),water+.026+.06*r,v*19.8-6.4+.22*age,.87*r,.48*r,r*1.5)
    }
    // Two different impulses. Droplets rise ballistically, then break into travelling foam.
    let ns=0,nw=0
    function strike(age,center,count,offset,waves,scale){
      if(age<0||age>3.4)return
      for(let i=0;i<count;i++){
        const [u,v,h,a,k,j,phase,l]=seeds[offset+i]
        const q=age-.17*h
        if(q<0)continue
        const angle=tau*u,dx=sin(angle),dz=cos(angle)
        const vy=(2.1+4.9*Math.pow(a,1.4))*scale,vr=(.8+2.25*k)*scale
        const life=vy/4.905,after=max(0,q-life)
        if(after>.77)continue
        const reach=.22+min(q,life)*vr+after*.38
        let x=center+dx*reach*(.65+.35*j),z=2+dz*reach+q*.24*f+after*f*.71
        const base=(.041+.106*(1-a)*v)*scale*sat(q*22)*sat((.77-after)*2)
        const r=base*sat((13.9-Math.abs(z))*2)
        if(after>0){
          place(spray,ns++,x,water+.017,z,r,.53*r,2*r,0,angle)
        }else{
          const y=water+.045+q*(vy-4.905*q)
          const stretch=1+.30*Math.abs(vy-9.81*q)
          vel.set(dx*vr*(.65+.35*j),vy-q*9.81,dz*vr+.24*f)
          place(spray,ns++,x,y,z,r,r*stretch,r,0,0,0,vel)
        }
      }
      for(let i=0;i<waves;i++){
        const [u,v,h,a,k,j]=seeds[480+i]
        const q=age-(i%3)*.21
        if(q<=0||q>=2.3)continue
        const angle=i*2.39996323
        const radius=.25+q*(2.23+.4*a)*scale
        const x=center+sin(angle)*radius,z=2+cos(angle)*radius+.67*f*q
        const r=.128*sat(q*7)*sat(1.7-.75*q)*sat((13.95-Math.abs(z))*2)*scale
        if(water<0&&Math.abs(x)>3.6||r<=0)continue
        place(crests,nw++,x,water+.014,z,r*(1.2+1.4*k),r*(.38+.63*h),r*.75,0,angle)
      }
    }
    strike(impact,0,184,538,66,1)
    strike(p.drop??-1,p.hitX??0,106,722,42,.81)
    spray.count=ns;crests.count=nw
    for(const mesh of group.children){mesh.visible=mesh.count>0;if(mesh.visible)mesh.instanceMatrix.needsUpdate=true}
  }
  update({time:0,water:-.9,rain:0,flow:1,impact:-1,drop:-1})
  return {group,update}
}
