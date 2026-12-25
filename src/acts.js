// What a player's body is doing, next to where the player is. The match sets
// `act` when a movement starts; {k,t,s,h} is enough for every screen and for
// the replay to draw the same one. It never decides anything in the match.
// k kind, t seconds since it began, s the leading side (1 left, -1 right),
// ARMS, crossed for the line-up, stay so until the picture changes.
// PUNCH, a goalkeeper's fists, h 1 with one hand.
// CUP, everything around the trophy ceremony, h says what, see ceremony.js.
// h a number the movement may use: a height, or whether the player stays down.
export const [SHOT,PASS,TACKLE,SLIDE,HEADER,STUMBLE,TRIP,DIVE,ROLL,TRAP,KNEES,REGRET,WALL,ARMS,PUNCH,CUP]=Array(16).keys()
export const lasts=[.72,.52,.64,1.16,.8,.88,1.45,1.5,.72,.36,2.2,1.9,1,60,.8,60]
// A goalkeeper's jump starts this long before the ball is in his gloves.
export const contact=.36
// The foot in front at this point of the stride.
export const sides=p=>Math.cos(p.phase||0)<0?1:-1
export function begin(p,k,s=sides(p),h=0){p.act={k,t:0,s:s<0?-1:1,h}}
export function tick(p,dt){
 const a=p.act
 if(!a)return
 a.t+=dt
 // Somebody fouled stays down until play is set up again, a wall stands
 // until the kick.
 if(a.t>=lasts[a.k]&&!(a.k===TRIP&&a.h)&&a.k!==WALL)delete p.act
}
export const doing=(p,...kinds)=>!!p.act&&kinds.includes(p.act.k)
// How far out a tackle holds the ball it has won, until the player is up.
export function reaching({act}){
 if(!act||act.k!==SLIDE&&act.k!==TACKLE)return 0
 const slide=act.k===SLIDE,k=Math.max(0,Math.min(1,(act.t-(slide?.62:.3))/(slide?.35:.25)))
 return (slide?1.02:.98)*(1-k)
}
// Compact form for guests.
export const packActs=ps=>ps.flatMap((p,i)=>p.act?[[i,p.act.k,Math.round(p.act.t*1000)/1000,p.act.s,Math.round(p.act.h*100)/100]]:[])
export const validActs=(list,n)=>Array.isArray(list)&&list.length<=n&&list.every(a=>Array.isArray(a)&&a.length===5&&a.every(Number.isFinite)&&
 Number.isInteger(a[0])&&a[0]>=0&&a[0]<n&&Number.isInteger(a[1])&&a[1]>=0&&a[1]<lasts.length&&a[2]>=0&&a[2]<60)
export function readActs(ps,list){
 for(const p of ps)delete p.act
 for(const [i,k,t,s,h] of list)ps[i].act={k,t,s:s<0?-1:1,h}
}
