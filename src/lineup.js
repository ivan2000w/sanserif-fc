// The line-up on television: before kick-off the eleven are presented in front
// of a wall in the club's colours, one line of the team after the other. They
// step up to the camera and cross their arms. The wall is in backdrop.js.
import {ARMS} from './acts.js'

const {sin,cos,abs,max,min,tan,atan2,PI}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),mix=(a,b,k)=>a+(b-a)*k
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}

export const lines={
 keeper:{time:3.2,line:0,title:'Gardien'},
 defence:{time:3.9,line:1,title:'Défense'},
 midfield:{time:3.7,line:2,title:'Milieu'},
 attack:{time:3.9,line:3,title:'Attaque'},
 visitors:{time:4.6,side:1}
}
const fov=24,upright=aspect=>aspect<1
const stride=1.35,away=1.2
// When player i steps up and when the arms cross.
const enters=(i,n,all)=>all?.05*(i%6):.12+.2*i*min(1,4/n)
const crosses=(i,n,all)=>enters(i,n,all)+.62

// Who is in the picture, from left to right, and where they stand.
export function presented(m,name,aspect){
 const {line,side=0}=lines[name],all=!!side,narrow=upright(aspect)
 const team=m.teams[side].filter(p=>!p.off&&(all||p.post.line===line))
 if(!all)team.sort((a,b)=>a.post.z-b.post.z)
 const n=team.length,gap=all?(narrow?.62:.74):narrow?.6:.7
 return team.map((p,i)=>{
  // The visitors pose in two rows, the back one looking through the gaps.
  const row=all&&i<n/2?1:0,first=Math.ceil(n/2),count=all?(row?first:n-first):n,k=all&&!row?i-first:i
  const u=k-(count-1)/2
  return {p,i,x:u*gap*(row?1.2:1)+(n===1&&!narrow?.42:0),z:-row*.95-(narrow&&!all?.34*(k%2):.1*abs(u)),ang:-.09*u*(all?.6:1),at:enters(i,n,all),cross:crosses(i,n,all),row}
 })
}
function frame(cast,all,aspect){
 const wide=2*max(...cast.map(c=>abs(c.x)))+(upright(aspect)?.85:1)
 const tall=upright(aspect),h=max(all?2.2:tall?2.75:cast.length===1?1.36:1.6,wide/aspect)
 // Upright pictures keep room for the title above the heads.
 return {h,y:max(.7,(all?2.3:tall?2.4:cast.length>2?2.2:1.99)-h/2),r:h/2/tan(fov*PI/360)}
}
// Place of a player in the picture, in percent from the left.
export function cards(m,name,aspect){
 const cast=presented(m,name,aspect),{h}=frame(cast,name==='visitors',aspect)
 return cast.map(({p,x,cross})=>({p,left:50+x/(h*aspect)*100,at:cross}))
}
export function staged(m,name,t,aspect){
 const {time,side=0}=lines[name],cast=presented(m,name,aspect),{h,y,r}=frame(cast,!!side,aspect)
 const push=mix(1.06,.99,ease(t/time)),drift=mix(-.12,.12,t/time)*min(1,aspect)
 const at=[drift,y+.04,r*push],places=new Map()
 for(const {p,x,z,ang,at:from,cross} of cast){
  const u=clamp((t-from)/(away/stride*1.5)),left=away*(1-u)**1.5,v=left>.01&&t>from?stride*(1-u)**.5:0
  places.set(p,{x,z:z-left,ang,vx:0,vz:v,act:{k:ARMS,t:t-cross,s:abs(p.id||p.no)%3?-1:1,h:atan2(at[0]-x,at[2]-z)-ang}})
 }
 // Everybody else waits behind the camera.
 m.p.forEach((p,i)=>{if(!places.has(p)&&!p.off)places.set(p,{x:(i%8-3.5)*1.1,z:r+3+Math.floor(i/8)*1.1,ang:PI,vx:0,vz:0})})
 return {places,film:{at,to:[drift*.4,y,0],fov,set:side},eyes:at}
}

// Arms crossed, chest out, chin up. `s` says which forearm lies on top. `by`
// lends the limbs of acting.js.
export function folded(by,s,{t,s:top},k,clock,id){
 const breath=sin(clock*1.9+id)*.006,settle=ease((t-.45)/.5)
 by.solve(s)
 const feet=[-1,1].map(q=>{const a=by.ankle(q);a[0]+=q*.02*k;return a})
 s.root[1]-=.006*k
 by.turn(s,1,-.05*k,0,.02*top*k);by.turn(s,2,-.03*k+breath,0,0)
 by.solve(s)
 for(const i of [0,1])by.limb(s,i?14:8,by.at(...feet[i]),null,{x:i?.22:-.22,y:0,z:1})
 by.hands(s,q=>q===top?[-q*.1,-.085+breath,.215]:[-q*.075,-.135+breath,.15],q=>[q,-.6,-.12],k)
 // One hand holds the other arm, the other one is tucked in under it.
 by.wrist(s,top,[0,1,0],-top*.6*k);by.wrist(s,top,[0,0,1],top*.25*k);by.wrist(s,-top,[0,1,0],top*.5*k)
}
// Eyes down on the way in, then up into the camera, which is `h` to the side.
export function gazing(by,s,{t,h},id){
 const up=ease((t+.35)/.5)
 by.face(s,h*up+.04*sin(id*3.7)*(1-up),mix(.24,-.03,up),.045*sin(id*2.4)*up,1)
}
