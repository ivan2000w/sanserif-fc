import * as T from 'three'

// Coordinates of the lamps on the front lip of the stands, in pitch space.
const banks=[]
for(const side of [-1,1]){
 for(const x of [-36,-12,12,36])banks.push([x,24.5,43.4*side,-x*.26,-22,-31*side,9])
 for(const z of [-14.5,14.5])banks.push([62.4*side,24.5,z,-30*side,-22,-z*.3,9])
}

// Work in linear light. Only the last pass encodes the screen colour.
export function cinema(renderer,small){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const size=new T.Vector2(),quad=new T.BufferGeometry()
 quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const ortho=new T.OrthographicCamera(),screen=new T.Mesh(quad,null)
 screen.frustumCulled=false
 const target=(depth=false)=>new T.WebGLRenderTarget(1,1,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:depth,
  depthTexture:depth?new T.DepthTexture(1,1):null,
  samples:depth&&!small?Math.min(2,renderer.capabilities.maxSamples):0
 })
 const frame=target(true),near=target(),far=target(),halo=target(),shafts=target()
 const uniforms={
  source:{value:null},stepUV:{value:new T.Vector2()},picture:{value:frame.texture},
  shafts:{value:shafts.texture},glow:{value:halo.texture},depthMap:{value:frame.depthTexture},
  inverseVP:{value:new T.Matrix4()},eye:{value:new T.Vector3()},
  count:{value:0},lamps:{value:banks.map(()=>new T.Vector4())},axes:{value:banks.map(()=>new T.Vector4())},
  lens:{value:new T.Vector4()},grade:{value:0},threshold:{value:1},gain:{value:0}
 }
 function shader(code){
  return new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
   vertexShader:'varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position,1.);}',
   fragmentShader:`varying vec2 uv0;
   uniform sampler2D source,picture,glow,depthMap;
   uniform vec2 stepUV;
   uniform float grade,threshold,gain;
   `+code})
 }
 const extract=shader(`
 vec3 bright(vec2 p){
  vec3 c=texture2D(source,p).rgb;
  float b=max(c.r,max(c.g,c.b));
  return min(c,vec3(9.))*smoothstep(threshold*.65,threshold*1.2,b);
 }
 void main(){
  vec2 a=stepUV,b=vec2(a.x,-a.y);
  gl_FragColor=vec4(.25*(bright(uv0+a)+bright(uv0-a)+bright(uv0+b)+bright(uv0-b)),1.);
 }`)
 const blur=shader(`
 void main(){
  vec2 a=stepUV,b=vec2(a.x,-a.y);
  vec3 c=texture2D(source,uv0).rgb*4.;
  c+=texture2D(source,uv0+a).rgb+texture2D(source,uv0-a).rgb;
  c+=texture2D(source,uv0+b).rgb+texture2D(source,uv0-b).rgb;
  gl_FragColor=vec4(c*.125,1.);
 }`)
 // Broad atmospheric beams change slowly over the image. Evaluate them
 // once per 3x3 block and filter them independently of the sharp HUD.
 const volume=shader(`
 uniform vec3 eye;
 uniform mat4 inverseVP;
 uniform vec4 lamps[12],axes[12];
 uniform int count;
 // Integrate a soft cone along the camera ray. Find the closest approach
 // to its axis, then clip the lit chord against the first opaque surface.
 vec3 mist(){
  float depth=texture2D(depthMap,uv0).r;
  vec4 world=inverseVP*vec4(uv0*2.-1.,depth*2.-1.,1.);
  vec3 ray=world.xyz/world.w-eye;
  float limit=max(.001,length(ray));ray/=limit;
  vec3 sum=vec3(0.);
  for(int i=0;i<12;i++){
   if(i>=count)break;
   vec3 o=eye-lamps[i].xyz,axis=axes[i].xyz;
   float cosine=dot(ray,axis),sine2=max(.015,1.-cosine*cosine);
   float t=clamp((cosine*dot(o,axis)-dot(o,ray))/sine2,0.,limit);
   vec3 hit=o+t*ray;
   float z=dot(hit,axis),f=z/axes[i].w;
   float r=(.055+.945*clamp(f,0.,1.))*lamps[i].w;
   float d2=dot(hit,hit)-z*z;
   if(f<0.||f>1.||d2>r*r)continue;
   float chord=sqrt(max(0.,r*r-d2)/sine2);
   float span=min(limit,t+chord)-max(0.,t-chord);
   float scatter=span/r*pow(max(0.,1.-d2/(r*r)),1.35)*(1.-f)*(.95-.42*f);
   vec3 light=grade>2.5&&i<6?vec3(.98,.53,.21):vec3(.48,.71,1.);
   sum+=light*scatter;
  }
  return sum*(grade>2.5?.14:grade>1.5?.08:.066);
 }
 void main(){gl_FragColor=vec4(mist(),1.);
 }`)
 const finish=shader(`
 #include <common>
 #include <dithering_pars_fragment>
 uniform sampler2D shafts;
 uniform vec4 lens;
 // Focus stays on the action. At pitch level only the distant bowl and
 // upper seating soften. No blur on the nearby ball or the overlays.
 vec3 focusAt(vec2 uv){
  vec3 c=texture2D(picture,uv).rgb;
  if(lens.x<=0.)return c;
  float z=texture2D(depthMap,uv).r;
  float d=lens.z/(1.-lens.w*z);
  float blur=smoothstep(14.,45.,d);
  if(blur<.02)return c;
  vec2 r=lens.xy*blur;
  vec2 a=r*vec2(.866,.5),b=r*vec2(.866,-.5),v=vec2(0.,r.y);
  return (c*2.+texture2D(picture,uv+a).rgb+texture2D(picture,uv-a).rgb+
   texture2D(picture,uv+b).rgb+texture2D(picture,uv-b).rgb+
   texture2D(picture,uv+v).rgb+texture2D(picture,uv-v).rgb)*.125;
 }
 uniform int count;
 void main(){
  vec3 c=focusAt(uv0);
  if(gain>0.)c+=gain*(texture2D(glow,uv0).rgb+.44*texture2D(source,uv0).rgb);
  if(count>0)c+=texture2D(shafts,uv0).rgb;
  float l=dot(c,vec3(.2126,.7152,.0722));
  float street=step(2.5,grade);
  vec3 split=mix(vec3(.86,1.,1.14),vec3(1.055,1.,.94),smoothstep(.025,.62,l));
  c=mix(vec3(l),c,1.045)*mix(vec3(1.),split,.46+.54*street);
  vec2 v=uv0-.5;
  c*=1.055-(.32+.5*street)*dot(v,v);
  c=max(vec3(0.),c-vec3(.004,.002,.0));
  // Shoulder keeps the writing in the bright signs legible.
  vec3 top=max(c-.65,0.);
  c=min(c,.65)+.35*top/(top+.35);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  #include <dithering_fragment>
 }`)
 finish.dithering=true
 function draw(material,input,destination,radius=1){
  uniforms.source.value=input.texture
  uniforms.stepUV.value.set(radius/input.width,radius/input.height)
  screen.material=material;renderer.setRenderTarget(destination);renderer.render(screen,ortho)
 }
 return (scene,camera,mode,level,cones=banks,low=false)=>{
  if(level>=3&&mode!==3){renderer.render(scene,camera);return}
  const prev=renderer.getRenderTarget()
  renderer.getDrawingBufferSize(size)
  const w=size.x,h=size.y
  const aperture=low&&level<2&&!small?1.72:0
  uniforms.lens.value.set(aperture/w,aperture/h,camera.near,1-camera.near/camera.far)
  frame.setSize(w,h)
  renderer.setRenderTarget(frame);renderer.render(scene,camera)
  const bloom=mode>0
  if(bloom){
   const div=small||level?6:4
   near.setSize(Math.ceil(w/div),Math.ceil(h/div))
   far.setSize(Math.ceil(w/(div*2)),Math.ceil(h/(div*2)))
   halo.setSize(near.width,near.height)
   uniforms.threshold.value=hdr?(mode===3?.86:1.45):.87
   draw(extract,frame,near,div*.25)
   draw(blur,near,far,1.45)
   draw(blur,far,halo,1.35)
  }
  uniforms.gain.value=bloom?(mode===3?.43:.21):0
  uniforms.grade.value=mode
  uniforms.inverseVP.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  uniforms.eye.value.copy(camera.position)
  uniforms.count.value=mode?cones.length:0
  for(let i=0;i<uniforms.count.value;i++){
   const [x,y,z,a,b,c,r]=cones[i],l=Math.hypot(a,b,c)
   uniforms.lamps.value[i].set(x,y,z,r)
   uniforms.axes.value[i].set(a/l,b/l,c/l,l)
  }
  if(uniforms.count.value){
   const div=small||level?5:3
   shafts.setSize(Math.ceil(w/div),Math.ceil(h/div))
   draw(volume,frame,shafts)
  }
  draw(finish,near,prev)
 }
}
