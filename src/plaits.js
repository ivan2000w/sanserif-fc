import * as T from 'three'

// Cross-sections sampled along the scalp of the number 9 mesh, in millimetres.
// The final points continue past the nape, clear of the neck and collar.
const paths=[
 [10,[[66,87],[87,70],[101,48],[108,24],[111,0],[109,-25],[98,-48],[82,-66],[62,-79],[39,-87],[15,-90],[-9,-87]]],
 [30,[[64,83],[83,66],[96,45],[103,23],[107,0],[104,-24],[95,-45],[79,-63],[60,-76],[38,-83],[16,-86],[-7,-84]]],
 [48,[[59,73],[75,58],[87,40],[94,20],[98,0],[96,-21],[87,-41],[73,-57],[56,-68],[36,-75],[16,-78],[-5,-76]]],
 [64,[[51,58],[63,45],[73,32],[80,17],[83,0],[82,-18],[75,-34],[63,-47],[49,-56],[33,-62],[16,-65],[-2,-64]]]
]
export function plaits(){
 const p=[],colors=[],indices=[],segments=76,ring=8
 for(const side of [-1,1])for(const [x,row] of paths){
  const a=side*x
  const route=row.map(([y,z],j)=>new T.Vector3(a,y,z).addScaledVector(new T.Vector3(a,y-18,z).normalize(),j?3:-1))
  route.push(new T.Vector3(a*.88,-46,-94+x*.18),new T.Vector3(a*.79,-81,-98+x*.14),new T.Vector3(a*.76+4,-112+.35*x+side*4,-102))
  const curve=new T.CatmullRomCurve3(route)
  const {normals,binormals}=curve.computeFrenetFrames(segments,false)
  for(let i=0;i<=segments;i++){
   const t=i/segments,c=curve.getPointAt(t)
   const r=Math.min(1,.45+10*t,.07+10*(1-t))*(6.2-2.3*t)
   for(let j=0;j<ring;j++){
    const angle=2*Math.PI*j/ring,twist=i*1.98+x*.1
    const weave=Math.cos(3*angle+twist),k=p.length/3
    const radius=r*(1+.17*weave+.045*Math.sin(twist*1.5))
    const point=c.clone().addScaledVector(normals[i],radius*Math.cos(angle)).addScaledVector(binormals[i],radius*Math.sin(angle))
    p.push(point.x*.001,point.y*.001,point.z*.001)
    const tone=.008+.004*weave+.0015*Math.sin(twist)
    colors.push(tone,tone*.72,tone*.64)
    if(i){
     const next=k+(j===ring-1?1-ring:1)
     indices.push(k-ring,next-ring,k,next-ring,next,k)
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices)
 g.computeVertexNormals()
 g.userData.plaits=true
 return g
}
