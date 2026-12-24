// Match commentary and crowd cues. This file only watches the match, so it
// works the same for the host, for guests and for solo play. The sounds
// themselves are played by atmosphere.js.
const pickOne=list=>list[Math.floor(Math.random()*list.length)]
// Higher levels interrupt lower ones. Equal levels wait their turn or are dropped.
export const level={calm:1,play:2,shot:3,save:4,goal:5,end:6}

export class Commentator{
 // voice: {say(keys,level),busy,has(key),count(kind)}   crowd: {cue(name),echo(name),mood(value),pulse(on)}
 constructor(voice,crowd){this.voice=voice;this.crowd=crowd;this.m=null;this.used=new Map()}
 // A variant of a line, never the same one twice in a row.
 line(kind){
  const n=this.voice.count(kind)
  if(!n)return null
  let ids=Array.from({length:n},(_,i)=>kind+i).filter(k=>k!==this.used.get(kind))
  if(!ids.length)ids=[kind+0]
  const key=pickOne(ids)
  this.used.set(kind,key)
  return key
 }
 say(kinds,priority,chance=1){
  if(Math.random()>chance)return false
  // A function in the list lets the crowd answer before the next line.
  const keys=[].concat(kinds).map(k=>typeof k==='function'||/\d$/.test(k)?k:this.line(k)).filter(Boolean)
  if(!keys.length||!this.voice.say(keys,priority))return false
  this.quiet=0
  return true
 }
 begin(m,{round=null}={}){
  Object.assign(this,{free:null,freed:-9,m,round,time:0,quiet:0,shot:null,corner:null,steal:null,streak:0,owner:null,deep:null,through:null,
   half:m.half,goals:m.stats.map(s=>s.goals),passes:m.stats[0].passes,ended:false,paused:false,joy:-1,gloom:-1,sing:9,late:false,turn:-1,moving:false,dangerAt:-9})
  if(m.pk){this.say('pkIntro',level.save);return}
  const cup=[ 'introQuarter','introSemi','introFinal'][round]
  // In the cup, the star of the rival team gets a word too.
  this.say(cup?m.rival.star?[cup,'introStar'+round]:cup:(m.opts.weather===2&&Math.random()<.6?'introRain':'intro'),level.play)
 }
 stop(){this.m=null;this.crowd.pulse(0)}
 // Name of the scoring side, whatever the end being attacked.
 get attacker(){return this.m.attackingSide(this.m.b.x)}
 effect(kind,code=0){
  const m=this.m
  if(!m)return
  if(m.pk){
   if(kind!=='save'&&kind!=='goal')return
   const theirs=m.pk.turn%2,scored=kind==='goal'
   this.crowd.cue(scored?theirs?'groan':'roar':theirs?'roar':'groan')
   this.say(theirs?scored?'pkConceded':'pkSave':scored?'pkGoal':'pkMiss',level.goal)
   return
  }
  if(kind==='shot'){
   const side=(m.owner||m.last).side
   this.shot={side,at:this.time}
   this.crowd.cue('swell')
   if(!side)this.say('shot',level.shot,.75)
  }else if(kind==='tackle')this.steal=this.time
  else if(kind==='foul'&&code===6){this.shot=null;this.crowd.cue(m.last.side?'cheer':'groan')}
  else if(kind==='foul')this.foul(m.last.side,code%3,code>=3)
  else if(kind==='added')this.say('added'+(Math.max(1,Math.min(4,m.extra||code))-1),level.save)
  else if(kind==='save'){
   const theirs=this.attacker
   this.shot=null
   this.crowd.cue(theirs?'cheer':'ooh')
   this.say(theirs?'saveUs':'saveThem',level.save)
  }else if(kind==='post'){
   this.shot=null;this.crowd.cue('ooh');this.say('post',level.save)
  }else if(kind==='clear'){
   if(this.shot&&this.time-this.shot.at<2.5&&this.shot.side===this.attacker){
    this.crowd.cue(this.shot.side?'cheer':'ooh')
    if(!this.shot.side)this.say('wide',level.save)
   }
   this.shot=null
  }else if(kind==='restart'&&Math.abs(m.b.x)>52){
   // Often follows a save, so wait for that call to finish.
   this.corner={side:this.attacker,until:this.time+4}
   if(!this.attacker)this.crowd.cue('clap')
  }
 }
 // The last player on the ball is the one who was fouled.
 foul(side,card,penalty){
  const m=this.m,o=m.last
  this.shot=this.steal=null
  this.crowd.cue(side||!penalty&&card<2?'groan':'cheer')
  if(penalty||card===2){
   this.say([...(penalty?[side?'penAgainst':'penFor']:[]),...(card===2?[side?'redUs':'redThem']:[])],level.goal)
   return
  }
  if(card){this.say(side?'yellowUs':'yellowThem',level.save);return}
  const near=m.teams[1].reduce((a,b)=>Math.hypot(b.x-o.x,b.z-o.z)<Math.hypot(a.x-o.x,a.z-o.z)?b:a)
  const own={0:'foulBear',2:'foulTortoise',5:'foulWolf',10:'foulSanta'}[near.cast]
  this.say(side?'foulAgainst':own&&Math.random()<.5?own:'foulFor',level.save,.85)
 }
 // The score is read from the match, so a lost network event changes nothing.
 scored(side){
  const m=this.m,[a,b]=m.stats.map(s=>s.goals),who=m.last,own=who.side!==side
  this.shot=null
  if(side){
   this.gloom=this.time+9;this.joy=-1
   this.crowd.cue('groan')
   this.say([own?'own':this.voice.has('tg'+who.cast)?'tg'+who.cast:'conceded',...(a===b?['levelThem']:own?[]:Math.random()<.4?['conceded']:[])],level.goal)
   return
  }
  this.joy=this.time+15;this.gloom=-1;this.sing=this.time+16
  this.crowd.cue('roar')
  const row=own?null:m.marks.get(who.id),n=row?.goals||0
  // The scorer is named, then speaker and stand share the name, three times.
  const echo=()=>this.crowd.echo('nom'+who.id)
  const lines=own?['goal']:['g'+who.id,echo]
  const left=m.opts.seconds-m.elapsed,dead=!own&&this.time-this.freed<2.5&&this.free?.p===who&&this.free
  lines.push(dead?dead.penalty?'penGoal':'freeGoal':n===3?'hat':n===2&&Math.random()<.7?'brace':m.half===2&&left<15&&a-b<2?'late':a===b?'level':a-b===1&&Math.random()<.6?'lead':a-b>2&&Math.random()<.6?'far':Math.random()<.4?'goal':'after')
  if(!this.say(lines,level.goal)&&!own)echo()
 }
 finish(){
  const m=this.m,[a,b]=m.stats.map(s=>s.goals)
  this.crowd.echo(null)
  if(m.over){
   this.ended=true
   this.crowd.cue(a>b?'roar':a<b?'groan':'applause')
   this.say(a>b?this.round===2?'champion':'win':a<b?'loss':'draw',level.end)
  }else{
   this.crowd.cue('applause')
   this.say(a>b?'halfUp':a<b?'halfDown':'halfLevel',level.end)
  }
 }
 replay(){this.say('replay',level.save,.8)}
 tick(dt){
  const m=this.m
  if(!m||this.ended)return
  this.time+=dt
  if(!this.voice.busy)this.quiet+=dt
  const goals=m.stats.map(s=>s.goals)
  if(!m.pk)for(const side of [0,1])if(goals[side]>this.goals[side])this.scored(side)
  this.goals=goals
  if(m.over||m.interval){
   if(!this.paused){this.paused=true;this.crowd.pulse(0);this.finish()}
   return
  }
  this.paused=false
  if(m.pk)return this.duel()
  if(m.half!==this.half){this.half=m.half;this.say('second',level.save)}
  if(this.corner&&!this.voice.busy){
   if(this.time<this.corner.until)this.say(this.corner.side?'cornerThem':'corner',level.play,.85)
   this.corner=null
  }
  // Hold the breath over a free kick within range or a penalty.
  if(m.free&&!m.delay){
   if(!this.free||this.time-this.freed>.5)this.free={p:m.free.p,penalty:m.free.penalty,said:false}
   this.freed=this.time
   if(m.free.direct||m.free.penalty){
    this.crowd.mood(.08);this.crowd.pulse(1.1)
    if(!this.free.said&&!m.free.penalty&&!this.voice.busy)this.free.said=this.say(m.free.side?'freeAgainst':'freeFor',level.play)
    return
   }
  }
  // A goal keeps the ground loud, or quiet, long after the ball went in.
  const after=this.time<this.joy?Math.min(1,.45+(this.joy-this.time)/16):0,floor=this.time<this.gloom?.05:Math.max(.25,after)
  if(m.wait||m.delay||m.throwIn){this.crowd.pulse(0);this.crowd.mood(floor);return}
  if(!this.moving){this.moving=true;if(m.half===1)this.say('kick',level.play)}

  const [a,b]=goals,left=m.opts.seconds-m.elapsed,close=Math.abs(a-b)<2,ending=m.half===2&&left<14
  const holder=m.owner||m.last,side=holder.side,depth=m.b.x*m.dir(side)
  const near=Math.max(0,Math.min(1,(depth-12)/32))
  this.crowd.mood(Math.min(1,Math.max(after,this.time<this.gloom?.08:.22)+(side?.45:.75)*near+(ending&&close?.3:0)))
  this.crowd.pulse(ending&&close?1+(14-left)/20:0)

  if(ending&&close&&!this.late){
   this.late=true
   this.crowd.cue('clap')
   this.say(a<b?'finishDown':a>b?'finishTight1':'finishTight0',level.shot)
  }
  if(this.steal!==null&&m.owner){
   if(this.time-this.steal<.6&&!this.voice.busy)this.say(side?'lost':'steal',level.play,.3)
   this.steal=null
  }
  // Completed Sanserif passes without losing the ball.
  if(m.owner?.side===1)this.streak=0
  this.streak+=Math.max(0,m.stats[0].passes-this.passes);this.passes=m.stats[0].passes
  if(this.streak>=5&&this.say('passes',level.play,.8))this.streak=0
  if(m.travel&&m.travel!==this.through&&m.travel.through===true&&!m.travel.p?.side)this.say('through',level.play,.45)
  this.through=m.travel

  // One call each time a team arrives in front of goal.
  const zone=near>.56&&Math.abs(m.b.z)<23?side:null
  if(zone!==null&&zone!==this.deep&&m.owner&&this.time-this.dangerAt>5){
   this.dangerAt=this.time
   const name=side?'tn'+holder.cast:'n'+holder.id
   this.say(Math.random()<.55&&this.voice.has(name)?name:side?'threat':'danger',level.play)
  }
  if(m.owner)this.deep=zone
  if(this.quiet>7&&near<.4){
   this.say('calm',level.calm,.7)
   this.quiet=0
  }
  // The stand sings while nothing happens, more often when its team is ahead.
  if(this.time>this.sing&&near<.45&&this.time>this.gloom&&!(this.shot&&this.time-this.shot.at<3)){
   this.crowd.cue('chant');this.sing=this.time+(a>b?17:24)+Math.random()*10
  }
 }
 duel(){
  const d=this.m.pk
  this.crowd.mood(d.stage==='aim'?.05:.35)
  this.crowd.pulse(d.stage==='result'?0:1.15)
  if(d.stage==='aim'&&d.turn!==this.turn){
   this.turn=d.turn
   if(d.turn)this.say(d.turn%2?'pkFace':'pkAim',level.play,.65)
  }
 }
}
