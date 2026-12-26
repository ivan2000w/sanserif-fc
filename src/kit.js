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
// The canvas is flat cloth, 1.2 mm to the pixel both ways: draw things in their
// real proportions. The badge is round and its picture has dark corners.
export function badge(c,crest){
 if(!crest?.naturalWidth)return
 c.save();c.beginPath();c.arc(334,107,31,0,7);c.clip();c.drawImage(crest,302,75,64,64);c.restore()
}
export function printKit(ctx,shirt,person,no,crest,rival,tale){
 const c=ctx
 c.fillStyle='#'+shirt.toString(16).padStart(6,'0');c.fillRect(0,0,1024,512)
 const home=person&&shirt===homeShirt
 if(home){
  shards(c)
  // Woven shoulder panels with a fine gold edge, front and back.
  for(const x of [256,768]){
   for(const side of [-1,1]){
    c.save();c.translate(x,0);c.scale(side,1)
    c.beginPath();c.moveTo(55,0);c.lineTo(203,0);c.lineTo(238,86)
    c.quadraticCurveTo(134,38,55,27);c.closePath()
    c.fillStyle='#263554';c.fill()
    c.strokeStyle='#c6a463';c.lineWidth=4;c.stroke()
    c.setLineDash([2,3]);c.lineWidth=1.1;c.translate(0,5);c.stroke()
    c.restore()
   }
  }
 }
 else for(let x=0;x<1024;x+=16){
  c.fillStyle='#f4fdff1c';c.fillRect(x,0,1.8,512)
  c.fillStyle='#07141f40';c.fillRect(x+2,0,3,512)
 }
 for(let i=0;i<512;i+=3){c.fillStyle='#00030c12';c.fillRect(0,i,1024,1)}
 const text=(str,x,y,size,w)=>{c.textAlign='center';c.font='bold '+size+'px Arial';c.fillText(str,x,y,w)}
 c.fillStyle=!person&&rival?.ink||'#f9f6ed'
 if(person){
  text('SANSERIF',256,228,54,282)
  c.strokeStyle=c.fillStyle;c.lineWidth=1.6;c.beginPath();c.arc(166,107,12,0,7);c.stroke()
  text('N',166,113,16,40);star(c,198,107,16)
  badge(c,crest)
  if(home){
   c.save();c.strokeStyle='#edcd84';c.lineWidth=2.6;c.beginPath();c.arc(334,107,32,0,7);c.stroke()
   c.fillStyle='#e2c382';text('B R U X E L L E S',256,255,15,160)
   c.restore()
  }
  const surname=(person.id>=1&&person.id<=10)||person.id===13
  const name=surname?person.full.split(' ').slice(1).join(' '):person.name
  text(name.toUpperCase(),768,108,36,232)
 }else{
  text((rival?.name||'Les Rouges').slice(4).toUpperCase(),256,224,56,270)
  if(tale)text(tale.name.toUpperCase(),768,108,36,232)
 }
 text(no,768,340,250,250)
 c.fillStyle='#dfbc72'
 text('S F C   •   2 0 2 2',768,422,15,155)
 c.fillRect(134,445,34,17)
 c.fillStyle='#ffffff';c.fillRect(0,0,18,16)
}
