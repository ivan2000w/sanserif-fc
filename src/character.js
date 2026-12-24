import {startSkill} from './skills.js'
import {tempo} from './feel.js'
import {begin,TRIP} from './acts.js'
import {gifted} from './gifts.js'
// How each player plays: the fairy-tale opponents by the traits below, Sanserif
// players by their two strengths (gifts.js). When a friend controls the
// visitors, everyone is equal.
// pace     running speed, 1 is the usual one
// tackle   extra reach of a standing challenge, metres
// shield   how much closer an opponent must come to take the ball, metres
// dribble  chance to try a feint when a defender closes in
// trick    the move it uses, see skills.js
// hold     patience on the ball
// range    longest shot, metres from the goal line
// through, cross, chip   chance to look for that pass when it is on
// leap     height at which the ball can be brought down
// shot     speed of a shot, 1 is the usual one
// finish   what a keeper loses in reach against a shot from near, metres
// thread   how much of their usual reach opponents have on a pass
// fool     extra chance that a trick works
// reflex   extra reach of a keeper against shots, metres
export const plain={pace:1,tackle:0,shield:0,dribble:0,hold:1,range:18,through:.3,cross:.5,chip:0,leap:1.25,
 shot:1,finish:0,thread:1,fool:0,reflex:0}
export const traits={
 bear:{note:'Dégage très loin, droit sur ses attaquants.'},
 hare:{pace:1.13,hold:1.5,cross:.9,note:'Le plus rapide. Ne le laisse pas partir dans son couloir.'},
 tortoise:{pace:.9,tackle:.3,note:'Lente, mais son tacle va loin. Contourne-la en courant.'},
 humpty:{tackle:.1,falls:true,note:'Tombe quand il rate son tacle. Provoque-le.'},
 pig:{pace:.96,shield:.3,note:'Solide. Il faut le serrer de près pour lui prendre le ballon.'},
 wolf:{hunt:1.1,tackle:.15,note:'Chasse le porteur du ballon. Passe avant qu’il arrive.'},
 gingerbread:{pace:1.05,dribble:.7,trick:'roulette',hold:1.9,through:.5,note:'Court, court, et garde le ballon. Attends sa feinte.'},
 cat:{pace:1.05,dribble:.9,hold:1.8,cross:.9,note:'Dribble sur l’aile, puis centre.'},
 frog:{leap:2.05,through:.9,chip:.8,note:'Saute sur les ballons hauts et lobe la défense.'},
 rooster:{pace:1.03,dribble:.4,trick:'stepover',hold:1.4,range:24,note:'Frappe de loin. Ne lui laisse pas d’espace.'},
 santa:{pace:.95,shield:.15,range:16,leap:1.7,note:'Attend les centres dans la surface. Reste près de lui.'}
}
const full=Object.fromEntries(Object.entries(traits).map(([k,t])=>[k,{...plain,...t}]))
export const wild=m=>!m.humans?.some(h=>h.side)
// In the cup, each rival has a star who plays above their usual level.
export const isStar=(m,p)=>!!p.tale&&m.rival?.star===p.tale.key&&!!m.opts.rival
export const trait=(m,p)=>!wild(m)?plain:!p.tale?p.id>=0&&m.gifts?.[p.id]?gifted(plain,m.gifts[p.id]):plain:isStar(m,p)?m.starTrait??={...full[p.tale.key],...m.rival.boost}:full[p.tale.key]

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// Tricks are rarer on Détente and more frequent on Intense.
const nerve=m=>clamp(1+((m.opts.skill??1)-1)*2.4,.5,1.4)
const dares=(m,chance)=>Math.random()<chance*nerve(m)

export function pace(m,p){
 const t=trait(m,p)
 return t.hunt&&m.owner&&m.owner.side!==p.side&&dist(p,m.b)<14?t.hunt:t.pace
}
export function missed(m,p){
 if(trait(m,p).falls){p.fall=1.15;begin(p,TRIP)}
}
// Stay on the ground, then get up. The body goes over in a roll.
export function fallen(m,p,dt){
 const o=m.owner
 // Run past him at close range and he loses his balance.
 if(o&&o.side!==p.side&&!(p.fall>0)&&trait(m,p).falls&&dist(o,p)<2.1&&!(p.steady>m.touch)&&
  (o.x-p.x)*m.dir(o.side)>.2&&o.vx*m.dir(o.side)>3.5){p.steady=m.touch+4;missed(m,p)}
 if(!(p.fall>0))return false
 p.fall-=dt
 m.move(p,0,0,0,dt)
 p.block=Math.max(p.block,.05)
 if(p.fall>.4)p.dive=.95
 return true
}

// A trick, a cross, a ball in behind or a shot. Returns true once it has
// acted. Otherwise the player goes on with the usual pass.
export function express(m,p,dt){
 const t=trait(m,p),dir=m.dir(p.side),team=m.teams[p.side],foes=m.teams[1-p.side]
 const rim=52.5-p.x*dir,wide=Math.abs(p.z)
 let enemy,pressure=Infinity
 for(const q of foes)if(q.slot&&!(q.block>.24)&&dist(q,p)<pressure){pressure=dist(q,p);enemy=q}
 // One look at each option per touch, so chances do not add up every frame.
 if(p.look?.owner!==m.touch)p.look={owner:m.touch,through:dares(m,t.through),cross:dares(m,t.cross),
  chip:dares(m,t.chip),dribble:dares(m,t.dribble),shot:1.1+Math.random()*.5,power:.5+Math.random()*.25}
 const look=p.look,ahead=enemy&&(enemy.x-p.x)*dir>-.4
 if(m.time>.24&&rim<t.range&&wide<13){
  // Take one more step towards goal when nobody is near.
  if(rim<12||pressure<3.4||m.time>look.shot){m.fire('shot',null,[0,0],false,rim>18?.66:look.power);return true}
 }
 if(look.cross&&m.time>.3&&rim<21&&wide>=11){
  let best=-Infinity,target
  for(const q of team){
   const out=52.5-q.x*dir
   if(q===p||q.off||!q.slot||q.block>0||out>17||out<3||Math.abs(q.z)>11)continue
   const score=Math.min(5,...foes.map(f=>dist(f,q)))+trait(m,q).leap*2-Math.abs(out-8)*.2
   if(score>best){best=score;target=q}
  }
  if(target){
   target.volley={until:m.elapsed+2.4,move:[0,0]}
   m.fire('pass',target,[0,0],2,.45+Math.random()*.2)
   return true
  }
 }
 const counter=m.counterTime>0
 if((look.through||counter)&&m.time>.28){
  const run=m.support?.runs.find(r=>r.role===2)?.p
  if(run&&run!==p&&(run.x-p.x)*dir>6&&run.vx*dir>1){
   const lead={x:run.x+dir*5,z:run.z},space=Math.min(...foes.map(f=>dist(f,lead)))
   const free=foes.every(f=>{
    const dx=lead.x-p.x,dz=lead.z-p.z,k=((f.x-p.x)*dx+(f.z-p.z)*dz)/(dx*dx+dz*dz)
    return k<.03||k>1||Math.hypot(p.x+k*dx-f.x,p.z+k*dz-f.z)>1.9
   })
   if(space>2.6&&Math.abs(lead.x)<49){
    if(free){m.fire('pass',run,[0,0],true,.5);return true}
    if(look.chip){m.fire('pass',run,[0,0],2,.62);return true}
   }
  }
 }
 if(look.dribble&&ahead&&pressure<3.1&&rim>9&&m.time>.2){
  const side=wide>27?-Math.sign(p.z):p.z>=enemy.z?1:-1
  look.dribble=false
  // Across the defender for the winger, a turn or a step-over for the others.
  if(startSkill(m,p,t.trick==='stepover'?[0,0]:[0,side],t.trick==='roulette'))return true
 }
 // Carry the ball for longer than a team-mate would.
 const patience=(pressure<3.25?.5:pressure<6.3?.95:2.6)*t.hold*tempo(m,p)/(m.opts.skill||1)
 if(m.time<patience&&rim>2){
  const near=pressure<6&&ahead,steer=near?(p.z>=enemy.z?5:-5):0
  const line=t.cross>.6&&wide>9&&rim>14?p.z:p.z*.83
  m.walk(p,p.x+dir*6,clamp(line+steer,-31,31),7.6+(counter?.7:0)+((m.opts.skill||1)-1)*3.3,dt)
  return true
 }
 return false
}
// The bear sends some of the restarts from hand straight to a forward.
export function longClear(m,p){
 if(!dares(m,.45))return false
 const dir=m.dir(p.side),foes=m.teams[1-p.side]
 const reach=q=>(q.x-p.x)*dir+3*Math.min(6,...foes.map(f=>dist(f,q)))
 const target=m.teams[p.side].filter(q=>q.slot&&!q.off&&(q.x-p.x)*dir>25&&(q.x-p.x)*dir<60).sort((a,b)=>reach(b)-reach(a))[0]
 if(!target)return false
 m.fire('pass',target,[0,0],2,.55)
 return true
}
