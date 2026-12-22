export const styles=['L’avion','Le double poing','Le saut de la victoire','La danse','Les bras en V']
export const soloLead=.65
export const goalDelay=6.45
export const closeTime=2.6
export const validStyle=id=>Number.isInteger(id)&&id>=0&&id<styles.length
export const defaultStyle=id=>[4,0,1,2,3,0,4,3,1,0,2][id]??(id%styles.length)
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
 switch(style){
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
 case 2:{
  // Crouch, 0.62 seconds of ballistic flight, then compress on landing.
  const u=limit((t-.39)/.62)
  m.jump=4.905*.62*.62*u*(1-u)
  m.hip-=.182*bump(t,0,.39)+.155*bump(t,1.01,1.4)
  m.lean=.28*bump(t,0,.39)+.24*bump(t,1.01,1.44)-.095
  m.twist=.23*sin(4*t);m.bank=.094*cos(4*t)
  const lift=ease((t-.22)/.28)
  arm=s=>s===1?[.4+lift*(2.27+.1*sway),.45-.59*lift,-.23,.08]:[.29+.86*lift,.21,-1.21,.36]
  break
 }
 case 3:
  m.hip=.852+.044*cos(16*t);m.shift=.11*wave;m.bank=.17*wave;m.twist=.45*z
  m.gaze=-.26*z;m.headTilt=.14*sin(t*16)
  arm=s=>[1.02+.71*s*wave,-.54+.55*s*z,-1.24+.27*z,.38]
  break
 default:
  m.lean=-.08;m.headTilt=-.25*r;m.twist=.18*sway
  arm=s=>[2.53+.17*sin(4*t+s),-.15,-.22,.17]
 }
 m.arm=s=>{
  const [spread,swing,bend,inward]=arm(s)
  return [s*(.22+(spread-.22)*r),.18+(swing-.18)*r,-.41+(bend+.41)*r,-s*inward*r]
 }
}
