// Small, continuous displacements in the head's local coordinates (metres).
// Common weights keep seams, facial hair and eyes attached. Never deform a
// previously edited vertex: every change starts with the original positions.
export const geometryFeatures=[
 ['cheek','Pommettes'],['jaw','Mâchoire'],['chin','Longueur du menton'],
 ['eyes','Écart des yeux'],['bridge','Largeur du nez'],['nose','Profil du nez'],
 ['mouth','Largeur de bouche'],['hair','Volume des cheveux']
]
export const features=[...geometryFeatures,
 ['lids','Ouverture des yeux'],['pupil','Hauteur du regard'],['corners','Coins de la bouche']
]
// First pass by eye from the club portraits. Columns follow features above.
// Small adjustments only, particularly for features obscured by caps and beards.
const profiles=[
 [-22,-30,12,0,-7,10,-6,16], // Christopher
 [-14,-21,23,7,-11,25,-10,26], // Ahmed
 [10,-17,4,4,5,0,21,14], // Edwin
 [-20,-28,19,0,-5,19,-16,40], // Diego
 [-9,-24,7,5,0,11,7,18], // Jonathan
 [-13,-23,13,0,-6,14,-7,0], // Zakaria
 [7,14,10,8,19,4,3,20], // Blake
 [-7,12,10,0,-9,18,8,35], // Daniel Lopes
 [6,-10,-8,4,8,0,20,19], // Junior
 [-18,-26,17,0,-9,23,-6,12], // Maxime
 [-9,-18,10,3,-5,5,10,22], // Sacha
 [18,-23,-7,6,-5,7,16,26], // Marou
 [16,-18,-12,5,11,0,22,7], // Jalil
 [15,-22,-32,5,-12,-17,9,26], // Ivan
 [-7,-18,11,2,1,8,8,0], // Nassim
 [-5,-16,-7,4,6,5,11,6], // Mederic
 [-9,-21,7,0,-2,8,15,36], // Simon
 [7,13,6,1,0,14,-3,12], // Paulo
 [-13,-19,10,0,-5,21,7,24], // Daniel Pereira
 [-18,-22,8,0,-8,18,5,8], // Xavier
 [-6,-9,6,0,0,4,0,12], // Pierre
 [-7,-17,19,6,4,6,15,16], // Adonis
 [1,-18,4,5,-7,6,-4,29], // Antoine
 [7,12,-5,0,4,11,4,5], // Esteban
 [-22,-30,15,3,-12,17,-6,23], // Aiko
 [10,15,-6,4,4,1,-4,0], // Severus
 [-10,-14,7,0,0,9,0,0], // Matteo
 [-19,-34,15,0,-8,16,-9,9], // Joseph
 [11,-15,-7,4,-9,3,14,37], // Damien
 [-7,-11,15,5,13,3,4,22], // Theodore
 [9,-18,-5,7,9,0,25,10], // Amidou
 [6,-12,2,3,4,9,19,13] // Luca
]
// Local refinements from second angles. Offsets in mm, independent of the
// geometry sliders. Same field on skin, lashes, beard, teeth and accessories.
const details={
 2:{nape:13,back:6},
 4:{width:-3.8,tip:2,fringe:4,fade:3,lip:1.5},
 6:{width:-3,chin:4,tip:2,knot:-8,fade:2},
 8:{width:2,cheek:3,lip:2,fringe:6,chin:2},
 9:{width:2,cheek:3,smile:3,tip:-2,chin:2},
 10:{width:-3,tip:4,ridge:3,chin:4,fringe:9,sweep:6},
 12:{width:-3,chin:4,tip:4,lip:2,forehead:-3,cheek:1.5},
 13:{width:2,cheek:3,fringe:9,back:6,beard:-9,chin:-3,sweep:-4},
 14:{width:-4,cheek:4,beard:-5,smile:3.5,chin:2,forehead:2},
 15:{width:-5,tip:4,ridge:3,chin:2,fringe:4,fade:5,beard:-4},
 16:{width:-2.5,cheek:3,tip:-1.4,fringe:6,fade:3,chin:1,sweep:6},
 18:{width:1,fringe:6,sweep:-6,chin:4,lip:1.5},
 19:{tip:3,ridge:2,beard:3,chin:2,fade:2},
 21:{fade:4,fringe:3,beard:-3,chin:2,tip:1},
 22:{width:-5,tip:6,ridge:4,drop:4,chin:-2,forehead:-4,sweep:7},
 24:{width:-2,tip:1,fringe:4,fade:5,chin:2,beard:-5},
 26:{width:-2.6,chin:3,cheek:2,smile:1.5},
 28:{fringe:7,fade:4,tip:3.5,chin:2.5,sweep:5},
 29:{crown:6,back:4,fade:3,tip:1.5},
 30:{width:2,chin:2,beard:3,lip:2,cheek:1.5},
 31:{width:2.5,beard:2,smile:1.5,cheek:3,forehead:-2}
}
export const preset=id=>Object.fromEntries(features.map(([k],i)=>[k,profiles[id]?.[i]??0]))
const originals=new WeakMap(),settings=new Map(),applied=new WeakMap()
const clean=values=>Object.fromEntries(features.map(([k])=>[k,Number.isFinite(values?.[k])?Math.min(100,Math.max(-100,Math.round(values[k]))):0]))
const key=id=>'sfc.shape.1.'+id
export function shape(id){
 if(!settings.has(id)){
  let saved
  try{saved=JSON.parse(localStorage.getItem(key(id)))}catch{}
  settings.set(id,clean(saved??preset(id)))
 }
 return {...settings.get(id)}
}
export function storeShape(id,values){
 const s=clean(values)
 settings.set(id,s)
 try{localStorage.setItem(key(id),JSON.stringify(s));return true}catch{return false}
}
function soft(a,b,x){
 const u=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return u*u*(3-2*u)
}
export function reshape(g,values,id){
 const detail=Object.keys(values).length?details[id]:null
 if(g.userData.ringStart){
  const start=detail?g.userData.ringStart:0
  g.setDrawRange(start,g.index.count-start)
 }
 if(g.userData.plaits)g.setDrawRange(0,detail?g.index.count:0)
 const v=g.attributes.position,s=clean(values)
 const last=applied.get(g)
 if(last&&last.detail===detail&&geometryFeatures.every(([k])=>last[k]===s[k]))return
 applied.set(g,{...s,detail})
 const off=!detail&&!geometryFeatures.some(([k])=>s[k])
 let base=originals.get(g)
 if(!base){
  if(off)return
  base=v.array.slice()
  originals.set(g,base)
 }
 const a=v.array,card=g.attributes.card?.array
 // The strand card's second channel is distance from its root, the third
 // is unique to the ribbon. Both vertices of each ribbon move in unison.
 const coiffure=detail&&card&&[2,4,8,9,10,13,15,16,18,21,22,24,28].includes(id)

 if(off)a.set(base)
 else for(let i=0;i<a.length;i+=3){
  const x=base[i]*1000,y=base[i+1]*1000,z=base[i+2]*1000,side=Math.abs(x)
  const face=soft(0,68,z),lower=soft(-135,-80,y)*soft(-16,-62,y)*soft(-26,47,z)
  const cheek=soft(-62,-21,y)*soft(22,-16,y)*soft(20,61,side)*soft(-5,45,z)
  const eye=soft(-29,-10,y)*soft(42,15,y)*soft(4,18,side)*soft(75,44,side)*face
  const nose=soft(78,108,z)*soft(33,8,side)*soft(-51,-34,y)*soft(15,-19,y)
  const mouth=soft(-82,-61,y)*soft(-30,-45,y)*soft(53,27,side)*face
  const hair=soft(44,140,y)
  a[i]=base[i]*(1+.0012*lower*s.jaw+.001*cheek*s.cheek+.0019*nose*s.bridge+.0015*mouth*s.mouth+.0007*hair*s.hair)
    +Math.sign(x)*.000036*eye*s.eyes
  a[i+1]=base[i+1]-.000092*lower*soft(-46,-90,y)*s.chin+.00014*hair*s.hair
  a[i+2]=base[i+2]+.000082*nose*s.nose
  if(detail){
   const d=detail,sgn=Math.sign(x),brow=soft(26,66,y)*soft(108,75,y)*face
   const ridge=soft(72,99,z)*soft(24,9,side)*soft(27,7,y)*soft(-43,-15,y)
   const chin=soft(-57,-94,y)*soft(8,76,z)*soft(-160,-128,y)
   const edge=soft(7,32,side)*mouth,top=soft(58,111,y)
   const fore=soft(44,100,y)*soft(23,89,z)
   const sides=soft(45,81,side)*soft(10,35,y)*soft(97,54,y)
   const back=soft(-60,-106,z),tail=back*soft(7,-63,y)
   a[i]+=.001*(x*.011*(d.width||0)*soft(-152,-70,y)*soft(117,69,y)
    -sgn*sides*(d.fade||0)+fore*(d.sweep||0))
   a[i+1]+=.001*((d.smile||0)*edge-(d.drop||0)*nose+(d.crown||0)*top
    -(d.beard||0)*chin*soft(-75,-123,y)-(d.nape||0)*tail)
   if(id===13){
    const jawline=soft(-20,-85,y)*soft(2,72,z)*soft(11,50,side)
    a[i]-=.0045*sgn*jawline
    a[i+1]+=.008*jawline
    a[i+2]-=.003*chin
   }
   if(id===14||id===31||id===8||id===18){
    a[i]-=x*.000095*mouth
    a[i+1]-=(y+62)*.00015*mouth
   }
   if(coiffure&&card[i]<1.5){
    const t=card[i+1],seed=card[i+2],phase=6.283*seed
    const lift=soft(20,84,y)*t
    if(id===10||id===15||id===4||id===16||id===24||id===22||id===21||id===28){
     const wave=phase+4*t+x*.092,fluff=id===10||id===28?1:id===15||id===16?.7:id===24?.24:.38
     const h=.001*fluff*lift*(.35+.65*soft(-20,82,z))
     a[i]+=h*(11*Math.sin(wave)+7*seed)
     a[i+1]+=h*(9+15*Math.sin(wave+1))
     a[i+2]+=h*(11+10*Math.cos(wave))
    }else if(id===13||id===9){
     const wind=phase+t*4+x*.055
     const h=.001*lift*(id===13?1:.62)
     a[i]+=h*(7*Math.sin(wind)+4*sgn)
     a[i+1]+=h*(9+6*Math.cos(wind))
     a[i+2]+=h*(5*Math.sign(z)+6*Math.sin(wind))
    }else if(id===18){
     a[i]+=.014*sgn*lift
     a[i+1]-=.018*lift*soft(25,73,side)
    }else if(id===2||id===8){
     a[i]+=.008*sgn*t*soft(28,74,side)
     a[i+1]-=.007*t*soft(40,100,z)
    }
   }
   a[i+2]+=.001*((d.chin||0)*chin+(d.tip||0)*nose+(d.ridge||0)*ridge+
    (d.forehead||0)*brow+(d.cheek||0)*cheek+(d.lip||0)*mouth+
    (d.fringe||0)*fore-(d.back||0)*back+(d.knot||0)*soft(94,131,y)*soft(5,-31,z))
  }
 }
 v.needsUpdate=true;g.boundingSphere=g.boundingBox=null
}
