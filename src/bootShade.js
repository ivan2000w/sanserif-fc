import * as T from 'three'

// A soft contact shadow for each planted boot. Use the finished pose
// (including the keeper's dive), independent of the simulation's hitboxes.
export function bootShade(scene,count){
 const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`varying vec2 v;varying float strength;
  void main(){
   v=uv*2.-1.;strength=instanceColor.r;
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec2 v;varying float strength;
  void main(){
   float q=max(0.,1.-dot(v,v));
   gl_FragColor=vec4(.003,.008,.018,q*q*strength);
   #include <colorspace_fragment>
  }`
 })
 const mesh=new T.InstancedMesh(geo,material,count*2)
 const at=new T.Vector3(),stamp=new T.Object3D(),shade=new T.Color()
 mesh.frustumCulled=false
 mesh.count=0
 scene.add(mesh)
 return {
  begin(){mesh.count=0},
  plant(bone,floor){
   bone.updateWorldMatrix(true,false)
   at.set(0,-.058,.062).applyMatrix4(bone.matrixWorld)
   const lift=Math.max(0,at.y-floor)
   if(lift>.28)return
   const m=bone.matrixWorld.elements
   stamp.position.set(at.x,floor+.015,at.z)
   stamp.rotation.y=Math.atan2(m[8],m[10])
   stamp.scale.set(.32+lift,.01,.53+lift)
   stamp.updateMatrix()
   mesh.setMatrixAt(mesh.count,stamp.matrix)
   mesh.setColorAt(mesh.count++,shade.setScalar(.79*(1-lift/.28)**2))
  },
  end(){
   mesh.visible=mesh.count>0
   if(!mesh.visible)return
   mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
 }
}
