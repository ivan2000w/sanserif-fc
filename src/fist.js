import {BufferAttribute} from 'three'

// The hands of the body mesh are open and have a single bone. For a clenched
// fist, bend the fingers round their knuckles once and keep the result as a
// second set of points on the same bones. Half a heart is made the same way.
const {sin,cos,hypot,min,max}=Math
const ease=t=>{t=max(0,min(1,t));return t*t*(3-2*t)}
// Direction of a finger, from straight down to curled in, `s` metres past
// the knuckle.
const bend=s=>1.5*ease(s/.016)+1.55*ease((s-.026)/.016)+.95*ease((s-.052)/.014)
const steps=120,length=.12
const path=bend=>{const line=[[0,0]];for(let i=1;i<=steps;i++){const a=bend((i-.5)/steps*length),[l,t]=line[i-1],d=length/steps;line.push([l+cos(a)*d,t+sin(a)*d])}return line}
// For the heart the fingers go round in one arc and the thumb stands away from
// the palm. `lean` is how far the hand tips over, `middle` how far its wrist is
// from the middle of the heart.
const arch=s=>2.75*ease((s-.012)/.075)
export const heart={lean:.85,middle:.121}
const poses={fist:{bend,line:path(bend),along:1.1},heart:{bend:arch,line:path(arch),along:1}}

export function clenched({geometry,joints,spread},pose='fist'){
 const {bend,line,along:reach}=poses[pose],round=pose==='heart'
 const g=geometry.attributes,n=g.position.count,p=g.position.array.slice(),normal=g.normal.array.slice(),hand=new Uint8Array(n)
 const C=cos(spread),S=sin(spread)
 for(let i=0;i<n;i++){
  let side=0
  for(let j=0;j<4;j++)if(g.skinWeight.array[i*4+j]>.5)side=g.skinIndex.array[i*4+j]===7?-1:g.skinIndex.array[i*4+j]===13?1:side
  if(!side)continue
  hand[i]=1
  const shoulder=joints[side<0?5:11].position,wrist=joints[side<0?7:13].position
  // Let the arm hang: l runs down the hand, t towards the palm, z to the thumb.
  const X=-side*(p[3*i]-shoulder.x),Y=p[3*i+1]-shoulder.y
  let l=wrist.y-shoulder.y-(X*S+Y*C),t=X*C-Y*S+side*(wrist.x-shoulder.x),z=p[3*i+2]
  if(l<.117&&z>0&&t>(l>.07?.032:.02)){
   if(round){
    // Turned about its root until it points away from the palm.
    const u=ease((l-.034)/.03),a=l-.04,b=t-.02,c=z-.02
    // Its own axis was (.77,.38,.5) along the hand, to the palm and forward.
    const s=.77*a+.38*b+.5*c,ra=a-.77*s,rb=b-.38*s,rc=c-.5*s,k=min(1.1,.93+s)
    l+=(.04+.32*s*k-rb*.9+ra*.3-l)*u;t+=(.02+.95*s*k+ra*.5-t)*u;z+=(.012-.1*s+rc-z)*u
   }else{
    // The thumb folds across the fingers.
    const u=ease((l-.04)/.065)
    z-=.062*u;t-=.45*max(0,t-.012)*u;l-=.004*u
   }
  }else{
   const knuckle=.09-.22*max(0,-z-.02),s=l-knuckle
   if(s>0){
    // Distance to the middle of the finger, which already bends a little.
    const middle=.002+.05*(s/.085)**1.25,off=max(-.0095,min(.0095,t-middle)),along=min(length,s*reach)
    const at=along/length*steps,k=min(steps-1,Math.floor(at)),f=at-k,a=bend(along)
    l=knuckle+line[k][0]+(line[k+1][0]-line[k][0])*f-sin(a)*off
    t=.002+line[k][1]+(line[k+1][1]-line[k][1])*f+cos(a)*off
    z+=(-.004-z)*(round?.35:.2)*ease(s/.03)
   }
  }
  const x=t-side*(wrist.x-shoulder.x),y=wrist.y-shoulder.y-l
  p[3*i]=shoulder.x-side*(x*C+y*S);p[3*i+1]=shoulder.y-x*S+y*C;p[3*i+2]=z
 }
 // New normals for the hands, shared by points in the same place.
 const sums=new Map(),index=geometry.index.array,key=i=>[0,1,2].map(j=>Math.round(g.position.array[3*i+j]*1e4)).join()
 for(let k=0;k<index.length;k+=3){
  const [a,b,c]=[index[k]*3,index[k+1]*3,index[k+2]*3]
  if(!hand[a/3]&&!hand[b/3]&&!hand[c/3])continue
  const [ux,uy,uz]=[0,1,2].map(j=>p[b+j]-p[a+j]),[vx,vy,vz]=[0,1,2].map(j=>p[c+j]-p[a+j])
  const face=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]
  for(const i of [a/3,b/3,c/3]){const q=key(i),sum=sums.get(q)||[0,0,0];sums.set(q,sum.map((v,j)=>v+face[j]))}
 }
 for(let i=0;i<n;i++){
  const sum=hand[i]&&sums.get(key(i)),d=sum&&hypot(...sum)
  if(d)for(let j=0;j<3;j++)normal[3*i+j]=sum[j]/d
 }
 return {position:new BufferAttribute(p,3),normal:new BufferAttribute(normal,3)}
}
