// Real blades of grass round a camera that is down at pitch level. The patch
// follows the camera, but every blade keeps its own place on the pitch.
import * as T from 'three'
const REACH=6.6,COUNT=64000
export function blades({scene,ground,rand}){
 const one=new T.InstancedBufferGeometry()
 // Three pointed blades that lean different ways.
 const at=[],tip=[]
 for(let i=0;i<3;i++){
  const a=i*2.1+.4,c=Math.cos(a),s=Math.sin(a),x=c*.012,z=s*.012,w=.0056,lean=.017
  at.push(x-s*w,0,z+c*w,x+s*w,0,z-c*w,x+c*lean,.034-.006*i,z+s*lean);tip.push(0,0,1)
 }
 one.setAttribute('position',new T.Float32BufferAttribute(at,3))
 one.setAttribute('normal',new T.Float32BufferAttribute(at.map((_,i)=>+(i%3===1)),3))
 one.setAttribute('tip',new T.Float32BufferAttribute(tip,1))
 const spots=new Float32Array(COUNT*4)
 for(let i=0;i<spots.length;i+=4)spots.set([rand()*2*REACH,rand()*2*REACH,rand()*6.283,.55+rand()*.6],i)
 one.setAttribute('spot',new T.InstancedBufferAttribute(spots,4))
 one.instanceCount=COUNT
 const middle={value:new T.Vector2()},wind={value:0},pressure={value:[new T.Vector3(),new T.Vector3()]}
 const material=new T.MeshLambertMaterial({side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{middle,wind,pressure,turf:{value:ground.map},tint:{value:ground.color}})
  shader.vertexShader=`uniform float wind;uniform vec3 pressure[2];attribute vec4 spot;attribute float tip;uniform vec2 middle;uniform sampler2D turf;uniform vec3 tint;centroid varying vec3 vGrass;
  `+shader.vertexShader.replace('#include <begin_vertex>',`
  vec2 away=mod(spot.xy-middle,${(2*REACH).toFixed(2)})-${REACH.toFixed(2)},place=middle+away;
  float near=1.-smoothstep(${REACH*.45},${REACH.toFixed(2)},length(away)),turn=spot.z,size=spot.w*near;
  vec3 transformed=vec3(position.x*cos(turn)-position.z*sin(turn),position.y*size,position.x*sin(turn)+position.z*cos(turn));
  transformed.xz=transformed.xz*(.4+.6*near)+place;
  // Bend the tips with the cut. Flatten grass close to the ball and carrier.
  float cut=sin((place.x+52.5)*3.14159/6.5625);
  float wave=sin(place.x*2.1+place.y*1.33+wind)*.004;
  transformed.x+=tip*(wave+sign(cut)*.008);
  for(int j=0;j<2;j++){
   vec2 awayFrom=place-pressure[j].xy;
   float amount=1.-smoothstep(.04,pressure[j].z,length(awayFrom));
   transformed.y*=1.-amount*.78;
   transformed.xz+=awayFrom*amount*tip*.087;
  }
  vGrass=textureLod(turf,vec2(place.x/112.+.5,.5-place.y/74.),1.).rgb*tint*mix(.43,1.25+.54*fract(turn*7.),tip)*mix(vec3(.97,1.,.96),vec3(1.15,1.04,.89),tip);
  if(near<.02||abs(place.x)>55.9||abs(place.y)>36.9)transformed=vec3(0.,-1.,0.);`)
  shader.fragmentShader='centroid varying vec3 vGrass;\n'+shader.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb=clamp(vGrass,vec3(.002),vec3(1.));')
   // Lit like the flat ground they stand on, from either side.
   .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);')
 }
 const mesh=new T.Mesh(one,material);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;scene.add(mesh)
 const look=new T.Vector3()
 return (cam,on,dt,ball,player)=>{
  wind.value+=Math.min(.1,dt)*1.35
  pressure.value[0].set(ball.x,ball.z,ball.y<.39?.19:.041)
  pressure.value[1].set(player.x,player.z,.46)
  mesh.visible=cam.position.y<4.5
  one.instanceCount=on?COUNT:COUNT/2
  if(!mesh.visible)return
  cam.getWorldDirection(look).setY(0).normalize().multiplyScalar(REACH*.72).add(cam.position)
  middle.value.set(look.x,look.z)
 }
}
