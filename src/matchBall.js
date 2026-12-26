import * as T from 'three'

// The planes of a truncated icosahedron divide a round ball into twelve
// pentagons and twenty hexagons. Bake the bending seams once, not per frame.
export function matchBall(){
 const shape=new T.IcosahedronGeometry(1,0),points=shape.attributes.position
 const panels=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 for(let i=0;i<points.count;i+=3){
  a.fromBufferAttribute(points,i);b.fromBufferAttribute(points,i+1);c.fromBufferAttribute(points,i+2)
  for(const v of [a,b,c]){
   if(!panels.some(f=>f.dark&&f.n.distanceToSquared(v)<1e-6))
    panels.push({n:v.clone(),dark:true,scale:3/(2+a.dot(b))})
  }
  const n=a.clone().add(b).add(c).normalize()
  panels.push({n,dark:false,scale:1/n.dot(a)})
 }
 shape.dispose()
 const w=768,h=w/2,paint=new Uint8Array(w*h*4),relief=new Uint8Array(w*h*4)
 for(const f of panels)f.n.multiplyScalar(f.scale)
 for(let j=0;j<h;j++){
  const theta=(1-(j+.5)/h)*Math.PI,y=Math.cos(theta),r=Math.sin(theta)
  for(let i=0;i<w;i++){
   const phi=(i+.5)*Math.PI*2/w,x=-r*Math.cos(phi),z=r*Math.sin(phi)
   let first=0,next=0,dark=false
   for(const f of panels){
    const n=f.n,t=x*n.x+y*n.y+z*n.z
    if(t>first){next=first;first=t;dark=f.dark}
    else if(t>next)next=t
   }
   const seam=Math.min(1,(first-next)*66),k=(i+j*w)*4
   const ink=dark?(first<1.115?0xd6ad5e:0x0d2141):0xf4f7fa
   const grain=(i*73+j*31+i*j*13)%19
   for(let t=0;t<3;t++){
    paint[k+t]=Math.min(255,((ink>>(16-8*t))&255)*(.34+.63*seam)+grain*.37)
    relief[k+t]=Math.min(255,53+seam*171+grain)
   }
   paint[k+3]=relief[k+3]=255
  }
 }
 function texture(data){
  const t=new T.DataTexture(data,w,h)
  t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
 }
 const map=texture(paint);map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshStandardMaterial({map,bumpMap:texture(relief),roughness:.49,bumpScale:.0013})
 const orb=new T.Mesh(new T.SphereGeometry(.15,36,24),mat)
 orb.castShadow=true
 return orb
}
