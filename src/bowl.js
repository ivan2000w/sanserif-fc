import * as T from 'three'

// A closed stadium built from one cross-section swept round the pitch. Each of
// the four stands runs to the middle of its corners, so any of them can be
// hidden for a camera placed inside it. Light is worked out once per vertex,
// for day and for floodlights, which leaves a handful of draws per stand.
const {PI,sin,cos,hypot,max,min,abs,ceil,floor,round,sign}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
export const FRONT=[58,39],CORNER=10
const EAVE=25,LIP=4
const sun=new T.Vector3(39,57,23).normalize()

// Distance outside the roof opening, grown from the front row by `grow`.
export function outside(x,z,grow=LIP){
 const r=CORNER+grow,a=abs(x)-FRONT[0]-grow+r,b=abs(z)-FRONT[1]-grow+r
 return hypot(max(a,0),max(b,0))+min(max(a,b),0)-r
}
function light(p,n){
 const reach=(EAVE-p.y)/sun.y
 const lit=reach>0?clamp(.5-outside(p.x+sun.x*reach,p.z+sun.z*reach)/2.4):1
 const deep=clamp(outside(p.x,p.z,0)/32),sky=.56-.26*deep+.1*n.y
 const day=lit*max(0,n.dot(sun))*.92
 // Floodlights hang from the opposite edge of the roof.
 const to=new T.Vector3(-p.x*.8,EAVE-p.y,-p.z*.8).normalize()
 const night=.13+.42*max(0,n.dot(to))*(1-.45*deep)
 return [sky*.92+day,sky*.98+day*.97,sky*1.08+day*.9,night*.96,night,night*1.05]
}

// Vertices with one colour for day and one for night.
class Shell{
 constructor(place){this.place=place;this.pos=[];this.day=[];this.night=[];this.uv=[];this.id=[]}
 // Corners go round anticlockwise seen from the lit side.
 quad(points,colour,{uv=[0,0,1,0,1,1,0,1],glow=0,late=glow,shade=1}={}){
  const w=points.map(p=>this.place(new T.Vector3(...p)))
  const n=w[1].clone().sub(w[0]).cross(w[3].clone().sub(w[0]))
  if(n.lengthSq()<1e-9)n.copy(w[2]).sub(w[1]).cross(w[3].clone().sub(w[1]))
  n.normalize()
  const c=new T.Color(colour),k=this.pos.length/3
  w.forEach((v,i)=>{
   const l=light(v,n).map((q,j)=>{const own=j<3?glow:late;return own+(1-own)*q*shade})
   this.pos.push(...points[i])
   this.day.push(c.r*l[0],c.g*l[1],c.b*l[2]);this.night.push(c.r*l[3],c.g*l[4],c.b*l[5])
   this.uv.push(uv[2*i],uv[2*i+1])
  })
  this.id.push(k,k+1,k+2,k,k+2,k+3)
 }
 box(x,y,z,w,h,d,colour,turn=0,opts){
  const a=w/2,b=h/2,c=d/2,s=sin(turn),t=cos(turn)
  const at=(i,j,k)=>[x+i*a*t+k*c*s,y+j*b,z-i*a*s+k*c*t]
  for(const f of [[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],
   [[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]])this.quad(f.map(q=>at(...q)),colour,opts)
 }
 // A square section between two points.
 beam(p,q,size,colour){
  const a=new T.Vector3(...p),b=new T.Vector3(...q),d=b.clone().sub(a).normalize()
  const u=new T.Vector3().crossVectors(d,abs(d.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize(),v=new T.Vector3().crossVectors(u,d)
  const at=(o,i,j)=>o.clone().addScaledVector(u,i*size/2).addScaledVector(v,j*size/2).toArray()
  for(const [i,j,k,l] of [[-1,-1,-1,1],[-1,1,1,1],[1,1,1,-1],[1,-1,-1,-1]])this.quad([at(a,i,j),at(b,i,j),at(b,k,l),at(a,k,l)],colour)
 }
 mesh(material){
  const g=new T.BufferGeometry()
  for(const [name,list,size] of [['position',this.pos,3],['color',this.day,3],['night',this.night,3],['uv',this.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(list,size))
  g.setIndex(this.id)
  return new T.Mesh(g,material)
 }
}

const NAVY=0x142a55,DEEP=0x0c1a36,GOLD=0xe2b85f,CONCRETE=0x6d747d,STEP=0xa3a8ad,STEEL=0x59636e,PALE=0xe8eef2,ROOF=0x3c4a60
export const tiers=[
 {rows:18,d:2.4,y:2.15,run:.78,rise:.44},
 {rows:16,d:15.4,y:13.7,run:.78,rise:.58}
]

export function bowl({tex,dusk,crowd,maps}){
 function material(map,extra){
  const m=new T.MeshBasicMaterial({vertexColors:true,map,side:T.DoubleSide,...extra})
  m.onBeforeCompile=s=>{
   s.uniforms.dusk=dusk
   s.vertexShader='uniform float dusk;attribute vec3 night;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvColor.rgb=mix(color,night,dusk);')
  }
  return m
 }
 const plain=material(null)
 const seatmap=tex(256,64,c=>{
  c.fillStyle='#5d646d';c.fillRect(0,0,256,64)
  for(let i=0;i<4;i++){
   c.fillStyle='#16305f';c.beginPath();c.roundRect(i*64+5,4,54,60,[14,14,0,0]);c.fill()
   c.fillStyle='#2c539433';c.fillRect(i*64+11,10,42,20)
   c.fillStyle='#0a1734';c.fillRect(i*64+5,44,54,4)
  }
 })
 seatmap.wrapS=T.RepeatWrapping
 const glazing=tex(1024,128,(c,w,h)=>{
  c.fillStyle='#0d1826';c.fillRect(0,0,w,h)
  for(let i=0;i<8;i++){
   const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ffdf9c');g.addColorStop(.55,'#c98f4d');g.addColorStop(1,'#4d3a30')
   c.fillStyle=g;c.fillRect(i*128+5,8,118,h-16)
   c.fillStyle='#151b28cc'
   for(let k=0;k<4;k++){const x=i*128+18+k*28+(i*37+k*13)%11;c.beginPath();c.arc(x,58+k%2*5,6.5,0,7);c.fill();c.fillRect(x-9,65+k%2*5,18,60)}
   c.fillStyle='#ffffff24';c.beginPath();c.moveTo(i*128+20,8);c.lineTo(i*128+58,8);c.lineTo(i*128+22,h-8);c.lineTo(i*128+5,h-8);c.fill()
  }
 })
 glazing.wrapS=T.RepeatWrapping
 const materials={seats:material(seatmap),glass:material(glazing),boards:material(maps.boards),ribbon:material(maps.ribbon)}

 // part: the whole stand, only its straight middle, or only its two corners.
 return function stand(r,part='all'){
  const has=u=>part==='all'||abs(u)>half+.001===(part==='ends')
  const half=r%2?29:48,g=new T.Group(),front=r%2?FRONT[0]:FRONT[1]
  g.rotation.y=r*PI/2;g.translateZ(-front);g.updateMatrix()
  const place=v=>v.applyMatrix4(g.matrix)
  // u is metres along the straight, then half a corner over one unit.
  const at=(u,d,y)=>{
   if(abs(u)<=half)return [u,y,-d]
   const a=(abs(u)-half)*PI/4,q=CORNER+d
   return [sign(u)*(half+q*sin(a)),y,CORNER-q*cos(a)]
  }
  const turn=u=>abs(u)<=half?0:-sign(u)*(abs(u)-half)*PI/4
  const span=(d,a,b)=>{                       // metres between two stations
   const m=u=>sign(u)*(min(abs(u),half)+max(0,abs(u)-half)*(CORNER+d)*PI/4)
   return m(b)-m(a)
  }
  const pitch=r%2?14.5:12,aisles=[-half-1,-half-.5]
  for(let u=-half;u<=half+.01;u+=pitch)aisles.push(u)
  aisles.push(half+.5,half+1)
  const stations=[...new Set([...aisles,...[1,2,3,4,5,6,7].flatMap(k=>[-half-k/8,half+k/8])])].sort((a,b)=>a-b)
  const body=new Shell(place),seats=new Shell(place),glass=new Shell(place),boards=new Shell(place),ribbon=new Shell(place)
  // Sweep one edge of the cross-section, from (d0,y0) to (d1,y1).
  function sweep(shell,d0,y0,d1,y1,colour,opts={}){
   for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i]
    if(!has((a+b)/2))continue
    const tile=opts.tile
    const s0=tile?span(d0,-half-1,a)/tile+(opts.shift||0):0,s1=tile?span(d0,-half-1,b)/tile+(opts.shift||0):1
    shell.quad([at(a,d0,y0),at(b,d0,y0),at(b,d1,y1),at(a,d1,y1)],colour,{...opts,uv:[s0,0,s1,0,s1,1,s0,1]})
   }
  }
  // Pitch side: boards, wall and rail.
  const around=span(.1,-half-1,half+1)
  sweep(boards,.1,.02,.1,1.1,0xffffff,{tile:around/round(around/64)*1,glow:.86,late:2.2})
  sweep(body,.1,1.1,.3,1.1,STEEL);sweep(body,.3,1.1,.3,0,STEEL)
  sweep(body,1.5,0,1.5,2.05,NAVY);sweep(body,1.48,1.93,1.48,2.05,GOLD);sweep(body,1.5,2.05,tiers[0].d-.4,2.05,CONCRETE)
  // What stays of the near stand while the camera looks over it: boards and
  // wall from behind, and a dark deck in front of the camera.
  function rim(){
   const low=new T.Group(),wall=new Shell(place),front=new Shell(place)
   low.applyMatrix4(g.matrix)
   sweep(front,.1,.02,.1,1.1,0xffffff,{tile:around/round(around/64)*1,glow:.86,late:2.2})
   sweep(wall,.1,1.1,.3,1.1,STEEL);sweep(wall,.3,1.1,.3,0,STEEL)
   sweep(wall,1.5,0,1.5,1.55,NAVY);sweep(wall,1.5,1.55,1.8,1.55,GOLD);sweep(wall,1.8,1.55,1.8,1.4,NAVY)
   sweep(wall,1.8,1.4,40,1.4,DEEP)
   low.add(wall.mesh(plain),front.mesh(materials.boards))
   return low
  }
  const portals=[]
  tiers.forEach(({rows,d,y,run,rise},t)=>{
   const people=crowd.section(g,place,r,t)
   for(let j=0;j<rows;j++){
    const D=d+j*run,Y=y+j*rise
    sweep(body,D-.4,Y-rise,D-.4,Y,CONCRETE,{shade:.72});sweep(body,D-.4,Y,D+run-.4,Y,CONCRETE)
    sweep(seats,D+.2,Y+.02,D+.27,Y+.5,0xffffff,{tile:2.08})
    for(let i=1;i<aisles.length;i++){
     const a=aisles[i-1],b=aisles[i],w=span(D,a,b)
     if(!has((a+b)/2))continue
     const opening=abs(a)<half&&abs(b)<=half&&i%2===0&&j>rows*.5-1&&j<rows*.5+3
     if(opening&&j===ceil(rows*.5-1)+(rows%2?0:1))portals.push([(a+b)/2,D,Y,run,rise])
     const n=floor((w-1.35)/.53),first=.5*(w-(n-1)*.53)
     for(let k=0;k<n;k++){
      const m=first+k*.53
      if(opening&&abs(m-w/2)<2.1)continue
      const u=abs(a)<half||abs(b)<half?a+m:a<0?a+m/w*(b-a):a+m/w*(b-a)
      // Next to the open middle they would be seen edge on.
      if(part==='ends'&&abs(u)<half+.45)continue
      people.add(at(u,D+.05,Y),turn(u),u,j,half)
     }
    }
    // The side of the block, where the middle of the stand is left out.
    if(part==='ends'&&!t)for(const u of [-half,half])body.quad([at(u,D-.4,0),at(u,D+run-.4,0),at(u,D+run-.4,Y),at(u,D-.4,Y)],DEEP)
    // Stairs, two steps to a row, with painted edges.
    for(const u of aisles){
     if(abs(u)>half+.99||!has(u))continue
     const q=turn(u)
     for(const k of [0,1]){
      const [x,,z]=at(u,D-.2+k*run/2,0),h=rise*(k+1)/2+.02
      body.box(x,Y-rise+h/2+rise*.5,z,1.16,h,run/2,STEP,q)
      const [X,,Z]=at(u,D-.4+k*run/2,0);body.box(X,Y-rise+h+rise*.5-.01,Z,1.18,.045,.06,GOLD,q)
     }
    }
   }
   for(const u of aisles){
    if(abs(u)>=half||!has(u))continue
    for(let j=0;j+2<rows;j+=3){
     const [x,Y,Z]=at(u,d+j*run,y+j*rise)
     body.beam([x,Y+.29,Z],[x,Y+1.2,Z],.048,STEEL)
     body.beam([x,Y+1.2,Z],[x,Y+1.2+rise*2,Z-run*2],.052,GOLD)
     body.beam([x,Y+.29+rise*2,Z-run*2],[x,Y+1.2+rise*2,Z-run*2],.048,STEEL)
    }
   }
   people.finish()
  })
  for(const [u,D,Y,run,rise] of portals){
   const h=rise*4+.5
   body.box(u,Y+h/2-.3,-D-run*1.6,4.1,h,run*3.4,0xb7bcc0)
   body.quad([[u-1.5,Y-.2,-D+.11],[u+1.5,Y-.2,-D+.11],[u+1.5,Y+h-.75,-D+.11],[u-1.5,Y+h-.75,-D+.11]],0x0b1018,{glow:.6})
   body.box(u,Y+h-.22,-D+.12,4.1,.12,.06,GOLD)
   body.box(u,Y+h-.66,-D+.16,.74,.24,.1,0x3af591,0,{glow:.5,late:2.1})
   body.box(u,Y+h-.66,-D+.22,.3,.073,.05,0xffffff,0,{glow:.95,late:2.4})
  }
  // Boxes behind the lower tier, then the upper tier's front.
  sweep(body,16.3,9.4,16.3,10.3,NAVY);sweep(glass,16.3,10.3,16.3,12.7,0xffffff,{tile:17.6,glow:.55})
  sweep(body,14.7,12.7,16.4,12.7,0x747c86)
  sweep(ribbon,14.62,12.75,14.62,14.25,0xffffff,{tile:48,glow:.86,late:2.2})
  sweep(body,14.6,12.62,14.6,12.76,GOLD);sweep(body,14.62,14.25,15.05,14.25,STEEL)
  for(const y of [14.7,15.1])sweep(body,14.75,y,14.75,y+.05,STEEL)
  // Wall and glazing behind the back row.
  sweep(body,28.2,22,28.2,24,NAVY);sweep(body,28.2,24,28.2,27.2,0xcfe0ea,{glow:.35,late:-.4})
  sweep(body,29,0,29,28,DEEP)
  // Roof: a translucent lip over the front rows, then metal decking.
  sweep(body,LIP,EAVE+.7,11,EAVE+1.35,0xd5e6f0,{glow:.5,late:-.1});sweep(body,11,EAVE+1.35,31,EAVE+3.2,ROOF,{glow:.12,late:0})
  sweep(body,LIP-.05,EAVE-.35,LIP-.05,EAVE+.95,NAVY,{glow:.12});sweep(body,LIP-.08,EAVE-.35,LIP-.08,EAVE-.18,GOLD,{glow:.2})
  sweep(body,LIP+.3,EAVE-.3,LIP+1,EAVE-.3,0xfffbea,{glow:1,late:6})
  for(const d of [7.5,11,15,19,23,27])sweep(body,d,EAVE+.35+(d-LIP)*.09,d,EAVE+.6+(d-LIP)*.09,PALE,{shade:.8})
  const ribs=stations.filter(u=>u>-half-.99)
  for(let k=1;k<aisles.length;k++)if(abs(aisles[k-1])<=half&&abs(aisles[k])<=half)ribs.push((aisles[k-1]+aisles[k])/2)
  const lamps=[]
  for(const u of ribs){
   if(!has(u))continue
   const low=d=>at(u,d,EAVE-.1+(d-LIP)*.02),high=d=>at(u,d,EAVE+.5+(d-LIP)*.095)
   body.beam(low(LIP),low(28.4),.22,PALE)
   for(let d=LIP,k=0;d<27;d+=3,k++)body.beam(k%2?high(d):low(d),k%2?low(d+3):high(d+3),.13,PALE)
   body.beam(at(u,28.6,0),at(u,28.6,27),.42,STEEL)
   const lamp=at(u,LIP+.4,EAVE-.5)
   if(abs(u)<half){
    body.box(u,EAVE-.52,lamp[2],2.8,.72,.25,STEEL)
    for(let j=-3;j<=3;j++)for(const h of [-.14,.14])
     body.box(u+j*.37,EAVE-.52+h,lamp[2]+.15,.312,.198,.07,0xe0efff,0,{glow:.65,late:9})
   }
   lamps.push(...lamp)
  }
  for(const [shell,m] of [[body,plain],[seats,materials.seats],[glass,materials.glass],[boards,materials.boards],[ribbon,materials.ribbon]])g.add(shell.mesh(m))
  return {group:g,at,half,body:()=>new Shell(place),plain,lamps,rim}
 }
}
