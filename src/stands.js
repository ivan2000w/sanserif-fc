import * as T from 'three'

// A single shared display texture feeds both ends. Only repaint on events.
export function scoreboards(scene,tex,basic,make,box){
 const screen=tex(1024,352,()=>{})
 const frame=new T.MeshStandardMaterial({color:0x162234,metalness:.62,roughness:.41})
 const display=basic(0xffffff,screen)
 const boards=[]
 for(const sign of [-1,1]){
  const g=new T.Group()
  scene.add(g);boards.push(g)
  g.rotation.y=-sign*Math.PI*.5
  g.position.set(sign*66,16.05,0)
  box(0,0,0,15.4,5.62,.58,frame,g)
  for(let x of [-5.6,5.6])box(x,3.8,0,.28,3.3,.42,frame,g)
  make(new T.PlaneGeometry(14.96,5.14),display,0,0,.31,g)
 }
 let previous=''
 return (match,goal,cam)=>{
  const [a,b]=match.stats.map(s=>s.goals)
  const value=[a,b,goal,match.half,match.rival?.short].join('/')
  boards.forEach(g=>g.visible=Math.abs(g.position.x-cam.position.x)>15)
  if(value===previous)return
  previous=value
  const c=screen.image.getContext('2d')
  c.textAlign='center'
  c.fillStyle='#060e20';c.fillRect(0,0,1024,352)
  c.fillStyle='#d2b66f';c.fillRect(0,0,1024,65)
  c.fillStyle='#131936';c.font='bold 35px Arial';c.fillText('S A N S E R I F    F C     /     B R U X E L L E S',512,46)
  c.fillStyle='#f5f5f2';c.font='900 168px Arial'
  c.fillText(goal?'B U T !':a+' – '+b,512,236,814)
  if(!goal){
   c.font='bold 79px Arial';c.fillText('SFC',161,210);c.fillText(match.rival?.short||'ROU',863,210)
  }
  c.fillStyle='#f1c978';c.font='bold 40px Arial'
  c.fillText(goal?a+'   –   '+b:match.half===1?'1ʳᵉ MI-TEMPS':'2ᵉ MI-TEMPS',512,314)
  c.fillStyle='#02061244'
  for(let i=0;i<352;i+=4)c.fillRect(0,i,1024,1.25)
  screen.needsUpdate=true
 }
}

// Batch roof bracing, the maintenance catwalk and handrails into one draw per stand.
export function rigging(g,len,steel){
 const transforms=[]
 const v=new T.Object3D()
 const beam=(x,y,z,w,h,d,angle=0)=>{
  v.position.set(x,y,z);v.scale.set(w,h,d);v.rotation.z=angle
  v.updateMatrix();transforms.push(v.matrix.clone())
 }
 for(const y of [19.6,20.25,21.1])beam(0,y,-9.48,len,.116,.13)
 const n=Math.round(len/1.52),w=len/n
 for(let i=0;i<n;i++){
  let x=-len/2+(i+.5)*w
  beam(x,20.35,-9.48,.09,Math.hypot(w,1.5),.11,(i%2?1:-1)*Math.atan(w/1.5))
  if(i%2===0)beam(x,21.14,-17,.23,.4,15.8)
  if(i%4===0)beam(x,19.58,-10.07,.15,.13,1.4)
 }
 for(let y of [2.4,2.9,12.92,13.44]){
  let z=y>10?-15.35:-1.68
  beam(0,y,z,len,.045,.055)
  for(let i=0;i<n;i++)beam(-len/2+i*w,y-.21,z,.042,.54,.044)
 }
 const beams=new T.InstancedMesh(new T.BoxGeometry(),steel,transforms.length)
 transforms.forEach((m,i)=>beams.setMatrixAt(i,m))
 g.add(beams)
}

export function flags(tex){
 const cloth=tex(512,320,(c,w,h)=>{
  c.fillStyle='#14254c';c.fillRect(0,0,w,h)
  c.fillStyle='#e8cd85';c.fillRect(0,24,w,14);c.fillRect(0,h-38,w,14)
  c.fillStyle='#fff';c.textAlign='center';c.font='900 152px Arial';c.fillText('SFC',256,207)
  c.fillStyle='#efcd79';c.font='bold 35px Arial';c.fillText('★  2 0 2 2  ★',256,264)
 })
 const time={value:0}
 const fabric=new T.MeshLambertMaterial({map:cloth,side:T.DoubleSide})
 fabric.onBeforeCompile=s=>{
  s.uniforms.wind=time
  s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nfloat a=position.x*3.1-wind+modelMatrix[3].x+modelMatrix[3].z; transformed.z+=uv.x*(sin(a)*.52+cos(1.82*a+position.y)*.14); transformed.y+=uv.x*(.23*sin(a*.67)-.3);')
 }
 const mesh=new T.PlaneGeometry(3.6,2.15,18,6)
 return {time,add(g,len,block,steel){
  for(let i=0;i<5;i++){
   const x=len*(-.43+.194*i),z=i%2?-19:-6.7,y=i%2?17.35:7.56
   block(x,y-1,z,.046,4.33,.046,steel)
   const flag=new T.Mesh(mesh,fabric);flag.position.set(x+1.8,y,z);g.add(flag)
  }
 }}
}
