// Atlas adult crowd. All poses are sampled at absolute time. No frame history.
// Local +X points forward. The upper sternum is the anchor for strokes and grips.
window.buildSwimmers=function buildSwimmers(parent,count){
  const T=THREE,{sin,cos,sqrt,min,max,abs,PI}=Math;
  const V=()=>new T.Vector3(), Q=()=>new T.Quaternion();
  const up=V().set(0,1,0),axis=V().set(0,0,1),q=Q(),a=Q(),b=Q(),m=new T.Matrix4(),s=V(),pos=V(),dir=V();
  const ink=0x172636, ivory=0xfff1d1, yellow=0xffbf15, signal=0xff5512,violet=0xa34bff,fluoro=0xdcff00;
  const skins=[0x8a492d,0xf3bc87,0xb66c44,0x663820,0xdb8b5c,0xf1ac79];
  const hairs=[0x382922,0x201e2b,0x712e1c,0xd89535,0x221f23,0xede0c1,0x211f2b];
  const jackets=[0xf24b23,0x214cc6,0xe79a19,0xf7e7c5,0x8e336d,0x3c7d36,0x245676,0xe799a3,0x069174,0xd52e36,0x8f6cc7];
  const legs=[0x1d2d44,0x304862,0x483443,0x374449,0x202e3a,0x69483a];
  const colors=new Map(),batches=[],paint=new T.MeshLambertMaterial({flatShading:true});
  function batch(name,geo,n,shade=true,extra=0){
    const mesh=new T.InstancedMesh(geo,paint,count*n+extra);
    mesh.name=name;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=shade;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,new T.Color(ink));mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.count=0;parent.add(mesh);batches.push(mesh);return mesh;
  }
  const round=batch('Faces and joints',new T.SphereGeometry(1,8,6),24);
  const box=batch('Clothing and shoes',new T.BoxGeometry(),16,true,16);
  const rod=batch('Articulated limbs',new T.CylinderGeometry(.83,1,1,7),20,true,60);
  const rims=batch('Mara · wheelchair tires and push rims',new T.TorusGeometry(1,.069,6,24),0,true,6);
  const ring=batch('Rescue floats',new T.TorusGeometry(.35,.074,7,28).rotateX(PI/2),1);
  const tape=batch('Float markings',new T.TorusGeometry(.35,.077,7,3,.36).rotateX(PI/2),4);
  const wake=batch('Stroke foam',new T.IcosahedronGeometry(1,0),8,false);
  function put(mesh,c,v,r,x,y,z){
    if(!colors.has(c))colors.set(c,new T.Color(c));
    const i=mesh.count++;
    mesh.setMatrixAt(i,m.compose(v,r,s.set(x,y,z)));mesh.setColorAt(i,colors.get(c));
  }
  function bar(c,p1,p2,w,depth=w){
    dir.subVectors(p2,p1);const l=dir.length();
    if(l<1e-5)return;
    q.setFromUnitVectors(up,dir.multiplyScalar(1/l));
    put(rod,c,pos.lerpVectors(p1,p2,.5),q,w,l+.012,depth);
  }
  const sat=t=>min(1,max(0,t)),ease=t=>(t=sat(t),t*t*(3-2*t)),mix=(x,y,t)=>x+(y-x)*t;
  const data=Array.from({length:count},(_,i)=>({
    base:Q(),torso:Q(),face:Q(),chest:V(),height:.944+(i*37%13)*.009,
    skin:skins[(i*7+(i>>2))%skins.length],hair:hairs[(i*5+(i>>3))%hairs.length],
    coat:jackets[(i*7+(i>>3))%jackets.length],pants:legs[i*5%legs.length],
    trim:i%3===0?yellow:i%3===1?ivory:ink
  }));
  const origin=V(),hips=V(),skull=V(),p=V(),v=V(),ankle=V(),knee=V(),shoulder=V(),elbow=V(),hand=V(),hip=V(),bend=V(),target=V();
  // One rigid frame, with axes shared by the seated rider until contact with water.
  const chassis=Q(),wheel=Q(),forward=V().set(1,0,0),pin=V(),hub=V(),end=V();
  function drawChair(c){
    const silver=0xc4dce3,titanium=0x4b646e;
    chassis.setFromAxisAngle(up,c.yaw||0).multiply(a.setFromAxisAngle(axis,c.pitch||0))
      .multiply(b.setFromAxisAngle(forward,c.roll||0));
    pin.set(c.x,c.y,c.z);
    const at=(out,x,y,z)=>out.set(x,y,z).applyQuaternion(chassis).add(pin);
    const pad=(col,x,y,z,w,h,d)=>put(box,col,at(v,x,y,z),chassis,w,h,d);
    const tube=(col,x,y,z,X,Y,Z,r=.016)=>bar(col,at(v,x,y,z),at(p,X,Y,Z),r);
    pad(ink,.038,.474,0,.393,.052,.414);
    pad(0x542692,-.166,.703,0,.051,.439,.39);
    pad(violet,-.194,.883,0,.019,.055,.39);
    pad(titanium,.398,.117,0,.216,.024,.374);
    tube(titanium,-.08,.31,-.297,-.08,.31,.297,.032);
    for(let side of [-1,1]){
      const z=.20*side,track=.26*side;
      tube(silver,-.159,.307,z,-.159,.987,z,.019);
      tube(ink,-.159,.968,z,-.278,.968,z,.022);
      tube(silver,-.159,.459,z,.255,.459,z);
      tube(silver,.255,.459,z,.364,.127,z*.89);
      tube(violet,-.08,.31,track,.286,.244,z);
      tube(titanium,-.08,.31,track,-.158,.455,z);
      tube(titanium,-.095,.31,z,.215,.46,-z,.012);
      tube(ink,-.14,.661,z,.131,.661,z,.027);
      tube(silver,.11,.46,z,.11,.661,z);
      tube(silver,.296,.252,z,.278,.078,z);
      tube(ink,.278,.078,z-.022,.278,.078,z+.022,.022);
      at(hub,-.08,.31,track);
      wheel.copy(chassis).multiply(a.setFromAxisAngle(axis,c.spin||0));
      put(rims,ink,hub,wheel,.29,.29,.345);
      put(rims,silver,at(v,-.08,.31,.296*side),wheel,.251,.251,.176);
      put(rims,ink,at(v,.278,.078,z),wheel,.073,.073,.226);
      for(let j=0;j<10;j++){
        const angle=j*PI/5;
        end.set(.283*cos(angle),.283*sin(angle),0).applyQuaternion(wheel).add(hub);
        bar(j===0?violet:silver,hub,end,j===0?.012:.005);
      }
    }
  }
  function update(people,time,water,chair){
    for(const mesh of batches)mesh.count=0;
    if(chair)drawChair(chair);
    // First pass locks the arm origins for the complete crowd before solving pairs.
    for(const u of people){
      if(u.hide)continue;
      const i=u.id,d=data[i],h=u.chairUser?1:d.height;
      const wet=u.mode==='swim'||u.mode==='haul'||u.mode==='climb';
      const climb=u.mode==='climb'?ease(u.progress??((u.y-water)/.4)):0;
      const entry=wet?(Number.isFinite(u.wetAt)?max(0,time-u.wetAt):1):0;
      const sub=wet?ease(entry/.355)*(1-climb):0;
      const fall=u.mode==='fall'||u.mode==='jump',speed=abs(u.speed||0);
      const effort=sat(u.energy??1),wave=(u.phase||0)+time*(4.7+.18*(i%6));
      const step=(u.phase||0)+time*(5.7+.14*(i%7));
      const walk=wet||fall||u.chairUser?0:sat(speed*1.8),deckPitch=wet?0:(u.pitch||0);
      const lean=wet?mix(u.chairUser?.07:.19,u.ring?.31:.52+.48*effort,sub):u.chairUser?.04:u.mode==='jump'?.42:fall?.27*sin(wave):.064*walk;
      const kick=wet?(.032+.019*effort)*sin(wave*1.02)+.017*cos(time*3+i):0;
      d.base.setFromAxisAngle(up,u.yaw||0).multiply(a.setFromAxisAngle(axis,deckPitch));
      d.torso.copy(d.base).multiply(a.setFromAxisAngle(axis,-lean));
      d.face.copy(d.base).multiply(b.setFromAxisAngle(up,.11*sin((u.phase||0)+1.8*time)));
      const onBank=u.mode==='climb'||u.mode==='safe';
      const standing=u.chairUser?(onBank?mix(.517,1.01,u.seat||0):1.01):(1.32-.041*walk*(.6+.4*cos(2*step)))*h;
      const chestY=mix(standing,(u.ring?.158:.078)+kick,sub);
      d.chest.set(u.chairUser?.036*(1-sub):0,chestY,0).applyQuaternion(d.base).add(origin.set(u.x,u.y,u.z));
      d.walk=walk;d.wet=wet;d.fall=fall;d.sub=sub;d.wave=wave;d.effort=effort;d.step=step;
    }
    for(const u of people){
      if(u.hide)continue;
      const i=u.id,d=data[i],{skin,hair,pants,walk,wet,fall,sub,wave,effort,step,chest,base,torso,face}=d;
      const h=u.chairUser?1:d.height,coat=u.player?fluoro:u.chairUser?violet:d.coat,trim=u.player?ink:u.chairUser?ivory:d.trim;
      const onBank=u.mode==='climb'||u.mode==='safe',backpack=i%3!==1&&!u.chairUser&&!u.player;
      function local(out,x,y,z,ref=chest,rotation=torso){
        return out.set(x*h,y*h,z*h).applyQuaternion(rotation).add(ref);
      }
      function piece(mesh,c,x,y,z,w,l,r,ref=chest,rotation=torso){
        put(mesh,c,local(p,x,y,z,ref,rotation),rotation,w*h,l*h,r*h)
      }
      local(hips,0,-.415,0);
      piece(rod,coat,0,-.185,0,.158,.47,.21);
      piece(round,coat,0,-.012,0,.145,.107,.194);
      piece(rod,pants,0,-.408,0,.146,.09,.188);
      piece(rod,trim,0,-.36,0,.153,.038,.201);
      piece(box,trim,.144,-.174,0,.015,.32,.014);
      if(u.player){
        piece(box,fluoro,-.14,-.164,0,.121,.35,.333);
        piece(box,ink,-.205,-.169,0,.015,.118,.343);
        piece(box,ivory,-.214,-.169,0,.008,.063,.227);
        piece(rod,fluoro,0,.028,0,.182,.071,.21);
      }else if(backpack){
        const pack=i%2?0x195354:0x663c29;
        piece(box,pack,-.183,-.141,0,.158,.334,.279);
        piece(box,ink,-.265,-.188,0,.041,.14,.241);
        piece(box,yellow,-.29,-.157,.061,.015,.036,.069);
      }
      piece(rod,skin,.013,.092,0,.07,.138,.074,chest,base);
      piece(rod,trim,.01,.058,0,.133,.061,.139,chest,base);
      local(skull,.034,.215,0,chest,base);
      piece(round,skin,.009,0,0,.112,.136,.102,skull,face);
      piece(round,hair,-.047,.027,0,.084,.123,.106,skull,face);
      piece(round,skin,.116,-.016,0,.022,.023,.021,skull,face);
      const hat=u.player?6:u.chairUser?2:i%6;
      piece(round,u.player?0xffffff:hat===0?yellow:hat===2?coat:hair,-.006,.087,0,u.player?.151:.129,hat===4?.134:u.player?.116:.088,u.player?.144:.121,skull,face);
      if(u.player){
        piece(box,ink,.104,.072,0,.127,.024,.218,skull,face);
        piece(box,signal,0,.192,0,.142,.016,.042,skull,face);
      }
      if(hat===0)piece(round,ivory,-.022,.166,0,.036,.04,.036,skull,face);
      if(hat===2)piece(box,coat,.112,.066,0,.131,.02,.198,skull,face);
      if(hat===1||hat===5)piece(round,hair,-.132,.089,0,.079,.086,.076,skull,face);
      const partner=u.link>=0&&u.link!==i?data[u.link]:null;
      let side=0;
      if(partner){
        dir.set(0,0,1).applyQuaternion(base);
        side=target.subVectors(partner.chest,chest).dot(dir)>=0?1:-1;
        target.lerpVectors(chest,partner.chest,.5);
        target.y=max(water+.13,target.y+.037);
      }
      for(let sign=-1;sign<=1;sign+=2){
        piece(round,ink,.108,.005,.049*sign,.009,.013,.01,skull,face);
        piece(round,skin,0,-.013,.098*sign,.018,.027,.018,skull,face);
        if(backpack)bar(ink,local(v,-.115,.053,sign*.122),local(p,.129,-.15,sign*.095),.018);
        // Stance and swing phases are offset by half a stride.
        const angle=step+(sign<0?PI:0),stroke=wave+(sign<0?PI:0),swing=sin(angle);
        local(hip,0,0,.094*sign,hips,base);
        const stride=.31*walk*cos(angle);
        const dy=.825-.041*walk*(.6+.4*cos(2*angle))-.134*walk*max(0,-swing);
        // Swing out from the footboard on a continuous arc. No alternating kicks.
        const seated=onBank?(u.seat||0):1;
        const trail=mix(mix(.016,.809,seated),2.347,sub),reach=mix(mix(.754,.521,seated),.799,sub);
        const legX=u.chairUser?reach*cos(trail):mix(fall?sign*.20:stride,-.72,sub);
        const legY=u.chairUser?-reach*sin(trail):mix(fall?-.68: -dy,-.32+.115*sin(stroke*1.4)*sign,sub);
        local(ankle,legX,legY,.049*sign*(sub+Number(fall)),hip,base);
        const l=max(.001,Math.hypot(legX,legY)),k=sqrt(max(0,.425**2-.25*l*l))/l;
        local(knee,legX*.5-k*legY,legY*.5+k*legX,.021*sign*sub,hip,base);
        bar(pants,hip,knee,.094*h);bar(pants,knee,ankle,.069*h);
        put(round,pants,knee,base,.074*h,.073*h,.071*h);
        a.copy(base).multiply(b.setFromAxisAngle(axis,-1.14*sub));
        piece(round,ink,.049,-.031,0,.119,.059,.062,ankle,a);
        piece(box,ivory,.052,-.074,0,.233,.03,.116,ankle,a);
        // Reach the midpoint of a shared grip, limiting each arm to its natural reach.
        local(shoulder,0,.004,sign*.176);
        if(side===sign){
          hand.subVectors(target,shoulder).clampLength(0,.61*h).add(shoulder);
        }else if(u.chairUser&&onBank){
          const seat=u.seat||0;
          local(hand,mix(-.106,.022,seat),mix(-.457,-.35,seat),.097*sign,shoulder,base);
        }else if(wet){
          const amplitude=.29+.21*effort;
          local(hand,.051+amplitude*cos(stroke),.062+.22*max(0,sin(stroke))-.09*max(0,-sin(stroke)),sign*(.163+.224*sin(stroke)**2),shoulder,base)
        }else if(u.chairUser){
          local(hand,.022,-.494,.113*sign,shoulder,base);
        }else if(u.mode==='jump'){
          local(hand,.463,.118,.137*sign,shoulder,base);
        }else if(fall){
          local(hand,.26*sin(stroke),.254+.125*cos(stroke),.376*sign,shoulder,base);
        }else{
          local(hand,.082-stride*.82,-.535+.097*walk,.052*sign,shoulder,base);
        }
        dir.subVectors(hand,shoulder);const len=max(1e-5,dir.length());
        dir.multiplyScalar(1/len);
        bend.set(-.84,wet?.66:-.42,.65*sign).applyQuaternion(base);
        bend.addScaledVector(dir,-bend.dot(dir)).normalize();
        elbow.lerpVectors(shoulder,hand,.5).addScaledVector(bend,sqrt(max(0,(.288*h)**2-.25*len*len)));
        put(round,coat,shoulder,base,.083*h,.086*h,.082*h);
        bar(coat,shoulder,elbow,.079*h);
        put(round,coat,elbow,base,.069*h,.072*h,.068*h);
        bar(coat,elbow,hand,.066*h);
        bar(trim,v.lerpVectors(elbow,hand,.73),hand,.057*h);
        put(round,skin,hand,base,.055*h,.055*h,.055*h);
        if(wet&&sub>.66){
          for(let j=0;j<3;j++){
            const w=(1+time*1.56+i*.317+j/3+sign*.23)%1;
            const size=.065*(1-w)*(.66+.34*effort);
            pos.set(chest.x+sign*(.28+.15*w),water+.023,chest.z+.23+w*.53);
            put(wake,j===0?0xfffbee:0x80dcd0,pos,base,size,.024,size*1.46);
          }
        }
      }
      if(u.ring&&time>=u.thrown+.32&&u.mode!=="safe"){
        const y=wet?max(water+.088,chest.y-.102):chest.y-.16;
        origin.set(chest.x,y,chest.z);
        put(ring,signal,origin,base,1,1,1);
        for(let j=0;j<4;j++){
          a.copy(base).multiply(b.setFromAxisAngle(up,j*PI/2));
          put(tape,ivory,origin,a,1,1,1)
        }
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  }
  return {update}
}
