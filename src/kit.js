export function printKit(ctx,shirt,person,no,crest,rival,tale){
 const c=ctx
 c.fillStyle='#'+shirt.toString(16).padStart(6,'0');c.fillRect(0,0,1024,512)
 for(let x=0;x<1024;x+=16){
  c.fillStyle='#f4fdff1c';c.fillRect(x,0,1.8,512)
  c.fillStyle='#07141f40';c.fillRect(x+2,0,3,512)
 }
 for(let i=0;i<512;i+=3){c.fillStyle='#00030c12';c.fillRect(0,i,1024,1)}
 // The cloth is printed 1.45 times narrower than the canvas, so letters are drawn wide.
 const text=(str,x,y,size,w)=>{c.save();c.textAlign='center';c.font='bold '+size+'px Arial';c.translate(x,y);c.scale(1.3,1);c.fillText(str,0,0,w/1.3);c.restore()}
 c.fillStyle=!person&&rival?.ink||'#f9f6ed'
 if(person){
  text('SANSERIF',256,232,61,318)
  text('✦  +',175,115,22,48)
  if(crest?.naturalWidth)c.drawImage(crest,302,77,61,61)
  const surname=(person.id>=1&&person.id<=10)||person.id===13
  const name=surname?person.full.split(' ').slice(1).join(' '):person.name
  text(name.toUpperCase(),768,105,44,285)
 }else{
  text((rival?.name||'Les Rouges').slice(4).toUpperCase(),256,220,62,295)
  if(tale)text(tale.name.toUpperCase(),768,105,44,285)
 }
 text(no,768,351,267,274)
 c.fillStyle='#dfbc72'
 text('S F C   •   2 0 2 2',768,422,15,155)
 c.fillRect(114,445,34,17)
 c.fillStyle='#ffffff';c.fillRect(0,0,18,16)
}
