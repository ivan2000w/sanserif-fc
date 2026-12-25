// Where a through ball is played. The runner says roughly where; from there the
// ball takes the nearest way that no opponent can close before it is past, and
// that the runner still reaches.
const {min,max,abs,hypot}=Math

// Ball position after t seconds for a pass of this speed: it slows as it rolls.
const rolled=(speed,t)=>2*speed*(1-Math.exp(-.417*t))
const after=(speed,d)=>-Math.log(1-min(.9,.5*d/speed))/.417

// Metres by which the closest opponent misses the ball on its way.
export function margin(m,p,to,speed){
 const b=m.b,dx=to.x-b.x,dz=to.z-b.z,d=hypot(dx,dz)||1,end=after(speed,d);let least=4
 for(const foe of m.teams[1-p.side]){
  if(foe.off||foe.block>.3)continue
  for(let t=.05;t<=end;t+=.08){
   const s=min(d,rolled(speed,t))/d,early=min(t,.35),run=max(0,t-.22)*(foe.slot?5.2:6.5)
   least=min(least,hypot(b.x+dx*s-foe.x-(foe.vx||0)*early,b.z+dz*s-foe.z-(foe.vz||0)*early)-.75-run)
   if(least<-3)return least
  }
 }
 return least
}

// How far a team-mate stands in the way of it, 0 to 1.
function crowded(m,p,target,to){
 const b=m.b,dx=to.x-b.x,dz=to.z-b.z,d=hypot(dx,dz)||1;let most=0
 for(const q of m.teams[p.side])if(q!==p&&q!==target&&!q.off){
  const s=((q.x-b.x)*dx+(q.z-b.z)*dz)/d
  if(s>0&&s<d)most=max(most,1-(abs((q.x-b.x)*dz-(q.z-b.z)*dx)/d-.6)/1.4)
 }
 return min(1,most)
}

export function thread(m,p,target,x,z,speedFor){
 const dir=m.dir(p.side),b=m.b
 let best=null,most=-Infinity,usual=0
 for(const ahead of [0,-2.5,-5,2.5,5])for(const side of [0,-1.5,1.5,-3,3,-4.5,4.5,-6,6]){
  const to={x:x+dir*ahead,z:z+side}
  if(abs(to.x)>49||abs(to.z)>31.5||dir*(to.x-target.x)<.5)continue
  const d=hypot(to.x-b.x,to.z-b.z),speed=speedFor(d)
  const rolls=after(speed,d),late=max(0,hypot(to.x-target.x-(target.vx||0)*.2,to.z-target.z-(target.vz||0)*.2)/8.2-rolls-.35)
  // Sooner is better than later: nobody should have to stand and wait for it.
  const value=min(1,margin(m,p,to,speed))*3-hypot(ahead*.7,side)*.32-late*7-max(0,rolls-(usual||=rolls))*4-crowded(m,p,target,to)*3
  // Only a clearly better way is worth another direction than the one meant.
  if(value>most){most=value+(!ahead&&!side?.8:0);best=to}
  // The straight way is open: nothing to look for.
  if(!ahead&&!side&&value>=2.9)return best
 }
 return best||{x,z}
}
