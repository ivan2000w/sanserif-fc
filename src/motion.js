const {cos,sin,PI,hypot,acos,atan2}=Math
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x))
const lerp=(a,b,k)=>a+(b-a)*k
export function cadence(speed){
 // Radians per second. Longer strides at speed, fewer steps at walking pace.
 return Math.min(speed*4.9,5.6+speed*.93)
}
export function pose(p,previous,dt,clock,ball,hasBall){
 const speed=hypot(p.vx,p.vz),run=clamp(speed/6.6),sprint=clamp((speed-5)/4)
 const a=p.phase,turn=previous.angle===undefined?0:atan2(sin(p.ang-previous.angle),cos(p.ang-previous.angle))
 const snap=previous.player!==p||dt>.25||dt===0
 const bank=snap?0:lerp(previous.bank,clamp(turn/Math.max(dt,.01)*-.052,-.27,.27)*run,1-Math.exp(-10*dt))
 previous.angle=p.ang;previous.bank=bank;previous.player=p
 const gait=clamp(speed/1.4),breath=sin(3.35*clock+p.id*2.65)
 const slide=clamp(Math.min((p.slide||0)*6,(.61-(p.slide||0))*9)),dive=p.dive||0
 const kick=clamp(p.kick),impact=sin(kick*2.34),windup=clamp(p.windup||0)*(1-run*.84)
 const ready=+(!p.preview&&!p.slot)*(1-Math.abs(dive))
 const hip=.913+(.013+run*.032)*gait*(-cos(2*a))-.043*run-.009*breath*(1-gait)-.625*slide-.48*Math.abs(dive)-ready*.07
 const lean=.058+.17*run+.081*sprint-.18*impact+.1*windup-.85*slide+ready*.19+breath*.014
 const twist=.19*run*sin(a+.32)-impact*.33+windup*.35
 const toBall=atan2(ball.x-p.x,ball.z-p.z)-p.ang
 const gaze=clamp(atan2(sin(toBall),cos(toBall)),-.58,.58)*(hasBall?.13:.58)*(1-run*.5)+.11*sin(clock*1.4+p.id)*(1-gait)
 return {windup,speed,a,run,sprint,gait,hip,lean,twist,bank,gaze,slide,dive,impact,ready,breath,kick,hasBall}
}
// Drive the ankle first. Solve the hip and knee as a two-link chain so the
// supporting boot stays on the ground while the other heel recovers.
export function stride(m,side){
 const {hip,speed,gait,sprint,run,a,impact,slide,hasBall}=m
 let t=((a/(2*PI)+(side>0?.14:.64))%1+1)%1
 const cycle=speed?2*PI*speed/cadence(speed):0
 const contact=.48-.19*run-.055*sprint,span=cycle*contact
 let forward,up,roll
 if(t<contact){
  const u=t/contact
  forward=span*(.45-u);up=0;roll=.27*clamp((u-.74)*4)*run
 }else{
  const u=(t-contact)/(1-contact),arc=sin(PI*u)
  forward=span*(-.55+.5*(1-cos(PI*u)))-.16*run*sin(2*PI*u)
  up=arc*(.095+.215*run+.17*sprint+.18*run*cos(u*PI))
  roll=arc*(.23+run*.68+.6*run*cos(PI*u))
 }
 const foot=side>0?impact:0
 const toe=hasBall?Math.max(0,cos((t-.98)*2*PI))**8*run:0
 let x=lerp(side*.066,forward,gait)+.075*toe
 let y=.071+up*gait+.1*Math.max(0,sin(roll))+.027*toe
 if(m.jump){
  const tuck=m.jump*(side>0?.65:.24)
  y+=tuck;x+=(side>0?.44:-.45)*m.jump
 }
 if(side>0){x-=m.windup*.29;y+=m.windup*.23;roll+=m.windup*.8}
 x=lerp(x,.735,foot);y=lerp(y,.19+.35*(1-m.kick),foot)
 x=lerp(x,side>0?.822:.27,slide);y=lerp(y,.11,slide)
 let h=hip-y,len=clamp(hypot(x,h),.111,.8599)
 const bend=acos(len/.86),angle=atan2(-x,h)
 return {upper:angle-bend,lower:angle+bend,boot:lerp(roll*gait,-.36,foot)-.25*slide,wave:cos((t+.015)*2*PI)*gait}
}
