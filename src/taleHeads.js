import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Fairy-tale heads built from primitives, so the whole team adds only code
// to the download. Units are centimetres around the centre of the head, with
// +z towards the face. Each head becomes one mesh with vertex colours.
const {sin,cos,PI,sqrt,max,round,hypot}=Math
const INK=0x14141b,WHITE=0xfbf8f0,CREAM=0xf3e4c4,GOLD=0xe9ab22,MOUTH=0x5b1626,TONGUE=0xe7685f,BLUSH=0xf0796f
const front=new T.Vector3(0,0,1)
const both=fn=>{fn(-1);fn(1)}

function sculptor(wide){
 const parts=[]
 const detail=(n,least)=>max(least,round(n*(wide?.42:1)))
 // colour is a hex value, or a function of the vertex position.
 function add(g,colour){
  const p=g.attributes.position,c=new T.Color(),out=new Float32Array(3*p.count)
  for(let i=0;i<p.count;i++){
   c.set(typeof colour==='function'?colour(p.getX(i),p.getY(i),p.getZ(i)):colour)
   out.set([c.r,c.g,c.b],3*i)
  }
  g.deleteAttribute('uv')
  g.setAttribute('color',new T.BufferAttribute(out,3))
  parts.push(g)
 }
 const turned=(g,[x=0,y=0,z=0])=>g.rotateX(x).rotateY(y).rotateZ(z)
 function ball([x,y,z],[a,b,c],colour,turn=[]){
  const size=sqrt(max(a,b,c))
  add(turned(new T.SphereGeometry(1,detail(9+6.5*size,6),detail(6+4.5*size,4)).scale(a,b,c),turn).translate(x,y,z),colour)
 }
 function tube(points,r,colour,closed=false){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
  add(new T.TubeGeometry(path,detail(points.length*5,points.length+1),r,detail(8,4),closed),colour)
  if(!closed&&!wide)for(const p of [points[0],points.at(-1)])ball(p,[r,r,r],colour)
 }
 // A profile of [radius, height] turned around the vertical axis.
 function lathe(profile,[x,y,z],colour,turn=[],squash=1){
  const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),detail(36,12))
  add(turned(g.scale(1,1,squash),turn).translate(x,y,z),colour)
 }
 function ring([x,y,z],R,r,colour,turn=[],scale=[1,1,1]){
  add(turned(new T.TorusGeometry(R,r,detail(9,4),detail(38,12)).scale(...scale),turn).translate(x,y,z),colour)
 }
 // Features that sit on an ellipsoid and follow its curve.
 function surface([x0,y0,z0],[a,b,c]){
  const at=(x,y,lift=0)=>{
   const u=(x-x0)/a,v=(y-y0)/b,w=sqrt(max(.02,1-u*u-v*v))
   const n=new T.Vector3(u/a,v/b,w/c).normalize()
   return {p:[x+n.x*lift,y+n.y*lift,z0+c*w+n.z*lift],n}
  }
  const facing=(n,amount=1)=>new T.Quaternion().setFromUnitVectors(front,n.clone().lerp(front,1-amount).normalize())
  function patch(x,y,[w,h,d],colour,{lift=0,roll=0,face=1}={}){
   const {p,n}=at(x,y,lift),size=sqrt(max(w,h))
   add(new T.SphereGeometry(1,detail(10+7*size,7),detail(6+5*size,4)).scale(w,h,d).rotateZ(roll).applyQuaternion(facing(n,face)).translate(...p),colour)
  }
  const line=(points,r,colour,lift=0)=>tube(points.map(([x,y])=>at(x,y,lift).p),r,colour)
  // Dark rim, white, iris, pupil and a highlight, stacked towards the viewer.
  function eye(x,y,w,h,iris,{look=-Math.sign(x)*.12,lift=0,roll=0,face=.55}={}){
   const {p,n}=at(x,y,lift),q=facing(n,face)
   const layer=([X,Y,Z],[a,b,c],colour,k=1)=>{
    const s=sqrt(max(a,b))
    add(new T.SphereGeometry(1,detail(12+7*s,8),detail(8+5*s,5)).scale(a,b,c).translate(X,Y,Z).rotateZ(roll).applyQuaternion(q).translate(...p),colour)
   }
   const X=look*w
   layer([0,.05*h,-.15],[w*1.13,h*1.1,.9],INK)
   layer([0,0,0],[w,h,1.25],WHITE)
   layer([X,-.05*h,.68],[w*.66,h*.7,.8],iris)
   layer([X,-.05*h,.98],[w*.44,h*.5,.7],INK)
   if(!wide)layer([X-.2*w,.2*h,1.45],[w*.17,h*.17,.32],WHITE)
  }
  // An open, laughing mouth: x, y, half width, half height. The top lip is
  // nearly flat and the corners turn up.
  function laugh(x,y,w,h){
   const {p,n}=at(x,y),q=facing(n)
   const grin=(a,b,c,z,colour)=>{
    const g=new T.SphereGeometry(1,detail(24,10),detail(16,6)),v=g.attributes.position
    for(let i=0;i<v.count;i++){
     const X=v.getX(i),Y=v.getY(i)
     v.setXYZ(i,X*a,(Y>0?Y*.3:Y*1.25)*b+.5*h*X*X,v.getZ(i)*c+z-.09*w*X*X)
    }
    g.computeVertexNormals()
    add(g.applyQuaternion(q).translate(...p),colour)
   }
   grin(w*1.13,h*1.13,.75,-.1,0x2b1016)
   grin(w,h,.95,0,MOUTH)
   patch(x,y-h*.72,[w*.55,h*.4,.7],TONGUE,{lift:.42})
  }
  return {at,patch,line,eye,laugh}
 }
 // Fluffy wool along a path or over an area.
 function wool(points,r,colour,seed=5){
  points.forEach(([x,y,z],i)=>{
   if(wide&&i%2)return
   const k=(wide?1.35:1)*r*(1+.16*sin(i*2.4+seed))
   add(new T.SphereGeometry(k,wide?7:14,wide?5:10).translate(x,y,z),colour)
  })
 }
 function bow(y,z,colour,knot=GOLD){
  both(s=>{
   ball([s*3.6,y,z],[3.5,2.4,1.3],colour,[0,s*-.2,s*.12])
   ball([s*5.4,y,z-.2],[1.8,2.75,1.2],colour,[0,s*-.2,0])
  })
  ball([0,y,z+.7],[1.35,1.45,1.15],knot)
 }
 // Rest the chin on the neck and enlarge the head to cartoon proportions.
 function finish(lift,forward=0){
  return mergeGeometries(parts).translate(0,lift-.6,forward).scale(.0115,.0115,.0115)
 }
 return {add,ball,tube,lathe,ring,surface,wool,bow,finish,wide}
}
const arc=(n,from,to,fn)=>Array.from({length:n},(_,i)=>fn(from+(to-from)*i/(n-1)))
// Two-tone skin with the join following a gentle curve.
const jaw=(top,bottom,level,rise=0)=>(x,y,z)=>y<level+rise*x*x*.01&&z>-3?bottom:top

const sculpt={
 dwarf,witch,
 bear(s){
  const fur=0x7b4422,tan=0xd7a262,size=[13.6,13.2,12.4]
  s.ball([0,0,0],size,fur)
  both(d=>{
   s.ball([d*11.6,10.6,-1.5],[5.2,5.2,3],fur)
   s.ball([d*11.6,10.5,.3],[3.3,3.3,1.9],0xb06c3c)
  })
  const snout=[[0,-5.2,5.2],[9.6,7.2,9.2]],face=s.surface([0,0,0],size),m=s.surface(...snout)
  s.ball(...snout,tan)
  both(d=>{
   face.eye(d*4.7,3.6,2.75,3.5,0x6b3a18)
   s.ring([d*5,3.3,14.1],4.35,.32,GOLD,[0,d*.24,0])
   s.tube([[d*9.1,3.8,13],[d*12.6,4.4,8],[d*13.6,4.4,2]],.3,GOLD)
   face.line([[d*2.6,8.6],[d*4.8,9.6],[d*7.4,8.9]],.55,0x2a150c,.4)
  })
  s.tube([[-1,4,14.7],[0,4.7,14.9],[1,4,14.7]],.32,GOLD)
  m.laugh(0,-8.5,3,2.2)
  both(d=>{
   // Walrus moustache, thick at the nose and curling up at the tips.
   s.ball([d*2.9,-4.6,14.1],[3.5,1.75,1.5],0x41210f,[0,d*.3,d*-.24])
   s.ball([d*6.1,-5.3,12.2],[2.8,1.35,1.3],0x41210f,[0,d*.6,d*-.02])
   s.tube([[d*7.4,-5.4,11.4],[d*9.2,-4.7,10],[d*9.9,-3,9.5]],.72,0x41210f)
  })
  s.ball([0,-1.1,14.4],[3,2.15,1.9],INK)
  if(!s.wide)s.ball([-.8,-.1,16],[.9,.42,.3],0x7c7c86)
  return s.finish(4.6)
 },
 hare(s){
  const fur=0xb4bac6,size=[10.8,12.4,11]
  s.ball([0,0,0],size,fur)
  const face=s.surface([0,0,0],size)
  both(d=>{
   s.ball([d*5.6,21,-2],[2.9,10.6,1.9],fur,[-.08,0,d*-.17])
   s.ball([d*5.6,20.8,-.7],[1.75,8.6,1.2],0xf0959c,[-.08,0,d*-.17])
   s.ball([d*4.1,-5.2,8.1],[5,4.3,4.4],WHITE)
   s.ball([d*8.4,-5.2,5],[4,3.3,3.6],WHITE)
   s.ball([d*11.2,-4,3.2],[2.6,1.7,1.9],WHITE,[0,0,d*.35])
   face.eye(d*3.5,1.8,2.7,4.1,0x3e4d86)
   face.line([[d*1.7,7],[d*3.6,7.9],[d*5.6,7]],.42,INK,.4)
   // Racing goggles pushed up on the forehead.
   s.ball([d*4.3,10.4,7],[4.2,2.75,2.1],GOLD,[-.6,d*.3,d*-.08])
   s.ball([d*4.3,10.7,7.9],[3.2,1.95,1.9],0x1d9fb0,[-.6,d*.3,d*-.08])
   if(!s.wide)s.ball([d*4.3-1,11.7,9.2],[1,.42,.4],0xc8f3f5,[-.6,0,.2])
  })
  s.ring([0,9.3,0],9.1,.85,0x57391f,[PI/2-.12,0,0],[1,1,1.3])
  const m=s.surface([0,-5.2,8.1],[8,5.4,4.6])
  m.laugh(0,-8.4,2.4,2.2)
  both(d=>s.ball([d*.95,-7.7,13.3],[.9,1.8,.55],WHITE))
  s.ball([0,-2.5,13],[1.9,1.3,1.2],0xf27f84)
  return s.finish(4.2)
 },
 tortoise(s){
  const skin=0x7cae3e,size=[13.8,11,12.8]
  s.ball([0,0,0],size,jaw(skin,0xe5d291,-4.6,2.1))
  s.ball([0,-5.3,1.6],[12.2,6.6,11.6],0xe5d291)
  const face=s.surface([0,0,0],size),m=s.surface([0,-5.3,1.6],[12.2,6.6,11.6])
  // Towelling headband.
  s.lathe([[12.1,5.1],[12.8,5.2],[12.6,7],[11,9.4],[10.2,9.5]],[0,0,0],0x17907f,[-.09,0,0],.93)
  both(d=>{
   face.eye(d*4.9,2.2,3.2,3.5,0x9a4326)
   face.line([[d*2,6.1],[d*4.6,7],[d*7.4,5.9]],.5,INK,.9)
   s.ball([d*1.1,-1.7,12.9],[.42,.55,.3],0x3f5e1d)
   for(const [x,y,r] of [[11.2,-1.4,.95],[12.3,.4,.75],[11.9,-3,.7],[10,-3.1,.6]])face.patch(d*x,y,[r,r,.6],0x55802a)
  })
  m.line(arc(9,-1,1,t=>[8.6*t,-5.3+2.1*t*t+.35*t]),.42,INK,.15)
  return s.finish(2.8)
 },
 humpty(s){
  const shell=0xf2e5c9,size=[12.6,16.4,12]
  s.ball([0,0,0],size,shell)
  const face=s.surface([0,0,0],size)
  both(d=>{
   face.eye(d*4.3,1.4,2.9,3.7,0x6d4a8d)
   face.line([[d*2.2,6.2],[d*4.4,7.3],[d*6.8,6.3]],.42,0x3a2720,.4)
   face.patch(d*8,-4.2,[2.6,1.55,.8],BLUSH,{roll:d*.2})
  })
  face.patch(0,-2.4,[1.9,1.6,1.7],0xf2a070,{lift:.4})
  face.laugh(.3,-7.1,3.9,2.6)
  if(!s.wide)face.line([[2.2,13.6],[3.7,12.7],[2.9,11.4],[4.9,10.6],[4.5,9.3],[6,8.7]],.2,0x4b3a31,.02)
  // Bowler, worn at an angle.
  const tilt=[-.1,0,.3],hat=[-4.2,13.7,-.6]
  s.lathe(arc(9,0,PI/2,t=>[7.5*sin(t)**.8,.6+8*cos(t)**.8]),hat,0x1b2032,tilt)
  s.lathe([[7.3,.9],[7.85,.9],[7.8,3.1],[7.2,3.2]],hat,0xc92f3a,tilt)
  s.lathe([[7.2,.2],[10,.1],[11,1],[10.9,1.5],[9.8,.8],[7.4,.7]],hat,0x1b2032,tilt)
  s.bow(-14.3,9.4,0x1f9c8c)
  return s.finish(7.2)
 },
 pig(s){
  const skin=0xee8d9b,size=[13,12.6,12]
  s.ball([0,0,0],size,skin)
  const face=s.surface([0,0,0],size),snout=s.surface([0,-2.6,10.6],[5.4,4.1,5.2])
  both(d=>{
   s.ball([d*12,7.4,-.6],[3.4,5,1.7],skin,[0,d*.35,d*-.55])
   s.ball([d*12.1,7.2,.7],[2,3.4,1.1],0xd9606f,[0,d*.35,d*-.55])
   face.eye(d*5,2.6,2.7,3.2,0x4c98a4)
   face.patch(d*9.4,-3.6,[2.6,1.5,.8],0xf56d73,{roll:d*.2})
  })
  face.laugh(0,-8.4,3.1,1.9)
  s.ball([0,-2.6,10.6],[5.4,4.1,5.2],0xf5a0ab)
  both(d=>snout.patch(d*1.8,-2.5,[.85,1.4,.5],0x7e2f3d))
  // The third pig builds in brick, so he keeps his hard hat on.
  const hat=[0,5.6,-.4],tilt=[-.13,0,0]
  s.lathe([[0,9.4],[4.5,8.9],[8.6,7],[11.5,3.7],[12.5,.2]],hat,0xf0a91d,tilt)
  s.lathe([[12.2,.6],[14,-.2],[14.3,-.7],[12,-.5]],hat,0xd98f12,tilt,1.09)
  s.tube(arc(7,-1.1,1.25,t=>[0,5.8+9.2*cos(t),-.9+12*sin(t)]),.95,0xf8bd3b)
  s.ball([0,10.3,9.9],[2.6,2.5,.9],0x20263a,[-.65,0,0])
  if(!s.wide){s.ball([0,10.6,10.6],[1.6,.5,.4],WHITE,[-.65,0,0]);s.ball([0,10.6,10.6],[.5,1.6,.4],WHITE,[-.65,0,0])}
  return s.finish(4.2)
 },
 wolf(s){
  const fur=0x4e5364,pale=0xb9c1cb,size=[11.8,13,11.8]
  s.ball([0,0,0],size,fur)
  const face=s.surface([0,0,0],size)
  // Grandmother's nightcap and its wool trim.
  s.ball([0,6.6,-3.4],[13,10.6,11.2],0x9a7cc6)
  s.wool(arc(17,-1.75,1.75,t=>[12.1*sin(t),4+6*cos(t),1.2+7.9*cos(t)]),2.05,WHITE)
  both(d=>{
   s.lathe([[0,11.5],[1.1,8.6],[2.7,3.6],[3.4,0]],[d*8.4,11,.4],fur,[0,0,d*-.2],.55)
   s.lathe([[0,9.4],[.8,7.2],[1.8,3],[2.2,.4]],[d*8.4,11,1.5],0xe58088,[0,0,d*-.2],.45)
   for(const [x,y,z,r] of [[11.4,-1.6,2.6,3.5],[11.6,-5,2.9,3.6],[9.6,-8.2,3.4,3.3]])s.ball([d*x,y,z],[r,1.8,2],pale,[0,d*-.3,d*.2])
   face.eye(d*4.2,2.2,2.7,3.5,0xf0ac1d)
   face.line([[d*1.4,5.2],[d*4,6.8],[d*7,8]],.6,INK,.9)
  })
  const muzzle=[[0,-4.9,8.6],[6.2,4.4,8]],m=s.surface(...muzzle)
  s.ball([0,-8.4,6.8],[4.9,3.5,7.2],pale)
  s.ball([0,-7.2,8],[5.2,2.9,7.1],MOUTH)
  s.ball([0,-8.4,9.6],[3.1,1.4,5],TONGUE)
  s.ball([0,-3.7,8.7],[6,3.6,8],pale)
  both(d=>{
   s.lathe([[0,-3.3],[.5,-1.7],[.95,0]],[d*3.5,-5.6,14.2],WHITE)
   s.lathe([[0,1.9],[.7,0]],[d*2.8,-8.3,13.1],WHITE)
  })
  s.ball([0,-1.4,15.9],[2.9,2.2,2],INK)
  if(!s.wide)s.ball([-.8,-.2,17.4],[.9,.4,.3],0x84848e)
  return s.finish(4.4)
 },
 gingerbread(s){
  const dough=0xb8692b,R=13.4,z=4.2
  // A thick biscuit with rounded edges, facing forwards.
  s.lathe([[0,-3.9],[10.6,-3.9],[12.6,-3.1],[R,-1.2],[R,1.2],[12.6,3.3],[11.2,4.1],[0,4.25]],[0,0,0],dough,[PI/2,0,0])
  const on=(x,y)=>[x,y,z]
  s.tube(arc(s.wide?18:48,0,2*PI,t=>on(11.6*cos(t),11.6*sin(t))).slice(0,-1),.55,WHITE,true)
  both(d=>{
   s.ball([d*4.5,3,z],[1.85,2.75,1],INK)
   s.ball([d*4.5-.5,4.1,z+.85],[.55,.75,.3],WHITE)
   s.tube([on(d*2.6,7.2),on(d*4.6,8.2),on(d*6.7,7.1)],.45,WHITE)
   s.ball([d*8.3,-2.6,z],[1.8,1.7,1.4],0xd42a35)
  })
  s.ball([0,-.5,z],[1.3,1.25,1.2],0x2fae83)
  s.tube(arc(9,-1,1,t=>on(6.2*t,-6.9+3.4*t*t)),.62,WHITE)
  s.bow(-12.6,4.8,0x573047)
  return s.finish(5,3.4)
 },
 cat(s){
  const fur=0xcc6c27,dark=0x8f3f14,size=[12.2,11.6,11.4]
  s.ball([0,0,0],size,fur)
  const face=s.surface([0,0,0],size)
  both(d=>{
   s.lathe([[0,8],[1.3,5.8],[3.4,.6],[3.6,0]],[d*9.6,6.2,-.4],fur,[0,0,d*-.5],.6)
   s.lathe([[0,6.4],[1,4.6],[2.4,.6]],[d*9.6,6.2,.7],0xeb8e85,[0,0,d*-.5],.5)
   face.eye(d*4.3,1.4,2.8,3.5,0x2f9e62)
   face.line([[d*2.2,5.5],[d*4.5,6.4],[d*6.9,5.2]],.45,INK,.8)
   s.ball([d*2.7,-4.9,9.6],[3.7,2.9,3.2],CREAM)
   for(const y of [1.2,-1.2,-3.6])face.line([[d*8.6,y-.2],[d*10,y+.2],[d*11.4,y+.9]],.5,dark,0)
   if(!s.wide)for(const [y,e] of [[-3.7,.9],[-4.7,-.3],[-5.7,-1.6]])s.tube([[d*4.2,y,12.4],[d*8.6,y+e*.5,12.2],[d*13.4,y+e-.6,10.4]],.11,INK)
  })
  face.laugh(0,-8,2.1,1.7)
  s.ball([0,-3,12.7],[1.6,1.1,1],0x7d3230)
  // Musketeer's hat.
  const hat=[0,6.8,-.6],tilt=[-.1,0,-.1]
  s.lathe([[0,8.4],[5.4,8.4],[6.9,7.6],[8.6,.2]],hat,0x146a5a,tilt)
  s.lathe([[8.72,.3],[8.3,2.7]],hat,GOLD,tilt)
  s.lathe([[8.2,.3],[12.5,-.3],[16.4,.6],[16.8,1.2],[12.5,.5],[8.4,.8]],hat,0x115c4e,tilt)
  s.ball([-9.6,15.4,2.6],[2.5,8.6,.8],0xcf2736,[0,0,.42])
  if(!s.wide)s.tube([[-6.6,8.4,3.4],[-9.4,15,3.5],[-12.2,21,3.3]],.24,0xf7c6b9)
  return s.finish(3.4)
 },
 frog(s){
  const skin=0x55ad33,belly=0xb9d873,size=[14,10.6,12.4]
  s.ball([0,0,0],size,skin)
  s.ball([0,-4.3,1.4],[12.8,6.6,11.5],belly)
  const m=s.surface([0,-4.3,1.4],[12.8,6.6,11.5])
  both(d=>{
   s.ball([d*7.9,8,2.4],[5.3,5.5,5],skin)
   s.surface([d*7.9,8,2.4],[5.3,5.5,5]).eye(d*7.6,8.4,3.6,4,0x8a4a1c,{look:-d*.14,face:.3})
   s.ball([d*1.5,1.7,12],[.42,.5,.35],0x2b5a1b)
   s.ball([d*12,-2.6,5.5],[2.2,1.7,1.5],BLUSH)
  })
  s.ball([0,-1,2],[13.3,4.6,11.4],skin)
  m.line(arc(9,-1,1,t=>[10.6*t,-4.9+2.9*t*t]),.45,INK,.35)
  m.patch(3.9,-6.3,[1.7,2.3,.9],0xef6b6b,{lift:.5,roll:.25})
  // Crown.
  const top=[0,9,-.4]
  s.lathe([[4.3,0],[4.6,.1],[5,3.2],[4.6,3.2],[4.2,.3]],top,GOLD)
  for(let i=0;i<7;i++){
   const a=i/7*2*PI,x=4.8*sin(a),z=4.8*cos(a)-.4
   s.lathe([[0,3.7],[1.6,0]],[x,11.6,z],GOLD)
   s.ball([x*1.02,15.5,z],[.75,.75,.75],0xf7cd55)
  }
  s.ball([0,10.8,4.7],[1,1.2,.6],0xd3202f)
  return s.finish(3)
 },
 // The match officials.
 owl:s=>owl(s,0x8f6a3e,0xd9b98a,0xf6b21a),
 owlet:s=>owl(s,0x6f7480,0xd5d3cc,0xf08a24),
 rooster(s){
  const black=0x20242f,size=[11.6,13.2,11.4]
  s.ball([0,0,0],size,black)
  // Hackle feathers around the neck.
  for(let i=0;i<9;i++){
   const a=(i/8-.5)*4.6+PI
   s.ball([9.4*sin(a),-9.6,8*cos(a)-.6],[3.1,5.4,2.4],i%2?black:0x2d3547,[0,a,0])
  }
  both(d=>s.ball([d*4.6,1.5,3.7],[7.4,9.4,8.4],CREAM))
  const face=s.surface([0,1.5,4.2],[11.4,9.4,8.4])
  both(d=>{
   face.eye(d*3.5,3.4,3,4.4,0x2a2c3a)
   face.line([[d*1.2,7],[d*3.8,8.7],[d*6.6,9.3]],.6,INK,1)
   face.patch(d*8.6,-3.4,[1.9,1.2,.8],BLUSH)
  })
  // Comb, open beak and wattles.
  for(const [y,z,h,w] of [[13.4,5.4,4.3,2.9],[15.6,1.2,6.4,3.5],[13.6,-3.6,5,3.2]])s.ball([0,y,z],[1.7,h,w],0xd3222f,[-.12*z*.4,0,0])
  s.ball([0,-3.4,12.2],[7.4,2.9,7],0xf4ab1e,[.1,0,0])
  s.ball([0,-6.1,11],[6.2,2.2,5.8],MOUTH)
  s.ball([0,-7,12.8],[3.2,.9,3.8],TONGUE)
  s.ball([0,-8.7,10.8],[6,1.9,5.9],0xe98a15,[.22,0,0])
  both(d=>s.ball([d*1.7,-12.2,10.6],[1.9,3.6,1.6],0xd3222f,[0,0,d*.12]))
  return s.finish(4.6)
 },
 santa(s){
  const skin=0xeeb092,size=[11.4,12.6,11.2]
  s.ball([0,0,0],size,skin)
  const face=s.surface([0,0,0],size)
  both(d=>{
   face.eye(d*4,2.4,2.4,2.9,0x3f97ad)
   s.ring([d*4.4,2.2,12.7],3.7,.3,GOLD,[0,d*.26,0])
   s.tube([[d*7.9,2.6,11.8],[d*10.8,3,7],[d*11.4,3,2]],.27,GOLD)
   face.patch(d*6.8,-2.2,[2.6,1.7,.9],BLUSH)
   s.ball([d*4.2,7,10.4],[2.7,.9,.9],WHITE,[0,d*.3,d*-.16])
  })
  s.tube([[-.8,2.6,13.1],[0,3.2,13.3],[.8,2.6,13.1]],.3,GOLD)
  s.ball([0,-1.4,-3.2],[12,9.6,9.2],WHITE)
  // Beard: a smooth base with curls around the edge.
  s.ball([0,-7.8,2],[12.2,9.4,9.8],WHITE)
  const curls=[]
  both(d=>{
   curls.push(...arc(9,-.1,1.5,t=>[d*12*cos(t),-6-10.2*sin(t),3+3*sin(t)]))
   curls.push(...arc(7,.1,1.3,t=>[d*10.8*cos(t),-7-8.6*sin(t),6.2+2*sin(t)]))
   curls.push([d*11.3,-1.6,3.4],[d*11.5,-3.8,4.6],[d*10.4,-3.4,6.6])
  })
  s.wool(curls,1.75,WHITE)
  const m=s.surface([0,-7.8,2],[12.2,9.4,9.8])
  m.laugh(0,-7,3.3,2.2)
  both(d=>{
   s.ball([d*3,-3.9,12.3],[3.6,1.6,1.7],WHITE,[0,d*.3,d*-.3])
   s.ball([d*6.1,-5,10.7],[2.5,1.1,1.3],WHITE,[0,d*.5,d*-.05])
  })
  s.ball([0,-1.4,12.8],[2,1.7,1.7],0xf0826c)
  // Hat, folded over to one side with a pompom.
  s.ball([0,9.2,-1],[11.6,8.2,10.8],0xd3222f)
  s.ball([7.6,11.6,-1.6],[6.4,5,5.6],0xd3222f,[0,0,-.55])
  s.ball([11.8,8.4,-1],[3.4,3.8,3.2],0xc01c29)
  s.wool(arc(23,0,2*PI*22/23,t=>[11.7*sin(t),8+.7*cos(t),10.9*cos(t)-.4]),2.15,WHITE)
  s.wool([[14.4,4.9,.4],[15.6,5.6,1.2],[13.6,5.8,1.8],[14.6,3.8,1.5],[13.4,4,.2],[15.8,4.2,-.2],[14.4,6.4,-.4]],2,WHITE)
  return s.finish(5)
 }
}

// The opponents' reserves: one dwarf in several colours.
function dwarf(s,{skin,hat,beard,nose=1}){
 const size=[11.6,11.8,11.2]
 s.ball([0,0,0],size,skin)
 const face=s.surface([0,0,0],size)
 both(d=>{
  face.eye(d*4,1.6,2.3,2.8,0x5b7f9a)
  face.patch(d*6.9,-2.6,[2.5,1.7,.9],BLUSH)
  s.ball([d*4.2,5.6,10.6],[3,1.1,1.2],beard,[0,d*.3,d*-.2])
  s.ball([d*11.6,-.6,-.4],[1.7,3,2.2],skin)
 })
 // A broad beard in locks, under a moustache.
 s.ball([0,-9,3],[11,8.4,8.6],beard)
 const locks=[]
 both(d=>locks.push(...arc(6,.05,1.45,t=>[d*11*cos(t),-6-11*sin(t),4+4*sin(t)]),[d*11,-2.4,3.4]))
 s.wool(locks,2.5,beard)
 s.surface([0,-9,3],[11,8.4,8.6]).laugh(0,-7.4,3,1.6)
 both(d=>s.ball([d*3.6,-4.4,12],[4.2,1.7,1.8],beard,[0,d*.35,d*-.28]))
 s.ball([0,-1.2,12.6],[2.7*nose,2.4*nose,2.5*nose],BLUSH)
 // A tall felt cap that falls back at the tip.
 s.ball([0,8.4,-.8],[12.1,6.6,11.6],hat)
 s.lathe([[11.4,0],[8.6,6],[5.6,11.5],[2.8,16],[.2,18.5]],[0,10,-1.4],hat,[-.2,0,.1])
 s.ring([0,6.6,-.6],11.7,1.35,hat,[PI/2-.08,0,0])
 return s.finish(5)
}

// Their coach.
function witch(s){
 const skin=0xa9b98a,grey=0xa7a3ad,black=0x241a33,size=[10.6,12.8,10.8]
 s.ball([0,0,0],size,skin)
 s.ball([0,-6.8,3.6],[6.6,6.6,6.6],skin)
 const face=s.surface([0,0,0],size)
 both(d=>{
  face.eye(d*3.9,2.2,2.3,2.5,0x8f4fb0,{roll:d*.12})
  s.ball([d*4.1,6.1,9.6],[3,.8,1],0x5a5562,[0,d*.35,d*.34])
  face.patch(d*6.3,-2.8,[2,1.2,.8],0xd98a86)
  // Long hair on both sides of the face.
  for(const [x,z,w] of [[10,1.5,2.4],[10.6,-2.5,2.8],[8.4,-6.5,3]])s.ball([d*x,-5,z],[w,12,2.8],grey,[0,0,d*.07])
 })
 s.ball([0,-3.5,-6],[9.6,12.5,5.4],grey)
 s.ball([0,-1,13],[1.8,3,3.4],skin,[.5,0,0]);s.ball([0,-3,15.4],[1.4,1.5,1.7],skin)
 s.ball([1.3,-1.6,15.2],[.55,.55,.55],0x6d5a3c)
 s.surface([0,-5.4,3.6],[7,7,7.4]).laugh(0,-7,2.8,1.4)
 // Wide brim, purple band and a bent point.
 s.lathe([[19.5,.2],[19.8,.8],[11,2.2],[10.8,0],[19.5,.2]],[0,8,-.8],black,[-.1,0,0])
 s.lathe([[11.2,0],[10.6,3.4]],[0,9.3,-1],0x9a4fc0,[-.1,0,0])
 s.lathe([[10.8,0],[8,7],[5,13],[3.2,18]],[0,12,-1.4],black,[-.14,0,0])
 s.ball([1.2,30.5,-5],[3.2,3.4,3.2],black);s.ball([4.4,32.4,-5.6],[3.6,1.9,2],black,[0,0,-.2])
 return s.finish(4.4)
}

function owl(s,brown,pale,iris){
 const size=[12.4,12.2,11.4]
 s.ball([0,0,0],size,(x,y,z)=>z<4&&sin(x*1.9)*cos(y*1.7)>.45?pale:brown)
 // Two round discs of short feathers, each with a big eye in the middle.
 both(d=>s.ball([d*5,1.4,6.2],[6.6,7.6,5.6],pale,[0,d*.3,0]))
 const face=s.surface([0,1.2,4.4],[11.8,9.4,7.9])
 both(d=>{
  face.eye(d*4.7,2.3,3.9,4.3,iris,{look:-d*.06})
  // Strict eyebrows that end in the ear tufts.
  s.ball([d*6,8.6,8.4],[5.4,1.5,1.9],brown,[0,d*.42,d*.42])
  s.ball([d*9.4,13,2.6],[1.9,5.2,2.2],brown,[-.1,0,d*-.42])
  s.ball([d*9.2,12.6,3.6],[1,3.4,1.5],pale,[-.1,0,d*-.42])
 })
 s.ball([0,-2,12.6],[1.7,3.2,2.3],0xe39a22,[.34,0,0])
 // Breast feathers down to the collar.
 for(let i=0;i<7;i++){const a=(i/6-.5)*2.3;s.ball([9.2*sin(a),-9,8.2*cos(a)],[2.9,3.4,2],i%2?brown:pale,[0,a,0])}
 return s.finish(4.6)
}
export const taleGeometry=(tale,wide=false)=>sculpt[tale.key](sculptor(wide),tale)
const cache=new Map(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide})
export function taleHead(tale,wide=false){
 const key=(tale.cut||tale.key)+(wide?'-wide':'')
 if(!cache.has(key)){
  const head=new T.Mesh(taleGeometry(tale,wide),material)
  head.castShadow=true
  cache.set(key,head)
 }
 return cache.get(key).clone()
}
