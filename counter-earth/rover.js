// Field wagon. Dimensions are metres, with the nose along local -Z.
export function rover(T) {
  const root = new T.Group(), sprung = new T.Group()
  root.name = 'Atlas field wagon'
  root.add(sprung)
  const pi = Math.PI, tau = pi*2, V = (x,y,z) => new T.Vector3(x,y,z)
  const ink=0x19232a, trim=0x323f46, iron=0x68777a, silver=0xc6cecb,
    orange=0xf76b20, ochre=0xc14113, cream=0xffedbf, ivory=0xfff3d6,
    glass=0x132c39, rubber=0x161b1e, black=0x10161a, brass=0xffb641
  // Bake a single vertex-coloured mesh per finish and independent moving part.
  const finishes = {
    enamel:{roughness:.39,metalness:.11}, matte:{roughness:.84},
    metal:{roughness:.37,metalness:.48}, window:{roughness:.19,metalness:.22},
    tail:{roughness:.24,emissive:0xff1403,emissiveIntensity:.23},
    lamp:{emissive:0xffce76,emissiveIntensity:.65}
  }
  const materials = {}
  for(const [k,v] of Object.entries(finishes))
    materials[k] = new T.MeshStandardMaterial({vertexColors:true,...v})
  const batches = new Map()
  let parent = sprung
  function add(g, color, kind='matte') {
    if(!batches.has(kind)) batches.set(kind,{p:[],n:[],c:[]})
    const {p,n,c} = batches.get(kind), rgb = new T.Color(color)
    const reflection = color===glass ? new T.Color(0x537989) : null
    const {position:a,normal:b} = g.attributes
    for(let j=0;j<(g.index?.count ?? a.count);j++) {
      const i = g.index ? g.index.getX(j) : j
      p.push(a.getX(i),a.getY(i),a.getZ(i))
      n.push(b.getX(i),b.getY(i),b.getZ(i))
      const tint = reflection ? rgb.clone().lerp(reflection,(a.getY(i)-1.124)/.525) : rgb
      c.push(tint.r,tint.g,tint.b)
    }
    g.dispose()
  }
  function flush() {
    for(const [kind,{p,n,c}] of batches) {
      const g = new T.BufferGeometry()
      for(const [name,values] of [['position',p],['normal',n],['color',c]])
        g.setAttribute(name,new T.Float32BufferAttribute(values,3))
      const mesh = new T.Mesh(g,materials[kind])
      mesh.castShadow = true
      mesh.name = kind
      parent.add(mesh)
    }
    batches.clear()
  }
  function box(x,y,z,w,h,d,c,m,rx=0,ry=0,rz=0) {
    add(new T.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),c,m)
  }
  function tube(a,b,r,c,m,r2=r,segments=12) {
    const vec = V(...b).sub(V(...a)), center=V(...a).lerp(V(...b),.5)
    const g = new T.CylinderGeometry(r2,r,vec.length(),segments)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),vec.normalize()))
    add(g.translate(...center.toArray()),c,m)
  }
  function rod(a,b,w,h,c,m) {
    const d=V(...b).sub(V(...a)), ctr=V(...a).lerp(V(...b),.5)
    const g=new T.BoxGeometry(w,h,d.length())
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),d.normalize()))
    add(g.translate(...ctr.toArray()),c,m)
  }
  // Chamfered horizontal sections [height, half-width, nose, tail, corner].
  function shell(c,m,...rings) {
    const levels = rings.map(([y,w,f,b,k])=>[
      [-w+k,y,f],[w-k,y,f],[w,y,f+k],[w,y,b-k],
      [w-k,y,b],[-w+k,y,b],[-w,y,b-k],[-w,y,f+k]])
    const points=[],lo=levels[0],hi=levels[levels.length-1]
    for(let i=1;i<7;i++) points.push(...lo[0],...lo[i],...lo[i+1],...hi[0],...hi[i+1],...hi[i])
    for(let j=1;j<levels.length;j++) {
      const a=levels[j-1],b=levels[j]
      for(let i=0;i<8;i++) {
        const k=(i+1)%8
        points.push(...a[i],...b[i],...a[k], ...b[i],...b[k],...a[k])
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.computeVertexNormals()
    add(g,c,m)
  }
  const sides=[-1,1]
  box(0,.41,0,1.22,.35,3.63,ink)
  for (const z of [-1.28,1.28]) tube([-.78,.34,z],[.78,.34,z],.079,black)
  // Pressed rocker panels with actual cut-outs around both axles.
  const skirt = new T.Shape()
  skirt.moveTo(-1.923,.369)
  for(const z of [-1.28,1.28]) {
    for(let i=0;i<=12;i++){
      const a=i*pi/12
      skirt.lineTo(z-.402*Math.cos(a),.369+.402*Math.sin(a))
    }
  }
  skirt.lineTo(1.923,.369)
  skirt.lineTo(1.923,.78)
  skirt.lineTo(-1.923,.78)
  skirt.closePath()
  add(new T.ExtrudeGeometry(skirt,{depth:1.704,bevelEnabled:false})
    .translate(0,0,-.852).rotateY(-pi/2),orange,'enamel')
  shell(orange,'enamel',[.764,.852,-1.964,1.966,.044],[.91,.877,-1.98,1.981,.07],
    [1.013,.866,-1.96,1.971,.075],[1.074,.794,-1.845,1.902,.089])
  shell(cream,'enamel',[.943,.877,-1.976,1.981,.075],[.977,.873,-1.97,1.979,.075])
  shell(orange,'enamel',[1.07,.774,-1.835,-.86,.09],[1.103,.692,-1.751,-.915,.066])
  // Glazing, belt seals, roof gutters and raised crown.
  shell(ink,'matte',[1.072,.802,-1.027,1.903,.08],[1.127,.784,-.985,1.88,.077])
  shell(glass,'window',[1.124,.779,-.982,1.87,.074],[1.649,.69,-.538,1.66,.075])
  shell(ink,'matte',[1.63,.706,-.563,1.684,.075],[1.671,.704,-.539,1.667,.074])
  shell(ivory,'enamel',[1.663,.749,-.599,1.724,.086],[1.699,.751,-.596,1.724,.09],
    [1.763,.66,-.502,1.631,.124],[1.775,.536,-.36,1.49,.09])
  for(const x of [-.405,-.205,0,.205,.405]) box(x,1.775,.574,.029,.015,1.81,cream,'enamel')
  for(const s of sides) {
    // Sections on the sloped pillars are defined in the side-window plane.
    function post(z1,z2,w,c,thick=.045) {
      const v=V(-s*.094,.557,z2-z1)
      const g=new T.BoxGeometry(thick,v.length(),w)
      g.rotateX(Math.atan2(v.z,Math.hypot(v.x,v.y))).rotateZ(Math.atan2(-v.x,v.y))
      add(g.translate(s*.743,1.38,(z1+z2)/2),c,'enamel')
    }
    post(-.929,-.482,.114,ivory,.083)
    post(.054,.082,.102,ink)
    post(.962,.928,.084,ivory)
    post(1.791,1.589,.164,ivory,.103)
    post(1.632,1.438,.024,ink)
    rod([s*.716,1.1,1.862],[s*.627,1.659,1.644],.095,.066,ivory,'enamel')
    rod([s*.718,1.1,-.976],[s*.623,1.65,-.52],.073,.064,ivory,'enamel')
    // Stencilled alpine insignia on the front doors.
    const stripe=(a,b,h,c)=>rod([s*.856,...a],[s*.856,...b],h,h,c)
    for(const [a,b] of [
      [[.537,-.645],[.753,-.482]], [[.753,-.482],[.537,-.32]],
      [[.537,-.437],[.683,-.331]], [[.683,-.331],[.537,-.221]],
      [[.538,-.655],[.538,-.211]]
    ]) stripe(a,b,.025,cream)
    tube([s*.851,.733,-.254],[s*.865,.733,-.254],.047,brass,'matte',.047,10)
    // Side trim, door shuts, pull handles, running board, mirror.
    for(const z of [-.837,.052,.958]) {
      rod([s*.863,z===.958?.803:.465,z],[s*.882,.922,z],.011,.012,ochre)
      rod([s*.882,.922,z],[s*.8,1.072,z],.011,.012,ochre)
    }
    for(const z of [-.093,.8]){
      box(s*.881,.888,z,.032,.051,.171,ink)
      box(s*.905,.899,z,.031,.026,.139,silver,'metal')
    }
    box(s*.874,.396,0,.125,.064,1.59,trim)
    box(s*.917,.415,0,.051,.022,1.56,silver,'metal')
    rod([s*.792,1.107,-.794],[s*.968,1.201,-.759],.037,.035,ink)
    box(s*.975,1.225,-.753,.165,.136,.076,ink,'matte',0,-s*.18)
    box(s*.974,1.225,-.715,.14,.103,.012,0x93b9bc,'window',0,-s*.18)
    for(const z of [-1.28,1.28]) {
      for(let i=0;i<12;i++){
        const a=(i+.5)*pi/12
        box(s*.727,.369+.395*Math.sin(a),z-.395*Math.cos(a),.263,.035,.114,black,'matte',a-pi/2)
        box(s*.873,.369+.406*Math.sin(a),z-.406*Math.cos(a),.146,.075,.119,trim,'matte',a-pi/2)
      }
      box(s*.765,.287,z+.405,.247,.264,.021,ink)
    }
    // Headlight surrounds, indicator pods and auxiliary lamps.
    tube([s*.613,.774,-1.816],[s*.613,.774,-1.999],.161,ink)
    tube([s*.613,.774,-1.997],[s*.613,.774,-2.02],.135,silver,'metal')
    tube([s*.613,.774,-2.021],[s*.613,.774,-2.04],.107,ivory,'lamp',.096)
    box(s*.63,.566,-1.941,.172,.069,.055,brass,'enamel')
    box(s*.863,.854,-1.79,.051,.057,.116,brass,'enamel')
    box(s*.59,1.075,-1.412,.021,.027,.643,ochre,'enamel')
  }
  tube([.855,.845,1.708],[.883,.845,1.708],.077,ink)
  tube([.882,.845,1.708],[.894,.845,1.708],.062,silver,'metal')
  box(.901,.845,1.708,.016,.023,.079,iron,'metal')
  // Twin wipers tucked against the front windscreen.
  for(const x of [-.31,.31]) {
    rod([x-.191,1.101,-1.024],[x+.053,1.191,-.951],.019,.022,ink)
    rod([x-.192,1.17,-.971],[x+.281,1.207,-.939],.023,.022,ink)
  }
  box(0,.735,-1.961,.865,.341,.083,ink)
  for(let j=0;j<5;j++) box(0,.618+j*.058,-2.007,.85,.018,.019,iron,'metal')
  tube([0,.74,-2.015],[0,.74,-2.036],.068,cream,'metal',.068,6)
  for(const s of sides){
    box(0,.444,s*1.98,1.789,.173,.153,ink)
    box(0,.475,s*2.057,1.763,.069,.024,silver,'metal')
    for(const x of [-.504,.504]) box(x,.445,s*2.059,.091,.215,.074,trim)
  }
  // Framed tailgate, hinges, wiper, chrome pull and stacked lenses.
  box(0,.755,1.961,1.163,.449,.065,ochre,'enamel')
  box(0,.768,1.976,1.13,.426,.049,orange,'enamel')
  box(0,.952,2.004,1.124,.037,.016,cream,'enamel')
  box(0,.872,2.011,.329,.059,.043,ink)
  box(0,.887,2.031,.283,.024,.017,silver,'metal')
  for(const s of sides) {
    box(s*.419,1.647,1.693,.107,.048,.066,trim)
    box(s*.696,.766,1.97,.202,.431,.093,ink)
    box(s*.696,.901,2.02,.156,.094,.032,0xffa529,'enamel')
    box(s*.696,.751,2.022,.16,.172,.044,0xff2819,'tail')
    box(s*.696,.615,2.022,.156,.062,.035,ivory,'enamel')
    box(s*.697,.403,2.058,.138,.042,.022,0xcd210e,'tail')
    box(s*.214,.31,1.974,.044,.12,.123,ochre,'metal')
  }
  tube([-.666,.256,1.638],[-.666,.256,2.054],.049,iron,'metal')
  tube([-.666,.256,2.054],[-.666,.256,2.059],.037,black)
  tube([0,1.145,1.858],[0,1.145,1.911],.034,ink)
  rod([0,1.145,1.91],[-.257,1.248,1.869],.021,.021,ink)
  rod([-.5,1.21,1.884],[.078,1.293,1.851],.022,.024,ink)
  box(0,1.593,1.698,.357,.051,.032,ink)
  box(0,1.593,1.718,.316,.028,.016,0xf61910,'tail')
  // Small enamel registration plate with geometric stamped lettering.
  box(0,.699,2.011,.509,.18,.032,ink)
  box(0,.699,2.031,.478,.147,.013,cream,'enamel')
  const letters=['010101111101101','111010010010010','100100100100111','010101111101101','111100111001111']
  letters.forEach((glyph,k)=>[...glyph].forEach((p,i)=>{
    if(p==='1') box((k-2)*.085+(i%3-1)*.021,.699+(2-Math.floor(i/3))*.021,2.04,.021,.021,.009,ink)
  }))
  // Rack with a strapped field case, ranging mast and survey receiver.
  for(const s of sides) {
    box(s*.609,1.942,.533,.038,.041,1.831,ink)
    for(const z of [-.356,.51,1.419]) {
      box(s*.609,1.849,z,.046,.205,.043,ink)
      box(s*.609,1.756,z,.113,.058,.126,trim)
    }
  }
  for(let i=0;i<7;i++) box(0,1.833,-.356+i*.296,1.249,.044,.047,ink)
  for(const z of [-.356,1.419]) box(0,1.941,z,1.249,.043,.043,ink)
  for(const x of [-.436,-.174,.174,.436]) {
    tube([x,1.941,-.324],[x,1.941,-.438],.092,ink)
    tube([x,1.941,-.435],[x,1.941,-.452],.069,cream,'lamp')
  }
  box(-.247,1.984,.667,.62,.258,1.129,0x236066,'matte')
  box(-.247,2.085,.667,.642,.04,1.143,ink)
  box(-.247,2.129,.667,.637,.064,1.139,0x468184)
  for(const x of [-.449,-.043]){
    box(x,2.169,.667,.049,.017,1.167,0xc88d48)
    for(const z of [.087,1.247]){
      box(x,2.007,z,.049,.317,.021,0xb97a3a)
      box(x,2.041,z,.077,.053,.043,silver,'metal')
    }
  }
  box(-.247,2.015,1.247,.183,.043,.037,ink)
  box(.32,1.887,.808,.452,.064,.661,trim)
  const disk=(y,h,r,r2,c,m)=>tube([.32,y,.855],[.32,y+h,.855],r,c,m,r2,20)
  disk(1.905,.075,.16,.105,ink)
  disk(1.98,.158,.059,.059,brass,'metal')
  disk(2.138,.049,.115,.222,ink)
  disk(2.187,.064,.222,.222,ivory,'enamel')
  disk(2.251,.061,.222,.143,ivory,'enamel')
  disk(2.312,.018,.143,.088,ivory,'enamel')
  tube([.59,1.943,-.25],[.59,2.042,-.244],.039,trim,'metal')
  tube([.59,2.042,-.244],[.59,2.57,-.156],.012,ink,'matte',.006,7)
  tube([.59,2.542,-.16],[.59,2.579,-.153],.015,orange,'enamel')
  flush()

  const wheels=[]
  for(const s of sides) {
    const rolling=new T.Group()
    parent=rolling
    const hub=(a,b,r,c,m='matte',r2=r,n=24)=>
      tube([s*a,0,0],[s*b,0,0],r,c,m,r2,n)
    hub(-.117,-.081,.27,rubber,'matte',.321)
    hub(-.081,.081,.321,rubber)
    hub(.081,.117,.321,rubber,'matte',.27)
    hub(.117,.12,.243,ink)
    hub(.12,.125,.222,rubber)
    hub(.125,.132,.189,ivory,'enamel')
    hub(.132,.139,.16,iron,'metal')
    hub(.139,.153,.135,cream,'enamel',.092)
    hub(.153,.173,.069,silver,'metal',.055,12)
    hub(.173,.175,.035,ink,'matte',.035,6)
    for(let i=0;i<8;i++){
      const a=tau*i/8, y=.144*Math.sin(a), z=.144*Math.cos(a)
      tube([s*.138,y,z],[s*.143,y,z],.014,black,'matte',.014,7)
      if(i%2===0) tube([s*.152,y*.54,z*.54],[s*.163,y*.54,z*.54],.011,trim,'metal',.011,6)
    }
    for(let i=0;i<26;i++) for(const lane of sides){
      const a=tau*(i+lane*.093)/26
      // Give each row a shallow chevron before rotating around the axle.
      const block = new T.BoxGeometry(.107,.034,.048)
      block.rotateY(lane*.17).translate(lane*.052,.322,0).rotateX(a)
      add(block,0x262e31)
    }
    flush()
    for(const z of [-1.28,1.28]){
      const pivot=new T.Group(), wheel=z<0?rolling:rolling.clone()
      pivot.position.set(.76*s,.34,z)
      pivot.add(wheel)
      wheels.push({pivot,wheel,front:z<0})
      root.add(pivot)
    }
  }
  let pitch=0,roll=0
  function update(distanceM,steerRadians,speedMps,accelerationMps2=0,dtSeconds,brakingBool) {
    const damp=1-Math.exp(-10*Math.max(0,dtSeconds))
    const lateral=speedMps*speedMps*Math.tan(steerRadians)/2.56
    roll+=(.043*Math.tanh(lateral*.134)-roll)*damp
    pitch+=(.027*Math.tanh(accelerationMps2*.18)-pitch)*damp
    sprung.rotation.set(pitch,0,roll)
    sprung.position.set(.47*Math.sin(roll),0,-.47*Math.sin(pitch))
    for(const {pivot,wheel,front} of wheels){
      if(front) pivot.rotation.y=-steerRadians
      wheel.rotation.x=-(distanceM/.34)%tau
    }
    materials.tail.emissiveIntensity=brakingBool?3.25:.23
  }
  return {root,update}
}
