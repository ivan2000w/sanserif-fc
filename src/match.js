import {endFlight} from './first-touch.js'
import {contact as sweep,deflect as reflect} from './impact.js'
import {directReturn,leave,bypass} from './combinations.js'
import {groundPace,meetingPoint,thread} from './lane.js'
import {face,shuffle,soar} from './guard.js'
import {comeOut,reacts,stretch,smother,between} from './keeper.js'
import {decide} from './decide.js'
import {deflect,astray} from './deflect.js'
import {exemptRestart,judgePass,touched,flag,hold,beyond,spotted} from './offside.js'
import {crossing,setThrow,beginThrow,updateThrow,recoverThrow} from './throwin.js'
import {pointed,sendRun} from './orders.js'
import {clearCalls,organiseSupport,supportRun} from './support.js'
import {trackingRunner,resetPress,helped,mild,organise,defend,challenge} from './defence.js'
import {goalDelay,choices} from './celebrations.js'
import {gifts} from './gifts.js'
import {strength} from './power.js'
import {variant,strike,launch,crossTarget} from './moves.js'
import {startSkill,startFeint,endSkill,skillStep,skillBall,shieldStep,contain,protectedFrom} from './skills.js'
import {stepRate} from './motion.js'
import {setCorner,holdCorner,cornerTarget} from './corner.js'
import {rebound,parry,tip,firstTime,finish} from './rebound.js'
import {takeOn,age,sharp} from './touch.js'
import {fly,aim,push as roll,spin,drop,still} from './flight.js'
import {take,carry,trapReach} from './dribble.js'
import {shoulders,letGo} from './shoulder.js'
import {breathe,spent,rest} from './wind.js'
import {hands,atFeet,shoots,letDown,steerKeeper,buildUp,kickOff,takeKickOff,spent as barred} from './roam.js'
import {crowded,contest,duel,jumpFor,jumps,landing} from './aerial.js'
import {linger,missed,missDelay} from './pause.js'
import {cheer,runFree} from './cheer.js'
import {rivals} from './cup.js'
import {tales} from './tales.js'
import {trait,wild,pace,fallen,express,longClear} from './character.js'
import {formations,readTactic} from './formations.js'
import {judge,late,whistle,tumble,park,dismiss,setFree,holdFree,keepAway,takeFree,release,guess,foulDelay} from './fouls.js'
import {makeRoom,jostle} from './bodies.js'
import {timeUp,stoppage} from './clock.js'
import {begin,tick,doing,reaching,SHOT,PASS,TACKLE,SLIDE,HEADER,STUMBLE,TRIP,DIVE,ROLL,TRAP,PUNCH,contact} from './acts.js'
import {gait,meet,drive,facing,comeRound,unrushed,arrive,watching,station,centre,heading,queue,playQueued,blocked,reliefs,receive,ease,shotAim,shotPick,keeperSpot,tempo,wayward,coming,pokeLoose,firstTouch,chaser,recoverBall,looseBall,caught,giveRoom,canRelease,tooClose,reaction,beaten} from './feel.js'
const length=Math.hypot,range=(v,a,b)=>Math.max(a,Math.min(b,v)),D=(p,q)=>length(p.x-q.x,p.z-q.z)
function unit(x,z){let d=length(x,z)||1;return [x/d,z/d]}
function nearest(list,p,exc){let best=Infinity,out;for(let q of list)if(q!==exc&&q.slot&&!q.off&&D(p,q)<best){best=D(p,q);out=q}return out}
export class Match{
 constructor(squad,opts,fx){
 this.rival=opts.rival||rivals.rouges;this.marks=new Map();this.celebrations=choices;this.gifts=gifts;this.opts=opts;this.fx=fx;this.squad=squad
 this.p=[];this.b={wet:+(opts.weather===2),x:0,y:.2,z:0,vx:0,vz:0,vy:0};this.half=1;this.elapsed=0;this.fouls=[0,0];this.sentOff=[];this.extra=0;this.lost=0;this.stats=[0,1].map(()=>({goals:0,passes:0,tries:0,shots:0,steals:0,time:0}));this.log=[]
 for(let i=0;i<22;i++){let slot=i%11,side=+(i>10),q={slot,side,slide:0,dive:0,phase:i,ang:0,kick:0,tired:0,block:0}
 this.p.push(q)}
 const [blue,red]=[0,1].map(i=>readTactic(opts.tactics?.[i]))
 this.shapes=[];this.shape(0,blue.formation);this.shape(1,red.formation)
 // Any fairy-tale character can play in any position.
 this.cast=red.cast;red.cast.forEach((n,slot)=>Object.assign(this.p[11+slot],{cast:n,tale:tales[n],name:tales[n].name,no:tales[n].no,id:n+17}))
 this.lineup();this.teams=[this.p.slice(0,11),this.p.slice(11)];this.start(0)
 }
 lineup(){this.squad.slice(0,11).forEach((o,j)=>{const p=this.p[j];if(p.id!==o.id&&!p.off)p.card=0;Object.assign(p,{id:o.id,no:o.no,name:o.name})})}
 // The post says where a player belongs. It can change during a match.
 shape(side,key){
 this.shapes[side]=key
 formations[key].spots.forEach((post,slot)=>this.p[side*11+slot].post=post)
 }
 dir(side){return (side?-1:1)*(this.half===2?-1:1)}
 attackingSide(x){return Math.sign(x)===this.dir(0)?0:1}
 start(side){
 // On the easier levels the visitors let you settle at kick-off.
 this.opening=side?0:1.7*ease(this)
 this.support=null;this.corner=null;this.free=null;this.called=null;this.fallen=null;this.setup=null
 resetPress(this)
 this.throwIn=null;this.delay=0;this.manual=0;this.restart=null;this.time=0;this.last=null;this.travel=null
 // The clock may have started again: forget every moment noted on it.
 for(let p of this.p){for(const k of ['guard','settled','chase','cover','coverAt','challengeAt','turned','throwPhase','out','lean','up','volley','next','skill','skillAt','trickAt','boost','go','shield','contain','act','grip','stab','sent','returnRun'])delete p[k];p.fall=0;let {x,z}=p.post,dir=this.dir(p.side)
 Object.assign(p,{x:dir*(!p.slot?-50.5:p.slot===10&&p.side===side?-.7:Math.min(p.side===side?-3:-10,x-6)),z:dir*z,vx:0,vz:0,block:0,slide:0,dive:0,ang:dir*Math.PI/2,kick:0})
 if(p.side===side&&p.slot===formations[this.shapes[side]].second){p.x=-5*dir;p.z=(z<0?-3:3)*dir}
 // Leave the centre circle open in front of the kick-off.
 if(p.side!==side&&p.slot&&p.post.line===3&&Math.abs(z)<4&&p.slot!==10)p.z=-4*dir}
 this.owner=null;this.active=this.p[10];dismiss(this);const taker=this.teams[side];this.claim(taker[10].off?taker.findLast(q=>q.slot&&!q.off):taker[10]);if(this.owner.slot!==10)this.owner.x=-.7*this.dir(side);this.owner.z=.24*this.dir(side);this.follow();this.b.x=this.b.z=0;this.guard=.65;this.wait=!side;this.restartName=''
 // The ball has to be kicked before anybody moves.
 this.dead={p:this.owner,kind:'kickoff'}
 }
 // Per-player events for the man of the match. Substitutes keep their own.
 mark(p,key){
 const id=p.side*100+p.id,row=this.marks.get(id)||{side:p.side,id:p.id,name:p.name,goals:0,assists:0,shots:0,steals:0,saves:0,passes:0}
 row[key]++;this.marks.set(id,row)
 }
 claim(p){let q=this.owner
 if(this.free)release(this)
 this.corner=null;this.free=null;this.dead=null
 clearCalls(this)
 const previous=(q||this.travel?.p)
 endSkill(q);delete p.go;delete p.returnRun;p.held=0
 if(previous&&previous.side!==p.side)for(const r of this.teams[previous.side])if(r.returnRun){delete r.returnRun;delete r.go}
 const turnover=previous&&previous.side!==p.side
 // Hands on everything but what a team-mate plays to him on purpose.
 p.grip=hands(this,p,this.b)&&(previous?.side!==p.side||!q&&!['pass','throw'].includes(this.travel?.kind))
 endFlight(this,p)
 this.touched(p,q);touched(this,p)
 if(turnover)this.counterTime=2.65
 for(const player of this.p)delete player.challengeAt
 this.pressPlan=null
 if(this.travel&&this.travel.kind==='pass'&&this.travel.p.side===p.side&&this.travel.p!==p){
 this.stats[p.side].passes++;this.mark(this.travel.p,'passes');this.setup={from:this.travel.p,to:p}
 }else if(p!==this.setup?.to)this.setup=null
 if(q&&q.side!==p.side){this.stats[p.side].steals++;this.mark(p,'steals');q.block=q.down?1.2:.72;delete q.down;this.fx("tackle")}
 if(p.grip)p.ang=this.dir(p.side)*Math.PI/2;this.owner=p;this.last=p;this.time=0;this.touch=(this.touch||0)+1;this.travel=null;this.guard=(turnover ? .56 : .43)+(p.side?0:.2*ease(this));this.manual=0
 if(!p.side)this.active=p;else if(turnover||!this.active||this.active===q)this.active=nearest(this.teams[0],p)
 }
 // What the body does as the ball changes feet. Must run before `travel` goes.
 touched(p,q){
 // The ball rolls on until its new owner reaches it. It never jumps there.
 const b=this.b,gap=D(p,b)
 this.settle=(p.slot||!p.grip)&&(this.travel||q&&q!==p)&&gap<3?take(b,p):null
 this.roll=this.settle
 if(q&&q.side!==p.side){
  // Taken off the ball by a slide, some go over the leg.
  if(p.slide>0&&Math.random()<.5){begin(q,TRIP);q.down=true}else begin(q,STUMBLE)
 }else if(!q&&p.slot&&this.travel&&!p.act&&!p.volley&&this.b.y<.6&&length(p.vx,p.vz)<5&&length(this.b.vx,this.b.vz)>6)begin(p,TRAP,this.sideOf(p))
 }
 // Which foot is nearer to the ball: 1 left, -1 right.
 sideOf(p){return (this.b.x-p.x)*Math.cos(p.ang)-(this.b.z-p.z)*Math.sin(p.ang)>0?1:-1}
 // With `dt` the ball rolls on from touch to touch. Without, it is put at the
 // feet, unless its new owner has yet to reach it.
 follow(dt=0){
 const p=this.owner,b=this.b
 if(this.roll&&(this.roll.p!==p||D(p,b)>3))this.roll=null
 if(p.skill){
  const at=skillBall(p),x=p.x+at.x,z=p.z+at.z
  // The foot fetches the ball from where it lies, within a sixth of a second.
  if(this.fetch?.skill!==p.skill)this.fetch={skill:p.skill,x:b.x-x,z:b.z-z,left:length(b.x-x,b.z-z)<2?1:0}
  const f=this.fetch;f.left=Math.max(0,f.left-dt/.16)
  this.roll=null;still(b);Object.assign(b,{x:x+f.x*f.left,z:z+f.z*f.left,y:at.y})
  return
 }
 const far=reaching(p)
 // A ball placed for a corner lies still.
 const placed=this.corner?.p===p
 if(atFeet(this,p)&&!placed&&!far&&(dt||this.roll?.coming)){
  if(dt)carry(b,this.roll||(this.roll={p,vx:p.vx,vz:p.vz,vy:0,t:0,T:0}),p,dt)
  still(b)
  if(!this.roll.coming)this.settle=null
  return
 }
 // Won with a stretched leg: the foot pulls it in, it does not jump there.
 if(far&&!dt&&atFeet(this,p)&&D(p,b)<2)return
 // Held by a goalkeeper or by a leg on the ground, or placed.
 const rate=p.kick?0:Math.min(1,length(p.vx,p.vz)/7),lead=Math.max(.55+rate*.12,far)
 const x=p.x+lead*Math.sin(p.ang),z=p.z+lead*Math.cos(p.ang),k=dt&&atFeet(this,p)&&!placed?1-Math.exp(-16*dt):1
 this.roll=null;this.settle=null;still(b)
 b.x+=(x-b.x)*k;b.z+=(z-b.z)*k;b.y+=(.205-b.y)*k
 }
 passTarget(p,move,through=false,power,driven=false){
 let best=-1e8,out,dir=this.dir(p.side),[ux,uz]=move,aim=!!(ux||uz)
 const human=this.humans?!!this.own(p):p===this.active&&!p.side
 // Easier levels read the direction more freely, towards a mate who is free.
 const help=human&&p.slot&&!through?ease(this):0
 if(this.corner?.p===p&&through===2)return cornerTarget(this,move)
 // A neutral pass should never automatically select a player already offside.
 // Keep the timing tolerance for a deliberate directional pass.
 const exempt=exemptRestart(this,p)
 const unavailable=t=>!exempt&&(human?beyond(this,t,aim?1.3:undefined):spotted(this,t))
 if(!aim){
  const runner=through&&this.teams[p.side].find(t=>t!==p&&t.go>this.elapsed)
  const call=runner||this.teams[p.side].find(t=>t.call===(through?2:1))
  if(call&&!call.off&&!unavailable(call)&&(!human||!blocked(this,p,call,power,driven)))return call
 }
 for(let t of this.teams[p.side])if(t!==p&&!t.off&&!unavailable(t)){
 let dx=t.x-p.x,dz=t.z-p.z,d=length(dx,dz)||1,dot=aim?(dx*ux+dz*uz)/d:dir*dx/d
 let score=dot*(aim?45-9*help:13)-Math.abs(d-(through?22:13))*.6+(t.slot===0?-12:0)
 if(aim&&dot>.88&&t.call===(through?2:1))score+=3
 if(!aim||!p.slot)score+=Math.min(10,D(nearest(this.teams[1-p.side],t),t))*(p.slot?.8:1.9)
 if(!p.slot||p.side&&(!human||through)){for(let foe of this.teams[1-p.side]){
 let v=((foe.x-p.x)*dx+(foe.z-p.z)*dz)/(d*d)
 if(v>.03&&v<1&&length(p.x+v*dx-foe.x,p.z+v*dz-foe.z)<1.9)score-=p.slot?13:80
 }}
 // Among mates in the same direction, prefer the one the ball can reach.
 if(human&&!through&&p.slot&&blocked(this,p,t,power,driven))score-=12+7*help
 if(help&&aim)score+=help*Math.min(6,D(nearest(this.teams[1-p.side],t),t))
 if(score>best){best=score;out=t}
 }return out
 }
 // Prefer a progressive outlet, with enough space to receive and turn.
 outlet(p){
 const dir=this.dir(p.side),opponents=this.teams[1-p.side]
 let best=-Infinity,target
 for(const t of this.teams[p.side]){
  const dx=t.x-p.x,dz=t.z-p.z,d=length(dx,dz)
  if(!t.slot||t.block>0||d<4||d>34||spotted(this,t))continue
  const space=Math.min(7,D(nearest(opponents,t),t))
  let score=.62*dir*dx+5*dir*dx/d-.38*Math.abs(d-15)+1.35*space
  for(const foe of opponents){
   if(foe.block>.24)continue
   const v=((foe.x-p.x)*dx+(foe.z-p.z)*dz)/(d*d)
   if(v>.03&&v<1&&length(p.x+v*dx-foe.x,p.z+v*dz-foe.z)<1.9)score-=13
  }
  if(score>best){best=score;target=t}
 }
 return target||this.passTarget(p,[0,0])
 }
 fire(kind,target,move=[0,0],through=false,power=.55,style=''){
 const q=strength(power)
 const p=this.owner;if(!p)return
 endSkill(p);p.slide=0
 // Nobody plays their own restart twice in a row.
 const exempt=exemptRestart(this,p)||kind==='throw'
 const fresh=!!(this.dead||this.corner||this.free);this.dead=null
 // The boot nearest the ball leads. Use the natural stride when centred.
 const lateral=(this.b.x-p.x)*Math.cos(p.ang)-(this.b.z-p.z)*Math.sin(p.ang)
 begin(p,kind==='shot'||through===2?SHOT:p.grip?ROLL:PASS,Math.abs(lateral)>.045?Math.sign(lateral):undefined);p.grip=false
 let dir=this.dir(p.side),b=this.b,s=this.stats[p.side],x,z,speed,shot=null
 const driven=style==='driven'
 if(kind==='pass'){
 s.tries++
 ;({x,z}=meetingPoint(p,target,through?dir*(2+6*q):0))
 const pace=d=>groundPace(d,q,driven)
 if(through===true&&p.slot&&(this.humans||!p.side)&&this.opts.lane!==0)({x,z}=thread(this,p,target,x,z,pace))
 speed=pace(length(x-b.x,z-b.z))
 }else{
 const penaltyKick=!!this.free?.penalty
 s.shots++;this.mark(p,'shots');x=dir*52.6
 // Turn first: the ball leaves from the foot, not from where it was rolling.
 p.ang=Math.atan2(x-p.x,-p.z);this.roll=null;this.follow()
 shot=strike(b,x,p.z>0?-1:1,move[1],q,style,style==='chip'?between(this,this.teams[1-p.side][0],b,x,0):0)
 if(p.side&&!penaltyKick)shot.z+=(Math.random()-.5)*(3.4*ease(this)+3*mild(this))
 ;({z,speed}=shot)
 const power=trait(this,p).shot
 // Faster, to the same spot.
 if(power>1){speed*=power;shot.speed=speed;shot.flight/=power;shot.curl*=power*power}
 }
 if(through===2){
 x=range(target.x+target.vx*.6+(style==='lofted'?dir*(4+6*q):0),-51,51);z=range(target.z+target.vz*.6,-33,33)
 }
 if(kind==='pass'){const [ex,ez]=wayward(this,p,length(x-b.x,z-b.z));x+=ex;z+=ez}
 let [dx,dz]=unit(x-b.x,z-b.z)
 p.ang=Math.atan2(dx,dz);p.kick=1;p.windup=0;if(!shot){this.roll=null;this.follow()}
 if(through===2){
 let dist=Math.hypot(x-b.x,z-b.z),t=range(.7+dist*.026,.76,2.15)
 const reach=.73+.5*q
 t*=(.84+.30*q)*(driven?.7:1)
 // A cross or a corner is meant for a head, not for the grass at his feet.
 const cross=!driven&&p.slot&&dir*target.x>33&&Math.abs(p.z)>11
 // Struck underneath it holds in the air; a cross also bends away from goal.
 spin(b,dx,dz,driven?6:cross?-5:12,cross?Math.sign(p.z)*dir*22:0)
 x=b.x+dx*dist*reach;z=b.z+dz*dist*reach
 aim(b,{x,z,y:cross?1.95:.205},t)
 if(cross)({x,z}=drop(b,.3)||{x,z})
 }else if(shot)launch(b,x,shot)
 // As quick to its target as the speed on the pass promises.
 else{const dist=length(x-b.x,z-b.z);roll(b,{x,z},1.2*Math.log(1/(1-Math.min(.9,.5*dist/speed)))/.5)}
 // Keep the requesting runner moving beyond the line after a through ball.
 const lead=through===true&&target?.call===2?{x,z}:null
 clearCalls(this)
 if(this.corner)this.corner.taken=true
 judgePass(this,p,exempt)
 const penalty=!!this.free?.penalty;if(this.free)release(this,kind==='shot');this.free=null
 this.fx(kind);this.owner=null;this.guard=0;this.last=p;this.travel={kind,p,target,age:0,through,lead,land:through===2?{x,z}:null,style,curl:shot?.curl||0,flight:shot?.flight||0,pace:shot?.speed||0,near:!!shot&&dir*x-dir*b.x<17,penalty,fresh}
 delete p.returnRun
 if(style==='onetwo')p.go=this.elapsed+2.4
 if(!p.side&&kind==='pass')this.active=target
 }
 receiveRun(p,dt){
 const t=this.travel
 if(!t?.lead||t.target!==p||t.age>1.4)return false
 const b=this.b
 if((t.lead.x-b.x)*b.vx+(t.lead.z-b.z)*b.vz<=0)return false
 this.walk(p,t.lead.x,t.lead.z,8.85,dt)
 return true
 }
 // A keeper covers less ground against a faster shot.
 reach(t,p){
 const extra=p?trait(this,p).reflex-(p.side?.16*mild(this):0):0
 return t.kind==='shot'?1.28-.022*range((t.pace||0)-24,0,14)+extra-(t.near?trait(this,t.p).finish:0):1.28
 }
 // Who gets the ball for this button and direction.
 receiver(p,key,m,mod=0,power){
 const {through,cross,style}=variant(key,mod)
 return cross&&crossTarget(this,p,m,!through)||this.passTarget(p,m,through,power,style==='driven')
 }
 // One button press by the player on the ball.
 play(p,key,m,power,mod=0,aim=[0,0]){
 if((this.free||this.dead)&&(key==='Skill'||key==='Feint'))return
 if(key==='Skill'&&p.grip){letDown(this,p);return}
 if(key==='Skill'){startSkill(this,p,aim,mod);return}
 if(key==='Feint'){startFeint(this,p);return}
 this.wait=false
 m=heading(m)
 const {through,style}=variant(key,mod)
 if(key==='KeyX'&&shoots(this,p)){this.fire('shot',null,shotAim(this,p,m),false,power,style);return}
 this.fire('pass',this.receiver(p,key,m,mod,power),m,through,power,key==='KeyX'?'':style)
 }
 shoot(p){const {aim,power,style}=shotPick(this,p);this.fire('shot',null,aim,false,power,style)}
 // The passer keeps going after a one-two and offers the return ball.
 runOn(p,dt){
 if(!(p.go>this.elapsed)||(this.owner||this.last).side!==p.side)return false
 if(p.returnRun){
  const {x,z}=p.returnRun
  if(length(p.x-x,p.z-z)<.8){delete p.go;delete p.returnRun;return false}
  this.walk(p,x,z,8.9,dt);return true
 }
 const dir=this.dir(p.side)
 this.walk(p,dir*Math.min(49,dir*p.x+9),p.z*.96,8.9,dt)
 return true
 }
 // Never out of a goalkeeper's hands, nor before a restart has been taken.
 canTackle(p){return this.guard<=.08&&atFeet(this,this.owner)&&!protectedFrom(this,p)}
 action(key,m,power,mod,aim){
 if(this.delay||this.over||this.interval)return
 m=heading(m)
 if(this.throwIn){if(this.active===this.owner)beginThrow(this,key,m,power);return}
 let a=this.active,p=this.owner
 if(key==='Leave'){leave(this,a,m);return}
 if(key==='Switch'&&directReturn(this,a,aim||m))return
 if(key==='Run'){if(p===a&&p.slot&&!this.free&&!this.corner&&!this.dead)sendRun(this,p,m);return}
 if(key==='Switch'){
 if(p&&!p.side||coming(this,a))return
 const q=pointed(this,a,aim||m);if(q){this.passed=a;this.active=q;this.manual=2.2}
 return
 }
 if(this.travel?.leave&&this.travel.target===a)delete this.travel.leave
 if(p&&!p.side){this.play(p,key,m,power,mod,aim);return}
 if(key==='Skill'||key==='Feint')return
 this.wait=false
 if(key==='Space'){
 if(queue(this,a,key,m,mod,power))return
 const best=this.relief()
 if(best){this.passed=a;this.active=best;this.manual=1.8}
 }else if((key==='KeyV'||key==='KeyC')&&queue(this,a,key,m,mod,power)){
 return
 }else if(key==='KeyV'&&a.block<=0&&!coming(this,a)){
 let [dx,dz]=(m[0]||m[1])?unit(...m):unit(this.b.x-a.x,this.b.z-a.z)
 a.vx=dx*10.9;a.vz=dz*10.9;a.ang=Math.atan2(dx,dz);a.slide=.57;a.block=.84;begin(a,SLIDE)
 }else if(key==='KeyX'&&(jumpFor(this,a,m)|firstTime(this,a,m,power,mod))){
 return
 }else if(key==='KeyX'&&a.block<=0&&!coming(this,a)){
 a.kick=1;let [dx,dz]=unit(this.b.x-a.x,this.b.z-a.z)
 a.vx=dx*11;a.vz=dz*11
 this.lunge(a)
 }
 }
 // The defender that Change would pick now.
 relief(){return reliefs(this,0,q=>q===this.active||q===this.passed&&this.manual>.9)[0]}
 // A standing tackle: a short burst at the ball. Whether it is won shows when
 // the foot gets there, see stab().
 lunge(a){
 begin(a,TACKLE,this.sideOf(a))
 if(this.owner&&this.owner.side!==a.side)a.stab=0
 }
 stab(p,dt){
 const o=this.owner,b=this.b,t=p.stab+=dt
 if(!o||o.side===p.side||p.off){delete p.stab;return}
 const d=D(b,p),{tackle}=trait(this,p),help=helped(this,p)
 if(t<.15&&d>.5){const [x,z]=unit(b.x+o.vx*.06-p.x,b.z+o.vz*.06-p.z);p.vx=x*11;p.vz=z*11}
 if(t>.06&&(b.x-p.x)*p.vx+(b.z-p.z)*p.vz>=-.1&&d<1.02+.45*help+tackle&&d<D(o,p)+.3+.5*help&&this.canTackle(p)){
  delete p.stab
  if(D(o,p)<1.9&&judge(this,p,o,'lunge'))return
  if(!pokeLoose(this,p,o,false,.15+.5*range((d-.5)/.6,0,1)))this.claim(p)
 }else if(t>.27){delete p.stab;p.block=.36-.2*help}
 }
 move(p,dx,dz,speed,dt){
 if(p.slide>0){
 p.slide=Math.max(0,p.slide-dt);p.block-=dt;p.vx*=Math.exp(-dt*2.4);p.vz*=Math.exp(-dt*2.4)
 p.x=range(p.x+p.vx*dt,-52.38,52.38);p.z=range(p.z+p.vz*dt,-33.94,33.94)
 const o=this.owner
 if(!o)late(this,p)
 else if(o.side!==p.side&&D(p,o)<1.88&&this.guard<=.1&&!this.called&&atFeet(this,o)){
  const open=o.shield||!protectedFrom(this,p)
  // One verdict per slide.
  if(p.judged!==this.touch&&(open||D(p,o)<1.15)){p.judged=this.touch;if(judge(this,p,o,'slide'))return}
  const b=this.b,facing=(b.x-p.x)*Math.sin(p.ang)+(b.z-p.z)*Math.cos(p.ang)
  if(open&&D(p,b)<1.57&&facing>-.17&&D(p,b)<=D(p,o)+.21){if(!pokeLoose(this,p,o,true)){p.block=0;this.claim(p)}}
 }
 return}
 p.dive=Math.sign(p.dive||0)*Math.max(0,Math.abs(p.dive||0)-dt*2.4)
 speed=spent(p,speed)*(p.block>0?.13:doing(p,SLIDE)&&p.act.t<1?.5:p.boost>this.elapsed?1.13:1)
 // Whoever is steered by hand answers a little quicker than the rest.
 {const d=length(dx,dz)||1;p.wx=dx/d*speed;p.wz=dz/d*speed}
 drive(p,dx,dz,speed,dt,this.steered(p)&&(this.humans||!p.side)?1.6:(p.slot?sharp(p):1.7)*(p.easy||1));p.easy=0
 p.x=range(p.x+p.vx*dt,-52.38,52.38);p.z=range(p.z+p.vz*dt,-33.94,33.94)
 let vel=length(p.vx,p.vz)
 if(vel>.6||p!==this.owner){
  const look=p===this.owner||!p.slot||this.steered(p)?null:watching(this,p,vel)
  comeRound(p,look??(vel>.6?facing(p,dx,dz,speed):Math.atan2(this.b.x-p.x,this.b.z-p.z)),dt,unrushed(this,p,look!==null,vel))
 }
 breathe(p,dt);age(p,dt);p.phase+=dt*stepRate(p,vel,p===this.owner);if(p.heavy)p.heavy=p.heavy<.02?0:p.heavy*Math.exp(-dt*4.2);p.kick=Math.max(0,p.kick-dt*2.85);p.block=Math.max(0,p.block-dt)
 }
 steered(p){return this.humans?!!this.own(p):p===this.active}
 walk(p,x,z,speed,dt){x=hold(this,p,x);this.move(p,x-p.x,z-p.z,Math.min(speed*pace(this,p),arrive(length(p.x-x,p.z-z))),dt)}
 bot(p,dt,hunter){
 let b=this.b,o=this.owner,dir=this.dir(p.side),g=p.side?this.opts.skill:1,attack=(o||this.last).side===p.side
 if(p!==o&&fallen(this,p,dt))return
 if(this.free){if(p===o)takeFree(this,p);else holdFree(this,p,dt);return}
 if(p===o&&this.corner?.p===p){
 if(this.time>1.35){
 const target=cornerTarget(this,[0,0])
 target.volley={until:this.elapsed+2.4,move:[0,0]}
 this.fire('pass',target,[0,0],2,.35+Math.random()*.3)
 }
 return}
 if(p===o&&this.dead?.kind==='kickoff'){takeKickOff(this);return}
 if(p===o){
 if(!p.slot&&atFeet(this,p)){buildUp(this,p,dt);return}
 if(!p.slot){if(canRelease(this,p,p.side?.85:2.2)&&!doing(p,DIVE)&&!(p.tale&&wild(this)&&longClear(this,p)))this.fire('pass',this.passTarget(p,[0,0]));else if(!doing(p,DIVE)){const {ang,veer,faced}=p;this.move(p,0,0,0,dt);Object.assign(p,{ang,veer,faced});face(this,p,dt,true)}return}
 if(p.tale&&wild(this)&&express(this,p,dt))return
 decide(this,p,dt);return}
 if(!p.slot){
 if(guess(this,p,dt))return
 if(doing(p,DIVE)&&soar(this,p,dt))return
 if(!o&&this.travel?.target===p&&attack){receive(this,p,6.6,dt);return}
 const out=comeOut(this,p)
 if(out){const {ang,veer,faced}=p;this.walk(p,out.x,out.z,out.speed*g,dt);Object.assign(p,{ang,veer,faced});comeRound(p,Math.atan2(b.x-p.x,b.z-p.z),dt);return}
 let threat=52.5+dir*b.x,near=threat<9&&Math.abs(b.z)<6&&!attack
 let dest=keeperSpot(b.z,threat)
 if(this.travel?.kind==='shot'&&b.vx*dir<0&&(threat<11||this.travel.age>reacts(this,p)))dest=range(b.z+b.vz*Math.max(0,threat-Math.max(1.8,52.5+dir*p.x))/Math.abs(b.vx),-3.45,3.45)
 // The ball gets to him, on the line or in front of it, in a moment: dive.
 const ahead=dir*(b.x-p.x)
 if(this.travel?.kind==='shot'&&b.vx*dir<0&&ahead>0&&ahead<5&&this.travel.age>.08&&Math.abs(dest-p.z)>.32){p.dive=dir*Math.sign(dest-p.z)*Math.min(1,(5-ahead)*.25);this.dive(p,ahead/Math.abs(b.vx))}
 // Out of the goal when the shot comes: stay there and cover the way.
 const shot=this.travel?.kind==='shot'&&b.vx*dir<0&&dir*p.x>-48.5&&dir*(b.x-p.x)>0
 // While his side has the ball far away he moves up, to be there for a pass
 // back and for anything behind the defence.
 const up=range(threat*.06,0,4)+(o&&attack?range((threat-18)*.25,0,11):0)
 const x=shot?p.x:near&&!this.travel?b.x:dir*(-51+up),z=near&&!this.travel?b.z:dest
 const speed=(length(p.x-x,p.z-z)>7?6.6:4.35)*g,flying=this.travel?.kind==='shot'||doing(p,DIVE)
 if(flying){const {ang,veer,faced}=p;this.walk(p,x,z,speed,dt);Object.assign(p,{ang,veer,faced})}else shuffle(this,p,x,z,speed,dt)
 face(this,p,dt,flying);return}
 if(!o&&contest(this,p,dt))return
 if(this.corner&&holdCorner(this,p,dt))return
 if(p===hunter&&looseBall(this)){const at=meet(this,p,7.6);this.walk(p,at.x,at.z,8.2*g,dt);return}
 if(!attack&&(caught(this)?giveRoom(this,p,dt):defend(this,p,dt)))return
 if(attack&&this.runOn(p,dt))return
 if(!o&&(this.travel?.target===p||attack&&p===hunter&&!this.travel?.target)){
 if(this.travel?.target===p)receive(this,p,8.1*g,dt)
 else this.walk(p,b.x+b.vx*.18,b.z+b.vz*.18,8.1*g,dt)
 return}
 if(!attack){
 // Collapse towards the ball and keep a central route to goal covered.
 const recover=dir*(p.x-b.x)>0,eased=ease(this)>.1,rush=o&&-dir*o.vx>(p.side?eased?99:1.5:5.5),q=!rush&&(eased||!p.side)&&this.pivot||b,c={x:(q.x+b.x)/2,z:(q.z+b.z)/2}
 const depth=Math.max(dir*c.x,dir*b.x),back=p.post.line===1
 const line=range(depth-(caught(this)?24:15),-46.5,-3)
 const width=back ? .76 : .73
 // Forwards jog back as far as it helps, and stay up for the next attack.
 const up=p.post.line===3&&(eased||!p.side)
 const x=dir*range(line+p.post.drop,up?-17:-47,45)
 const z=range(p.post.z*dir*width+c.z*(back ? .33 : .48),-31,31)
 const pace=(recover?8.24:6.67)+(g-1)*3.7-(p.side?2.6*ease(this):0)
 if(up)station(this,p,x,z,5.2,dt)
 else station(this,p,x,z,pace,dt,rush?9:recover?1.9:1)
 return
 }
 if(supportRun(this,p,dt))return
 let {z,anchor,push,line}=p.post,q=this.pivot,c={x:(q.x+b.x)/2,z:(q.z+b.z)/2},depth=c.x*dir
 let tx=anchor+depth*(line===1?.53:.77)
 if(push!==undefined)tx=Math.max(tx,depth+push)
 if(depth>30&&push!==undefined)z*=.57
 const X=dir*range(tx,-48,47),Z=range(z*dir+c.z*.24,-30,30)
 station(this,p,X,Z,6.6*g,dt,push===undefined?1.2:2)
 }
 // Get ready for a ball in the air: jump in time when it arrives at head
 // height, draw the leg back and open up to the goal for a volley.
 prepare(dt){
 const t=this.travel,b=this.b
 for(const p of this.p){
  const volley=p.volley?.until>this.elapsed,comes=t&&t.kind!=='shot'&&!p.act&&p.slot&&!p.off&&p.block<=0&&(p===t.target||volley||jumps(this,p))
  let cocked=0
  if(comes&&(p.x-b.x)*b.vx+(p.z-b.z)*b.vz>0){
   const away=Math.max(0,D(p,b)-.45)/Math.max(4,length(b.vx,b.vz)),y=b.y+b.vy*away-4.905*away*away
   if(away<.36&&away>.1&&y>1.45&&y<2.5){begin(p,HEADER,1);p.act.t=.36-away}
   else if(volley&&y<=1.45&&away<.36){
    cocked=Math.min(1,(.36-away)/.26)
    const goal=Math.atan2(this.dir(p.side)*52.5-p.x,-p.z)-p.ang
    p.ang+=Math.atan2(Math.sin(goal),Math.cos(goal))*Math.min(1,dt*20*cocked)
   }
  }
  // A keeper goes up for a ball over the head, even one out of reach.
  if(!p.slot&&!p.act&&b.vx&&(p.x-b.x)*b.vx>0){
   const away=(p.x-b.x)/b.vx,y=b.y+b.vy*away-4.905*away*away
   if(away<.34&&away>.08&&y>1.95&&y<3.3&&Math.abs(b.z+b.vz*away-p.z)<1.5){
    // With others around him he makes up his mind on the way up: hands or fists.
    const aside=b.z+b.vz*away-p.z,fists=t?.kind!=='shot'&&crowded(this,p,b.x+b.vx*away,b.z+b.vz*away)&&Math.random()<.5
    begin(p,fists?PUNCH:HEADER,aside*Math.sin(p.ang)<0?1:-1,fists&&Math.abs(aside)>.55?1:0);p.act.t=contact-away
   }
  }
  if(cocked||p.cocked)p.windup=cocked
  p.cocked=cocked>0
 }
 }
 // The dive that goes with p.dive. Arrives with the ball, at its height.
 dive(p,time){
 if(doing(p,DIVE))return
 const y=this.b.y+this.b.vy*time-4.905*time*time
 begin(p,DIVE,p.dive>0?-1:1,range((y-.4)/1.2,0,1))
 // From close by he is already falling.
 p.act.t=range(contact-time,0,.12)
 }
 stop(msg,side,x,z,type='restart',cue){
 stoppage(this,type)
 clearCalls(this)
 const group=type==='goal'&&this.last.side!==side&&(!this.last.side||this.last.cheers)
 this.delay=type==='goal'?(group?goalDelay:3.25):type==='foul'?foulDelay:1.04;this.restart={side,x,z,type};this.cheer=group?cheer(this):null;this.verdict={kind:type==='restart'?'corner':type,side,card:0};this.fx(type,msg,cue)
 this.ready=null
 }
 resumePlay(){
 this.support=this.cheer=this.ready=null
 for(const p of this.p){p.fall=0;delete p.act}
 rest(this.p,.25)
 resetPress(this)
 let {side,x,z,type,penalty}=this.restart;this.restart=null;this.called=null
 dismiss(this);letGo(this)
 if(type==='goal'){this.start(side);return}
 if(type==='foul'){setFree(this,side,x,z,penalty);park(this);return}
 let t=this.teams[side],p=type==='clear'?t[0]:nearest(t,{x,z})
 this.owner=null;this.travel=null;this.claim(p);p.x=x;p.z=z;p.ang=Math.atan2(this.dir(side)*1.3,-z*.17);p.vx=p.vz=0;p.grip=false
 if(type==='throw'){setThrow(this,p,x,z);park(this);return}
 const corner=type!=='clear'&&Math.abs(x)>51
 if(corner){setCorner(this,p,side,x,z);park(this)}
 if(type==='clear'){
  this.dead={p,kind:'goal'}
  for(const q of this.teams[1-side])if(q.slot&&!q.off&&Math.abs(q.z)<21&&q.x*this.dir(side)<-35)q.x=-35*this.dir(side)
 }
 for(let q of this.teams[1-side])if(!q.off&&D(q,p)<5)q.x=range(q.x-this.dir(side)*6,-49,49)
 this.follow();this.guard=1;this.wait=!side;this.restartName=type==='clear'?'Relance du gardien':corner?'Corner':'Touche'
 }
 ball(dt){
 let b=this.b,o=this.owner,t=this.travel
 const x0=b.x,y0=b.y,z0=b.z
 if(o){this.follow(dt)
 // During a dribble the ball has its own rolling velocity. Avoid treating
 // placed balls, scripted skills and an initial trap as a full-speed kick.
 if(dt>0&&this.roll&&!this.roll.coming&&this.guard<=0&&atFeet(this,o)&&!o.skill&&this.opts.loose!==0&&length(b.x-x0,b.z-z0)<.6){
  const hit=sweep(this,x0,y0,z0,dt)
  if(hit){
   const p=hit.p
   const exit=crossing(x0,z0,b,y0)
   if(exit&&exit.f<hit.f)return this.awardExit(exit)
   b.vx=range((b.x-x0)/dt,-17,17);b.vz=range((b.z-z0)/dt,-17,17)
   if(length(b.vx-p.vx,b.vz-p.vz)>8.8||p.side===o.side||p.block>0){
    reflect(this,hit,dt);this.outOfPlay(hit.x,hit.z,hit.y);return
   }
   Object.assign(b,{x:hit.x,y:hit.y,z:hit.z})
   this.claim(p);this.follow();return
  }
 }
 if(this.outOfPlay(x0,z0,y0))return
 if(this.guard<=0&&atFeet(this,o)){
 let close=this.teams[1-o.side].find(p=>p.block<=0&&challenge(this,p))
 if(close){if(!pokeLoose(this,close,o)){this.claim(close);this.follow()}return}
 }
 return
 }else{
 t.age+=dt
 fly(b,dt)
 // Find the first contact over the whole flight segment, before testing
 // for a nearby receiver. A shot can clear an entire leg in one tick.
 const fast=length(b.vx,b.vz,b.vy)>8
 const hit=this.opts.loose!==0&&(fast||b.y>1||t.kind==='shot')&&!(t.kind==='throw'&&!t.entered)?sweep(this,x0,y0,z0,dt):null
 if(t.kind==='throw'&&!t.entered){
  if(Math.abs(b.z)>34&&t.age<.3)return
  t.entered=true
 }
 // Resolve the earliest event on the segment. Once the whole ball leaves
 // play, a later header, keeper catch or impact cannot bring it back.
 const exit=crossing(x0,z0,b,y0)
 const frame=rebound(this,x0,z0,y0,dt,Math.min(hit?.f??1,exit?.f??1))
 if(frame){this.outOfPlay(frame.x,frame.z,frame.y);return}
 if(hit&&hit.f<=(exit?.f??1)){
  const {p,part}=hit,glove=hands(this,p,hit)
  const control=part==='boot'||part==='shin'||part==='thigh'
  const deliberate=t.kind!=='shot'&&(!t.leave&&p===t.target||p.volley?.until>this.elapsed||doing(p,HEADER))
  const hard=length(b.vx-p.vx,b.vz-p.vz,b.vy)
  // Resolve actual keeper contact even on a shot that outruns the
  // assisted catch radius. A clean catch keeps the existing keeper rules.
  if(glove&&t.kind==='shot'&&hard<=29&&p.block<=0){
   Object.assign(b,{x:hit.x,y:hit.y,z:hit.z})
   this.mark(p,'saves');missed(t.p)
   if(parry(this,p))return
   p.dive=0;this.claim(p);this.follow();this.fx('save','Arrêt du gardien');return
  }
  if(!deliberate&&(t.leave&&p===t.target||!control||t.kind==='shot'||p.block>0||hard>13)){
   reflect(this,hit,dt);this.outOfPlay(hit.x,hit.z,hit.y);return
  }
 }
 if(exit)return this.awardExit(exit)
 astray(this)
 if(tip(this))return
 const high=duel(this)
 if(high===true)return
 if(high?.slot===0){this.mark(high,'saves');this.claim(high);this.follow();this.fx('save','Le gardien sort et capte !');return}
 // On the line it is still in play, and still there for the taking.
 if(high!=='wait'){
 let best,d=1e8,wide=1
 for(let p of this.p){
 if(p.off||p===t.p&&(t.kind==='throw'||t.fresh||t.age<.45)||p.block>0||p===t.skip&&t.age<.14)continue
 if(t.part&&t.age<.085||t.leave&&t.target===p)continue
 if(t.kind==='shot'&&t.p.side===p.side&&t.age<1.45)continue
 if(tooClose(t,p)||beaten(this,t,p))continue
 // A team-mate standing beside the passer lets the ball go by, and so does
 // anybody on the way of a through ball meant for a runner.
 if(t.kind==='pass'&&t.target&&t.target!==p&&p!==t.p&&t.p.side===p.side&&(t.age<.22||t.lead&&(this.humans||!p.side)&&length(b.vx,b.vz)>8))continue
 if(p.slot===0&&p.side===t.p.side&&Math.abs(p.x-b.x)>1.05)continue
 // Outside his area a goalkeeper has only his feet.
 const feet=p.slot||!hands(this,p,b)
 if(feet&&fast&&this.opts.loose!==0){
  if(t.kind==='shot'||t.part&&t.age<.14)continue
  // Keep assisted low interceptions, but do not trap a chest-high pass
  // or change a driven pass from a distance.
  if(p!==t.target&&!p.volley&&(b.y>.94||length(b.vx,b.vz)>21)&&hit?.p!==p)continue
 }
 let radius=feet?(t.target===p?1.6:t.kind==='shot'?.62:.88):this.reach(t,p)*stretch(t)
 radius*=reaction(this,t,p)
 if(t.kind==='pass'&&p.side!==t.p.side)radius*=trait(this,t.p).thread
 if(D(p,b)<radius&&D(p,b)<d&&b.y<(feet?(p.volley?.until>this.elapsed?2.25:trait(this,p).leap):1+1.08*Math.min(1,stretch(t)))){best=p;d=D(p,b);wide=radius}
 }
 if(best&&deflect(this,best,wide))return
 if(best){const height=b.y
 if(t.kind==='shot'&&hands(this,best,b)){
 this.mark(best,'saves');missed(t.p)
 if(parry(this,best))return
 best.dive=0;this.fx('save','Arrêt du gardien')}
 const pace=length(b.vx,b.vz),came=[b.vx,b.vz];firstTouch(this,best,pace,height)
 this.claim(best);this.follow();finish(this,best,height);playQueued(this,best);takeOn(this,best,came,height)
 // A driven ground pass can reach the boot in the very step that assigns
 // possession. Replay that segment with the same trap used on later steps.
 if(this.owner===best&&this.roll?.coming&&t.kind==='pass'&&t.target===best&&d<trapReach&&height<.4&&y0<.4){
  Object.assign(b,{x:x0,y:y0,z:z0})
  this.follow(dt)
 }
 return}
 }}
 }
 outOfPlay(x0,z0,y0){
 const exit=crossing(x0,z0,this.b,y0)
 return exit?this.awardExit(exit):false
 }
 awardExit(exit){
 if(exit.touch){
  this.stop('Touche',1-this.last.side,exit.x,exit.z,'throw')
  return true
 }
 const side=this.attackingSide(exit.x)
 if(Math.abs(exit.z)<3.66&&exit.y<2.44&&this.travel?.kind!=='throw'){
 const own=this.last.side!==side,who=own?'C.S.C.':this.last.name
 const helper=!own&&this.setup?.to===this.last?this.setup.from:null
 if(!own)this.mark(this.last,'goals')
 if(helper)this.mark(helper,'assists')
 this.stats[side].goals++;this.log.push([side,this.minute(),who,helper?.name]);this.stop((side?'But des '+this.rival.name.slice(4)+(own?'':' · '+who):'BUT !  '+who),1-side,0,0,'goal')
 }else{
 const wide=this.travel?.kind==='shot'&&this.travel.p.side===side&&this.travel.p
 if(this.last.side===side)this.stop('Six mètres',1-side,Math.sign(exit.x)*47,0,'clear')
 else this.stop('Corner',side,Math.sign(exit.x)*51.85,(Math.sign(exit.z)||Math.sign(this.travel?.p.z)||1)*33.65)
 if(wide){missed(wide);this.delay=missDelay}
 }
 return true
 }
 // While defending, change player only when another one is clearly better
 // placed, and not again straight away. The passes of the other side alone
 // never take the controls from someone who is still in the play, and least of
 // all while the stick is steering that player.
 relieve(p,q,dt,seat=0){
 const calm=(this.calm??=[]);calm[seat]=Math.max(0,(calm[seat]||0)-dt)
 // Nor in the middle of a tackle: whoever went in sees it through.
 if(!q||p===q||p.slide>0||p.stab!==undefined)return false
 const gap=D(p,this.b)-D(q,this.b),behind=(this.b.x-p.x)*this.dir(1-p.side)>3,steering=!!this.stick(p)?.some(Boolean)
 if(steering&&trackingRunner(this,p))return false
 const change=!p.slot||p.block>.4||gap>(steering?17:13)||!calm[seat]&&gap>(behind?4:steering?11:8)
 if(change)calm[seat]=1.6
 return change
 }
 minute(){const {seconds}=this.opts;if(this.elapsed>seconds)return this.half*45+'+'+Math.ceil(45*(this.elapsed/seconds-1));return Math.floor((this.half-1)*45+45*this.elapsed/this.opts.seconds)}
 // Where the person controlling `p` is pointing right now.
 stick(p){return this.humans?this.own(p)?.move:p===this.active?this.aimed:null}
 update(dt,m,run,press){
 this.aimed=m;this.sprints=run;this.presses=press
 if(this.interval||this.over)return
 for(const p of this.p)tick(p,dt)
 if(this.delay&&runFree(this,dt)){makeRoom(this,dt);return}
 if(this.delay){tumble(this,dt);makeRoom(this,dt);linger(this,dt);this.delay-=dt;if(this.delay<=0){this.delay=0;this.resumePlay()}return}
 if(this.throwIn){updateThrow(this,dt,m,run);return}
 recoverThrow(this,dt)
 if(this.dead&&this.dead.p!==this.owner)this.dead=null
 if(this.wait){if(this.corner||this.free||this.dead||!this.active.slot||!m[0]&&!m[1])return;this.wait=false}
 if(this.dead?.kind==='kickoff'){kickOff(this,dt);return}
 if(!this.humans)this.out=[!!(press&4),false]
 press&=3
 this.time+=dt;this.elapsed+=dt;this.manual-=dt;this.guard-=dt
 this.stats[(this.owner||this.last).side].time+=dt
 if(this.opening&&this.owner?.side===0&&this.time<this.opening)this.guard=Math.max(this.guard,.1)
 let hunters=this.teams.map((team,side)=>chaser(this,side)||nearest(team,this.b,barred(this)))
 if(!this.humans&&this.travel?.kind==='loose'&&!this.owner&&this.manual<=0&&this.relieve(this.active,hunters[0],dt))this.active=hunters[0]
 if(!this.humans&&this.manual<=0&&this.owner?.side===1&&this.relieve(this.active,hunters[0],dt))this.active=hunters[0]
 if(!this.humans&&!this.owner&&this.travel?.age>(this.travel?.land?2.36:1.65)&&this.manual<=0)this.active=hunters[0]
 park(this);keepAway(this);if(!this.owner)this.prepare(dt)
 organise(this,dt);centre(this,dt)
 organiseSupport(this)
 for(let p of this.p){
 p.shield=p.contain=false
 if(p.off)continue
 if(this.travel?.leave&&bypass(this,p,dt))continue
 if(p.skill&&skillStep(this,p,dt))continue
 let human=this.humans&&this.own(p)
 if(human)this.humanStep(p,human,dt)
 else if(!this.humans&&p===this.active&&p.slot){
 if(this.receiveRun(p,dt))continue
 if(!this.owner&&this.travel?.target===p&&(this.travel.land||this.travel.age<1.5&&D(p,this.b)<14))receive(this,p,8.6,dt)
 else if(press===1&&recoverBall(this,p,dt))continue
 else if(press===2&&this.owner===p)shieldStep(this,p,m,dt)
 else if(press===2&&this.owner?.side)contain(this,p,m,dt)
 else if(press&&(this.owner?.side||!this.owner&&this.last.side&&landing(this))){const at=this.owner?this.b:landing(this);this.walk(p,at.x,at.z,8.65,dt)}
 else this.move(p,...m,gait(m,run)*pace(this,p),dt)
 }else if(!this.humans&&p===this.active&&p===this.owner)steerKeeper(this,p,m,run,press,dt)
 else this.bot(p,dt,hunters[p.side])
 }
 for(const p of this.p)if(p.stab!==undefined)this.stab(p,dt)
 shoulders(this,dt);jostle(this,dt);makeRoom(this,dt)
 this.ball(dt)
 whistle(this);flag(this)
 if(timeUp(this)){
 if(this.half===1)this.interval=true;else this.over=true;this.fx('end')
 }
 }
 second(){this.interval=false;this.extra=this.lost=0;this.half=2;this.elapsed=0;this.owner=null;rest(this.p);this.start(1)}
}
