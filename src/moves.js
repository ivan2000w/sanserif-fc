// Every pass and shot, chosen by the button and one modifier.
// 1 is R1 / RB / R, 2 is L1 / LB / E, 3 is both. On a phone, sliding the
// thumb off a button picks the same variations.
import {beyond} from './offside.js'
import {shotSpeed} from './power.js'
import {spin,aim,push} from './flight.js'
const {abs,hypot,sign,random,min,max}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const table={
 Space:[{label:'Passe'},{label:'Passe tendue',style:'driven'},{label:'Une-deux',style:'onetwo'}],
 KeyC:[{label:'Profondeur',through:true},{label:'Profondeur tendue',through:true,style:'driven'},{label:'Profondeur lobée',through:2,style:'lofted'}],
 KeyV:[{label:'Lob',through:2,cross:'Centre'},{label:'Lob tendu',through:2,style:'driven',cross:'Centre tendu'},{label:'Passe tendue',style:'driven',cross:'Centre au sol'}],
 KeyX:[{label:'Frappe',style:''},{label:'Frappe enroulée',style:'finesse'},{label:'Ballon piqué',style:'chip'},{label:'Frappe rasante',style:'low'}]
}
export const validMod=n=>Number.isInteger(n)&&n>=0&&n<4
export function variant(key,mod=0){
 const row=table[key]
 return {through:false,style:'',...(row[mod]||row[mod===3?1:0])}
}
// Wide and high up the pitch, a lob becomes a cross into the box.
export const wide=(m,p)=>m.dir(p.side)*p.x>22&&abs(p.z)>11&&m.corner?.p!==p
export function moveLabel(m,p,key,mod){
 if(!p.slot&&key==='KeyX')return 'Relance'
 const v=variant(key,mod)
 return v.cross&&wide(m,p)?v.cross:v.label
}
export function crossTarget(m,p,[ux,uz],ground){
 const dir=m.dir(p.side),foes=m.teams[1-p.side]
 if(!wide(m,p)||dir*ux<-.5)return
 let best=-Infinity,out
 for(const q of m.teams[p.side]){
  const dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz)
  if(q===p||q.off||!q.slot||!m.corner&&beyond(m,q)||dir*q.x<30||abs(q.z)>15||d<6)continue
  let score=1.4*min(6,...foes.map(f=>hypot(f.x-q.x,f.z-q.z)))+.12*dir*q.x-.2*abs(q.z)
  if(ux||uz)score+=6*(dx*ux+dz*uz)/d
  if(ground)for(const f of foes){
   const k=((f.x-p.x)*dx+(f.z-p.z)*dz)/(d*d)
   if(k>.03&&k<1&&hypot(p.x+k*dx-f.x,p.z+k*dz-f.z)<1.5)score-=4
  }
  if(score>best){best=score;out=q}
 }
 return out
}
// Where a shot is meant to cross the line, how fast, and how it bends.
// The error grows with distance and with power, so a long-range rocket is
// a gamble while a measured shot in the box is not.
export function strike(b,x,side,aim,q,style,over=0){
 const far=abs(x-b.x),lean=abs(aim)
 const finesse=style==='finesse',chip=style==='chip',low=style==='low'
 const corner=finesse?3:low?2.8:2.88
 let z=lean>.15?sign(aim)*(.7+(corner-.7)*min(1,(lean-.15)/.5)):side*(1+random()*1.85)
 let spread=max(.45,(far-13)*.2)*(1+.7*max(0,q-.6))
 // Going for a corner is a risk. A finesse shot is the accurate way to do it.
 if(lean>.15)spread=max(spread,.9+.095*far)+.9*max(0,q-.6)
 if(finesse)spread=max(1.1,.15*far)+1.4*max(0,q-.65)
 if(low)spread*=1.2
 if(chip)spread=max(.5,(far-10)*.2)+(over?2.6:0)
 z+=(random()-.5)*spread
 let speed=chip?10.5+6*q:shotSpeed(q)*(finesse?.86:low?.96:1)
 let height=chip?2.12:low?.12:finesse?.75+1.05*q:.42+1.35*q
 // Over a goalkeeper who has come out: as slow and high as that takes.
 if(chip&&over){height=1.5;speed=clamp(hypot(x-b.x,z-b.z)/Math.sqrt((2.5-1.3*over)/(4.905*over*(1-over))),7.5,speed)}
 const flight=hypot(x-b.x,z-b.z)/speed
 if(chip&&over)height+=(Math.random()-.5)*(1.5+.05*far)
 height+=(random()-.5)*2*(chip?.34+.027*far:low?.1:.16+far*(finesse?.014:.008+.026*q*q))
 // It starts outside the target and bends back in.
 const curl=finesse?-sign(z)*min(9,1.5*8/(flight*flight*4)):0
 return {z,speed,curl,flight,height:max(.15,height),low,back:chip?8:finesse?0:q>.75?-10:6}
}
// Off the foot, with the spin that goes with it.
export function launch(b,x,{z,flight,height,curl,back,low}){
 if(low)return push(b,{x,z},flight,.9)
 flight=max(.05,flight)
 const vx=(x-b.x)/flight
 // From beside the goal it hardly travels towards it: no more spin for that.
 spin(b,vx,(z-b.z)/flight,back,-curl/(.0058*(vx<0?-1:1)*max(5,Math.abs(vx))))
 aim(b,{x,z,y:height},flight)
}
