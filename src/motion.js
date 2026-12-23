import {trick,brace} from './skills.js'
const {cos,sin,PI,hypot,acos,atan2}=Math
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x))
const lerp=(a,b,k)=>a+(b-a)*k
export function cadence(speed){
 // Radians per second. Longer strides at speed, fewer steps at walking pace.
 return Math.min(speed*4.9,5.6+speed*.93)
}
export function pose(p,previous,dt,clock,ball,hasBall,identity=p){
 const speed=hypot(p.vx,p.vz),run=clamp(speed/6.6),sprint=clamp((speed-5)/4)
 const a=p.phase,turn=previous.angle===undefined?0:atan2(sin(p.ang-previous.angle),cos(p.ang-previous.angle))
 const snap=previous.player!==identity||dt>.25||dt===0
 const bank=snap?0:lerp(previous.bank,clamp(turn/Math.max(dt,.01)*-.052,-.27,.27)*run,1-Math.exp(-10*dt))
 previous.angle=p.ang;previous.bank=bank;previous.player=identity
 const push=snap?0:lerp(previous.push,clamp((speed-previous.speed)/Math.max(dt,.01)/24,-1,1),1-Math.exp(-dt*12))
 previous.push=push;previous.speed=speed
 const gait=clamp(speed/1.4),breath=sin(3.35*clock+p.id*2.65)
 const slide=clamp(Math.min((p.slide||0)*6,(.61-(p.slide||0))*9)),dive=p.dive||0
 const kick=clamp(p.kick||0),impact=sin(kick*2.34),windup=clamp(p.windup||0)*(1-run*.84)
 const ready=+(!p.preview&&!p.slot)*(1-Math.abs(dive))
 // Compress through mid-stance, lift during the flight between contacts.
 const hip=.911-gait*(.012+.064*run+(.014+.025*run)*cos(2*a))-.005*breath*(1-gait)
  -.625*slide-.48*Math.abs(dive)-ready*.07-.042*Math.abs(bank)-.025*Math.abs(push)
 const lean=.05+.161*run+.062*sprint+.135*push-.18*impact+.1*windup-.85*slide+ready*.19+breath*.014
 const shift=.027*cos(a)*gait*(1-slide)
 const twist=-(.064+.073*run)*gait*sin(a+.14)-impact*.39+windup*.35
 const toBall=atan2(ball.x-p.x,ball.z-p.z)-p.ang
 const gaze=p.preview?0:clamp(atan2(sin(toBall),cos(toBall)),-.58,.58)*(hasBall?.13:.58)*(1-run*.5)+.11*sin(clock*1.4+p.id)*(1-gait)
 const m={shift,windup,speed,a,run,sprint,gait,hip,lean,twist,bank,gaze,slide,dive,impact,ready,breath,kick,hasBall}
 if(p.skill)trick(m,p.skill)
 else if(p.shield)brace(m)
 return m
}
// Drive the ankle first. Solve the hip and knee as a two-link chain so the
// supporting boot stays on the ground while the other heel recovers.
export function stride(m,side){
 const {hip,speed,gait,sprint,run,a,impact,slide,hasBall}=m
 const cycle=speed?2*PI*speed/cadence(speed):0
 // Limit the stance length to the leg's reach. As cadence rises the
 // supporting foot spends less time on the turf, at -speed relative to hip.
 const contact=Math.min(.49-.16*run,.75/(cycle||1))
 const t=((a/(2*PI)+contact*.5+(side>0?0:.5))%1+1)%1
 const span=cycle*contact
 let forward,up,roll
 if(t<contact){
  const u=t/contact
  forward=span*(.5-u)
  roll=-.13*clamp(1-u*4)+(.22+.18*run)*clamp((u-.73)/.27)**2
  up=0
 }else{
  const u=(t-contact)/(1-contact),arc=sin(PI*u)
  // Heel leads recovery. Fold the knee, drive it through, then extend
  // the lower leg and draw the foot backwards just before contact.
  forward=-.5*span*cos(PI*u)-(.064+.112*run)*sin(2*PI*u)
  up=arc**1.45*(.104+.144*run+.048*sprint+.155*run*cos(u*PI))
  roll=lerp(.22+.18*run,-.13,u)+arc*(.18+.53*run+.55*run*cos(PI*u))
 }
 const foot=side>0?impact:0
 const toe=hasBall?Math.max(0,cos((t-.98)*2*PI))**8*run:0
 let x=lerp(side*.039,forward,gait)+.075*toe
 let y=.071+gait*(up+Math.max(.184*sin(roll),-.07*sin(roll)))+.027*toe
 if(m.jump){
  const tuck=m.jump*(side>0?.65:.24)
  y+=tuck;x+=(side>0?.44:-.45)*m.jump
 }
 if(side>0){x-=m.windup*.29;y+=m.windup*.23;roll+=m.windup*.8}
 if(m.feet){const q=m.feet(side);x+=q.x;y+=q.y}
 x=lerp(x,.735,foot);y=lerp(y,.19+.35*(1-m.kick),foot)
 x=lerp(x,side>0?.822:.27,slide);y=lerp(y,.11,slide)
 let h=hip-y,len=clamp(hypot(x,h),.111,.8599)
 const bend=acos(len/.86),angle=atan2(-x,h)
 return {upper:angle-bend,lower:angle+bend,boot:lerp(roll*gait,-.36,foot)-.25*slide,wave:-sin(a+.25)*side*gait}
}
