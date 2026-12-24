// Real blades of grass round a camera that is down at pitch level. The patch
// follows the camera, but every blade keeps its own place on the pitch.
import * as T from 'three'
const REACH=8,COUNT=52000
export function blades({scene,ground,rand}){
 const one=new T.InstancedBufferGeometry()
 // Three pointed blades that lean different ways.
 const at=[],tip=[]
 for(let i=0;i<3;i++){
  const a=i*2.1+.4,c=Math.cos(a),s=Math.sin(a),x=c*.012,z=s*.012,w=.0052,lean=.014
  at.push(x-s*w,0,z+c*w,x+s*w,0,z-c*w,x+c*lean,.034-.006*i,z+s*lean);tip.push(0,0,1)
 }
 one.setAttribute('position',new T.Float32BufferAttribute(at,3))
 one.setAttribute('normal',new T.Float32BufferAttribute(at.map((_,i)=>+(i%3===1)),3))
 one.setAttribute('tip',new T.Float32BufferAttribute(tip,1))
 const spots=new Float32Array(COUNT*4)
 for(let i=0;i<spots.length;i+=4)spots.set([rand()*2*REACH,rand()*2*REACH,rand()*6.283,.55+rand()*.6],i)
 one.setAttribute('spot',new T.InstancedBufferAttribute(spots,4))
 one.instanceCount=COUNT
 const middle={value:new T.Vector2()}
 const material=new T.MeshLambertMaterial({side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{middle,turf:{value:ground.map},tint:{value:ground.color}})
  shader.vertexShader=`attribute vec4 spot;attribute float tip;uniform vec2 middle;uniform sampler2D turf;uniform vec3 tint;varying vec3 vGrass;
  `+shader.vertexShader.replace('#include <begin_vertex>',`
  vec2 away=mod(spot.xy-middle,${2*REACH}.)-${REACH}.,place=middle+away;
  float near=1.-smoothstep(${REACH*.45},${REACH}.,length(away)),turn=spot.z,size=spot.w*near;
  vec3 transformed=vec3(position.x*cos(turn)-position.z*sin(turn),position.y*size,position.x*sin(turn)+position.z*cos(turn));
  transformed.xz=transformed.xz*(.4+.6*near)+place;
  vGrass=textureLod(turf,vec2(place.x/112.+.5,.5-place.y/74.),1.).rgb*tint*mix(.72,1.22+.3*fract(turn*7.),tip);
  if(near<.02||abs(place.x)>55.9||abs(place.y)>36.9)transformed=vec3(0.,-1.,0.);`)
  shader.fragmentShader='varying vec3 vGrass;\n'+shader.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb=vGrass;')
   // Lit like the flat ground they stand on, from either side.
   .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);')
 }
 const mesh=new T.Mesh(one,material);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;scene.add(mesh)
 const look=new T.Vector3()
 return (cam,on)=>{
  mesh.visible=on&&cam.position.y<4
  if(!mesh.visible)return
  cam.getWorldDirection(look).setY(0).normalize().multiplyScalar(REACH*.72).add(cam.position)
  middle.value.set(look.x,look.z)
 }
}
