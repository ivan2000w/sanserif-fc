import * as T from 'three'

// The three channels describe the same damage. Exposed steel reflects more
// sharply than oxide, mortar sits below the faces of the bricks.
export function surface(kind,random){
 const n=512,canvases=Array.from({length:3},()=>{
  const c=document.createElement('canvas');c.width=c.height=n
  return c.getContext('2d',{willReadFrequently:true})
 })
 function fill(x,y,w,h,...inks){
  canvases.forEach((ctx,i)=>{ctx.fillStyle=inks[i];ctx.fillRect(x,y,w,h)})
 }
 if(kind==='brick'){
  fill(0,0,n,n,'#978575','#fafb00','#303030')
  for(let row=0;row<24;row++)for(let j=-1;j<8;j++){
   const shade=108+random()*60
   fill((row%2)*32+j*64+1,row*n/24+1,62,n/24-2,
    'rgb('+shade+','+shade*.5+','+shade*.34+')','#f0cc00','#c8c8c8')
  }
 }else if(kind==='oxide'){
  fill(0,0,n,n,'#56616c','#ff75dd','#b0b0b0')
  for(let i=0;i<95;i++){
   const x=random()*n,y=random()*n,r=random()*42
   for(let j=0;j<85;j++){
    const s=1+random()*8
    fill(x+(random()-random())*r,y+(random()-random())*r,s,s*1.4,
     random()<.5?'#9b4926':'#68301e','#fff508','#737373')
   }
  }
 }else{
  fill(0,0,n,n,'#ffffff','#ff49a3','#979797')
  for(let i=0;i<90;i++){
   const x=random()*n,y=random()*n,w=random()*61,h=(random()-.45)*14
   canvases.forEach((c,j)=>{
    c.strokeStyle=['#707377','#ffafff','#202020'][j];c.lineWidth=i%5===0?1.45:.7
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.42,y+h*.8,x+w,y+h);c.stroke()
   })
  }
 }
 const [map,packed,bumpMap]=canvases.map((ctx,j)=>{
  const img=ctx.getImageData(0,0,n,n),d=img.data
  for(let i=0;i<d.length;i+=4){
   const v=(random()-.5)*(kind==='paint'?9:j===2?94:47)
   for(let c=0;c<3;c++)d[i+c]+=v
  }
  ctx.putImageData(img,0,0)
  const tex=new T.CanvasTexture(ctx.canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
  if(kind==='brick')tex.repeat.set(3,5)
  return tex
 })
 map.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,roughnessMap:packed,metalnessMap:packed,metalness:kind==='brick'?0:1,
  bumpMap,bumpScale:kind==='paint'?.0015:.022})
}

// Mirror a second camera in the water plane. The entire reflected set sits
// above the plane. The road itself is hidden during the reflection pass.
export function puddles(renderer,scene,small){
 const mirror=new T.PerspectiveCamera(),vp=new T.Matrix4()
 const reflection=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType})
 const wet=new T.ShaderMaterial({
  uniforms:{reflection:{value:reflection.texture},vp:{value:vp},time:{value:0}},
  vertexShader:`varying vec3 pos;
   void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
  fragmentShader:`uniform sampler2D reflection;
   uniform mat4 vp;
   uniform float time;
   varying vec3 pos;
   float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
   }
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   float shadow(vec2 p){
    vec2 d=max(abs(p)-vec2(.68,1.57),vec2(0.));
    return 1.-smoothstep(.12,.6,length(d));
   }
   void main(){
    vec2 p=pos.xz;
    vec4 proj=vp*vec4(pos,1.);
    vec2 uv=.5+.5*proj.xy/proj.w;
    float grain=hash(floor(p*125.));
    float water=smoothstep(.28,.77,.49*noise(p*1.3)+.29*noise(p*4.)+.22*noise(p*19.));
    vec2 d=vec2(noise(p*vec2(13.,36.)),noise(p*vec2(6.,48.)+time*.34))-.5;
    d+=(grain-.5)*.45;
    uv+=d*vec2(.009,.06)*(1.13-.94*water);
    float r=.0025+.014*(1.-water);
    vec3 c=texture2D(reflection,uv).rgb*.5;
    c+=.25*(texture2D(reflection,uv+vec2(0.,r)).rgb+texture2D(reflection,uv-vec2(0.,r)).rgb);
    float grazing=pow(1.-normalize(cameraPosition-pos).y,3.);
    float fresnel=.065+.82*grazing;
    float line=step(abs(abs(p.x)-3.0),.045)+step(abs(p.x),.062)*step(2.4,mod(p.y,4.));
    float crossing=step(abs(p.y+12.),1.1)*step(.38,fract(p.x*1.25))*step(abs(p.x),4.3);
    vec3 ground=vec3(.016,.025,.043)*(.68+grain)*(.42+noise(p*8.));
    ground+=vec3(.24,.29,.34)*max(line,crossing)*smoothstep(.15,.58,grain);
    float ao=shadow(p-vec2(-3.84,5.8))+shadow(p-vec2(3.8,1.55))+shadow(p-vec2(-3.87,-6.));
    gl_FragColor=vec4((ground*(1.-.6*water)+c*fresnel*(.32+.68*water))*(1.-.94*ao),1.);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(24,52),wet)
 mesh.rotation.x=-Math.PI/2;mesh.position.z=-4
 scene.add(mesh)
 return {
  update(cam,shot){
   const ratio=small?.4:.65
   reflection.setSize(Math.max(1,Math.round(renderer.domElement.width*ratio)),Math.max(1,Math.round(renderer.domElement.height*ratio)))
   const [x,y,z]=shot.to
   mirror.projectionMatrix.copy(cam.projectionMatrix)
   mirror.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
   mirror.position.copy(cam.position);mirror.position.y*=-1;mirror.up.set(0,-1,0)
   mirror.lookAt(x,-y,z);mirror.updateMatrixWorld()
   vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   wet.uniforms.time.value=shot.street
   const prev=renderer.getRenderTarget()
   mesh.visible=false
   try{renderer.setRenderTarget(reflection);renderer.render(scene,mirror)}
   finally{mesh.visible=true;renderer.setRenderTarget(prev)}
  },
  dispose:()=>reflection.dispose()
 }
}
