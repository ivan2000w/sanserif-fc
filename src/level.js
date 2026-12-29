// Automatic difficulty. The opponent starts at the level the player earned in
// earlier matches, then leans a little during the match when it gets one-sided.
export const LOW=.66,HIGH=1.26,START=.76
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),round=v=>Math.round(v*1000)/1000

export const freshLevel=()=>({at:START,games:0})
export function readLevel(text){
 try{
  const l=JSON.parse(text)
  if(Number.isFinite(l?.at)&&Number.isInteger(l.games)&&l.games>=0)return {at:clamp(l.at,LOW,HIGH),games:l.games}
 }catch{}
 return freshLevel()
}
// From 1 to 10, for the player.
export const grade=l=>clamp(Math.round(1+9*(l.at-LOW)/(HIGH-LOW)),1,10)

// How far the match leans to Sanserif: goals first, then chances.
const lean=m=>{const [a,b]=m.stats;return clamp(a.goals-b.goals+clamp((a.shots-b.shots)*.08,-.8,.8),-4,4)}

// Call every step. A one-goal match is left alone.
export function balance(m,dt){
 const base=m.level??=m.opts.skill,gap=m.stats[0].goals-m.stats[1].goals
 const want=clamp(base+Math.sign(gap)*Math.min(3,Math.max(0,Math.abs(gap)-1))*.06*(m.opts.lean??1),LOW-.04,HIGH+.04)
 m.opts.skill+=clamp(want-m.opts.skill,-.02*dt,.02*dt)
}

// The level after a match. The first ones move faster, to find the player.
export function learn(l,m){
 const pace=l.games<4?.032:.018,step=(m.level??m.opts.skill)-l.at
 return {at:round(clamp(l.at+lean(m)*pace+step*.15,LOW,HIGH)),games:l.games+1}
}
