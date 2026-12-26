import * as T from 'three'
import {surface,puddles} from './surfaces.js'

// A separate set for the opening travelling shot. Nothing in this scene
// is needed by the simulation, replays or network games.
export function parvis(renderer,small){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.07,120)
 let seed=816
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const pick=a=>a[Math.floor(random()*a.length)]
 const sky=0x253f69
 scene.background=new T.Color(sky);scene.fog=new T.FogExp2(0x374b70,.014)
 const key=new T.DirectionalLight(0xbad9ff,1.7)
 key.position.set(5,12,-7)
 scene.add(key,new T.HemisphereLight(0xa7caff,0x71697a,1.55))
 const brick=surface('brick',random),rust=surface('oxide',random),paint=surface('paint',random)
 const stone=new T.MeshStandardMaterial({roughness:.83})
 const iron=new T.MeshStandardMaterial({metalness:.56,roughness:.33})
 const glass=new T.MeshStandardMaterial({roughness:.12,metalness:.42})
 const glow=new T.MeshBasicMaterial(),cube=new T.BoxGeometry()
 const wheel=new T.CylinderGeometry(.5,.5,1,24).rotateZ(Math.PI/2)
 const pole=new T.CylinderGeometry(.5,.5,1,12)
 const grey=0x727e8e,ink=0x142038,white=0xcbd4dc,gold=0xffbd59,blue=0x56c4ff
 const batches=new Map(),o=new T.Object3D()
 function part(x,y,z,w,h,d,c,mat=stone,power=1,rz=0,rx=0,ry=0,shape=cube){
  const id=mat.uuid+shape.uuid
  if(!batches.has(id))batches.set(id,{mat,shape,list:[]})
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix()
  batches.get(id).list.push([o.matrix.clone(),new T.Color(c).multiplyScalar(power)])
 }
 function light(x,y,z,color,intensity,range){
  const bulb=new T.PointLight(color,intensity,range,1.85);bulb.position.set(x,y,z);scene.add(bulb)
 }
 const signs=new Map()
 function sign(name,x,y,z,w,h,color,turn=0,bg='#040918',power=3){
  const id=name+color+bg+power
  if(!signs.has(id)){
   const canvas=document.createElement('canvas')
   canvas.width=1024;canvas.height=Math.round(1024*h/w)
   const c=canvas.getContext('2d')
   c.fillStyle=bg;c.fillRect(0,0,canvas.width,canvas.height)
   c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
   c.font='900 '+canvas.height*.85+'px Arial, sans-serif'
   c.fillText(name,512,canvas.height*.54,969)
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   signs.set(id,new T.MeshBasicMaterial({map,color:new T.Color().setScalar(power)}))
  }
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(id))
  plane.position.set(x,y,z);plane.rotation.y=turn;scene.add(plane)
 }
 // Curving upper deck, exposed trusses, backlit glass, brass entry gates.
 part(0,6.7,-26,64,13.4,5,ink)
 for(let i=-32;i<=32;i++){
  const x=i*.94,z=-22.7-x*x*.009
  part(x,6.1,z,.925,12.2,2,0x234064,iron)
  part(x,8.3,z+1.05,.15,7.9,.22,grey,iron)
  part(x,11.8,z+1.2,.96,.095,.44,0xbbeaff,glow,5)
  part(x,9.2,z+.98,.94,3.8,.1,0x224675,glow,.76+random()*.7)
  part(x,10.1,z+1.2,.08,3.48,.09,white,iron,1,(i%2?.28:-.28))
  part(x,12.6,z+1.1,.06,1.6,.08,white,iron)
  part(x,13.35,z+1,.96,.18,.48,white)
  if(i%3===0)for(let j=0;j<5;j++)part(x-.32+j*.16,13.57,z+1.15,.125,.21,.18,0xc2eaff,glow,8)
  part(x,2.3,z+1.36,.86,4.6,.17,pick([gold,0xffe1b9,0x6cb3fc]),glow,.27+random()*.83)
  part(x,2,z+1.5,.07,4,.09,ink,iron)
  part(x,3.3,z+1.5,.95,.09,.14,ink)
  part(x,4.48,z+2,.96,.26,2.9,ink)
  part(x,4.46,z+3.47,.96,.08,.1,gold,glow,3)
  if(i%4===0)part(x,2.14,z+2.6,.27,4.3,.36,grey,iron)
 }
 part(0,7.05,-20.55,20.4,3.98,.64,ink,iron)
 for(const h of [5.16,8.94])part(0,h,-20.18,20.4,.046,.08,gold,glow,3)
 sign('SANSERIF  FC',0,7.29,-20.19,12.45,2.15,'#fff1ce',0,'#050c1c',2.55)
 sign('B R U X E L L E S',0,5.88,-20.19,5.6,.69,'#ffc05c')
 for(const s of [-1,1]){
  sign('PORTE  '+(s===1?'B':'A'),s*4.4,3.84,-19.7,2.5,.68,'#fff4de')
  light(s*4,3,-18.9,gold,38,9)
  for(let i=0;i<10;i++){
   const x=s*(1+i*1.5)
   part(x,.46,-16.5,.18,.92,.18,grey,rust)
   part(x,.73,-16.5,.19,.1,.19,white,glow,1.6)
  }
 }
 for(const s of [-1,1]){
  for(let j=0;j<7;j++){
   const x=s*(.5+j*.94)
   part(x,1.23,-20.1,.89,2.46,.12,0x142747,glass)
   part(x,2.52,-20.1,.94,.065,.15,grey,iron)
   part(x-.33*s,1.16,-19.99,.032,.69,.038,gold,glow,.93)
   part(x,.18,-20,.89,.33,.09,grey,iron)
  }
  for(let j=0;j<11;j++)part(s*(7.1+j*.29),7,-20.08,.058,2.99,.08,gold,glow,1.7)
 }
 const cones=[]
 // Ten distinct shop fronts and the flats above, built from shared pieces.
 for(const s of [-1,1]){
  for(let bay=0;bay<5;bay++){
   const x=s*(7.75+random()*.55),z=12-bay*7.25,floors=3+Math.floor(random()*3),h=4+floors*2.97
   part(x+s*3,h/2,z,6,h,7.245,pick([0xfff7eb,0xe4afa0,0xb5bcd5,0xffe8bc]),brick)
   const front=(offset,y,dz,d,w,height,c,m,k=1)=>part(x-s*offset,y,z+dz,d,height,w,c,m,k)
   for(let i=0;i<3;i++)front(.08+i*.08,h-.38+i*.15,0,.4,7.42,.14,grey)
   front(-1,h+.77,2,1.2,.64,1.6,grey)
   front(.18,h*.49,3.36,.09,.09,h*.98,grey,rust)
   for(let f=0;f<floors;f++){
    const y=5.19+f*2.97
    for(let i=-1;i<=1;i++){
     const j=i*2.16,col=pick([0xffad5b,0xffd89c,0xffb05e,0x92ccff]),power=random()<.4?.025:.35+random()*1.85
     front(.065,y,j,.14,1.56,2.22,ink)
     front(.15,y,j,.045,1.32,1.98,col,glow,power)
     front(.18,y+.41,j,.05,1.39,.076,ink)
     front(.18,y,j,.05,.054,2,ink)
     front(.19,y-1.11,j,.41,1.79,.105,white)
     front(.12,y+1.13,j,.27,1.8,.16,grey)
     if(random()<.66)front(.21,y+.96-random()*.24,j,.035,1.36,.49,ink)
     if(f===0||bay%2){
      front(.51,y-1.02,j,.93,1.89,.13,grey)
      front(.93,y-.24,j,.05,1.8,.07,ink,iron)
      for(let l=-5;l<=5;l++)front(.93,y-.64,j+l*.17,.032,.031,.8,ink,iron)
     }
    }
   }
   const warm=(bay+(s>0?1:0))%2,accent=warm?gold:blue
   for(let j=-4;j<=4;j++){
    front(.12,1.68,j*.75,.2,.69,2.62,warm?0xffb56d:0x87bcdf,glow,.14+random()*.33)
    front(.25,2.71,j*.75,.07,.63,.057,accent,glow,1.5)
    for(let n=0;n<3;n++){
     const h=.08+random()*.28
     front(.27,1.87+h/2,j*.75+(n-1)*.17,.06,.09,h,pick([ink,0x584741,0x636078]))
     front(.28,1.94+h,j*.75+(n-1)*.17,.04,.047,.14,ink)
    }
    for(let k=0;k<3;k++)front(.24,.56+k*.65,j*.75,.16,.75,.082,ink)
    front(.32,.58,j*.75,.4,.79,.8,ink)
   }
   for(let j=-1;j<=1;j++)front(.24,1.72,j*3.37,.65,.36,3.4,grey)
   if(warm){
    for(let i=-9;i<=9;i++)part(x-s*.64,2.79,z+i*.344,1.28,.066,.348,i%2?0x8f2920:0xc7ae85,stone,1,s*.27)
   }
   front(.39,3.31,0,.81,7.04,.64,ink)
   front(.81,3.02,0,.062,6.92,.05,accent,glow,3.8)
   const text=(s<0?['FLEURS','LE  QUART','CAFÉ  DES  BLEUS','FRITERIE','BILLETS']:['PRESSE','BRASSERIE','LE  ONZE','CAFÉ  SPORT','ENTRÉE'])[bay]
   sign(text,x-s*.806,3.33,z,5.8,.54,warm?'#ffbe56':'#85dfff',-s*Math.PI/2)
   if(bay===1||bay===3){
    front(1.04,3.98,2.66,2.19,.095,.076,grey,rust)
    front(1.75,3.31,2.66,1.5,.17,.95,ink,iron)
    sign(bay===2?'S F C':warm?'CAFÉ':'BAR',x-s*1.75,3.31,z+2.755,1.44,.8,warm?'#ffad55':'#68e3ff')
   }
  }
  for(let i=0;i<65;i++){
   const z=15-i*.57
   part(s*7.4,.065,z,4.6,.13,.558,pick([grey,0x616f83,0x505971]))
   part(s*5,.09,z,.23,.18,.556,0x99a1b2)
   if(i%4===0){
    part(s*5.35,.56,z,.135,.87,.135,0x9ba1a4,rust,1,0,0,0,pole)
    part(s*5.35,.91,z,.14,.08,.14,gold,glow,1.5,0,0,0,pole)
   }
  }
  for(const z of [6,-3,-12]){
   const x=s*(z===-12?6.27:5.45)
   part(x,3.16,z,.146,6.1,.146,grey,rust,1,0,0,0,pole)
   part(x-s*.38,6.11,z,.81,.11,.1,grey,iron)
   part(x-s*.68,6.02,z,.82,.18,.42,ink)
   part(x-s*.68,5.9,z,.76,.08,.38,0xffcf82,glow,11)
   part(x+s*.61,4.18,z,1.07,2.42,.08,ink)
   sign('SFC',x+s*.61,4.35,z+.045,1.08,.57,'#ffce66')
   for(const h of [3.07,5.28])part(x+s*.61,h,z+.04,1.05,.052,.04,gold,glow,1.9)
   cones.push([x-s*.68,5.9,z,-s*1.7,-6,.12,3.75])
   light(x-s*.68,5.56,z,0xffaf5f,69,9)
  }
 }
 for(const x of [-7,-2.8,2.8,7])cones.push([x,13.65,-21,x*.62,-13,13,5.7])
 // Parked hatchbacks. A continuous shell is lofted through cross sections,
 // with separate glass, wheel wells, hubs, trim and rear lamps.
 function car(x,z,color){
  const body=[[-2,.68,.5,.8],[-1.8,.88,.42,.93],[-1,.91,.4,1.01],[1.44,.91,.4,1.04],[1.96,.81,.48,.99],[2,.75,.56,.85]]
  const roof=[[-1.15,.8,.94,.98],[-.32,.71,.95,1.5],[.88,.71,.95,1.52],[1.38,.71,.95,1.48],[1.86,.8,.94,1]]
  function shell(rows,mat){
   const pos=[],uv=[],idx=[]
   rows.forEach(([a,w,b,h],i)=>{
    const ring=[[-w+.095,b],[-w,b+.12],[-w,h-.09],[-w+.1,h],[w-.1,h],[w,h-.09],[w,b+.12],[w-.095,b]]
    ring.forEach(([l,y],j)=>{
     pos.push(x+l,y,z+a);uv.push(j/7,i/(rows.length-1))
     const k=i*8+j
     if(i&&j)idx.push(k-9,k-8,k,k,k-1,k-9)
    })
   })
   for(const end of [0,(rows.length-1)*8])for(let j=1;j<7;j++)idx.push(end,end+j,end+j+1)
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
   mat.side=T.DoubleSide;scene.add(new T.Mesh(g,mat))
  }
  const enamel=paint.clone();enamel.color.setHex(color)
  shell(body,enamel);shell(roof,glass)
  part(x,1.506,z+.55,1.25,.057,1.71,color,paint)
  part(x,1.49,z+1.4,1.39,.071,.24,color,paint)
  part(x,1.46,z+1.52,.65,.033,.037,0xff2618,glow,2)
  part(x,1.06,z+1.812,.52,.032,.029,ink,iron,1,.09)
  part(x,.64,z+2.008,1.49,.019,.019,ink)
  part(x,.51,z+2.005,1.48,.019,.019,grey,iron)
  for(let i=0;i<7;i++)part(x,1.07+i*.044,z+1.815-i*.044,1.24,.004,.017,0x3a2826)
  part(x,.47,z+1.82,1.59,.19,.36,ink,iron)
  part(x,.98,z+1.98,1.52,.046,.07,0x761211)
  sign(x>0?'1 • SFC • 011':z>0?'1 • SFC • 026':'2 • SFC • 005',x,.73,z+2.015,.56,.155,'#8d1515',0,'#ece3ca',.89)
  for(const s of [-1,1]){
   part(x+s*.59,.863,z+1.988,.349,.09,.051,0xff1712,glow,2.9)
   part(x+s*.725,1.215,z+1.611,.122,.651,.161,color,paint,1,0,-.746)
   part(x+s*.733,1.226,z+.37,.075,.54,.1,ink)
   part(x+s*.638,.787,z+2.012,.194,.029,.027,0xff997b,glow,.99)
   part(x+s*.73,1.229,z-.753,.07,1,.088,color,paint,1,0,.988)
   part(x+s*.96,1.055,z-.76,.269,.115,.192,color,paint)
   for(const k of [-1.24,1.27]){
    part(x+s*.796,.354,z+k,.302,.71,.71,0x141721,stone,1,0,0,0,wheel)
    part(x+s*.954,.354,z+k,.023,.459,.459,grey,iron,1,0,0,0,wheel)
    for(let j=0;j<6;j++)part(x+s*.968,.354,z+k,.04,.39,.041,white,iron,1,0,j*Math.PI/6)
    part(x+s*.91,.895,z+k*.41,.046,.043,.197,white,iron)
   }
  }
 }
 glass.color.set(0x223145)
 car(-3.84,5.8,0xa73327);car(3.8,1.55,0x526681);car(-3.87,-6,0x909da9)
 for(const {shape,mat,list} of batches.values()){
  const mesh=new T.InstancedMesh(shape,mat,list.length)
  list.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
  scene.add(mesh)
 }
 // A small environment probe provides reflections on the curved glass and steel.
 const probe=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const capture=new T.CubeCamera(.15,60,probe)
 capture.position.set(-1.9,1.9,4);capture.update(renderer,scene)
 scene.environment=probe.texture;scene.environmentIntensity=.66
 const road=puddles(renderer,scene,small)
 return {
  draw(shot,aspect,finish){
   camera.aspect=aspect;camera.fov=shot.fov;camera.updateProjectionMatrix()
   camera.position.fromArray(shot.at);camera.lookAt(...shot.to);camera.updateMatrixWorld()
   road.update(camera,shot)
   finish(scene,camera,3,0,cones)
  },
  dispose(){
   const resources=new Set()
   scene.traverse(obj=>{
    if(obj.isInstancedMesh)obj.dispose()
    if(!obj.isMesh)return
    const mat=obj.material
    for(const r of [obj.geometry,mat,mat.map,mat.bumpMap,mat.roughnessMap])if(r)resources.add(r)
   })
   resources.forEach(r=>r.dispose());road.dispose();probe.dispose()
  }
 }
}
