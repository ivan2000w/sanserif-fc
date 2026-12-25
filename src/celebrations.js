// Keep existing save and multiplayer IDs. Retired IDs 2 and 4 stay unused.
export const styles=new Map([[0,'L’avion'],[1,'Le double poing'],[3,'La danse'],[5,'La glissade'],
 [6,'Le salto'],[7,'Le robot'],[8,'Le bowling'],[9,'La pêche'],[10,'La chenille'],[11,'La galère'],[12,'Le berceau'],[13,'Le selfie'],[15,'La caméra'],[16,'Le maillot'],[17,'Pour un copain'],[18,'Le banc'],[19,'Le clapping'],[14,'Surprise']])
// A different one for every goal. Everyone sees the same, because it follows
// from what the match already knows.
export const SURPRISE=14
export const real=[...styles.keys()].filter(k=>k!==SURPRISE)
export function styleFor(m,p){
 // Picked with a button right after the goal, see cheer.js.
 if(m.cheer?.p===p&&m.cheer.style!==null)return m.cheer.style
 const style=m.celebrations[p.id]
 return style===SURPRISE?real[(p.id*5+m.stats[0].goals*7+m.stats[1].goals*3+m.half)%real.length]:style
}
export const KNEE_SLIDE=5
// When the scorer drops to the grass, in seconds after the goal.
export const kneesAt=.5
export const soloLead=.65
export const goalDelay=6.45
export const closeTime=2.6
export const validStyle=id=>styles.has(id)
// All of them are spread over the squad.
export const defaultStyle=id=>real[(id*5+1)%real.length]
export const choices=Array.from({length:32},(_,id)=>defaultStyle(id))
try{
 const stored=JSON.parse(localStorage.getItem('sfc-goals')||'[]')
 choices.forEach((v,i)=>{if(validStyle(stored[i]))choices[i]=stored[i]})
}catch{}
export function choose(id,style){
 if(!validStyle(style))return
 choices[id]=style
 try{localStorage.setItem('sfc-goals',JSON.stringify(choices));return true}catch{return false}
}
const {sin,cos,PI}=Math
const limit=n=>Math.min(1,Math.max(0,n))
function ease(t){const q=limit(t);return q*q*(3-2*q)}
const bump=(t,a,b)=>sin(PI*limit((t-a)/(b-a)))**2

// Each gesture is a function of the goal clock, so slower devices and remote
// players can jump to the correct pose without replaying previous frames.
export function celebrate(m,style,t){
 const r=ease(t/.42),sway=sin(t*5),wave=sin(t*8),z=cos(t*8)
 Object.assign(m,{hip:.905,lean:0,bank:0,run:0,gait:0,ready:0,impact:0,kick:0,
   slide:0,dive:0,windup:0,twist:0,gaze:.13*sway,headTilt:0,jump:0,shift:0})
 let arm
 switch(validStyle(style)?style:1){
 case 0:
  m.bank=.27*sin(t*3.4)*r;m.lean=.12;m.twist=.1*sway;m.shift=-m.bank*.34
  m.gait=.78;m.speed=3.7;m.a=t*8.4;m.hip=.876-.029*cos(m.a*2)
  arm=s=>[1.58+.08*sin(t*4+s),.05,-.09,.07]
  break
 case 1:{
  const punch=bump(t,.14,.85)+bump(t,.87,1.65)+bump(t,1.72,2.48)
  m.hip-=.095*punch;m.lean=.23*punch-.04;m.bank=.065*sway;m.twist=.14*wave
  arm=s=>[.55+.3*(1-punch),-.69+1.16*punch,-1.63+.24*punch,.14]
  break
 }
 // The rest is drawn by acting.js.
 default:arm=s=>[.3,0,-.3,.1]
 case 3:
  m.hip=.852+.044*cos(16*t);m.shift=.11*wave;m.bank=.17*wave;m.twist=.45*z
  m.gaze=-.26*z;m.headTilt=.14*sin(t*16)
  arm=s=>[1.02+.71*s*wave,-.54+.55*s*z,-1.24+.27*z,.38]
  break
 }
 m.arm=s=>{
  const [spread,swing,bend,inward]=arm(s)
  return [s*(.22+(spread-.22)*r),.18+(swing-.18)*r,-.41+(bend+.41)*r,-s*inward*r]
 }
}
