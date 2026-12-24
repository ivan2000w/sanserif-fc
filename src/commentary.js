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
  Object.assign(this,{m,round,time:0,quiet:0,shot:null,corner:null,steal:null,streak:0,owner:null,deep:null,through:null,
   half:m.half,goals:m.stats.map(s=>s.goals),passes:m.stats[0].passes,ended:false,paused:false,late:false,turn:-1,moving:false,dangerAt:-9})
  if(m.pk){this.say('pkIntro',level.save);return}
  const cup=[ 'introQuarter','introSemi','introFinal'][round]
  this.say(cup||(m.opts.weather===2&&Math.random()<.6?'introRain':'intro'),level.play)
 }
 stop(){this.m=null;this.crowd.pulse(0)}
 // Name of the scoring side, whatever the end being attacked.
 get attacker(){return this.m.attackingSide(this.m.b.x)}
 effect(kind){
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
 // The score is read from the match, so a lost network event changes nothing.
 scored(side){
  const m=this.m,[a,b]=m.stats.map(s=>s.goals),who=m.last,own=who.side!==side
  this.shot=null
  if(side){
   this.crowd.cue('groan')
   this.say([own?'own':this.voice.has('tg'+who.cast)?'tg'+who.cast:'conceded',...(a===b?['levelThem']:own?[]:Math.random()<.4?['conceded']:[])],level.goal)
   return
  }
  this.crowd.cue('roar')
  const row=own?null:m.marks.get(who.id),n=row?.goals||0
  // The scorer is named, then speaker and stand share the name, three times.
  const echo=()=>this.crowd.echo('nom'+who.id)
  const lines=own?['goal']:['g'+who.id,echo]
  const left=m.opts.seconds-m.elapsed
  lines.push(n===3?'hat':n===2&&Math.random()<.7?'brace':m.half===2&&left<15&&a-b<2?'late':a===b?'level':a-b===1&&Math.random()<.6?'lead':a-b>2&&Math.random()<.6?'far':Math.random()<.4?'goal':'after')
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
  if(m.wait||m.delay||m.throwIn){this.crowd.mood(.25);return}
  if(!this.moving){this.moving=true;if(m.half===1)this.say('kick',level.play)}

  const [a,b]=goals,left=m.opts.seconds-m.elapsed,close=Math.abs(a-b)<2,ending=m.half===2&&left<14
  const holder=m.owner||m.last,side=holder.side,depth=m.b.x*m.dir(side)
  const near=Math.max(0,Math.min(1,(depth-12)/32))
  this.crowd.mood(Math.min(1,.22+(side?.45:.75)*near+(ending&&close?.3:0)))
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
   if(Math.random()<.45||!this.say('calm',level.calm))this.crowd.cue('chant')
   this.quiet=0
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
