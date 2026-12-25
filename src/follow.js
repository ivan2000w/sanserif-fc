// The camera glides. It follows like a weight on a spring that never swings
// past: neither its place nor its speed can jump, whatever the ball does. The
// look ahead of the play is eased in too, since a pass changes the speed of
// the ball from one moment to the next.
export function glide(time){
 let x=0,v=0
 return {
  get at(){return x},get speed(){return v},
  jump(to){x=to;v=0;return x},
  to(goal,dt){
   const w=2/time,n=Math.max(1,Math.ceil(dt/.02)),h=dt/n
   for(let i=0;i<n;i++){
    const e=Math.exp(-w*h),gap=x-goal,c=(v+w*gap)*h
    v=(v-w*c)*e;x=goal+(gap+c)*e
   }
   return x
  }
 }
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export function follower(){
 const x=glide(.34),z=glide(.34),ax=glide(.3),az=glide(.3)
 return {
  // Where to look at for this ball, with the owner's speed or its own.
  open(b,owner,active,dt,cut){
   const from=owner||b,go=cut?'jump':'to'
   const lx=ax[go](clamp(from.vx||0,-20,20)*.3,dt),lz=az[go](clamp(from.vz||0,-20,20)*.26,dt)
   return [clamp(b.x*.92+active.x*.08+lx,-48,48),clamp(b.z*.94+active.z*.06+lz,-30.5,30.5)]
  },
  move(goal,dt,cut){return cut?[x.jump(goal[0]),z.jump(goal[1])]:[x.to(goal[0],dt),z.to(goal[1],dt)]}
 }
}
