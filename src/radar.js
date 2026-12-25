// The map of the whole pitch: everyone on it, who you are, and who gets the
// ball next. Directions on the map are the directions of the stick.
const L=105,W=68,edge=3.2
const colours={us:'#8fd3ff',them:'#ff5a62',you:'#ffd95e',to:'#7fffd4',ball:'#fff'}
// Metres on the pitch to pixels. With the camera behind the player the map
// stands upright, so that up is forwards there too.
export function chart(w,upright=false,dir=1){
 const s=w/((upright?W:L)+2*edge),h=s*((upright?L:W)+2*edge)
 return {w,h,s,at:upright?(x,z)=>[w/2+dir*z*s,h/2-dir*x*s]:(x,z)=>[w/2+x*s,h/2+z*s]}
}
// What the map shows, apart from how it is drawn.
export function marks(m,to){
 const mine=m.active.side,humans=m.humans?.filter(h=>!h.away).map(h=>h.p)||[]
 return m.p.filter(p=>!p.off).map(p=>({
  p,no:p.side===mine?p.no:null,you:p===m.active,human:humans.includes(p),to:p===to,call:!!p.call&&p.side===mine
 // Drawn in this order: whoever matters most ends up on top.
 })).sort((a,b)=>rank(a)-rank(b))
}
const rank=q=>q.you?4:q.to?3:q.human?2:q.no?1:0

export function radar(canvas){
 const c=canvas.getContext('2d'),turf=document.createElement('canvas')
 let width=0,key='',map=null,ratio=1,wait=0
 new ResizeObserver(([e])=>{width=e.contentRect.width;wait=0}).observe(canvas)
 // The lines stay the same, so they are drawn once for each size and end.
 function lay(upright,dir,goal){
  ratio=Math.min(3,devicePixelRatio||1);map=chart(width,upright,dir)
  for(const cv of [canvas,turf]){cv.width=Math.round(map.w*ratio);cv.height=Math.round(map.h*ratio)}
  const g=turf.getContext('2d'),{at,s}=map
  g.scale(ratio,ratio)
  const box=(x,z,x2,z2)=>{const [a,b]=at(x,z),[d,e]=at(x2,z2);return [Math.min(a,d),Math.min(b,e),Math.abs(d-a),Math.abs(e-b)]}
  g.fillStyle='#0d3b2ee0';g.fillRect(0,0,map.w,map.h)
  g.fillStyle='#ffffff0c';for(let i=0;i<10;i+=2)g.fillRect(...box(-52.5+i*10.5,-34,-42+i*10.5,34))
  g.strokeStyle='#ffffff9c';g.lineWidth=1
  g.strokeRect(...box(-52.5,-34,52.5,34));g.strokeRect(...box(0,-34,0,34))
  g.beginPath();g.arc(...at(0,0),9.15*s,0,Math.PI*2);g.stroke()
  for(const k of [-1,1]){g.strokeRect(...box(k*52.5,-20.15,k*36,20.15));g.strokeRect(...box(k*52.5,-9.16,k*47,9.16))}
  // The goal to attack.
  g.fillStyle=colours.you;g.fillRect(...box(goal*52.5,-5,goal*54.9,5))
 }
 function disc(x,y,r,fill,rim,line=1){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();c.lineWidth=line;c.strokeStyle=rim;c.stroke()
 }
 return {
  draw(m,{to=null,upright=false,dt=1}={}){
   // Thirty pictures a second are plenty at this size.
   if(!width||(wait-=dt)>0)return
   wait=1/31
   const goal=m.dir(m.active.side),k=[width,upright,goal,devicePixelRatio].join()
   if(k!==key){key=k;lay(upright,goal,goal)}
   const {at,s}=map,r=Math.max(4.8,Math.min(9.5,s*2.7)),font=Math.round(r*1.35)
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(turf,0,0);c.scale(ratio,ratio)
   const [bx,by]=at(m.b.x,m.b.z)
   if(to){
    c.beginPath();c.moveTo(bx,by);c.lineTo(...at(to.x,to.z));c.setLineDash([4,3]);c.strokeStyle=colours.to;c.lineWidth=2;c.stroke();c.setLineDash([])
   }
   c.font='800 '+font+'px Arial';c.textAlign='center';c.textBaseline='middle'
   for(const q of marks(m,to)){
    const [x,y]=at(q.p.x,q.p.z),own=q.no!==null
    // Opponents are smaller squares, so colour is not the only difference.
    if(!own&&!q.human){const a=r*.62;c.fillStyle=q.p.side?colours.them:colours.us;c.strokeStyle='#0a1526';c.lineWidth=1;c.fillRect(x-a,y-a,2*a,2*a);c.strokeRect(x-a,y-a,2*a,2*a);continue}
    if(q.call&&!q.to&&!q.you){c.beginPath();c.arc(x,y,r+2.5,0,Math.PI*2);c.strokeStyle=colours.to;c.lineWidth=1.5;c.stroke()}
    const big=q.you||q.to?r+1.5:r
    disc(x,y,big,q.you?colours.you:q.to?colours.to:q.p.side?colours.them:colours.us,q.you||q.human?'#fff':'#0a1526',q.you||q.human?2:1)
    c.fillStyle='#0a1526';if(own)c.fillText(q.no,x,y+.5)
   }
   if(to){
    const name=to.tale?.short||to.name,[x,y]=at(to.x,to.z),size=Math.max(10,Math.min(13,r*1.8))
    c.font='700 '+size+'px Arial'
    const half=c.measureText(name).width/2+3,room=r+size+6
    // On the far side of the line from the ball, if it fits there.
    const up=y<room?false:y>map.h-room||y<=by
    const tx=Math.max(half,Math.min(map.w-half,x)),ty=up?y-r-size*.5-4:y+r+size*.5+4
    c.lineJoin='round';c.lineWidth=3.5;c.strokeStyle='#0a1526';c.strokeText(name,tx,ty);c.fillStyle=colours.to;c.fillText(name,tx,ty)
   }
   // The ball sits beside whoever has it, never over the number.
   const o=m.owner,[ox,oy]=o?at(o.x,o.z):[],d=o?Math.hypot(bx-ox,by-oy)||1:1,off=r+3
   const [x,y]=o&&d<off?[ox+(d>.5?(bx-ox)/d:.7)*off,oy+(d>.5?(by-oy)/d:.7)*off]:[bx,by]
   disc(x,y,Math.max(2.8,r*.5),colours.ball,'#0a1526',1.5)
  }
 }
}
