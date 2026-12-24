// Stoppage time. Play stops the clock for restarts, so the added minutes stand
// for goals, fouls and cards. The whistle then waits for a promising attack.
export const minute=m=>m.opts.seconds/45
const weight={goal:.7,foul:.5}
// Longest wait for an attack to finish, in seconds of play.
const patience=7
export function stoppage(m,type){m.lost+=weight[type]||0}
// A side is worth waiting for near goal, or with a set piece or a shot going.
export function promising(m){
 if(m.free||m.corner&&!m.corner.taken)return true
 const o=m.owner,t=m.travel
 if(o)return o.slot>0&&o.x*m.dir(o.side)>24
 return !!t?.p&&(t.kind==='shot'||m.b.x*m.dir(t.p.side)>24)&&t.age<2.5
}
export function timeUp(m){
 const {seconds}=m.opts
 if(m.delay||m.elapsed<seconds)return false
 if(!m.extra){
  m.extra=Math.min(4,1+Math.round(m.lost))
  m.fx('added','Temps additionnel : '+m.extra+' min',m.extra)
 }
 const end=seconds+m.extra*minute(m)
 return m.elapsed>=end&&(m.elapsed>=end+patience||!promising(m))
}
// Clock on the scoreboard: 45:00 or 90:00, then the time added.
export function clockText(m){
 const base=m.half*45,sec=Math.floor((m.half-1)*2700+2700*m.elapsed/m.opts.seconds)
 const f=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
 return m.elapsed<m.opts.seconds?f(sec):base+' + '+f(sec-base*60)
}
