// What shiny things on the pitch reflect: sky above, stands around, grass below.
import * as T from 'three'
const looks=[['#dcecff','#86b4e0','#2b3a5c','#4c7a38'],['#0c1530','#1b2748','#ffffff','#2f5a2c'],['#3b4a58','#2a3642','#e8f2f8','#2c5232']]
export function reflections(ren,scene){
 const maker=new T.PMREMGenerator(ren),made=[]
 return k=>{
  if(!made[k]){
   const a=document.createElement('canvas');a.width=256;a.height=128;const c=a.getContext('2d'),[top,sky,rim,grass]=looks[k]
   const g=c.createLinearGradient(0,0,0,48);g.addColorStop(0,top);g.addColorStop(1,sky);c.fillStyle=g;c.fillRect(0,0,256,48)
   c.fillStyle='#232f4c';c.fillRect(0,44,256,20)
   // The floodlights, or the edge of the roof by day.
   c.fillStyle=rim;for(let x=0;x<256;x+=k?8:1)c.fillRect(x,42,k?5:1,3)
   c.fillStyle=grass;c.fillRect(0,64,256,64)
   const map=new T.CanvasTexture(a);map.mapping=T.EquirectangularReflectionMapping;map.colorSpace=T.SRGBColorSpace
   made[k]=maker.fromEquirectangular(map).texture;map.dispose()
  }
  scene.environment=made[k];scene.environmentIntensity=k?.45:.28
 }
}
