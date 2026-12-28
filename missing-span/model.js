// East is +X, south is +Z. Lengths in metres. Equinox, local apparent solar time.
(function(root){
const R=Math.PI/180, phi=33.75*R
function sun(hour){let h=(hour-12)*15*R;return [-Math.sin(h),Math.cos(phi)*Math.cos(h),Math.sin(phi)*Math.cos(h)]}
function shadow(hour){let [x,y,z]=sun(hour);return [-3*x/y,-3*z/y]}
function limit(kind,span,ramp){return kind==='car'?16:kind==='chair'&&!ramp?-9.47:!span?-5.41:15.18}
function floor(x,kind,ramp){
 if(kind==='car')return .12
 if(x<-8.8||x>8.8)return .05
 if(x<-4.4&&!ramp)return .05+.12*Math.min(3,Math.max(0,Math.ceil((x+8.8)/.4)))
 return .05+.36*Math.min(1,(8.8-Math.abs(x))/4.4)
}
function place(x,k,ramp){
 let bend=k==='car'?0:Math.max(0,x-13.1),angle=Math.min(Math.PI/2,bend/.65)
 let X=bend?13.1+.65*Math.sin(angle):x,Z=k==='car'?-8:2-.65*(1-Math.cos(angle))-Math.max(0,bend-.65*Math.PI/2)
 return [X,floor(x,k,ramp),Z,angle]
}
function before(year){return {span:year<2026,ramp:year===1986}}
function parse(s){s=s.toLowerCase().replace(/[^a-z0-9: ]/g,'').trim()
 if(/^(lower|drop|close|restore|repair|build|open) (the |a )?(span|bridge|crossing)$/.test(s))return 'lower'
 if(/^(add|make|build|lay|restore|install|place|put|repair) (the |a )?ramp( here)?$|^ramp$/.test(s))return 'ramp'
 if(/^(go|cross|move|try|start|roll|drive|walk)( again| across)?$/.test(s))return 'go'
 if(/^(undo|reset|chair|walker|car|globe|film|shadow|history|1986|2006|2026)$/.test(s))return s
 if(/^(noon|morning|evening)$/.test(s))return {noon:12,morning:9,evening:16}[s]
 return null}
root.M={sun,shadow,limit,floor,place,before,parse}
})(typeof window==='undefined'?module.exports:window)
