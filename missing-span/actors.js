// Three small, articulated travelers. +X forward, +Y up, units in metres.
window.makeActor = function makeActor(kind){
  const T=THREE, pi=Math.PI, v=(x,y,z)=>new T.Vector3(x,y,z);
  const ink=0x182332, tire=0x161b24, rubber=0x333844, white=0xfff2cc, steel=0xa7babb, gold=0xffb31d, shadow=0x894225, skin=0xb86a42, red=0xe33b21, blue=0x104bc8;
  const pair=[-1,1], paint=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
  function group(p,x=0,y=0,z=0){let g=new T.Group(); if(p)p.add(g);g.position.set(x,y,z);return g}
  const actor=group();actor.name=kind;
  // Bake rigid sections independently. All colors stay attached to the parts.
  const batches=new Map();
  function push(p,geo,c,x,y,z,ax=0,ay=0,az=0){
    if(!batches.has(p))batches.set(p,{pos:[],rgb:[]});
    const {pos,rgb}=batches.get(p),color=new T.Color(c);
    geo.rotateX(ax).rotateY(ay).rotateZ(az).translate(x,y,z);
    const a=geo.attributes.position.array,b=geo.index&&geo.index.array;
    for(let i=0,n=b?b.length:a.length/3;i<n;i++){
      const j=(b?b[i]:i)*3;
      pos.push(a[j],a[j+1],a[j+2]);rgb.push(color.r,color.g,color.b)
    }
    geo.dispose();
  }
  const box=(p,c,x,y,z,w,h,d,r=0)=>push(p,new T.BoxGeometry(w,h,d),c,x,y,z,0,0,r),
    oval=(p,c,x,y,z,w,h,d)=>push(p,new T.SphereGeometry(1,10,8).scale(w,h,d),c,x,y,z),
    disc=(p,c,x,y,z,r,w,n=20)=>push(p,new T.CylinderGeometry(r,r,w,n),c,x,y,z,pi/2),
    ring=(p,c,x,y,z,r,w)=>push(p,new T.TorusGeometry(r,w,6,28),c,x,y,z),
    taper=(p,c,x,y,z,r1,r2,h,depth=1,az=0)=>push(p,new T.CylinderGeometry(r2,r1,h,10).scale(1,1,depth),c,x,y,z,0,0,az);
  function bar(p,c,a,b,r,s=r){
    const A=v(...a),B=v(...b),mid=A.clone().lerp(B,.5),g=new T.CylinderGeometry(s,r,A.distanceTo(B),8);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),B.sub(A).normalize()));
    push(p,g,c,mid.x,mid.y,mid.z)
  }
  function shoe(p,x,y,z){
    box(p,white,x+.051,y+.015,z,.229,.03,.11);
    oval(p,ink,x+.046,y+.062,z,.118,.05,.057);
    box(p,gold,x+.072,y+.097,z,.052,.008,.072,-.28)
  }
  const wheels=[];
  function wheel(p,x,y,z,r){const g=group(p,x,y,z);wheels.push([g,r]);return g}
  let move=()=>{};
  if(kind==='car'){
    const body=group(actor,0,.54,0), sun=0xffb914, pane=0x20445a,painted=0xf28e17;
    box(body,ink,0,-.093,0,3.85,.23,1.51);
    box(body,sun,-.01,.145,0,3.946,.45,1.628);
    box(body,painted,-.01,.005,0,3.96,.11,1.638);
    box(body,gold,1.426,.376,0,1.016,.056,1.56);
    box(body,white,-.449,.915,0,2.595,.115,1.54);
    box(body,sun,-.45,.856,0,2.613,.048,1.56);
    // Recessed cabin, driver, seat belt and steering column.
    box(body,pane,-1.02,.605,0,1.49,.494,1.47)
    box(body,pane,-1.803,.61,0,.095,.505,1.465,-.37)
    box(body,ink,.374,.376,0,1.696,.026,1.48)
    box(body,pane,.983,.402,0,.408,.057,1.46)
    for(let k of pair){
      box(body,ink,-.09,.465,.359*k,.117,.26,.421,.09)
      box(body,0x506880,-.115,.636,.359*k,.114,.172,.268,.08)
      box(body,sun,.351,.389,k*.752,1.64,.032,.033)
    }
    const face=0xd98b59, jacket=0x1b9b91,jo=group(body,.102,.396,-.355)
    oval(jo,jacket,0,.045,0,.137,.124,.19)
    taper(jo,face,.023,.16,0,.062,.071,.089)
    oval(jo,face,.034,.246,0,.108,.134,.099)
    oval(jo,ink,-.019,.255,0,.089,.126,.102)
    oval(jo,face,.134,.222,0,.027,.024,.025)
    oval(jo,red,.023,.333,0,.128,.078,.119)
    box(jo,red,.133,.307,0,.129,.016,.211)
    bar(jo,ink,[.099,.139,-.138],[.146,-.004,.121],.022)
    for(let sign of pair){
      oval(jo,ink,.131,.247,.05*sign,.011,.014,.011)
      bar(jo,jacket,[.033,.068,.154*sign],[.237,.024,.195*sign],.059,.047)
      bar(jo,jacket,[.237,.024,.195*sign],[.466,.101,.135*sign],.048,.039)
      oval(jo,face,.486,.107,.134*sign,.049,.047,.038)
    }
    push(jo,new T.TorusGeometry(.147,.015,6,24),ink,.51,.065,0,0,pi/2+.23)
    bar(jo,ink,[.51,.066,0],[.735,-.015,0],.031)
    bar(jo,ink,[.51,.066,.14],[.51,.066,-.14],.014)
    box(body,ink,.78,.799,0,.072,.049,.233)
    for(const s of pair){
      const z=.749*s;
      box(body,sun,1.005,.609,z,.072,.616,.042,.67);
      box(body,sun,-1.812,.605,z,.076,.544,.044,-.37);
      for(const x of [-1.165,-.27])box(body,sun,x,.607,z,.081,.51,.042);
      box(body,white,-.01,.306,s*.818,3.965,.036,.014);
      for(const x of [-1.113,-.164]){
        box(body,ink,x,.233,.823*s,.141,.035,.025);
        box(body,painted,x-.083,.14,.818*s,.012,.294,.014)
      }
      box(body,ink,.772,.462,.825*s,.058,.064,.201);
      box(body,sun,.81,.498,.955*s,.123,.12,.144);
      for(const x of [-1.285,1.292]){
        const g=wheel(actor,x,.342,s*.786,.342);
        disc(g,tire,0,0,0,.342,.22);
        disc(g,rubber,0,0,s*.104,.285,.024);
        ring(g,white,0,0,s*.117,.242,.017);
        disc(g,steel,0,0,s*.121,.18,.02);
        disc(g,ink,0,0,s*.136,.124,.026);
        disc(g,white,0,0,s*.151,.087,.018);
        for(let i=0;i<5;i++)disc(g,white,.135*Math.cos(2*pi*i/5),.135*Math.sin(2*pi*i/5),.139*s,.016,.012,6);
      }
      box(body,ink,s*1.965,-.033,0,.17,.097,1.679);
      box(body,steel,s*1.985,-.002,0,.124,.064,1.69);
      box(body,0xb91c17,-1.992,.181,.652*s,.045,.194,.186);
      box(body,white,-2.018,.158,.652*s,.012,.045,.149);
      for(const x of [-1.352,.428])box(body,ink,x,1.017,.552*s,.082,.12,.085);
      box(body,ink,-.463,1.097,.552*s,2.033,.054,.065);
      for(const x of [-1.37,-.97,-.52,-.065,.425])box(body,0xae693a,x,1.076,0,.122,.046,1.302);
      for(const x of [-.95,-.213])box(body,ink,x,1.319,.03,.064,.413,.922);
    }
    box(body,0xbf4631,-.58,1.31,.03,1.26,.407,.891);
    box(body,white,-.58,1.29,.03,1.27,.032,.901);
    box(body,ink,-.565,1.387,.493,.203,.061,.055);
    box(body,ink,1.974,.205,0,.052,.216,1.478);
    for(let i=0;i<4;i++)box(body,steel,2.003,.121+.049*i,0,.018,.012,.937);
    for(const s of pair)push(body,new T.CylinderGeometry(.098,.098,.042,12),white,2.014,.204,s*.604,0,0,pi/2);
    for(const s of pair)box(body,white,2.004*s,.061,0,.02,.074,.356);
    move=(d,s,t)=>{body.position.y=.54+Math.min(1,s)*.009*Math.sin(4*d)};
  }else{
    const sit=kind==='chair', coat=sit?blue:red, hem=sit?0x142f7b:0x932622, hip=sit?.507:.922;
    const hips=group(actor,0,hip,0), torso=group(hips);
    taper(torso,coat,0,.236,0,.141,.134,.429,1.335,-.035);
    oval(torso,coat,0,.422,0,.138,.094,.179);
    taper(torso,hem,0,.066,0,.145,.146,.062,1.326);
    box(torso,white,.142,.255,0,.011,.315,.012,-.027);
    taper(torso,skin,.025,.511,0,.071,.073,.115);
    taper(torso,hem,.02,.466,0,.131,.109,.069,1.1);
    const head=group(torso,.034,sit?.591:.61,0);
    if(sit)torso.scale.y=.964;
    oval(head,skin,.011,-.005,0,.105,.129,.096);
    oval(head,ink,-.035,.015,0,.092,.122,.101);
    oval(head,skin,.111,-.018,0,.022,.023,.019);
    for(const s of pair){
      oval(head,ink,.095,.004,.049*s,.008,.012,.009);
      oval(head,skin,-.01,-.017,.097*s,.018,.026,.018)
    }
    if(sit){
      oval(head,gold,-.01,.067,0,.128,.084,.116);
      taper(head,0xff9213,-.006,.041,0,.13,.126,.046,.916,.066);
      oval(head,gold,-.041,.153,0,.031,.027,.031)
    }else{
      oval(head,ink,0,.086,0,.125,.102,.116);
      oval(head,ink,-.109,.097,0,.079,.075,.077);
      taper(torso,gold,.02,.482,0,.138,.12,.052,1.17,.126);
      box(torso,0x183f3f,-.153,.266,0,.157,.343,.283);
      box(torso,0x28746c,-.242,.199,0,.081,.165,.25);
      box(torso,0xf9be40,-.288,.228,0,.013,.026,.241);
      disc(torso,0x32635c,-.168,.435,0,.068,.301)
    }
    const arms=[], legs=[];
    for(const s of pair){
      const arm=group(torso,0,.408,.171*s), fore=group(arm,0,-.268,0);
      oval(arm,coat,0,0,0,.084,.085,.082);
      taper(arm,coat,0,-.136,0,.067,.08,.263);
      oval(fore,coat,0,0,0,.068,.071,.068);
      taper(fore,coat,0,-.111,0,.051,.069,.22);
      taper(fore,hem,0,-.214,0,.051,.055,.043);
      oval(fore,skin,0,-.26,0,.046,.063,.043);
      arms.push([arm,fore,s]);
      if(sit){
        let z=.106*s;
        bar(hips,ink,[0,0,z],[.356,.003,z],.105,.08);
        oval(hips,ink,.35,-.008,z,.088,.087,.077);
        bar(hips,ink,[.35,0,z],[.407,-.31,z],.081,.054);
        shoe(actor,.408,.116,z);
        z=.284*s;
        const w=wheel(actor,-.088,.327,z,.327);
        ring(w,tire,0,0,0,.305,.022);
        ring(w,steel,0,0,0,.283,.009);
        ring(w,ink,0,0,.045*s,.266,.013);
        for(let i=0;i<18;i++){
          let a=i*pi/9;
          bar(w,steel,[0,0,0],[.281*Math.cos(a),.281*Math.sin(a),0],.004);
          if(i%3===0)bar(w,steel,[.266*Math.cos(a),.266*Math.sin(a),0],[.266*Math.cos(a),.266*Math.sin(a),.045*s],.006)
        }
        disc(w,ink,0,0,0,.059,.086);disc(w,gold,0,0,.054*s,.028,.025);
        const small=wheel(actor,.34,.077,.204*s,.077);
        ring(small,tire,0,0,0,.062,.015);
        disc(small,steel,0,0,0,.048,.025);
        bar(actor,ink,[.34,.077,.225*s],[.299,.193,.225*s],.014);
        bar(actor,steel,[.299,.193,.225*s],[.277,.428,.217*s],.017);
        bar(actor,ink,[-.088,.327,z],[.277,.428,.217*s],.017);
        bar(actor,ink,[-.088,.327,z],[-.173,.82,.216*s],.017);
        bar(actor,ink,[-.173,.82,.216*s],[-.277,.82,.216*s],.022);
        bar(actor,steel,[.273,.415,.216*s],[.408,.102,.18*s],.015);
      }else{
        const upper=group(hips,0,0,.094*s),lower=group(upper,0,-.425,0),foot=group(lower,0,-.425,0);
        taper(upper,ink,0,-.212,0,.069,.096,.425);
        oval(lower,ink,0,0,0,.068,.074,.068);
        taper(lower,ink,0,-.196,0,.052,.068,.393);
        taper(lower,white,0,-.395,0,.042,.043,.058);
        shoe(foot,0,-.089,0);
        legs.push([upper,lower,foot,s]);
        bar(torso,ink,[-.1,.457,.12*s],[.111,.423,.136*s],.022);
      }
    }
    if(sit){
      box(actor,ink,.417,.101,0,.229,.029,.378);
      box(actor,ink,.058,.412,0,.41,.041,.42);
      box(actor,ink,-.144,.551,0,.045,.289,.417,.12)
    }
    move=(d,s,t)=>{
      const m=Math.min(1,s*3),f=d/1.35,a=f*2*pi;
      torso.rotation.z=sit?-.035-.079*m*Math.sin(a):-.082*m;
      head.rotation.y=.116*Math.sin(1.9*t);
      if(!sit)hips.position.y=hip-.025*m-.04*m*Math.cos(a*2);
      for(const [thigh,shin,foot,side] of legs){
        const u=(f+(side>0?.5:0))%1;
        const x=m*(u<.5?.3375-1.35*u:-.3375*Math.cos(2*pi*(u-.5)));
        const y=hips.position.y-.089-(u<.5?0:.144*m*Math.sin(2*pi*(u-.5)));
        const b=Math.acos(Math.min(1,Math.hypot(x,y)/.85));
        thigh.rotation.z=Math.atan2(x,y)+b;shin.rotation.z=-2*b;
        foot.rotation.z=-thigh.rotation.z-shin.rotation.z
      }
      for(const [arm,fore,side] of arms){
        if(sit){
          const theta=.28+.82*m*Math.sin(a),back=Math.max(0,-Math.cos(a));
          const X=-.088+.266*Math.sin(theta),Y=.327+.266*Math.cos(theta)+.105*m*back;
          // Resolve shoulder, elbow and rim in one frame, including trunk lean.
          const tip=v(X,Y-hip,side*(.329+.033*m*back)).applyQuaternion(torso.quaternion.clone().invert());
          tip.y/=torso.scale.y;tip.sub(arm.position);
          const len=tip.length(), along=(len*len+.268**2-.26**2)/(2*len);
          const elbow=v(tip.y,-tip.x,0).normalize().multiplyScalar(Math.sqrt(Math.max(0,.268**2-along**2))).addScaledVector(tip,along/len);
          arm.quaternion.setFromUnitVectors(v(0,-1,0),elbow.clone().normalize());
          fore.quaternion.setFromUnitVectors(v(0,-1,0),tip.sub(elbow).normalize().applyQuaternion(arm.quaternion.clone().invert()));
        }else{
          arm.rotation.z=-.16+side*.49*m*Math.cos(a);
          fore.rotation.z=.318+.24*m;arm.rotation.x=-.13*side
        }
      }
    }
  }
  for(const [parent,{pos,rgb}] of batches){
    const b=new T.BufferGeometry();
    b.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    b.setAttribute('color',new T.Float32BufferAttribute(rgb,3));b.computeVertexNormals();
    const m=new T.Mesh(b,paint);m.castShadow=m.receiveShadow=true;parent.add(m)
  }
  actor.pose=(d,s,t)=>{for(const [wheel,r] of wheels)wheel.rotation.z=-d/r;move(d,s,t)};
  actor.pose(0,0,0);return actor;
};
