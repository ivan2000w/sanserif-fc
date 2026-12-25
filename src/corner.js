import {formations} from './formations.js'
// Corner kicks: fill the box, mark each runner and wait for the delivery.
// Offsets are metres from the goal line, then across towards the corner flag.
// Slots are those of the 4-2-3-1. `duty` finds the same job in other shapes.
const attack=[[10,5.5,3.4],[3,8.2,.2],[2,7,-4.6],[8,11.5,-1.4],[9,13,4.5],[7,13,-6],[5,19,1],[6,9,24],[4,47,-9],[1,47,9]]
const markers=[2,3,5,1,6]
const rest=[[4,2.2,4.3],[8,17,3],[9,20,-8],[7,20,10],[10,47,2]]

export function setCorner(m,p,side,x,z){
 const end=Math.sign(x),across=Math.sign(z),spots=new Map()
 const spot=(q,out,wide)=>spots.set(q,{x:end*(52.5-out),z:across*wide})
 const [team,foes]=[side,1-side].map(i=>formations[m.shapes[i]].duty.map(slot=>m.teams[i][slot])),box=[]
 for(const [slot,out,wide] of attack){
  const q=team[slot]
  if(q===p||q.off)continue
  spot(q,out,wide)
  if(box.length<5&&out<14)box.push([q,out,wide])
 }
 // Goal-side of each runner, half a step nearer to the ball.
 box.forEach(([,out,wide],i)=>spot(foes[markers[i]],out-1.35,wide+.7))
 for(const [slot,out,wide] of rest)spot(foes[slot],out,wide)
 for(const [q,at] of spots)Object.assign(q,at,{vx:0,vz:0,kick:0,slide:0,block:0,dive:0,ang:Math.atan2(x-at.x,z-at.z)})
 // Facing the box, so that the ball in front of him is inside the lines.
 p.ang=Math.atan2(-.35*end,-across)
 m.corner={p,spots,box:box.map(([q])=>q),taken:false}
 m.restartName='Corner'
}
// Stay in position until the ball is delivered or runs loose.
export function holdCorner(m,p,dt){
 const c=m.corner,at=c?.spots.get(p)
 if(!at||m.travel?.age>2.3)return false
 if(c.taken&&(m.travel?.target===p||m.pressPlan?.first===p))return false
 const sway=c.taken?0:.7*(Math.sign(c.p.z)||1)*Math.sin(m.elapsed*3.1+p.slot*1.9)
 m.walk(p,at.x,at.z+sway,5.4,dt)
 return true
}
export function cornerTarget(m,[ux,uz]){
 const {p,box}=m.corner,foes=m.teams[1-p.side]
 const score=q=>{
  const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)||1
  const space=Math.min(...foes.map(f=>Math.hypot(f.x-q.x,f.z-q.z)))
  return space*1.5+(ux||uz?50*(dx*ux+dz*uz)/d:-Math.abs(q.z)*.3)
 }
 return [...box].sort((a,b)=>score(b)-score(a))[0]
}
