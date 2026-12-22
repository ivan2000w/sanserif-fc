import * as T from 'three'
// Spectators sit on separate rows. Each strip uses a different portion of the atlas.
export function terraces(tex,rand,time,cheer){
 let map=tex(2048,2048,c=>{
 const oval=(x,y,a,b,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill()}
 function stroke(x,y,u,v,w,color){
 c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 for(let n=0;n<512;n++){
 c.save();c.translate(n%32*64+32,Math.floor(n/32)*128)
 c.beginPath();c.rect(-32,0,64,128);c.clip()
 let top=['#253d68','#112139','#1d345a','#f0bb58','#efede2','#425674','#f2f4f3','#151627','#1a2945','#15438e'][Math.floor(rand()*10)]
 let skin=['#be855f','#995b3d','#693a26','#dfac82','#edb596'][Math.floor(rand()*5)]
 let hair=['#130e11','#3c2f22','#80634b','#292020','#181721'][Math.floor(rand()*5)]
 let pants=rand()>.66?'#384757':'#1b1c27'
 oval(0,121,29,7,'#0008')
 c.fillStyle='#132748';c.fillRect(-26,56,52,40);c.fillStyle='#2d5086';c.fillRect(-26,58,52,4)
 if(rand()>.045){
 let y=rand()*10+34,cheer=rand()<.12
 for(let s of [-1,1]){
 stroke(s*7,89,s*12,95,17,pants);stroke(s*12,95,s*15,118,12,pants);stroke(s*15,118,s*20,119,9,rand()<.6?'#c2c3c8':'#11121a')
 }
 c.fillStyle=top;c.beginPath();c.moveTo(-19,y+13);c.quadraticCurveTo(0,y+5,19,y+13);c.lineTo(17,92);c.lineTo(-17,92);c.fill()
 let grad=c.createLinearGradient(-20,0,20,0)
 grad.addColorStop(0,'#01031599');grad.addColorStop(.45,'#14152011');grad.addColorStop(.78,'#fafafa15');grad.addColorStop(1,'#03072188')
 c.fillStyle=grad;c.fillRect(-17,y+13,34,78-y)
 if(rand()<.26){stroke(-13,y+19,13,y+19,4,'#caba89');stroke(9,y+19,10,y+35,4,'#e7e7df')}
 stroke(-15,87,16,86,4,'#05102040')
 for(let s of [-1,1]){
 let ex=cheer?s*25:s*22,ey=cheer?y:y+36,hx=cheer?s*18:s*9,hy=cheer?y-22:y+45
 stroke(s*16,y+16,ex,ey,9,skin);stroke(ex,ey,hx,hy,7,skin);oval(hx,hy,4,5,skin)
 stroke(s*16,y+16,(ex+s*16)/2,(ey+y+16)/2,13,top)
 }
 oval(0,y+10,6,6,skin);oval(0,y-1,9,12,skin)
 oval(0,y-7,10,6,hair);oval(-8,y-4,2,6,hair);oval(8,y-4,2,6,hair)
 stroke(-6,y-1,-2,y-1,1.7,hair);stroke(2,y-1,6,y-1,1.7,hair)
 if(rand()<.3)oval(0,y+7,7,4,hair)
 stroke(-2,y+5,2,y+5,1,'#42201c')
 }
 let g=c.createLinearGradient(0,35,0,128);g.addColorStop(0,'#0b0a1a00');g.addColorStop(1,'#050914ba')
 c.fillStyle=g;c.globalCompositeOperation='source-atop';c.fillRect(-32,0,64,128);c.restore()
 }
 })
 map.anisotropy=2
 const material=new T.MeshBasicMaterial({map,alphaTest:.28,side:T.DoubleSide})
 material.onBeforeCompile=s=>{
  s.uniforms.seconds=time;s.uniforms.cheer=cheer
  s.vertexShader='uniform float seconds, cheer;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float row=position.y;
   float phase=sin(floor(position.x*1.79)*9.72+floor(row*1.92)*7.);
   float sway=sin(seconds*2.3+position.x*.45+row);
   transformed.x+=sway*.026;
   transformed.y+=.017*sway+cheer*(.2+.24*abs(sin(seconds*(4.8+.8*phase)+phase*8.)));
  `)
 }
 return function section(group,len){
 let pos=[],uv=[],id=[]
 return {row(y,z,j){
 for(let i=0;i<len/.56;i++){
 if(i%26<3||i%52>=11&&i%52<17&&j>9)continue
 let x=i*.56-len/2,a=Math.floor(rand()*32)/32,b=Math.floor(rand()*16)/16,k=pos.length/3
 let h=1.34+rand()*.3
 pos.push(x-.33,y,z+.34,x+.33,y,z+.34,x+.33,y+h,z,x-.33,y+h,z)
 uv.push(a,b+.001,a+1/32,b+.001,a+1/32,b+.062,a,b+.062)
 id.push(k,k+1,k+2,k,k+2,k+3)
 }
 },finish(){
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(id);group.add(new T.Mesh(g,material))
 }}
 }
}
