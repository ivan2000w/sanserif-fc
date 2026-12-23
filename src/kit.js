export const homeShirt=0x171c2a
// The home shirt: near-black with pinstriped shards, as in the club portraits.
function shards(c){
 for(let row=0;row<4;row++)for(let k=-1;k<13;k++){
  const x=k*86+(row%2)*43,y=row*150-60,flip=(k+row)%2
  c.save();c.beginPath()
  if(flip){c.moveTo(x,y);c.lineTo(x+78,y+18);c.lineTo(x+46,y+205)}
  else{c.moveTo(x+72,y-12);c.lineTo(x+90,y+190);c.lineTo(x+8,y+215)}
  c.closePath();c.clip()
  const fade=c.createLinearGradient(x,y,x+(flip?70:-10)+20,y+210)
  fade.addColorStop(0,'#8ea6cc0a');fade.addColorStop(1,'#8ea6cc33')
  c.fillStyle=fade;c.fillRect(x-20,y-20,130,250)
  c.strokeStyle='#aebfdc4a';c.lineWidth=1.2;c.beginPath()
  for(let i=-6;i<20;i++){c.moveTo(x+i*7-16,y-20);c.lineTo(x+i*7+20,y+230)}
  c.stroke();c.restore()
 }
}
function star(c,x,y,r){
 c.beginPath()
 for(let i=0;i<8;i++){const a=i*Math.PI/4,q=i%2?r*.15:r;c.lineTo(x+q*Math.sin(a),y-q*Math.cos(a))}
 c.fill()
}
export function printKit(ctx,shirt,person,no,crest,rival,tale){
 const c=ctx
 c.fillStyle='#'+shirt.toString(16).padStart(6,'0');c.fillRect(0,0,1024,512)
 const home=person&&shirt===homeShirt
 if(home)shards(c)
 else for(let x=0;x<1024;x+=16){
  c.fillStyle='#f4fdff1c';c.fillRect(x,0,1.8,512)
  c.fillStyle='#07141f40';c.fillRect(x+2,0,3,512)
 }
 for(let i=0;i<512;i+=3){c.fillStyle='#00030c12';c.fillRect(0,i,1024,1)}
 // The cloth is printed 1.45 times narrower than the canvas, so letters are drawn wide.
 const text=(str,x,y,size,w)=>{c.save();c.textAlign='center';c.font='bold '+size+'px Arial';c.translate(x,y);c.scale(1.3,1);c.fillText(str,0,0,w/1.3);c.restore()}
 c.fillStyle=!person&&rival?.ink||'#f9f6ed'
 if(person){
  text('SANSERIF',256,232,61,318)
  c.strokeStyle=c.fillStyle;c.lineWidth=1.6;c.beginPath();c.ellipse(166,107,15.6,12,0,0,7);c.stroke()
  text('N',166,113,16,40);star(c,198,107,16)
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
