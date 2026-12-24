// What both sets of supporters feel, read from the match and never changing
// it. Index 0 is the home crowd, 1 the visitors' corner. The ball itself tells
// when a shot is on, so guests in an online match see the same crowd.
const {abs,exp,max,min,hypot}=Math
const range=(v,a,b)=>min(1,max(0,(v-a)/(b-a)))

// The side whose shot is on its way to the goal, or -1.
export function shooting(m,b){
 if(m.owner||m.delay||hypot(b.vx,b.vz)<13)return -1
 const side=m.attackingSide(b.vx),end=52.5-abs(b.x)*Math.sign(b.x*b.vx||1)
 if(end<0||end>32)return -1
 return abs(b.z+b.vz*end/max(1,abs(b.vx)))<8.5?side:-1
}

export function feelings(){
 // joy: jumping. up: on their feet. clap: applause. low: sitting in silence.
 const mood={joy:[0,0],up:[0,0],clap:[0,0],low:[0,0],focus:0}
 const thrill=[0,0]
 let was=-1
 return (m,b,dt,goal)=>{
  const joy=[0,0],up=[0,0],clap=[0,0],low=[0,0],pk=m.pk
  let winner=-1
  if(goal)winner=m.attackingSide(b.x)
  else if(m.over){
   const [a,c]=m.stats.map(s=>s.goals)
   if(a===c)up.fill(.7),clap.fill(1);else winner=a>c?0:1
  }else if(pk){
   // Everyone stands for a shoot-out.
   up.fill(.55)
   if(pk.stage==='run'||pk.stage==='kick')up.fill(1)
   if(pk.stage==='result')winner=pk.win?pk.turn%2:1-pk.turn%2
  }
  if(winner>=0){joy[winner]=1;low[1-winner]=1;up[1-winner]=0;thrill.fill(0)}
  else if(!pk&&!m.over){
   const now=m.film?-1:shooting(m,b)
   for(const s of [0,1]){
    // Saved, wide or against the post: they stay up for a moment and applaud.
    thrill[s]=now===s?1:max(0,thrill[s]-dt/2.6)
    const own=(m.owner||m.last)?.side===s,depth=b.x*m.dir(s)
    const close=own&&!m.delay?range(depth,27,46)*(1-.5*range(abs(b.z),14,30)):0
    const dead=m.free?.penalty?.9:m.free?.direct&&own?.6:m.corner&&own?.45:0
    up[s]=max(thrill[s]>0?.35+.6*thrill[s]:0,.6*close,dead)
    clap[s]=now!==s&&thrill[s]>.12?1:0
    // A shot at their own goal silences them until it is over.
    low[s]=now===1-s?.8:0
   }
   // The keeper's save belongs to his own supporters.
   if(was>=0&&now<0&&m.owner&&!m.owner.slot&&m.owner.side!==was){thrill[m.owner.side]=.55;thrill[was]=min(thrill[was],.4)}
   was=now
  }else was=-1
  const cut=dt===0||dt>.25
  for(const s of [0,1])for(const [k,to,rate] of [['joy',joy[s],7],['up',up[s],up[s]>mood.up[s]?6:1.8],['clap',clap[s],8],['low',low[s],3]]){
   mood[k][s]+=(to-mood[k][s])*(cut?1:1-exp(-rate*dt))
  }
  mood.focus+=(b.x-mood.focus)*(cut?1:1-exp(-3*dt))
  return mood
 }
}
