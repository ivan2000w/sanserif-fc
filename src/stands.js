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
  g.position.set(sign*64.5,18.4,0)
  box(0,0,0,15.4,5.62,.58,frame,g)
  for(let x of [-5.6,5.6])box(x,4.5,0,.28,4,.42,frame,g)
  make(new T.PlaneGeometry(14.96,5.14),display,0,0,.31,g)
 }
 let previous=''
 return (match,goal,cam)=>{
  const [a,b]=match.stats.map(s=>s.goals)
  const value=[a,b,goal,match.half,match.rival?.short,!!match.gala].join('/')
  boards.forEach(g=>g.visible=Math.abs(g.position.x-cam.position.x)>15)
  if(value===previous)return
  previous=value
  const c=screen.image.getContext('2d')
  c.textAlign='center'
  c.fillStyle='#060e20';c.fillRect(0,0,1024,352)
  c.fillStyle='#d2b66f';c.fillRect(0,0,1024,65)
  c.fillStyle='#131936';c.font='bold 35px Arial';c.fillText('S A N S E R I F    F C     /     B R U X E L L E S',512,46)
  c.fillStyle='#f5f5f2';c.font='900 168px Arial'
  const won=!!match.gala
  c.fillText(goal?'B U T !':won?'CHAMPIONS':a+' – '+b,512,236,won?900:814)
  if(!goal&&!won){
   c.font='bold 79px Arial';c.fillText('SFC',161,210);c.fillText(match.rival?.short||'ROU',863,210)
  }
  c.fillStyle='#f1c978';c.font='bold 40px Arial'
  c.fillText(goal?a+'   –   '+b:won?'★   V A I N Q U E U R   D E   L A   C O U P E   ★':match.half===1?'1ʳᵉ MI-TEMPS':'2ᵉ MI-TEMPS',512,314)
  c.fillStyle='#02061244'
  for(let i=0;i<352;i+=4)c.fillRect(0,i,1024,1.25)
  screen.needsUpdate=true
 }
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
 return {time,add(g,{at,half},props){
  // Poles among the crowd, alternating between the two tiers.
  for(let i=0;i<7;i++){
   const [x,y,z]=at(half*(-.92+.307*i),i%2?20:9,0+(i%2?17.15:5.9))
   props.box(x,y+1.3,z,.05,4.4,.05,0xd9dcdf)
   const flag=new T.Mesh(mesh,fabric);flag.position.set(x+1.8,y+2.45,z);g.add(flag)
  }
 }}
}
