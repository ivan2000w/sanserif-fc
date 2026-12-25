// What players do while they stand and the play is elsewhere: hands on the
// hips, a look over the shoulder, a call to a team-mate, a breather. Close to
// the ball they stay on their toes. Follows from the clock and the player
// alone, so that everybody online sees the same.
const {sin,PI,floor,max,min}=Math
const ease=u=>{u=max(0,min(1,u));return u*u*(3-2*u)}
const dice=(a,b)=>{const x=sin(a*127.1+b*311.7)*43758.5453;return x-floor(x)}
export const PLAIN=0,HIPS=1,LOOK=2,CALL=3,KNEES=4
const lasts=[0,3.6,1.5,1.5,3.2]
// Which habit it is now, how far it is in, and on which side.
export function habit(id,clock,far){
 const every=4+1.4*dice(id,3),n=floor(clock/every+dice(id,7)),t=(clock/every+dice(id,7)-n)*every
 const u=dice(n,id+.5),k=u<.3?HIPS:u<.6?LOOK:u<.72?CALL:u<.82?KNEES:PLAIN
 // Nobody takes a breather near the play.
 if(k===PLAIN||t>lasts[k]||(k===KNEES?far<26:far<15))return {k:PLAIN,w:0,q:1}
 const lead=k===CALL?.28:.5
 return {k,w:ease(t/lead)*ease((lasts[k]-t)/lead),q:dice(n,id+9.1)<.5?-1:1,t}
}
// `rest` is 1 for somebody who stands still, `far` the way to the ball.
export function wait(by,s,o,{rest,far,clock,dt,id,jump}){
 // Whoever sets off or gets the ball drops it at once.
 const set=o.waits??={k:0,w:0,q:1},now=rest>.9?habit(id,clock,far):{k:0,w:0,q:1}
 if(jump)set.w=0
 if(now.k!==set.k&&set.w<.02)Object.assign(set,{k:now.k,q:now.q})
 set.w+=max(-dt/.18,min(dt/.3,(now.k===set.k?now.w:0)-set.w))
 const {k,q}=set,w=set.w=max(0,set.w)
 // On the toes: from one foot to the other, knees springing.
 const toes=rest*ease((19-far)/6)
 if(toes>.02){const a=clock*(4.1+.5*sin(id*2.3))+id;by.crouch(s,(.035+.02*sin(a*2))*toes,.01*toes,.06*toes,.065*sin(a)*toes)}
 if(w<.01)return
 if(k===HIPS){
  by.crouch(s,.01*w,0,-.04*w,q*.045*w)
  // Both hands, or one while the other arm hangs.
  by.hands(s,e=>[e*.185,.09,.0],e=>[e,-.05,-.55],w,0,dice(id,q)<.55?[-1,1]:[q])
 }else if(k===LOOK){
  by.turn(s,1,0,q*.16*w,0);by.turn(s,2,0,q*.2*w,0);by.turn(s,3,0,q*.3*w,0);by.turn(s,4,.02*w,q*.55*w,0)
 }else if(k===CALL){
  by.turn(s,2,0,-q*.12*w,0);by.hands(s,()=>[q*(.34+.04*sin(clock*9)),.1,.44],()=>[q,-1,0],w,2,[q])
 }else if(k===KNEES){
  by.crouch(s,.07*w,-.1*w,.95*w,0);by.turn(s,4,-.42*w,0,0)
  by.solve(s);const at=[8,14].map(i=>by.at(by.P[i+1].x+(i<9?-.075:.075),by.P[i+1].y+.13,by.P[i+1].z+.05).clone())
  for(const e of [-1,1])by.arm(s,e,at[e<0?0:1],by.at(e*.35,0,-1),w)
 }
}
