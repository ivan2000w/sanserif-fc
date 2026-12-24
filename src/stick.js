// The left stick of a controller. The dead zone is a circle, measured from the
// centre: with one for each axis the direction snaps to straight lines and
// jumps when it leaves them. What is left counts from nothing to full.
const inner=.14,outer=.93
export function stick(x=0,z=0){
 const push=Math.hypot(x,z)
 if(!(push>inner))return [0,0]
 const k=Math.min(1,(push-inner)/(outer-inner))/push
 return [x*k,z*k]
}
