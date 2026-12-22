import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {sin,cos,abs,PI,sqrt}=Math
const clamp=v=>Math.min(1,Math.max(0,v))
function mix(t,a,b){return a+(b-a)*t}
function interpolate(y,rows){
 for(let i=1;i<rows.length;i++){
  const [a,...u]=rows[i-1],[b,...v]=rows[i]
  if(y<=b)return u.map((x,j)=>mix(clamp((y-a)/(b-a)),x,v[j]))
 }
 return rows.at(-1).slice(1)
}
// The face is sculpted in metres. Separate profiles for jaw, brow, cheek and cranium.
const skull=[[-90,40,46,3],[-70,55,62,6],[-50,67,78,7],[-20,72,87,10],[0,75,93,11],[20,77,96,11],[40,77,95,11],[60,74,90,12],[70,71,84,12],[80,66,78,11],[90,58,68,11],[100,46,54,9],[110,30,35,7],[113,16,21,6]]
export function detailing(f){
 let seed=f.id+194,random=()=>((seed=seed*16807%2147483647)/2147483647)
 const {cut,hair}=f,parts=[]
 const tint=(g,c,k=1)=>{
  const col=new T.Color(c).multiplyScalar(k),colors=[]
  for(let i=0;i<g.attributes.position.count;i++)colors.push(col.r,col.g,col.b)
  g.deleteAttribute('uv');g.setAttribute('color',new T.Float32BufferAttribute(colors,3));parts.push(g)
 }
 function tuft(x,y,z,w,h,d,c,tilt=0,roll=0,light=1){
  tint(new T.SphereGeometry(1,10,7).scale(w,h,d).rotateX(tilt).rotateZ(roll).translate(x,y,z),c,light)
 }
 const has=(...list)=>list.includes(cut)
 if(f.id===10){
  // Fine wire frames with arms that follow the temples to the ears.
  for(const side of [-1,1]){
   tint(new T.TorusGeometry(.028,.00115,6,36).scale(1,.82,1).rotateY(side*.27).translate(.034*side,.001,.114),0x59423a)
   const path=new T.CatmullRomCurve3([[.060,.004,.107],[.068,.005,.099],[.078,.006,.06],[.08,.009,.021],[.082,.002,.004]].map(([x,y,z])=>new T.Vector3(x*side,y,z)))
   tint(new T.TubeGeometry(path,14,.0017,7,false),0x59423a)
  }
  tuft(0,.006,.122,.009,.00145,.002,0x503633)
 }
 if(f.id===12){
  const path=new T.CatmullRomCurve3([[-19,-29,111],[-10,-26,121],[0,-25,127],[10,-26,121],[19,-29,111]].map(v=>new T.Vector3(...v).multiplyScalar(.001)))
  tint(new T.TubeGeometry(path,18,.004,6,false),0x221d1a)
 }
 if(cut!=='bare'){
  const id=f.id
  const hat=has('capbun','visor')
  // Hairline, crown height, part and sweep measured relative to the eye line, in mm.
  const [edge,lift,part,flow]=[
   [62,12,42,-1],[71,9,-49,1],[73,13,3,0],[64,23,-9,0],
   [61,8,-45,1],[39,4,0,0],[74,6,0,1],[64,15,38,-1],
   [58,10,0,0],[66,16,15,-1],[61,9,12,0],[67,19,1,0],
   [72,2,0,0],[68,28,-20,1],[0,0,0,0],[80,5,0,0],
   [66,11,-5,1],[71,9,-38,1],[68,16,0,0],[66,9,-20,1],
   [67,16,1,0],[66,13,34,-1],[61,10,42,-1],[70,4,-40,1],
   [65,13,34,-1],[41,7,0,0],[0,0,0,0],[77,11,-43,1],
   [63,22,0,0],[69,17,0,0],[69,3,0,0],[74,7,0,1]
  ][id]
  const smooth=q=>clamp(q)**2*(3-2*clamp(q))
  const curly=id===13||id===29
  const fade=[0,4,7,11,12,13,16,17,19,21,23,24,29].includes(id)
  const line=t=>{
   if(hat)return edge+5*cos(t)
   const a=Math.acos(cos(t))
   const temple=smooth((a-.69)/.59)
   return edge-(edge-10)*temple-72*smooth((a-1.61)/1.31)+4*sin(3*t+id)*cos(2*t)+2*sin(7*t)-14*Math.exp(-(((a-1.31)/.12)**2))
  }
  // The cap follows the profile of the Blender cranium and tapers into the temples.
  function scalp(t,l,extra=0){
   const b=line(t),h=112-(112-b)*l*l
   const [w,d,o]=interpolate(h,skull)
   const q=smooth((h-27)/76)
   const wave=sin(18*t+7*l)*sin(14*l-3*t)+.42*sin(27*t+13*l)
   const add=extra+(hat?10:fade?3.4:4.7)+q*lift*.46+(hat?0:curly?2.45:1.16)*wave
   const r=smooth(l*3.3+.02)
   return [r*(w+add)*sin(t),h+(lift+(hat?0:1.5*wave))*(1-l*l),o+r*(d+add)*cos(t)]
  }
  const n=100,rows=34,g=new T.PlaneGeometry(1,1,n,rows),pos=g.attributes.position
  const tones=[]
  for(let i=0;i<pos.count;i++){
   const t=(i%(n+1))/n*2*PI,l=Math.floor(i/(n+1))/rows
   const [x,y,z]=scalp(t,l,l===1&&!hat?-1:0)
   pos.setXYZ(i,.001*x,.001*y,.001*z)
   const light=.68+.13*sin(31*t+3*l)+.11*cos(47*t-3*l)+.13*sin(13*t+23*l)
   const fadeOut=fade?smooth((51-y)/46)*.57+(id===12?.18:0):0
   tones.push([hat?1:light,fadeOut])
  }
  g.computeVertexNormals()
  tint(g,cut==='capbun'?0x121319:cut==='visor'?0xeee6d8:hair)
  const attr=g.attributes.color,skin=new T.Color(f.skin)
  tones.forEach(([v,f],i)=>attr.setXYZ(i,attr.getX(i)*v+skin.r*f,attr.getY(i)*v+skin.g*f,attr.getZ(i)*v+skin.b*f))
  // Tapered locks with changing cross-section. Build one indexed mesh per haircut.
  const locks=[],indices=[],colors=[]
  function strand(path,width,light,segments=9,c=hair){
   const base=new T.Color(c).multiplyScalar(light)
   const verts=5
   for(let j=0;j<=segments;j++){
    const r=j/segments,p=path(r),next=path(r+.003),prev=path(r-.003)
    const tangent=new T.Vector3(...next).sub(new T.Vector3(...prev)).normalize()
    const u=new T.Vector3(0,0,1).cross(tangent).normalize(),v=new T.Vector3().crossVectors(tangent,u)
    const rad=width*(.09+.91*sin(PI*(.18+.82*r))**.58)
    for(let k=0;k<verts;k++){
     const a=2*PI*k/verts
     const h=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a)).multiplyScalar(rad)
     const ix=locks.length/3
     locks.push(.001*(p[0]+h.x),.001*(p[1]+h.y),.001*(p[2]+h.z))
     const tone=.79+.22*sin(3*k+j*.19)+.15*r
     colors.push(tone*base.r,tone*base.g,tone*base.b)
     if(j){
      const b=ix+(k+1===verts?1-verts:1)
      indices.push(ix-verts,b-verts,ix,b-verts,b,ix)
     }
    }
   }
  }
  if(curly){
   const coils=id===29?340:330
   for(let i=0;i<coils;i++){
    const t=random()*2*PI,l=.18+.85*random(),size=(id===29?3.8:4.9)*(1+.82*random())
    const phase=random()*6.28
    const a=t>PI?t-PI*2:t
    const [x,y,z]=scalp(t,Math.min(l,.98))
    if(y<(id===13?21:38))continue
    const tip=(id===13?14:3)*cos(a)
    const angle=random()*6.28,extent=2.6+random()*4.2
    const tall=(id===13?8:3)*random(),shift=random()*13-6
    const arc=cos(angle),slope=sin(angle)
    strand(r=>{
     const b=phase+r*extent,sw=size*sin(b),cw=size*cos(b)
     return [x+cw*arc+sw*slope+shift*r,y+sw*arc-cw*slope+size*.35+tall+lift*.06,z+size*.95*sin(b*.67)+tip*r]
    },size*.98,.47+random()*.96,8)
   }
  }else if(!hat&&!has('locs','braids','buzz')&&lift>4){
   for(let i=0;i<115;i++){
    const x=(random()-.5)*133
    const dir=flow||Math.sign(x-part)
    const a=x*.012,edgeY=line(a),q=random(),phase=random()*6.28
    const z=99-34*(x/70)**2
    const droop=id===10?16+random()*24:id===16?9+random()*36:id===24?7+random()*16:id===3||id===18||id===28?14+random()*21:0
    const loose=droop&&q>.66
    const length=(flow?22:35)+random()*18
    const start=x*.73-dir*length*.36
    const liftY=lift*(.65+.55*random())
    const twist=lift*.37
    strand(r=>{
     const b=sin(PI*r)
     const xx=start+dir*length*r+twist*sin(5*r+phase)*b
     const yy=edgeY+(45+liftY-edgeY*.21)*(1-r)+liftY*b-.0041*xx**2*(1-r)+5*sin(5*r+phase)*r-(loose?droop:0)*r**3
     const zz=27+(z-27)*sin(r*1.67)+liftY*.64*b+(loose?16:3)*r*r-8*abs(xx/70)
     return [xx,yy,zz]
    },loose?.8+random()*2.6:2.3+random()*4.6,.44+random()*.98)
   }
  }
  if(id===3||id===28||id===18||id===2||id===11){
   for(let side of [-1,1])for(let k=0;k<39;k++){
    const t=random(),z=50+random()*47,span=random()*26,tip=random()*29
    strand(r=>[side*(4+53*r+span*r),105+18*sin(r*PI)-r*r*(56+tip)+t*17,z+14*sin(PI*r)-r*r*24],2+4*random(),.51+random()*.84)
   }
  }
  if(locks.length){
   const strands=new T.BufferGeometry()
   strands.setAttribute('position',new T.Float32BufferAttribute(locks,3))
   strands.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   strands.setIndex(indices);strands.computeVertexNormals();parts.push(strands)
  }
  if(cut==='visor')tuft(0,.049,.104,.101,.006,.072,0xe6dccb,.14)
  if(has('knot','capbun'))tuft(0,cut==='knot'?.127:-.031,-.069,.033,.044,.042,hair)
  if(has('longband','part')||id===31)for(let i=-6;i<=6;i++){
   const t=i*.21
   tuft(.063*sin(t),-.021,-.081*cos(t),.022,.085+(cut==='longband'?.055:0),.029,hair,.24,t*.11,.54+random()*.47)
  }

  if(has('longband','band')){
   tint(new T.CylinderGeometry(.965,1,cut==='longband'?.01:.026,40,1,true).scale(.084,1,.106).translate(0,.055,.01),cut==='longband'?0x2a2221:f.id===9?0x8176a5:0xb8bcd6)
   if(f.id===9)for(let i=-6;i<=6;i++){
    const a=i*.25
    tuft(.084*sin(a),.057+.004*sin(i*5),.106*cos(a)+.01,.0024,.0029,.0024,0xdad7f1)
   }
   for(let s of [-1,1])tuft(.018*s,.012,-.116,.012,.061,.01,cut==='longband'?0x242027:0x988aac,.27,s*.21)
  }
  if(has('locs','braids')){
   for(let i=0;i<23;i++){
    const a=i/23*PI*2,b=cos(a)
    for(let j=0;j<8;j++){
     const t=j/7,l=has('braids')?.108*(1-b):.138-.095*b
     const r=.87+.1*sin(t*2)
     const plait=has('braids')
     const w=plait?.0048:.008
     tuft((.083*r)*sin(a)+(plait?.002:.005)*sin(j+i),.104-l*t+(plait?0:.009*sin(i*13)*t),.113*b*r-.012,w,.022,w,hair,-.15,b*.25,.66+random()*.61)
    }
   }

  }
 }
 return parts.length?mergeGeometries(parts):null
}
