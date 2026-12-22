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
const skull=[[-.122,.008,.016,.072],[-.113,.038,.044,.046],[-.096,.059,.063,.032],
 [-.071,.073,.081,.014],[-.034,.081,.098,.001],[.003,.084,.106,-.005],
 [.039,.086,.107,-.006],[.07,.081,.099,-.009],[.099,.066,.083,-.011],
 [.12,.041,.054,-.012],[.129,.008,.009,-.013]]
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
 if(cut!=='bare'){
  const hat=has('capbun','visor'),thick=has('waves','curls','coils','longband')
  const extra=hat?.016:thick?.014:has('buzz','short')?.0003:has('quiff','part')?.013:.006
  const n=88,rows=34,g=new T.SphereGeometry(1,n,rows),pos=g.attributes.position
  const tones=[]
  for(let i=0;i<pos.count;i++){
   const t=(i%(n+1))/n*PI*2-PI/2,l=Math.floor(i/(n+1))/rows
   const front=clamp(cos(t)*1.45),back=clamp(-cos(t))
   const edge=hat?.034:.021+.047*front-.082*back-.023*Math.exp(-(((abs(t)-1.26)/.14)**2))
     -.003*cos(4*t)+.002*sin(13*t)+.003*sin(5*t+f.id)
     -(has('fringe','waves','curls')?.021:.002)*front
   const y=.121-(.121-edge)*l*l
   let [w,d,o]=interpolate(y,skull)
   const curl=sin(14*t+24*l)*sin(31*t-23*l)+.55*cos(37*t+4*sin(l*7))
   const grain=hat?0:curl*(thick?.0032:.0016)
   const depth=(extra+grain)*(.92-.55*l)+.002
   const lift=(extra+grain)*(1-l*l)
   const rr=clamp(l*rows)*(Math.floor(i/(n+1))===rows?.82:1)
   pos.setXYZ(i,rr*(w+depth)*.923*sin(t),y+lift,rr*(d+depth+.008)*cos(t)+o)
   tones.push(hat?1:1+.19*curl+.2*sin(27*t+12*l))
  }
  g.computeVertexNormals()
  tint(g,cut==='capbun'?0x14161d:cut==='visor'?0xeee6d8:hair)
  const attr=g.attributes.color
  tones.forEach((v,i)=>attr.setXYZ(i,attr.getX(i)*v,attr.getY(i)*v,attr.getZ(i)*v))
  if(cut==='visor')tuft(0,.049,.104,.101,.006,.072,0xe6dccb,.14)
  if(has('knot','capbun'))tuft(0,cut==='knot'?.123:-.031,-.099,.046,.048,.051,hair)
  if(has('longband','sweep','part'))for(let i=-5;i<=5;i++){
   const t=i*.25
   tuft(.071*sin(t),.003,-.084*cos(t),.025,.103+(cut==='longband'?.055:0),.033,hair,.24,t*.11,.77+random()*.45)
  }
  // Tapered locks swept forward over the hairline.
  if(has('waves','fringe','quiff','band','part','curls','longband','sweep')){
   const p=[],idx=[],shade=[]
   const count=has('waves','band','curls')?168:105
   for(let i=0;i<count;i++){
    const x=(random()-.5)*.117,h=.115-.039*(x/.076)**2,z=.014+random()*.036
    const len=.02+random()*.033,dx=.019*(random()-.50),wide=.001+random()*.0032
    const color=new T.Color(hair).multiplyScalar(.42+random()*.82)
    const bend=(random()-.43)*.012
    for(let j=0;j<=6;j++){
     const t=j/6,v=p.length/3
     const a=x+dx*t+bend*sin(4*t),b=h+.014*sin(PI*t)-len*t*t+.006*sin(i*7)
     const depth=z+(.100-z)*sin(1.86*t)-.032*(a/.076)**2
     for(const s of [-1,1]){
      p.push(a+wide*s*(1-t),b,depth+s*.001*(1-t))
      shade.push(color.r,color.g,color.b)
     }
     if(j)idx.push(v-2,v-1,v,v-1,v+1,v)
    }
   }
   const locks=new T.BufferGeometry()
   locks.setAttribute('position',new T.Float32BufferAttribute(p,3))
   locks.setAttribute('color',new T.Float32BufferAttribute(shade,3))
   locks.setIndex(idx);locks.computeVertexNormals();parts.push(locks)
  }
  if(has('longband','band')){
   tint(new T.CylinderGeometry(.965,1,cut==='longband'?.01:.026,40,1,true).scale(.084,1,.116).translate(0,.055,-.007),cut==='longband'?0x2a2221:f.id===9?0x8176a5:0xb8bcd6)
   if(f.id===9)for(let i=-6;i<=6;i++){
    const a=i*.25
    tuft(.084*sin(a),.057+.004*sin(i*5),.111*cos(a),.0024,.0029,.0024,0xdad7f1)
   }
   for(let s of [-1,1])tuft(.018*s,.012,-.116,.012,.061,.01,cut==='longband'?0x242027:0x988aac,.27,s*.21)
  }
  if(has('locs','braids')){
   for(let i=0;i<23;i++){
    const a=i/23*PI*2,b=cos(a)
    for(let j=0;j<8;j++){
     const t=j/7,l=has('braids')?.108*(1-b):.138-.095*b
     const r=.87+.1*sin(t*2)
     tuft((.083*r)*sin(a)+.005*sin(j),.104-l*t,.113*b*r-.012,.008,.022,.009,hair,-.15,b*.25,.66+random()*.61)
    }
   }

  }
 }
 return parts.length?mergeGeometries(parts):null
}
