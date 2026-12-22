import {Vector3,Quaternion} from 'three'
import {grip} from './throwin.js'

const rest=new Vector3(0,-1,0)
// Solve the shoulder and elbow against the same ball path used by the
// simulation. The forearm segment includes the distance to the palm.
export function throwArms(bones,t){
 const point=grip(t),fade=Math.min(1,2*(2-t))
 for(const side of [-1,1]){
  const j=side<0?5:11
  const aim=new Vector3(-side*.083,point.y-1.392,point.z)
  const d=Math.min(aim.length(),.663),a=.315,b=.349
  const along=(d*d+a*a-b*b)/(2*d)
  aim.normalize()
  const pole=new Vector3(side,.15,.47)
  pole.addScaledVector(aim,-aim.dot(pole)).normalize()
  const elbow=pole.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(aim,along)
  const forearm=aim.multiplyScalar(d).sub(elbow)
  const upper=new Quaternion().setFromUnitVectors(rest,elbow.normalize())
  const lower=new Quaternion().setFromUnitVectors(rest,forearm.normalize().applyQuaternion(upper.clone().invert()))
  bones[j].quaternion.slerp(upper,fade)
  bones[j+1].quaternion.slerp(lower,fade)
  bones[j+2].quaternion.slerp(new Quaternion(),fade)
 }
}
