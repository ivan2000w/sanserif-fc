import * as T from 'three'
export function shirtGeometry(){
 const rings=[[-.046,.152,.104],[.001,.18,.12],[.025,.179,.125],[.046,.169,.111],[.078,.175,.119],[.102,.167,.109],[.149,.158,.107],[.209,.166,.105],[.29,.185,.116],[.36,.207,.127],[.42,.224,.12],[.477,.225,.112],[.505,.193,.097],[.544,.09,.078],[.55,.061,.061]]
 const pos=[],uv=[],idx=[],n=48
 for(const [y,w,d] of rings){
  for(let j=0;j<=n;j++){
   const a=(j/n-.25)*Math.PI*2,i=pos.length/3
   const wrinkle=.003*Math.sin(13*a+y*16)*Math.sin(2*a+7*y)
   pos.push((w+wrinkle)*Math.sin(a),y,(d+wrinkle)*Math.cos(a))
   uv.push(j/n,(y+.046)/.596)
   if(i>n&&j)idx.push(i-n-2,i-n-1,i-1,i-n-1,i,i-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals();return g
}
export function printKit(ctx,shirt,person,no,crest){
 const c=ctx
 c.fillStyle='#'+shirt.toString(16).padStart(6,'0');c.fillRect(0,0,1024,512)
 for(let x=0;x<1024;x+=16){
  c.fillStyle='#f4fdff1c';c.fillRect(x,0,1.8,512)
  c.fillStyle='#07141f40';c.fillRect(x+2,0,3,512)
 }
 for(let i=0;i<512;i+=3){c.fillStyle='#00030c12';c.fillRect(0,i,1024,1)}
 const text=(str,x,y,size,w)=>{c.textAlign='center';c.font='bold '+size+'px Arial';c.fillText(str,x,y,w)}
 c.fillStyle='#f9f6ed'
 if(person){
  text('SANSERIF',256,232,61,318)
  text('✦  +',175,115,22,48)
  if(crest?.naturalWidth)c.drawImage(crest,302,77,61,61)
  text(person.name.toUpperCase(),768,105,44,285)
 }else text('ROUGES',256,220,62,295)
 text(no,768,351,267,274)
 c.fillStyle='#dfbc72'
 text('S F C   •   2 0 2 2',768,422,15,155)
 c.fillRect(114,445,34,17)
}
