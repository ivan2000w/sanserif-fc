import * as T from 'three'
import {printKit,homeShirt} from './kit.js'

// A shirt held up by its shoulders, or whirled overhead by one hand. The print
// is that of the real kit: name and number to the front, the chest behind.
const {sin,cos,PI,abs,max}=Math
const across=12,down=9,half=.275,long=.6
export function jersey(scene,tex){
 const at=[],back=[],front=[],index=[]
 const point=(x,y)=>{
  // 1.2 mm to the pixel, as in kit.js. The top of the cloth is 30 pixels down.
  const px=x/.0012,v=1-(34-y/.0012*.97)/512
  at.push(x,y,0);back.push((768+px*.98)/1024,v);front.push((256-px*.98)/1024,v)
  return at.length/3-1
 }
 for(let j=0;j<=down;j++)for(let i=0;i<=across;i++){
  const u=i/across*2-1,v=j/down,collar=v?0:-.05*max(0,1-(u/.36)**2),slope=-.045*abs(u)*(1-v)
  point(u*half*(1-.05*sin(PI*v)),-v*long+collar+slope)
 }
 for(let j=0;j<down;j++)for(let i=0;i<across;i++){const a=j*(across+1)+i,b=a+across+1;index.push(a,b,a+1,b,b+1,a+1)}
 for(const s of [-1,1]){
  const n=[[half*.98,-.045],[half+.15,-.2],[half+.06,-.285],[half*.97,-.19]].map(([x,y])=>point(s*x,y))
  if(s>0)index.push(n[0],n[3],n[1],n[1],n[3],n[2]);else index.push(n[0],n[1],n[3],n[1],n[2],n[3])
 }
 const flat=new Float32Array(at),place=new T.BufferAttribute(new Float32Array(at),3),group=new T.Group(),map=tex(1024,512,()=>{})
 const sides=[[back,T.FrontSide],[front,T.BackSide]].map(([uv,side])=>{
  const g=new T.BufferGeometry();g.setAttribute('position',place);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({map,side,roughness:.82}));mesh.castShadow=side===T.FrontSide;mesh.frustumCulled=false;group.add(mesh);return g
 })
 group.visible=false;scene.add(group)
 let printed=''
 const X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),basis=new T.Matrix4(),whirling=new T.Quaternion()
 return {
  group,
  print(person,no,crest){
   const key=person.id+'-'+no+!!crest?.naturalWidth
   if(key===printed)return
   printed=key;printKit(map.image.getContext('2d'),homeShirt,person,no,crest);map.needsUpdate=true
  },
  // Right and left hand in the world, the way the player faces, `held` from 0
  // (whirled by the right hand) to 1 (hanging between both).
  hold(right,left,ang,held,clock){
   X.copy(left).sub(right).normalize();Z.set(sin(ang),0,cos(ang));Z.addScaledVector(X,-Z.dot(X)).normalize();Y.crossVectors(Z,X)
   group.quaternion.setFromRotationMatrix(basis.makeBasis(X,Y,Z))
   group.position.copy(left).add(right).multiplyScalar(.5).addScaledVector(Z,.035);group.position.y+=.035
   if(held<1){
    const a=clock*13
    Y.set(-cos(a),.22,-sin(a)).normalize();X.set(-sin(a),0,cos(a));Z.crossVectors(X,Y)
    whirling.setFromRotationMatrix(basis.makeBasis(X,Y,Z));group.quaternion.slerp(whirling,1-held);group.position.lerp(right,1-held)
   }
   group.scale.set(.45+.55*held,1,1)
   const p=place.array,loose=1-held*.75
   for(let i=0;i<p.length;i+=3){
    const x=flat[i],y=flat[i+1],low=-y/long
    p[i+2]=low*(.05*sin(clock*5+x*9-y*4)+.018*sin(clock*8.3+x*17))*(held?1:2)+.12*loose*low*sin(clock*17-y*9)-.03*low*held
    p[i]=x*(1-.45*loose*low)
   }
   place.needsUpdate=true;sides[0].computeVertexNormals();sides[1].attributes.normal=sides[0].attributes.normal
   group.visible=true
  }
 }
}
// An undershirt for whoever has the shirt in the hands.
export function printVest(c){
 c.fillStyle='#e8ebef';c.fillRect(0,0,1024,512)
 for(let x=0;x<1024;x+=7){c.fillStyle='#9aa6b80e';c.fillRect(x,0,2,512)}
 c.fillStyle='#ffffff';c.fillRect(0,0,18,16)
}
