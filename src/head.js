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
export function headGeometry(f,h=517){
 const {x,y,r,s,nx,ny,mx,my,cx,cy,mirror,beard}=f
 const uvRows=[[-.122,cx,cy],[-.073,mx,my],[-.039,nx,ny],[.003,x,y],[.13,x+(x-nx)*.35,y-r*3.45]]
 const verts=[],uv=[],idx=[],ink=[],colors=[],N=48
 const skin=new T.Color(f.skin),hair=new T.Color(f.hair),color=new T.Color()
 for(let j=0;j<=40;j++){
  const v=-.122+j*.251/40,[w,d,o]=interpolate(v,skull),[u0,v0]=interpolate(v,uvRows)
  for(let i=0;i<=N;i++){
   const a=i*2*PI/N,b=cos(a),u=w*sin(a),k=verts.length/3
   const bulge=(x,y,rx,ry)=>Math.exp(-(((abs(u)-x)/rx)**2+((v-y)/ry)**2))
   const nose=.016*bulge(0,-.036,.013,.015)+.009*bulge(0,-.015,.01,.035)+.006*bulge(.012,-.041,.009,.009)
   const relief=nose-.006*bulge(.032,.003,.018,.009)+.006*bulge(.036,.021,.033,.009)
    +.007*bulge(.043,-.024,.028,.022)+.005*bulge(0,-.073,.032,.008)+.006*bulge(0,-.099,.03,.018)
   const jaw=clamp((-v-.035)/.07)
   verts.push(u*(1+.45*(f.width-1)+jaw*(f.width-1)),v-jaw*.003*beard,o+d*b+clamp(4*b)*(relief+.002*beard*jaw))
   const q=(mirror?abs(u)*mirror:u)/.034
   uv.push((u0+q*r)/384,1-(v0+s*q*clamp(1.5-abs(v)*12))/h)
   let weight=clamp((b-.26)/.47)*clamp((.095-v)/.045)*clamp((v+.123)/.02)
   // Avoid sampling a hand over the mouth or a profile with a closed eye.
   if(f.id===20)weight*=clamp((v+.05)/.021)
   if(f.id===19)weight*=1-.95*clamp((v+.037)/.025)*clamp((.064-v)/.026)
   if(f.id===14)weight*=clamp((v+.102)/.026)
   ink.push(weight)
   const cover=clamp((-.057-v+.056*abs(sin(a)))/.022)*clamp((b+.2)*3)
   color.copy(skin).lerp(hair,clamp(cover*beard*.47))
   if(f.id===20&&b>.62){
    color.lerp(new T.Color(0x6d332b),bulge(0,-.072,.034,.007))
    color.lerp(hair,.77*bulge(.018,-.058,.025,.007))
   }
   if(f.id===19&&b>.64){
    color.lerp(hair,.92*bulge(.036,.023,.026,.006))
    color.lerp(new T.Color(0x764130),.54*bulge(.036,.003,.025,.013))
   }
   colors.push(color.r,color.g,color.b)
   if(j&&i)idx.push(k-N-2,k-N-1,k-1,k-N-1,k,k-1)
  }
 }
 const g=new T.BufferGeometry()
 for(let [key,data,size] of [['position',verts,3],['uv',uv,2],['color',colors,3],['ink',ink,1]])g.setAttribute(key,new T.Float32BufferAttribute(data,size))
 g.setIndex(idx);g.computeVertexNormals()
 // The UV seam runs down the nose. Share its two normals for smooth shading.
 const normal=g.attributes.normal
 for(let i=0;i<normal.count;i+=N+1){
  const midpoint=new T.Vector3().fromBufferAttribute(normal,i).add(new T.Vector3().fromBufferAttribute(normal,i+N)).normalize()
  for(let k of [i,i+N])normal.setXYZ(k,midpoint.x,midpoint.y,midpoint.z)
 }
 return g
}
function facialMaterial(map){
 const mat=new T.MeshStandardMaterial({vertexColors:true,map,roughness:.81})
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float ink; varying float coverage;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoverage=ink;')
  shader.fragmentShader='varying float coverage;\n'+shader.fragmentShader
    .replace('#include <map_fragment>','')
    .replace('#include <color_fragment>','#include <color_fragment>\nvec4 photo=texture2D(map,vMapUv);diffuseColor.rgb=mix(diffuseColor.rgb,photo.rgb,coverage*photo.a*.97);')
 }
 return mat
}
// Merge the ears, hair volume, curls, plaits and accessories into a single mesh.
function detailing(f){
 let seed=f.id+194,random=()=>((seed=seed*16807%2147483647)/2147483647)
 const {skin,cut,hair}=f,parts=[]
 const tint=(g,c,k=1)=>{
  const col=new T.Color(c).multiplyScalar(k),colors=[]
  for(let i=0;i<g.attributes.position.count;i++)colors.push(col.r,col.g,col.b)
  g.deleteAttribute('uv');g.setAttribute('color',new T.Float32BufferAttribute(colors,3));parts.push(g)
 }
 function tuft(x,y,z,w,h,d,c,tilt=0,roll=0,light=1){
  tint(new T.SphereGeometry(1,10,7).scale(w,h,d).rotateX(tilt).rotateZ(roll).translate(x,y,z),c,light)
 }
 for(let sign of [-1,1]){
  tuft(sign*.083,-.017,0,.014,.031,.018,skin,.25,sign*.14)
  tuft(sign*.09,-.014,.009,.007,.018,.009,skin,.14,0,.55)
 }
 if(f.id===19)for(let side of [-1,1]){
  tuft(side*.034,.002,.091,.015,.0055,.006,0xd3a38b,0,.05*side)
  tuft(side*.034,.002,.096,.005,.005,.003,0x332422)
  tuft(side*.034,.007,.096,.016,.002,.002,0x442618,0,.07*side)
  tuft(side*.03,.021,.101,.022,.004,.004,hair,0,.09*side)
 }
 if(f.id===20){
  tuft(0,-.073,.101,.029,.003,.003,0x6b3726)
  tuft(0,-.079,.101,.018,.004,.003,0xb7785b)
  for(const side of [-1,1])tuft(.012*side,-.063,.099,.018,.005,.004,hair,0,-.16*side)
 }
 const has=(...list)=>list.includes(cut)
 if(cut!=='bare'){
  const hat=has('capbun','visor'),thick=has('waves','curls','coils','longband')
  const extra=hat?.016:thick?.021:has('buzz','short')?.002:has('quiff','part')?.017:.008
  const n=72,rows=26,g=new T.SphereGeometry(1,n,rows),pos=g.attributes.position
  const tones=[]
  for(let i=0;i<pos.count;i++){
   const t=(i%(n+1))/n*PI*2-PI/2,l=Math.min(1,Math.floor(i/(n+1))/(rows-1))
   const front=clamp(cos(t)*1.45),back=clamp(-cos(t))
   const edge=hat?.044:.028+.045*front-.082*back-.023*Math.exp(-(((abs(t)-1.26)/.14)**2))
     -.007*cos(4*t)+.003*sin(13*t)+.004*sin(5*t+f.id)
     -(has('fringe','waves','curls')?.021:.002)*front
   const y=.129-(.129-edge)*l*l
   let [w,d,o]=interpolate(y,skull)
   const curl=sin(14*t+24*l)*sin(31*t-23*l)+.55*cos(37*t+4*sin(l*7))
   const grain=hat?0:curl*(thick?.0045:.0018)
   const depth=(extra+grain)*(.92-.55*l)+.004
   const lift=(extra+grain)*(1-l*l)
   const rr=clamp(l*rows)*(Math.floor(i/(n+1))===rows?.84:1)
   pos.setXYZ(i,rr*(w+depth)*sin(t),y+lift,rr*(d+depth+.003)*cos(t)+o)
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
   tuft(.077*sin(t),.003,-.088*cos(t),.025,.103+(cut==='longband'?.055:0),.033,hair,.24,t*.11,.77+random()*.45)
  }
  if(has('longband','band')){
   tint(new T.CylinderGeometry(.965,1,cut==='longband'?.01:.026,40,1,true).scale(.096,1,.123).translate(0,.055,-.007),cut==='longband'?0x2a2221:0xb8bcd6)
   for(let s of [-1,1])tuft(.018*s,.01,-.133,.013,.071,.01,0xd7d9ed,.27,s*.21)
  }
  if(has('locs','braids')){
   for(let i=0;i<23;i++){
    const a=i/23*PI*2,b=cos(a)
    for(let j=0;j<8;j++){
     const t=j/7,l=has('braids')?.108*(1-b):.138-.095*b
     tuft((.09+sin(t*3)*.013)*sin(a)+.005*sin(j),.118-l*t,.112*b-.012,.008,.022,.009,hair,-.15,b*.25,.66+random()*.61)
    }
   }

  }
 }
 return mergeGeometries(parts)
}
export function heads(images){
 const cache=new Map(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide})
 return (f,club)=>{
  const key=club?f.id:32+f.id
  if(!cache.has(key)){
   const img=images[f.id],root=new T.Group(),map=new T.Texture(img)
   map.colorSpace=T.SRGBColorSpace
   if(img.naturalWidth)map.needsUpdate=true
   else img.addEventListener('load',()=>map.needsUpdate=true,{once:true})
   const skull=new T.Mesh(headGeometry(f,img.naturalHeight||([7,25].includes(f.id)?502:[17,22].includes(f.id)?496:517)),club?facialMaterial(map):mat)
   const trim=new T.Mesh(detailing(f),mat)
   skull.castShadow=trim.castShadow=true
   root.add(skull,trim)
   if(!club){
    for(const s of [-1,1]){
     const eye=new T.Mesh(new T.SphereGeometry(.008,8,6),new T.MeshStandardMaterial({color:0x231814}))
     eye.scale.set(1.5,.65,1);eye.position.set(.033*s,.002,.09);root.add(eye)
    }
   }
   cache.set(key,root)
  }
  return cache.get(key).clone()
 }
}
