// After a won cup final: the beaten team forms a guard of honour, the captain
// lifts the cup on the podium, somebody else has a turn, and everybody poses
// for the picture. Places, cameras and poses are here, the podium, the cup and
// the confetti in podium.js. film.js plays the scenes one after the other.
import {CUP} from './acts.js'
import {best} from './report.js'

const {sin,cos,abs,max,min,atan2,PI}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),mix=(a,b,k)=>a+(b-a)*k
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}

// Middle of the podium, height of its floor and of the stand for the cup.
export const STAGE={x:0,z:-8,floor:.44,stand:.78}
export const scenes={honours:{time:4.8},cup:{time:3.3},lift:{time:7.4,at:2.1},share:{time:4.6,at:.95},photo:{time:5.6}}
export const show=Object.keys(scenes)
// What a body does: applaud, walk and wave, reach for the cup, lift it, jump
// with the others, stand or crouch in the picture, hold the cup in it.
export const [APPLAUD,WAVE,REACH,LIFT,JUMP,STAND,CROUCH,PRIZE]=Array(8).keys()
const stride=1.45

// Ivan's own player lifts the cup first if he played the final, otherwise the
// man of the match.
export const captainOf=m=>{
 const team=m.teams[0].filter(p=>!p.off)
 return team.find(p=>p.id===13)||team.find(p=>p.id===best(m)?.id)||team.reduce((a,b)=>b.slot>a.slot?b:a)
}
// `next` has the second turn with the cup, never the captain again.
export function cast(m,next){
 const team=m.teams[0].filter(p=>!p.off),captain=captainOf(m)
 const second=team.includes(next)&&next!==captain?next:team.find(p=>p!==captain)
 return {captain,second,team,guard:m.teams[1].filter(p=>!p.off)}
}
// Two rows on the podium. Whoever has the cup is in the middle of the front
// one, and the back row leaves a gap behind.
export function rows(team,holder,close=false){
 const others=team.filter(p=>p!==holder),front=min(4,others.length>>1),places=new Map([[holder,{x:0,z:.62,row:0}]])
 others.forEach((p,i)=>{
  const row=i<front?0:1,k=row?i-front:i,n=row?others.length-front:front,side=k%2?1:-1,u=(k>>1)+(row?.5:1)
  // An odd one out goes to the end of the longer side.
  places.set(p,row?{x:side*(u*(close?.78:.84)+.04),z:-.52,row}:{x:side*(u*(close?.74:.86)+.12),z:close?.6:.42,row})
 })
 return places
}
const face=(x,z,to,k=1)=>atan2(to[0]-x,to[2]-z)*k

export function staged(m,name,t,aspect,who){
 const {captain,second,team,guard}=who,{time,at=0}=scenes[name],tall=aspect<1,k=ease(t/time),places=new Map(),{x:X,z:Z,floor}=STAGE
 let film,cup
 const act=(h,from=0)=>({k:CUP,t:t+1,s:1,h,at:t-from})
 const crew=(holder,close,pose)=>{
  for(const [p,{x,z,row}] of rows(team,holder,close))places.set(p,{x:X+x,z:Z+z,ang:face(x,z,[0,0,close?9:7],.75),vx:0,vz:0,raised:floor,medal:true,act:pose(p,row)})
 }
 // The others watch from the grass, out of the way.
 const watch=()=>guard.forEach((p,i)=>places.set(p,{x:X+(i%2?1:-1)*(6.3+.95*(i>>1)),z:Z+1.6+.8*(i>>1),ang:(i%2?-1:1)*1.9,vx:0,vz:0,act:act(APPLAUD)}))
 if(name==='honours'){
  const line=[captain,...team.filter(p=>p!==captain).reverse()]
  const lead=2.2-stride*t
  line.forEach((p,i)=>places.set(p,{x:X+(i%2?.2:-.2)*(i?1:.4),z:lead+i*1.08,ang:PI,vx:0,vz:-stride,medal:true,act:act(i%3===1?APPLAUD:WAVE)}))
  guard.forEach((p,i)=>{const s=i%2?1:-1;places.set(p,{x:X+s*1.42,z:-4.6+(i>>1)*1.35,ang:-s*PI/2-s*.35,vx:0,vz:0,act:act(APPLAUD)})})
  film={at:[X+mix(1.05,.5,k)*(tall?.5:1),mix(1.9,1.65,k),lead-(tall?5.8:mix(4.9,4,k))],to:[X-.05,1.18,lead+1.5],fov:tall?52:38}
 }else if(name==='cup'){
  crew(captain,false,p=>p===captain?act(REACH,2.15):act(APPLAUD));watch()
  const a=mix(-.75,-.12,k),r=(tall?2.5:2.3)-.35*k
  cup={x:X,y:floor+STAGE.stand,z:Z+1.06}
  film={at:[X+sin(a)*r,floor+1.18,Z+1.06+cos(a)*r],to:[X,floor+STAGE.stand+(tall?.4:.47),Z+.95],fov:tall?44:36}
 }else if(name==='lift'){
  crew(captain,false,p=>p===captain?act(LIFT,at):act(JUMP,at));watch()
  // Close while they hold their breath, then back for all of it.
  const out=ease((t-at+.1)/1.5),late=ease((t-at-1.4)/4)
  const r=mix(tall?4.6:3.7,tall?10.4:7.1,out)-late*1.1,a=mix(-.32,.05,ease(t/at))+.36*late
  film={at:[X+sin(a)*r,mix(1.75,1.15,out)+.9*late,Z+.5+cos(a)*r],to:[X,floor+mix(1.18,1.62,out)+(tall?.3*out:0),Z+.3],fov:tall?46:36}
 }else if(name==='share'){
  crew(second,false,p=>p===second?act(LIFT,at):act(JUMP,at));watch()
  const a=mix(.62,.2,k),up=ease((t-at+.1)/.8),r=(tall?4.5:3.4)+.3*up
  // From below, with the cup against the fireworks.
  film={at:[X+sin(a)*r,mix(1.35,.95,up),Z+.5+cos(a)*r],to:[X,floor+mix(1.3,1.85,up),Z+.5],fov:tall?56:47}
 }else{
  crew(captain,true,(p,row)=>act(p===captain?PRIZE:row?STAND:CROUCH));watch()
  const r=mix(tall?9.8:5.9,tall?9.2:5.3,k)
  film={at:[X+mix(-.15,.15,k),1.5,Z+r],to:[X,floor+(tall?1.05:.98),Z],fov:tall?46:39}
 }
 return {places,film,gala:{name,t,burst:at&&t>=at?t-at:-1,cup,fire:name==='lift'||name==='share'||name==='photo'}}
}

// The poses. `by` lends the limbs of acting.js. Hands are given from the chest.
export function honour(by,s,{h,at,t},k,clock,id){
 const beat=clock*2*PI*2.1+id*1.7
 if(h===APPLAUD){
  const open=abs(sin(beat/2))**.7,high=.06*sin(id*2.3)
  by.hands(s,q=>[q*(.035+.13*open),.06+high,.33],q=>[q,-.75,-.15],k)
  by.turn(s,1,.03,.05*sin(clock+id),0)
  return false
 }
 if(h===WAVE){
  // One arm greets the stand, the other one swings on.
  const q=id%2?1:-1,w=sin(clock*7+id)
  by.hands(s,e=>[e*(.3+.09*w),.56,.05],e=>[e,-.1,-.1],k,2,[q])
  by.face(s,q*.35+.12*sin(clock*1.3+id),-.08,0,k*.8)
  return false
 }
 if(h===REACH){
  // Admires it, then takes it by both handles.
  const go=ease((at+.35)/.8)
  by.square(s,k);by.crouch(s,.03*go,.03*go,.1*go)
  by.hands(s,q=>[q*mix(.2,.215,go),mix(-.33,-.05,go),mix(.12,.42,go)],q=>[q,-.8,-.1],k)
  by.face(s,0,.3,0,k)
  return false
 }
 if(h===LIFT){
  // Down to the knees with it, up it goes, and there it stays.
  const dip=ease((at+1.5)/1.1)*(1-ease(at/.25)),up=ease((at+.08)/.42),shake=(1-up)*dip*.012*sin(t*38)
  const pump=up*(.5+.5*sin(at*2*PI*1.15-1.2))
  by.square(s,k)
  by.crouch(s,.17*dip+.05*pump*ease(at/.6),.02,.34*dip-.05*up)
  by.hands(s,q=>[q*mix(.215,.2,up),mix(mix(-.06,-.2,dip),.6-.05*pump,up)+shake,mix(.36,.19,up)+.1*sin(PI*up)],q=>[q,mix(-.8,-.15,up),mix(-.1,.25,up)],k)
  by.turn(s,1,-.07*up,.1*sin(at*1.7)*up,0)
  by.face(s,.16*sin(at*1.7)*up,mix(.12,-.24,up),0,k)
  s.feet=3
  return true
 }
 if(h===JUMP){
  // Everyone goes down with the captain, hands trembling, then jumps.
  const before=ease((at+1.6-(id%5)*.06)/.9)*(1-ease(at/.18)),go=ease((at+.02)/.3),w=at*7.4+(id%4)*.55,air=go*max(0,sin(w))*.23,low=go*max(0,-sin(w))
  by.crouch(s,.16*before+.08*low,0,.42*before+.12*low)
  const pair=id%3===0
  by.hands(s,q=>[q*mix(.27,pair?.42:.31,go),mix(mix(-.12,-.22,before),.55+.05*sin(w+q),go)+before*.03*sin(clock*31+q+id),mix(.33,.08,go)],q=>[q,mix(-.7,-.1,go),.1],k)
  by.face(s,.25*sin(id*3.1)*(1-before),mix(.02,-.16,go),.06*sin(w),k)
  if(air>.01){s.root[1]+=air;by.solve(s);for(const i of [9,15])by.turn(s,i,3.2*air,0,0);s.feet=0}
  return go>.5&&id%2===1
 }
 const cheer=max(0,sin(clock*5.2+id*1.3))
 if(h===STAND){
  // Fists up at the outside, an arm behind the neighbours inside.
  const q=id%2?1:-1
  by.hands(s,e=>e===q?[e*.3,.5+.07*cheer,.1]:[e*.5,.19,-.02],e=>[e,-.4,-.1],k)
  by.crouch(s,.015*cheer,0,0);by.face(s,.04*sin(id),-.03,.05*sin(clock*2+id),k)
  s.feet=3
  return true
 }
 if(h===CROUCH){
  // Down on one knee, a hand on it, the other arm up or on the grass side.
  const q=id%2?1:-1
  by.solve(s)
  s.root[1]-=.43*k;s.root[2]-=.05*k;by.turn(s,1,.1*k,0,0)
  by.solve(s)
  const knee=[14,8][q>0?1:0],other=knee===8?14:8,side=i=>i===8?-1:1
  by.limb(s,knee,by.at(side(knee)*.12,.11,-.36),[0,0,1],by.way(side(knee)*.12,-.55,.8))
  by.limb(s,other,by.at(side(other)*.13,.075,.27),[0,0,1],by.way(side(other)*.2,.5,1))
  by.turn(s,knee+2,.9,0,0)
  by.hands(s,e=>e===side(other)?[e*.15,-.24,.33]:[e*.3,.42+.08*cheer,.14],e=>[e,-.5,-.1],k)
  by.face(s,.05*sin(id*2),-.06,.05*sin(clock*2+id),k)
  s.feet=0
  return true
 }
 // The cup in front of the chest, shown to the camera.
 by.square(s,k);by.crouch(s,.02+.015*cheer,0,-.03)
 by.hands(s,q=>[q*.215,-.24+.03*cheer,.33],q=>[q,-.7,-.1],k)
 by.face(s,0,-.03,.05*sin(clock*2),k)
 s.feet=3
 return true
}
