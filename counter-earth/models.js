// Small turnable perspective symbols. Local +y points forward, +z is up.
// Dimensions and paint identify a class, not a reconstruction of a specific vehicle.
import {D} from './earth.js'
export function model(o){
 const el=document.createElement('canvas'),ctx=el.getContext('2d')
 el.width=el.height=240;ctx.scale(2,2);ctx.translate(60,60)
 const faces=[]
 const cream='#fff2d9',steel='#627e91',ink='#152943',sun='#ffae32',ice='#99deee'
 function face(pts,color){faces.push({pts,color})}
 function prism(base,floor,top,paint,side,end=steel){
  const a=base.map(p=>[...p,floor]),b=base.map(p=>[...p,top])
  for(let i=0;i<a.length;i++){const j=(i+1)%a.length;face([a[i],a[j],b[j],b[i]],i%2?side:end)}
  face(b,paint)
 }
 function box(x,y,z,w,l,h,c,s=steel){
  prism([[x-w/2,y-l/2],[x+w/2,y-l/2],[x+w/2,y+l/2],[x-w/2,y+l/2]],z,z+h,c,s)
 }
 if(o.k===0){
  // Swept wings and a tapering body with two underwing nacelles.
  for(const k of [-1,1]){
   prism([[1,9],[k*39,-9],[k*39,-13],[k*4,-4],[0,-3]],-1,0,sun,steel)
   face([[k*39,-13,0],[k*39,-9,0],[k*40,-11,4],[k*40,-13,5]],'#f65926')
   prism([[0,-26],[k*14,-34],[k*14,-37],[0,-32]],2,3,sun,steel)
   box(k*14,1,-5,6,12,5,cream,ink)
   box(k*14,-5,-4.8,5,2,4,ink)
  }
  const rings=[[39,.5],[34,3.7],[28,4.6],[-20,4.6],[-35,1.1]].map(([y,r])=>
   Array.from({length:9},(_,i)=>[r*Math.cos(i*Math.PI/4),y,1+r*Math.sin(i*Math.PI/4)]))
  for(let j=0;j<4;j++)for(let i=0;i<8;i++){
   const a=rings[j],b=rings[j+1]
   face([a[i],a[i+1],b[i+1],b[i]],j===1&&i<4?ink:[ice,cream,cream,'#e3af63',steel,ink,ink,steel][i])
  }
  face([[0,-20,5],[0,-32,16],[0,-36,16],[0,-34,2]],'#ff6437')
 }else{
  prism([[-10,-38],[10,-38],[11,19],[8,30],[0,41],[-8,30],[-11,19]],-4,4,ice,ink)
  box(0,-21,4,18,11,9,cream)
  box(0,-20,13,20,7,3,cream,ink)
  box(0,-25,16,6,5,5,sun,ink)
  if(o.type==='Cargo'){
   for(let x=-1;x<=1;x++)for(let i=0;i<4;i++)box(x*6,i*10-9,4,5,9,5,[sun,'#28adbf','#e26842',cream][(x+5+i)%4])
  }else{
   box(0,4,4,18,38,6,cream,ink);box(0,7,10,15,27,4,cream,steel)
   box(0,16,14,16,6,3,ice,ink)
  }
 }
 let last=''
 function draw(angle,pitch){
  const key=Math.round(angle)+'/'+Math.round(pitch)
  if(last===key)return
  last=key;ctx.clearRect(-60,-60,120,120)
  const a=angle*D,b=pitch*D
  const mesh=faces.map(({pts,color})=>{
   let depth=0
   const xy=pts.map(([x,y,z])=>{
    const u=x*Math.cos(a)+y*Math.sin(a),v=y*Math.cos(a)-x*Math.sin(a)
    const d=v*Math.sin(b)-z*Math.cos(b),s=245/(245+d)
    depth+=d
    return [u*s,-(v*Math.cos(b)+z*Math.sin(b))*s]
   })
   return {xy,color,depth:depth/xy.length}
  })
  for(const {xy,color} of mesh.sort((a,b)=>b.depth-a.depth)){
   ctx.beginPath();xy.forEach(p=>ctx.lineTo(...p));ctx.closePath()
   ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#182832a0';ctx.lineWidth=.55;ctx.stroke()
  }
 }
 return {el,draw}
}
