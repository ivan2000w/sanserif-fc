import {endFlight} from './first-touch.js'
import {Vector3,Object3D} from 'three'
import {pose,animate} from './motion.js'
import {looks} from './looks.js'
import {touched} from './offside.js'
import {begin,STUMBLE,HEADER} from './acts.js'
import {clearCalls} from './support.js'
import {ballRadius} from './throwin.js'

// Rest positions in the same order and units as the 17 Blender rig joints.
// Only players near the swept segment need a pose. Reuse a single skeleton.
export const joints=[
 [0,0,0,-1],[0,.13,0,0],[0,.315,0,1],[0,.538,0,2],[0,.624,.012,3],
 ...[-1,1].flatMap(s=>[[s*.197,.481,0,2],[s*.197,.166,0,s<0?5:11],[s*.197,-.093,0,s<0?6:12],
 [s*.096,0,0,0],[s*.096,-.43,0,s<0?8:14],[s*.096,-.86,0,s<0?9:15]])
]
const root=new Object3D(),bones=joints.map(()=>new Object3D()),points=joints.map(()=>new Vector3())
joints.forEach(([x,y,z,parent],i)=>{
 const bone=bones[i]
 bone.position.set(x,y,z)
 if(parent>=0)bone.position.sub(new Vector3(...joints[parent]))
 ;(parent<0?root:bones[parent]).add(bone)
})
const end=new Vector3()
const {sqrt,abs,min,max,hypot}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const lift=.205-ballRadius
function position(p,b,time){
 const away=!!p.tale,{height,width}=p.tale||looks[p.id]
 const build=.96+(width-1)*.8
 const m=pose(p,{},0,time,b,false)
 // Match the direction of the running stride and the height of an aerial duel.
 const jump=p.act?.k===HEADER?.33*Math.sin(Math.PI*clamp(p.act.t/.72,0,1)):p.lift||0
 animate(bones,m)
 root.position.set(p.x+m.shift*Math.cos(p.ang),m.hip*height+jump,p.z-m.shift*Math.sin(p.ang))
 root.rotation.set(0,p.ang,m.dive*1.39,'YXZ')
 root.scale.set(build,height,.986+.61*(width-1))
 root.updateMatrixWorld(true)
 for(let j=0;j<17;j++)points[j].setFromMatrixPosition(bones[j].matrixWorld)
 return away
}

// Earliest time of impact, in the translating frame of each player.
// Endpoint spheres and a finite cylindrical shaft give continuous capsules.
export function contact(match,x0,y0,z0,dt){
 const b=match.b,t=match.travel
 const dx=b.x-x0,dy=b.y-y0,dz=b.z-z0
 if(min(y0,b.y)>2.65)return null
 let first=null
 for(const p of match.p){
  if(p.off||p===match.owner||p===t?.p&&(t.kind==='throw'||t.fresh||t.age<(t.part?.065:.14)))continue
  if(match.owner&&(p.stab!==undefined||p.slide>0))continue
  if(p===t?.skip&&t.age<.08)continue
  const sx=p.vx*dt,sz=p.vz*dt
  const vx=dx-sx,vy=dy,vz=dz-sz
  const reach=p.dive||p.slide?2.12:1.31
  if(abs(p.x-b.x)>reach+abs(vx)||abs(p.z-b.z)>reach+abs(vz))continue
  const a=vx*vx+vy*vy+vz*vz
  if(a<1e-12)continue
  const toon=position(p,b,match.elapsed)
  function capsule(part,P,Q,r){
   const R=r+ballRadius
   const ex=Q.x-P.x,ey=Q.y-P.y,ez=Q.z-P.z
   const x=x0+sx-P.x,y=y0-lift-P.y,z=z0+sz-P.z
   const len=ex*ex+ey*ey+ez*ez
   const u=len?(x*ex+y*ey+z*ez)/len:0
   const du=len?(vx*ex+vy*ey+vz*ez)/len:0
   // Clip an infinite-cylinder hit to the segment. Test both rounded ends too.
   for(let j=len?-1:0;j<=(len?1:0);j++){
    const alpha=j===-1?u:j,beta=j===-1?du:0
    const ox=x-alpha*ex,oy=y-alpha*ey,oz=z-alpha*ez
    const ax=vx-beta*ex,ay=vy-beta*ey,az=vz-beta*ez
    const A=ax*ax+ay*ay+az*az,B=ox*ax+oy*ay+oz*az,C=ox*ox+oy*oy+oz*oz-R*R
    const disc=B*B-A*C
    if(A<1e-12||B>=0||disc<0)continue
    const f=max(0,(-B-sqrt(disc))/A)
    if(f>1||first&&first.f<=f)continue
    if(j===-1&&(u+du*f<0||u+du*f>1))continue
    if(j===0&&u+du*f>0||j===1&&u+du*f<1)continue
    const nx=ox+ax*f,ny=oy+ay*f,nz=oz+az*f
    const norm=hypot(nx,ny,nz)
    if(norm<1e-7)continue
    first={p,part,f,x:x0+dx*f,y:y0+dy*f,z:z0+dz*f,nx:nx/norm,ny:ny/norm,nz:nz/norm}
   }
  }
  capsule('torso',points[0],points[2],toon?.198:.168)
  capsule('chest',points[2],points[3],.153)
  capsule('chest',points[5],points[11],.109)
  end.set(0,toon?.157:.11,.02).applyMatrix4(bones[4].matrixWorld)
  capsule('head',points[4],end,toon?.189:.123)
  for(const j of [5,11]){
   capsule('arm',points[j],points[j+1],.064)
   capsule('arm',points[j+1],points[j+2],.051)
   end.set(0,-.118,0).applyMatrix4(bones[j+2].matrixWorld)
   capsule('hand',points[j+2],end,p.slot?.055:.103)
   capsule('thigh',points[j+3],points[j+4],.089)
   capsule('shin',points[j+4],points[j+5],.067)
   end.set(0,-.012,.179).applyMatrix4(bones[j+5].matrixWorld)
   capsule('boot',points[j+5],end,.078)
  }
 }
 return first
}

export function deflect(m,hit,dt){
 const {p,part,f,nx,ny,nz}=hit,b=m.b
 const vx=b.vx-p.vx,vz=b.vz-p.vz,vy=b.vy
 const approach=min(0,vx*nx+vy*ny+vz*nz)
 const boot=part==='boot'||part==='shin'
 const rebound=boot?.59:part==='head'?.54:part==='hand'?.31:.38
 const tangent=clamp(.93+.006*approach,.68,.93)
 const kick=-(rebound+tangent)*approach
 b.vx=p.vx+tangent*vx+kick*nx
 b.vz=p.vz+tangent*vz+kick*nz
 b.vy=tangent*vy+kick*ny
 const left=(1-f)*dt
 b.x=hit.x+nx*.004+b.vx*left;b.z=hit.z+nz*.004+b.vz*left
 b.y=hit.y+ny*.004+b.vy*left
 if(b.y<.205){b.y=.205;b.vy=max(0,-b.vy*.28)}
 // Tangential friction takes spin off the incoming ball. Give a
 // glancing block some sidespin in the new direction of travel.
 b.sx=(b.sx||0)*.35;b.sz=(b.sz||0)*.35
 b.sy=clamp((b.sy||0)*.45+1.3*(nx*vz-nz*vx),-55,55)
 const shot=m.travel?.kind==='shot',skip=m.owner
 if(shot&&p.slot&&-approach>14&&!p.act)begin(p,STUMBLE)
 if(shot&&!p.slot&&p.side!==m.last.side)m.mark(p,'saves')
 p.block=max(p.block,shot?.22:.1)
 touched(m,p);clearCalls(m)
 m.last=p;m.owner=null;m.guard=0;m.corner=m.setup=m.settle=m.roll=m.pressPlan=null
 endFlight(m)
 m.travel={kind:'loose',p,age:0,part,skip,target:null,lead:null,land:null,through:false}
 m.fx(p.slot?'block':'save',p.slot?undefined:'Parade !')
}
