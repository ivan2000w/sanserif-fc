import {heart as HEART} from './fist.js'
import {FLIP,ROBOT,BOWLING,FISHING,TRAIN,ROWING,CRADLE,SELFIE,LENS,SHIRT,FRIEND,BENCH,CLAP,claps,hugged,flight,letGo,feet,release,rolling,pins,hooked,landed} from './parties.js'

// The poses of the bigger goal celebrations. `by` lends the limbs of acting.js:
// hands() puts wrists at points seen from the chest (or from the hips), crouch()
// lowers the body over its feet, face() turns the head, limb() puts an ankle somewhere, spin() turns the
// whole body around its hips. role 0 is the scorer, 1 to 4 are the team-mates.
const {sin,cos,PI,min,max,abs,floor,hypot,exp}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const mix=(a,b,k)=>a+(b-a)*k
// Between a list of values, one for each beat, with a quick move and a hold.
const beats=(list,u,quick)=>{const n=floor(u),k=ease((u-n)/quick),a=list[(n-1+list.length)%list.length],b=list[n%list.length];return Array.isArray(a)?a.map((v,i)=>mix(v,b[i],k)):mix(a,b,k)}

const up=(by,s,k,clock,q=[-1,1])=>{
 by.hands(s,e=>[e*(.32+.05*sin(clock*9)),.58+.05*sin(clock*9+e),.08],e=>[e,-.1,.25],k,2,q)
 by.turn(s,4,-.14*k,0,0)
}
function flip(by,s,t){
 // Two backflips, each with a dip, a tuck and a landing.
 const u=t%2.3,dip=ease(u/.3)*(u<.7?1:0),air=clamp((u-.36)/.74),fly=u>.36&&u<1.1
 const land=ease((u-1.08)/.08)*(1-ease((u-1.2)/.4)),proud=ease((u-1.3)/.25)*(1-ease((u-2.1)/.2))
 if(fly){
  // Out of the crouch with the arms thrown up, then rolled into a ball.
  const tuck=ease((air-.06)/.26)*(1-ease((air-.68)/.28)),low=1-ease(air/.2)
  s.root[1]=.93-.27*low+.54*4*air*(1-air);s.root[2]-=.25*air+.05*low
  by.solve(s)
  for(const q of [-1,1])by.limb(s,q<0?8:14,by.at(q*mix(.1,.13,tuck),s.root[1]-mix(.84-.27*low,.36,tuck),s.root[2]+mix(0,.17,tuck)),[0,0,1])
  by.turn(s,0,.26*low,0,0);by.turn(s,1,.4*tuck+.3*low,0,0);by.turn(s,2,.3*tuck+.19*low,0,0);by.turn(s,4,.3*tuck,0,0)
  by.hands(s,q=>[q*mix(.3,.21,tuck),mix(mix(.5,-.25,low),-.22,tuck),mix(mix(.1,-.3,low),.42,tuck)],q=>[q,-.4,-.2],1)
  by.spin(s,[1,0,0],-2*PI*ease(air/.88))
  s.feet=0
 }else{
  s.root[2]-=.25*(u>1?1-ease((u-1.5)/.6):0)
  by.crouch(s,.27*dip+.24*land,-.05*dip,.75*dip+.5*land)
  by.hands(s,q=>[q*mix(.3,.62,proud),mix(mix(.2,-.25,dip),.3,proud),mix(mix(.3,-.3,dip),.02,proud)],q=>[q,-.4,-.4],max(dip,land*.7,proud,u<.36?ease(u/.1):0))
  by.turn(s,1,-.1*proud,0,0);by.turn(s,4,-.16*proud,0,0)
 }
}
// One elbow after the other, stiff neck, and nothing moves between the beats.
const right=[[.42,.05,.3],[.42,.42,.18],[.42,.42,.18],[.2,-.02,.42],[.42,-.38,.08],[.42,.05,.3],[.5,.2,.2],[.42,-.38,.08]]
const left=[[.42,-.38,.08],[.42,-.38,.08],[.42,.42,.18],[.42,.05,.3],[.42,.05,.3],[.42,.42,.18],[.5,.2,.2],[.2,-.02,.42]]
const yaw=[0,.5,0,-.5,-.5,0,.5,0],nod=[0,.5,-.5,-.6,.1,.6,0,0],dropped=[0,0,.09,0,.05,0,.1,0]
function robot(by,s,t,k){
 const u=t/.4,quick=.3,y=beats(yaw,u,quick)*k,h=beats(nod,u+.35,quick)*k,d=beats(dropped,u,quick)*k
 // The little shock of every stop.
 const shake=.02*sin(((u%1)-quick)*40)*Math.exp(-max(0,(u%1)-quick)*9)*(u%1>quick?1:0)
 by.crouch(s,.03*k+d,0,.02+shake)
 by.turn(s,1,0,y*.6,0);by.turn(s,2,0,y*.4,shake);by.turn(s,4,shake,h,0)
 const a=beats(right,u,quick),b=beats(left,u,quick)
 by.hands(s,q=>{const p=q<0?a:b;return [q*p[0],p[1]+shake,p[2]]},q=>[q,-.35,-.5],k)
 s.feet=3
}
function bowler(by,s,t,k,clock){
 const step=ease((t-.42)/.5),back=ease((t-.3)/.35)*(1-ease((t-.74)/.24)),out=ease((t-.8)/.22),strike=ease((t-2.05)/.25),low=step*(1-strike)
 by.solve(s)
 const R=by.ankle(-1),L=by.ankle(1)
 // Left foot forward, the right one slides away behind it.
 L[2]+=.42*step*(1-strike);L[1]+=.09*sin(PI*clamp((t-.42)/.4));R[2]-=.42*low;R[0]+=.16*low;R[1]+=.05*low
 s.root[1]-=.27*low;s.root[2]+=.08*low
 by.turn(s,0,.32*low,0,0);by.turn(s,1,.3*low,-.2*back,0);by.turn(s,2,.12*low,-.25*back+.2*out*low,0);by.turn(s,4,-.55*low,0,0)
 by.solve(s)
 by.limb(s,8,by.at(...R),[0,0,1]);by.limb(s,14,by.at(...L),[0,0,1]);by.turn(s,10,.5*low,0,0)
 if(strike<1){
  const free=ease((t-.3)/.3)
  by.hands(s,q=>q<0
   ?[mix(mix(-.08,-.3,max(back,out)),-.12,out),mix(mix(-.02,-.42,back),mix(-.42,.12,out),out),mix(mix(.3,-.38,back),.44,out)]
   :[mix(.12,.58,free),mix(-.04,.06,free),mix(.28,-.05,free)],q=>q<0?[-.3,-.6,-.8]:[1,-.3,-.3],k*(1-strike))
 }
 if(strike>0){
  const pump=.5+.5*sin(clock*11)
  by.hands(s,q=>[q*.29,.18+.24*pump,.24],q=>[q*.5,-1,-.5],strike)
  by.turn(s,1,-.1*strike,0,0);by.turn(s,4,-.12*strike,0,0)
 }
 s.feet=t<.42||t>.95?3:1
 return strike>.2
}
// Falls over like a plank, `way` from straight ahead, and bounces once.
function plank(by,s,u,way){
 const f=u<.55?(u/.55)**2.2:1-.07*sin(PI*clamp((u-.55)/.26))*(u<.81?1:0),a=f*1.5
 const n=sin(way),z=cos(way),r=s.root[1]
 by.spin(s,[z,0,-n],a)
 s.root[1]=max(.13,r*cos(a)+.07*sin(a));s.root[0]+=r*sin(a)*n;s.root[2]+=r*sin(a)*z
 s.feet=0
}
function pin(by,s,t,k,role){
 const [x,z]=pins[role-1]
 // Hit when the ball gets there; the ones behind are knocked over by the first.
 let hit=release;while((rolling(hit)??0)<z-.35-.3*abs(x)&&hit<4)hit+=.02
 const u=t-hit,wobble=u<0?.02*sin(t*3+role)*k:0
 by.solve(s)
 for(const q of [-1,1])by.limb(s,q<0?8:14,by.at(q*mix(.1,.065,k),.075,mix(0,-.02,k)),[0,0,1])
 const flail=clamp(u/.15)*(1-ease((u-.7)/.4))
 by.hands(s,q=>[q*mix(.23,.6,flail),mix(-.42,.3,flail),mix(.03,.1,flail)],q=>[q,0,-.6],k)
 by.turn(s,0,0,0,wobble)
 if(u>0)plank(by,s,u,[PI,PI-.9,PI+.9,PI+.25][role-1])
 else if(u>-.6)by.turn(s,4,.35*ease((u+.6)/.3),0,0)
}
function angler(by,s,t,k,clock){
 // Swing the rod back, cast it, wait for the bite, then lean back and reel in.
 const back=ease(t/.28)*(1-ease((t-.38)/.17)),cast=ease((t-.38)/.17),bite=ease((t-hooked)/.2),done=ease((t-landed-.05)/.25)
 const pull=bite*(1-done)*(.5+.5*cos((t-hooked)/(landed-hooked)*8*PI)),crank=clock*13
 by.crouch(s,(.05+.12*bite*(1-done))*k,-.1*pull,mix(-.12*back+.2*cast*(1-bite),-.18-.22*pull,bite)*(1-done))
 const rod=q=>q<0
  ?[-.07,mix(.02,.5,back)+.16*pull,mix(.36,-.05,back)-.06*pull]
  :bite>.5&&done<.5?[.13+.03*cos(crank),-.02+.16*pull+.08*sin(crank),.34+.06*cos(crank)]:[.09,mix(-.08,.42,back)+.16*pull,mix(.27,.02,back)]
 by.hands(s,rod,q=>[q,-.6,-.3],k*(1-done))
 by.turn(s,4,.12*bite*(1-done),0,0)
 if(done)up(by,s,done,clock)
 return done<.5
}
function fish(by,s,t,k){
 // Dives onto the grass, then flaps along on the belly.
 const down=ease(t/.45),w=t*11,flap=down*(t>landed+.9?.45:1)
 by.hands(s,q=>[q*.2,-.42,-.04],q=>[q,0,-1],k)
 const r=s.root[1]
 by.turn(s,1,-.3*down-.28*flap*sin(w),.12*flap*sin(w*.5),0);by.turn(s,2,-.2*down-.2*flap*sin(w-.5),0,0);by.turn(s,4,-.5*down,0,0)
 for(const i of [8,14])by.turn(s,i,.32*flap*sin(w+.9)+.08*down,0,0)
 for(const i of [9,15])by.turn(s,i,flap*(.35+.35*sin(w+1.6)),0,0)
 by.spin(s,[1,0,0],1.5*down)
 s.root[1]=mix(r,.17+.11*flap*max(0,sin(w)),down)+.35*sin(PI*clamp(t/.45));s.root[2]+=.25*down
 s.feet=0
}
function onlooker(by,s,t,k,role,clock){
 const done=ease((t-landed-.05-.08*role)/.25)
 // One points at the catch, one can't believe it, one shouts it in.
 if(role===2)by.hands(s,q=>[q*.12,.12,.52],q=>[q,-.6,-.2],k*(1-done),2,[1])
 else if(role===3)by.hands(s,q=>[q*.11,.46,.06],q=>[q,.25,.3],k*(1-done))
 else by.hands(s,q=>[q*.1,.27,.22],q=>[q,-.6,.1],k*(1-done))
 by.crouch(s,.05*k*(1-done),0,.18*k*(1-done))
 if(done)up(by,s,done,clock+role)
}
function train(by,s,t,k,role,clock){
 const w=sin(clock*7.6)
 by.turn(s,0,0,0,.07*w*k);by.turn(s,1,.1*k,0,-.13*w*k);by.turn(s,2,0,.12*w*k,.05*w*k);by.turn(s,4,0,0,.1*w*k)
 if(role)by.hands(s,q=>[q*.17,.16,.5],q=>[q,-.6,-.1],k)
 else{
  // The engine: the arms work like the rods between the wheels.
  by.hands(s,q=>[q*.26,-.1+.1*sin(clock*7.6+(q>0?PI:0)),.22+.16*cos(clock*7.6+(q>0?PI:0))],q=>[q*.4,-.4,-1],k)
 }
}
function rower(by,s,t,k){
 // Everyone sits down and pulls together.
 const sit=ease(t/.5),w=(t-.5)*2*PI/1.05,go=ease((t-.5)/.3),reach=go*(.5+.5*cos(w)),drop=.79*sit
 by.solve(s)
 s.root[1]-=drop
 by.turn(s,0,-.12*sit,0,0);by.turn(s,1,mix(0,mix(-.3,.42,reach),sit),0,0);by.turn(s,2,.16*reach,0,0);by.turn(s,4,-.12*sit,0,0)
 by.solve(s)
 for(const q of [-1,1])by.limb(s,q<0?8:14,by.at(q*mix(.1,.3,sit),mix(.075,.1,sit)+.06*sin(PI*sit),mix(0,.7-.1*reach,sit)),[q*.45,1,.25])
 if(sit>.5)for(const i of [10,16])by.turn(s,i,-.5*ease(sit*2-1),0,0)
 by.hands(s,q=>[q*.17,mix(-.08,.06,reach),mix(.2,.52,reach)],q=>[q,-.25,-.6],k)
 s.feet=0
 return true
}
function cradle(by,s,t,k,role){
 // A baby in the arms, rocked from side to side, all in time.
 const w=sin(t*2*PI/1.25),l=.5+.5*cos(t*4*PI/1.25)
 by.crouch(s,(.03+.03*l)*k,0,.06*k,.075*w*k)
 by.turn(s,2,0,.22*w*k,-.05*w*k);by.turn(s,4,.28*k,.12*k+.1*w*k,.1*w*k)
 by.hands(s,q=>[q<0?.13+.13*w:-.15+.13*w,q<0?-.1:-.04,.27+.03*q],q=>[q,-.75,.1],k)
 s.feet=3
}
function selfie(by,s,t,k,role){
 const change=ease((t-1.5)/.2),again=ease((t-2.7)/.2)
 if(!role){
  // The phone in the right hand, the other one gives a sign.
  by.hands(s,q=>q<0?[-.4,.27,.42]:[mix(.34,.26,change),mix(-.02,.1,change),.32],q=>q<0?[-.8,-1,.1]:[.7,-1,-.2],k)
  by.crouch(s,.03*k,0,-.04*k)
  by.turn(s,1,0,0,.05*k);by.face(s,-.12*(1-change),-.03,.1*sin(t*2.4),k)
  return false
 }
 const inside=role%2?1:-1,outer=role>2
 // Everyone leans into the picture, one hand on a shoulder, one up.
 by.crouch(s,(outer?.02:.05)*k,0,(.12+.05*sin(t*3+role))*k)
 by.turn(s,1,0,0,-inside*.13*k)
 const hop=outer?max(0,sin(t*7.5+role))*.09*k:0
 s.root[1]+=hop
 by.hands(s,q=>q===inside?[q*.42,.2,-.02]
  // Thumbs up in front, arms in the air behind.
  :outer?[q*.42,mix(.5,.6,again)+.05*sin(t*9+role),.05]:[q*mix(.2,.27,change),mix(-.06,.05,change),.36],q=>[q,-.55,-.15],k)
 by.face(s,inside*.12,-.02,-inside*(.13+.07*sin(t*3.1+role)),k)
 s.feet=hop>.01?0:3
 return true
}
// Up and down with the arms in the air.
function bounce(by,s,k,clock,role,height=.2){
 const w=clock*7.2+role*1.9,h=max(0,sin(w))*height*k
 up(by,s,k,clock+role*.7);by.crouch(s,.07*k*max(0,-sin(w)),0,.12*k*max(0,-sin(w)))
 if(h>.012){s.root[1]+=h;by.solve(s);for(const i of [9,15])by.turn(s,i,.8*h/height*k,0,0);s.feet=0}
}
function lens(by,s,t,k,role,clock){
 if(role){bounce(by,s,k,clock,role);by.face(s,0,.02,.06*sin(t*5+role),k);return true}
 // Grab the camera and shout into it, point through the glass, a heart, and up.
 const grab=k*(1-ease((t-1.35)/.22)),point=ease((t-1.4)/.2)*(1-ease((t-2.5)/.2)),heart=ease((t-2.55)/.22)*(1-ease((t-3.75)/.2)),end=ease((t-3.8)/.2)
 const shout=grab*sin(t*21)*.02,jab=max(0,sin((t-1.45)*9))*.09*point
 by.square(s,k)
 by.crouch(s,.03*grab,.1*grab,(.2+shout*2)*grab+.08*point+.04*heart)
 by.hands(s,q=>q<0||grab>.5||heart>.02||end>.02
  ?[q*(.3*grab+.12*point+(HEART.middle-.05)*heart+.34*end),.2*grab+(.2+jab*.3)*point+.2*heart+.58*end,.47*grab+(.38+jab)*point+.33*heart+.1*end]
  :[.22,-.3,.12],q=>[q,-.75-.35*heart,-.15],max(grab,point,heart,end))
 by.face(s,.1*sin(t*2.7)*(1-point),-.04+shout*2-.06*end,.12*sin(t*3.3)*(heart+.5*grab),k)
 by.upright(s,HEART.lean,heart)
 s.feet=3
 return heart>.35?'heart':end>.5||point>.5
}
// The shirt itself is drawn in eleven.js, where the hands are.
export const holding=t=>ease((t+.12)/.4)
function shirt(by,s,t,role,clock){
 if(role){
  const k=ease(t/.3)
  if(k<=0)return false
  if(role%2){const o=.05+.13*abs(sin(clock*9+role));by.hands(s,q=>[q*o,.12,.36],q=>[q,-.6,-.1],k);by.turn(s,4,-.06*k,0,0);return false}
  bounce(by,s,k,clock,role,.14);return true
 }
 const both=holding(t),lift=ease((t-2)/.35)*(1-ease((t-3.5)/.3)),pump=.02*sin(t*7),sway=.09*sin(t*1.7)*both
 const w=clock*13
 by.square(s,both)
 by.hands(s,q=>q<0?[mix(-.24+.07*cos(w),-.25,both),mix(.6,mix(.25,.62,lift)+pump,both),mix(.02+.07*sin(w),mix(.43,.27,lift),both)]:[mix(.4,.25,both),mix(.1,mix(.25,.62,lift)+pump,both),mix(.2,mix(.43,.27,lift),both)],
  q=>[q,-.5+.5*lift,-.1],ease((t+1.9)/.25))
 by.turn(s,1,-.06*both-.08*lift,sway,0);by.turn(s,4,-.1*both-.1*lift,-sway*.5,0)
 if(both>.9){by.crouch(s,.02+.02*sin(t*7),0,0);s.feet=3}
 return true
}
// Off one foot, through the air with open arms, and on to the coach: legs round
// the waist, arms round the neck, head beside head. Then down again.
function aboard(by,s,t,clock){
 const free=ease((t-hugged)/.3)
 if(free<1){
  const u=clamp(t/flight+1),off=ease((t+flight+.1)/.16),down=ease((t-letGo)/(feet-letGo)),hold=1-down
  // How far the legs have closed, and the arms.
  const wrap=ease((t+.17)/.26)*(1-ease((t-letGo+.04)/.2)),close=ease((t+.09)/.2)*(1-free),reach=ease((t+flight+.12)/.24)*(1-free)
  const sag=.055*exp(-max(0,t)*7)*sin(min(1,max(0,t)*9)*PI),land=ease((t-feet+.05)/.08)*(1-ease((t-feet-.04)/.24))
  s.root[1]+=(.27*(1-(1-u)**2)-.03*ease(t/.3)-sag)*hold*off
  s.root[0]+=.075*close*hold
  const lean=.16*reach*(1-close)+.1*close*hold
  by.turn(s,0,lean,0,0);by.turn(s,1,.1*close*hold,0,0);by.turn(s,2,.12*close*hold,0,0)
  by.solve(s)
  const h=s.root[1]
  for(const q of [-1,1]){
   const i=q<0?8:14,foot=by.ankle(q)
   // The right foot pushes off, the left knee drives up.
   const air=q<0?[-.1,h-.72,-.34]:[.12,h-.5,.1],round=[q*-.03,h-.17+q*.045,.58],a=off*(1-wrap)*hold,w=wrap
   const X=foot[0]*(1-a-w)+s.root[0]*w+air[0]*a+round[0]*w,Y=foot[1]*(1-a-w)+air[1]*a+round[1]*w,Z=foot[2]*(1-a-w)+air[2]*a+round[2]*w
   if(a+w>.01)by.limb(s,i,by.at(X,Y,Z),[q*.8*w,0,1],w>.05?by.way(q*w*1.1,.1*w,1-.6*w):undefined)
  }
  by.hands(s,q=>[q*mix(.36,q<0?.02:.05,close),mix(.24,q<0?.03:-.06,close),mix(.36,.46,close)],q=>[q,-.35,-.1],reach)
  by.turn(s,3,.1*close*hold,0,-.12*close*hold);by.turn(s,4,.12*close*hold-.12*reach*(1-close),0,-.2*close*hold)
  if(off>.4&&down<.92)s.feet=0
  if(land>.01)by.crouch(s,.09*land,.02*land,.16*land)
 }
 if(free)bounce(by,s,free,clock,0,.22)
}
function bench(by,s,t,k,role,clock,caught){
 const free=ease((t-hugged)/.3)
 if(role){bounce(by,s,k,clock,role,.16);return free>.5}
 if(caught)return aboard(by,s,t,clock)||free>.5
 // Up and down with all of them.
 const leap=sin(PI*clamp((t+.05)/.42)),hug=k*(1-free)
 if(hug>.01){
  by.crouch(s,.03*hug,.07*hug,.12*hug+.03*sin(t*8)*hug)
  by.hands(s,q=>[q*.17,.24+.03*sin(t*8+q),.46],q=>[q,-.15,-.1],hug)
  by.turn(s,4,0,0,.22*hug)
  s.root[1]+=.16*max(0,leap)*(t<.4?1:0);if(leap>.1&&t<.4)s.feet=0
 }
 if(free)bounce(by,s,free,clock,0,.22)
 return free>.5
}
function clap(by,s,t,k){
 // Arms wide overhead, wait for it, and together.
 let apart=1,hit=0
 by.square(s,k)
 for(const c of claps){apart=min(apart,ease(abs(t-c)/(t<c?.13:.3)));hit=max(hit,ease(1-abs(t-c-.03)/.16))}
 by.crouch(s,.045*hit*k,0,.06*hit*k)
 by.hands(s,q=>[q*mix(.045,.46,apart),mix(.6,.52,apart),mix(.14,.03,apart)],q=>[q,mix(-.1,-.3,apart),-.05],k)
 by.turn(s,1,-.05*k,0,0);by.turn(s,4,-.16*k,0,0)
 s.feet=3
}
// Returns whether the hands are closed.
export function stunt(by,s,{style,t,role=0,caught},clock){
 // The bowler has carried the ball from the net.
 if(t<0){
  if(style===BOWLING&&!role)by.hands(s,q=>q<0?[-.08,-.02,.3]:[.12,-.04,.28],q=>[q,-.6,-.2],ease((t+1.8)/.2))
  if((style===SHIRT||style===FRIEND)&&!role)return shirt(by,s,t,0,clock)
  if(caught&&t>-flight-.12)aboard(by,s,t,clock)
  return false
 }
 const k=ease(t/.3)
 switch(style){
 case FLIP:flip(by,s,t);return false
 case ROBOT:robot(by,s,t,k);return false
 case BOWLING:return role?(pin(by,s,t,k,role),false):bowler(by,s,t,1,clock)
 case FISHING:return role===1?(fish(by,s,t,k),false):role?(onlooker(by,s,t,k,role,clock),false):angler(by,s,t,k,clock)
 case TRAIN:train(by,s,t,k,role,t);return !role
 case ROWING:return rower(by,s,t,k)
 case CRADLE:cradle(by,s,t,k,role);return false
 case SELFIE:return selfie(by,s,t,k,role)
 case LENS:return lens(by,s,t,k,role,clock)
 case SHIRT:case FRIEND:return shirt(by,s,t,role,clock)
 case BENCH:return bench(by,s,t,k,role,clock,caught)
 case CLAP:clap(by,s,t,k);return false
 }
 return false
}
