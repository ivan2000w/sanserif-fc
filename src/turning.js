// How the drawn ball turns. On the grass it rolls exactly as far as it moves;
// in the air it keeps the spin it was struck with. Works from where the ball
// is drawn, so replays and guests see the same.
import {Vector3,Quaternion} from 'three'
const {hypot,min,exp}=Math
// Faster than this the pattern would seem to stand still or turn backwards.
const most=.5
export function turning(ball){
 const spin=new Vector3(),axis=new Vector3(),step=new Quaternion(),was=new Vector3(NaN,0,0)
 return (b,radius,dt)=>{
  const at=ball.position,x=at.x-was.x,y=at.y-was.y,z=at.z-was.z,d=hypot(x,z)
  was.copy(at)
  if(!(d<4)||!(dt>0)||dt>.25)return
  if(at.y<radius+.05)spin.set(z,0,-x).divideScalar(radius*dt)
  else if(hypot(b.sx||0,b.sy||0,b.sz||0)>1)spin.set(b.sx,b.sy,b.sz)
  // Just struck, and nothing known: it leaves with backspin.
  else if(y/dt>2&&spin.x*z-spin.z*x>0)spin.set(-z,0,x).divideScalar(radius*dt).clampLength(0,14)
  else spin.multiplyScalar(exp(-.3*dt))
  const fast=spin.length()
  if(fast<.01)return
  ball.quaternion.premultiply(step.setFromAxisAngle(axis.copy(spin).divideScalar(fast),min(most,fast*dt))).normalize()
 }
}
