// A repeatable row of eight bays per material. Painted reveals and glazing
// stay in the diffuse texture so that the distant buildings mip cleanly.
const finishes = [
  0xf1d7b2, 0xc4d6cb, 0xd99774, 0xc1d4de, 0xe9bd93, 0xb26752,
  0xf2e5cf, 0xd9bdac, 0x99bcb8, 0x986553, 0xe4ddc7, 0x829fae
]
function elevations(T) {
  const width = 1024, height = 2048
  const pixels = new Uint8Array(width * height * 4)
  let state = 101
  function rand() {
    return (state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296
  }
  for (let row = 0; row < 16; row++) for (let slot = 0; slot < 8; slot++) {
    // Coordinates are measured down from the top of one square bay.
    function rect(x, y, w, h, c, gain = 1) {
      const red = Math.min(255, (c >> 16) * gain)
      const green = Math.min(255, (c >> 8 & 255) * gain)
      const blue = Math.min(255, (c & 255) * gain)
      for (let j = y; j < y + h; j++) {
        let p = ((row * 128 + 127 - j) * width + slot * 128 + x) * 4
        for (let i = 0; i < w; i++) {
          pixels[p++] = red
          pixels[p++] = green
          pixels[p++] = blue
          pixels[p++] = 255
        }
      }
    }
    const ivory = 0xfff1d5, ink = 0x243445
    const glass = [0x465f74,0x547386,0x3c5668,0x587885,0x57768d,0x364e60,0x456476,0x637f8f]
    const pane = glass[Math.floor(rand()*8)]
    if (row === 15) {
      // Canvas stripes, alternating between tinted fabric and natural linen.
      rect(0,0,128,128,0xffffff)
      for (let x=0;x<128;x+=32) rect(x,0,16,128,0xb3b3b3)
      continue
    }
    if (row >= 12) {
      const frame = [0x37595a,0x644239,0x32485f][row-12]
      const tile = [0xe5d4b8,0xd5ab8f,0xd9ded6][row-12]
      const door = slot%3 === 1
      rect(0,0,128,128,tile)
      for (let y=12;y<124;y+=15) rect(0,y,128,1,tile,.86)
      rect(0,117,128,11,0x82776c)
      rect(0,0,128,8,0x928576)
      rect(0,6,128,4,ivory)
      rect(7,14,114,door?114:100,frame,.69)
      rect(10,16,108,door?112:96,frame)
      rect(13,19,102,1,tile)
      rect(13,36,102,1,tile)
      // Small enamel sign, with an abstract arrangement of gold leaf marks.
      const n = 4+Math.floor(rand()*5)
      for (let j=0;j<n;j++) {
        const x=65-n*5+j*10
        rect(x,24,6,2,ivory)
        rect(x,27,4,1,ivory)
        rect(x,30,5,2,ivory)
      }
      const a = door? 31 : 14, w = 128-2*a
      rect(a,41,w,door?87:65,ink,.63)
      rect(a+2,43,w-4,11,pane)
      for (let j=1;j<4;j++) rect(a+Math.floor(j*w/4),43,2,11,ink)
      rect(a+2,57,w-4,door?60:47,pane,.66)
      rect(a+2,57,w-4,16,pane,.92)
      rect(a+2,75,w-4,5,pane,.82)
      for (let j=0;j<2;j++) {
        const x=a+Math.floor(w*(j+.5)/2)
        rect(x,57,1,10,ink)
        rect(x-4,67,9,3,0xe1ae72)
        rect(x-3,70,7,2,0xffebad)
        if (!door) {
          const h=6+Math.floor(rand()*13)
          rect(x-14,101-h,25,h,[0xc78261,0xbca584,0x74998c][(slot+j)%3])
          rect(x-17,101,32,3,0xaf8059)
        }
      }
      rect(62,57,4,door?71:47,frame,.62)
      if (door) {
        rect(58,88,2,15,0xf2cf85)
        rect(68,88,2,15,0xf2cf85)
        rect(31,125,66,3,tile)
      } else rect(7,111,114,3,ivory)
      continue
    }
    const c = finishes[row]
    const brick = row===5 || row===9
    const tower = row>=10
    const light = row===2 || row===6 || row===9
    const modern = row===3 || row===7 || tower
    const w = [60,66,54,90,68,62,56,86,74,66,98,115][row]
    const x = (128-w)/2, y = tower?7:modern?21:24, h = tower?97:modern?75:79
    rect(0,0,128,128,c)
    if (brick) {
      for (let j=0;j<128;j+=8) {
        rect(0,j,128,1,c,1.09)
        for(let i=(j%16?0:16);i<128;i+=32) rect(i,j,1,8,c,1.07)
      }
    } else if (row===0 || row===6) {
      for (let j=0;j<128;j+=16) rect(0,j,128,1,c,.93)
    }
    if (modern) {
      rect(0,0,128,4,c,.78)
      rect(0,4,128,4,c,.90)
      rect(0,124,128,4,c,1.15)
      rect(0,0,4,128,c,.85)
      rect(4,0,2,128,c,1.11)
    }
    const surround=brick?0xd0ae8a:light?ivory:c
    if(!tower) {
      rect(x-4,y-4,w+10,h+11,c,.79)
      rect(x-5,y-5,w+10,h+10,surround,1.06)
      if(!modern && row!==4) {
        rect(x-8,y-8,w+16,7,surround,1.12)
        rect(x-8,y-2,w+16,3,surround,.7)
      }
    }
    rect(x,y,w,h,ink,.68)
    const lit = rand()<.095
    const col = lit?0xffcb87:pane
    rect(x+4,y+5,w-8,h-9,col,.8)
    rect(x+4,y+5,w-8,Math.floor(h*.47),col,1.08)
    rect(x+4,y+5,w-8,5,col,.74)
    rect(x+4,y+10,3,h-14,col,1.29)
    if (rand()<.48) {
      const blind=6+Math.floor(rand()*32)
      rect(x+4,y+4,w-8,blind,lit?ivory:0xb2b1a3)
      rect(x+4,y+4+blind,w-8,2,ink)
    }
    const bar=light?0xe3dbca:ink
    const count = w>80?3:2
    for(let b=1;b<count;b++) rect(x+Math.floor(w*b/count)-1,y,3,h,bar)
    if(!modern || tower) rect(x,y+21,w,3,bar)
    if(brick) rect(x,y+50,w,2,ink)
    rect(x-6,y+h+3,w+13,7,c,.69)
    rect(x-7,y+h,w+14,5,surround,1.14)
    rect(x-7,y+h,w+14,1,ivory)
  }
  const map = new T.DataTexture(pixels,width,height)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// Group by city block. All groups share one atlas. The renderer culls
// offscreen buildings and the driver can discard blocks beyond the haze.
export function blocks(T,lots){
  const area=new T.Group(), bins=new Map(),texture=elevations(T)
  for(const l of lots){
    const x=Math.floor((l.w+l.e)/176),z=Math.floor((l.n+l.s)/176)
    const key=x+z*32
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(l)
  }
  for(const [key,items] of bins){
    const cluster=build(T,items,texture,17+key)
    const box=new T.Box3().setFromObject(cluster)
    if(!box.isEmpty()){cluster.bounds=box;area.add(cluster)}
  }
  return area
}
function build(T,lots,texture,seed) {
  const group = new T.Group()
  let state=seed|0
  const rand=()=> (state=Math.imul(1664525,state)+1013904223>>>0)/4294967296
  const pick=xs=>xs[Math.floor(rand()*xs.length)]
  const cache=new Map()
  function color(hex) {
    if (!cache.has(hex)) cache.set(hex,new T.Color(hex))
    return cache.get(hex)
  }
  function batch(textured) {
    const positions=[], colors=[], indices=[], uv=[]
    function face(a,b,c,d,hex,row,u0,u1) {
      const start=positions.length/3
      const {r,g,b:blue}=color(hex)
      positions.push(...a,...b,...c)
      colors.push(r,g,blue,r,g,blue,r,g,blue)
      indices.push(start,start+1,start+2)
      if(d) {
        positions.push(...d)
        colors.push(r,g,blue)
        indices.push(start,start+2,start+3)
      }
      if(textured) {
        const v0=(row+.012)/16, v1=(row+.988)/16
        uv.push(u0,v0,u1,v0,u1,v1,u0,v1)
      }
    }
    function finish() {
      if(!indices.length) return
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      if(textured) geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geom.setIndex(indices)
      geom.computeVertexNormals()
      geom.computeBoundingSphere()
      const material=new T.MeshLambertMaterial({vertexColors:true,map:textured?texture:null})
      const mesh=new T.Mesh(geom, material)
      mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
    }
    return {face,finish}
  }
  const solid=batch(false), tiled=batch(true)
  const quad=solid.face
  const trimColors=[0xffefd3,0xf6e1c7,0xe9e4d9,0xead7b6]
  const awningColors=[0xef7853,0x359688,0xd59838,0x3d7691,0xbc5544,0xedb864]
  for(const lot of lots) {
    state=lot.seed??state
    const top=Number(lot.height), base=Number(lot.base??0)
    const H=top-base
    if(!Number.isFinite(H)||H<.05||!Array.isArray(lot.ring)) continue
    const ring=[]
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
    for(const p of lot.ring) {
      if(p && Number.isFinite(p[0]) && Number.isFinite(p[1]) &&
        (!ring.length || distance(p,ring[ring.length-1])>.04)) ring.push(p)
    }
    if(ring.length>1&&distance(ring[0],ring[ring.length-1])<.04) ring.pop()
    const n=ring.length
    if(n<3) continue
    let area=0
    for(let i=0;i<n;i++) {
      const [x,z]=ring[i], [X,Z]=ring[(i+1)%n]
      area+=x*Z-X*z
    }
    if(Math.abs(area)<.3) continue
    // Clockwise in the XZ plane. Edge direction crossed with +Y points out.
    if(area>0) ring.reverse()
    const tower=H>42 || (H>24 && rand()<.36)
    const style=tower?pick([3,10,10,11]):pick([0,0,1,2,3,4,5,6,6,7,8,9])
    const trim=pick(trimColors), wall=finishes[style]
    const roof=pick([0xa59f91,0xc3b9a8,0x9eaaa9,0xb3a799,0x87969a])
    const stripe=pick(awningColors), shop=pick([12,13,14])
    const tint=pick([0xffffff,0xfff8ef,0xf2f5f6,0xfbf4f0])
    const retail=H>2.7 && base<.5 && rand()<.82
    const stories=Math.max(1,Math.min(100,Math.round(H/(tower?3.75:3.32))))
    const ground=retail?Math.min(H,stories===1?H:H/stories*1.18):0
    const floors=stories-(retail?1:0)
    const floorH=floors?(H-ground)/floors:0
    const balconies=!tower && H>6 && rand()<.32
    const edges=ring.map(([x,z],i)=>{
      const [X,Z]=ring[(i+1)%n], L=Math.hypot(X-x,Z-z)
      return {dx:(X-x)/L,dz:(Z-z)/L,L}
    })
    // Bounded miter at each roof corner, including sharp clipped corners.
    const corners=edges.map(({dx,dz,L},i)=>{
      const prev=edges[(i+n-1)%n]
      const d=Math.min(.25,L*.15,prev.L*.15)/Math.max(.87,1+prev.dx*dx+prev.dz*dz)
      return [-(prev.dz+dz)*d,(prev.dx+dx)*d]
    })
    for(let i=0;i<n;i++) {
      const j=(i+1)%n, [x,z]=ring[i], {dx,dz,L}=edges[i]
      const p=(u,y,d=0)=>[x+u*dx-d*dz,y,z+u*dz+d*dx]
      const outer=(k,y)=>[ring[k][0]+corners[k][0],y,ring[k][1]+corners[k][1]]
      function band(y,h,c) {
        quad(outer(i,y),outer(j,y),outer(j,y+h),outer(i,y+h),c)
        quad(p(0,y+h),outer(i,y+h),outer(j,y+h),p(L,y+h),c)
        quad(p(0,y),p(L,y),outer(j,y),outer(i,y),0xae9f8a)
      }
      function facade(y,Y,row,count) {
        const u=Math.floor(rand()*8)/8
        tiled.face(p(0,y),p(L,y),p(L,Y),p(0,Y),tint,row,u,u+count/8)
      }
      if(L<1.75 || H<2.3) {
        quad(p(0,base),p(L,base),p(L,top),p(0,top),wall)
      } else {
        const bays=Math.max(1,Math.round(L/(tower?3.8:3.12)))
        if(retail) {
          const count=Math.max(1,Math.round(L/3.65))
          facade(base,base+ground,shop,count)
          if(L>4 && rand()<.57) {
            const a=.28,b=L-.28,y=base+ground*.69,d=1.16
            const u=Math.round((b-a)/1.75)
            tiled.face(p(a,y,d),p(b,y,d),p(b,y+.43),p(a,y+.43),stripe,15,0,u)
            tiled.face(p(a,y-.2,d),p(b,y-.2,d),p(b,y,d),p(a,y,d),stripe,15,0,u)
            quad(p(a,y),p(a,y,d),p(a,y+.43),null,stripe)
            quad(p(b,y),p(b,y+.43),p(b,y,d),null,stripe)
            quad(p(a,y-.2),p(b,y-.2),p(b,y-.2,d),p(a,y-.2,d),stripe)
          }
        }
        for(let f=0;f<floors;f++) {
          const y=base+ground+f*floorH
          facade(y,y+floorH,style,bays)
          if(balconies && f<4 && y>2 && L>5 && (f%2===0 || floors<=2)) {
            const a=.55,b=L-.55,Y=y+.49,d=.87
            quad(p(a,Y),p(a,Y,d),p(b,Y,d),p(b,Y),trim)
            quad(p(a,Y-.16,d),p(b,Y-.16,d),p(b,Y,d),p(a,Y,d),trim)
            quad(p(a,Y-.16),p(b,Y-.16),p(b,Y-.16,d),p(a,Y-.16,d),trim)
            const glass=0x65818a
            quad(p(a,Y,d),p(b,Y,d),p(b,Y+.68,d),p(a,Y+.68,d),glass)
            quad(p(a,Y-.16),p(a,Y-.16,d),p(a,Y+.68,d),p(a,Y+.68),glass)
            quad(p(b,Y-.16,d),p(b,Y-.16),p(b,Y+.68),p(b,Y+.68,d),glass)
            quad(p(a,Y+.68,d),p(b,Y+.68,d),p(b,Y+.76,d),p(a,Y+.76,d),trim)
          }
        }
      }
      if(H>2.3) band(top-.12,.21,trim)
      if(retail && floors) band(base+ground-.12,.19,trim)
    }
    const triangles=T.ShapeUtils.triangulateShape(ring.map(([x,z])=>new T.Vector2(x,z)),[])
    const at=(k,y)=>[ring[k][0],y,ring[k][1]]
    let best=0, center
    for(const [a,b,c] of triangles) {
      const A=ring[a],B=ring[b],C=ring[c]
      const cross=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])
      if(Math.abs(cross)<1e-6) continue
      const i=cross>0?c:b,j=cross>0?b:c
      quad(at(a,top),at(i,top),at(j,top),null,roof)
      if(base>.05) quad(at(a,base),at(j,base),at(i,base),null,0xa89e91)
      // The incircle of a roof triangle guarantees a safe equipment pad
      // even on narrow, concave or clipped footprints.
      const l=distance(B,C),m=distance(A,C),r=distance(A,B),s=l+m+r
      if(Math.abs(cross)/s>best) {
        best=Math.abs(cross)/s
        center=[0,1].map(k=>(l*A[k]+m*B[k]+r*C[k])/s)
      }
    }
    if(best>1.4 && H>3 && rand()<.86) {
      const [x,z]=center, {dx,dz}=edges.reduce((a,b)=>a.L>b.L?a:b)
      const w=Math.min(best*.72,tower?6:3.2)
      function box(y,h,u,v,c,cap) {
        const p=(a,b,t)=>[x+a*dx-b*dz,t,z+a*dz+b*dx]
        const q=[p(-u,v,y),p(u,v,y),p(u,-v,y),p(-u,-v,y)]
        const r=q.map(([X,Y,Z])=>[X,Y+h,Z])
        for(let k=0;k<4;k++) {
          const j=(k+1)%4
          quad(q[k],q[j],r[j],r[k],c)
        }
        quad(...r,cap)
      }
      const h=Math.min(w*.8,2.9)
      box(top,h,w,w*.64,wall,roof)
      box(top+h,.16,w+.1,w*.64+.1,trim,trim)
      box(top+h+.16,.38,w*.5,w*.3,0x566570,0x86979b)
      if(tower && rand()<.44) box(top+h+.54,Math.min(7,H*.085),.09,.09,0xbdb7ac,trim)
    }
  }
  solid.finish()
  tiled.finish()
  return group
}
