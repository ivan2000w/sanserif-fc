export const homeShirt=0x171c2a
export const keeperShirt=0x17505c,lime=0xb4ee72
// What the body shader adds to a kit, see cloth.js.
export const PLAIN=0,RIVAL=1,HOME=2,KEEPER=3
// The home shirt, measured on the club portraits: near-black, with fine upright
// stripes that swell where slanting dark bands cut them. Sleeves are plain.
const pitch=7,every=168,dark=52,slant=1.8,swell=52
function stripes(c,middle){
 c.fillStyle='#38425a'
 for(let i=-27;i<27;i++){
  const x=i*pitch,left=middle+x
  // The bands step from one group of stripes to the next.
  const step=((Math.floor((i+27)/9)*37)%5-2)*13
  for(let k=-6;k<12;k++){
   const top=k*every+dark+step-slant*x,end=top+every-dark
   if(end<0||top>512)continue
   c.beginPath()
   const edge=(at,wide,y)=>c.lineTo(left+at*wide,y-slant*at*wide)
   const thin=1.5,full=5,low=Math.max(top+4,end-swell),high=Math.min(end-4,top+swell*.62)
   edge(0,0,top);edge(1,full,top)
   if(high<low){c.lineTo(left+thin,high);c.lineTo(left+thin,low)}else c.lineTo(left+full*.6,(top+end)/2)
   edge(1,full,end);edge(0,0,end);c.closePath();c.fill()
  }
 }
}
// SANSERIF as set on the real shirt, the letters almost touching. Outlines from
// TeX Gyre Heros Bold (GUST Font License), 4356 wide and 729 high.
const word='M601 -219C601 -334 543 -388 408 -414L294 -436C187 -457 156 -478 156 -531C156 -586 205 -621 282 -621C377 -621 435 -581 435 -507H575C575 -661 467 -741 289 -741C114 -741 13 -659 13 -517C13 -403 70 -350 218 -321L320 -301C420 -281 457 -260 457 -201C457 -140 401 -108 310 -108C208 -108 146 -151 146 -229H0C0 -73 116 12 302 12C490 12 601 -71 601 -219ZM1256 0 1004 -729H838L579 0H732L781 -147H1054L1102 0ZM1013 -272H823L918 -557ZM1857 0V-729H1707V-233L1418 -729H1264V0H1414V-504L1707 0ZM2472 -219C2472 -334 2414 -388 2279 -414L2165 -436C2058 -457 2027 -478 2027 -531C2027 -586 2076 -621 2153 -621C2248 -621 2306 -581 2306 -507H2446C2446 -661 2338 -741 2160 -741C1985 -741 1884 -659 1884 -517C1884 -403 1941 -350 2089 -321L2191 -301C2291 -281 2328 -260 2328 -201C2328 -140 2272 -108 2181 -108C2079 -108 2017 -151 2017 -229H1871C1871 -73 1987 12 2173 12C2361 12 2472 -71 2472 -219ZM3035 0V-125H2640V-314H2989V-439H2640V-604H3017V-729H2490V0ZM3652 0V-27C3629 -40 3620 -55 3620 -87C3616 -302 3612 -312 3519 -352C3601 -384 3642 -443 3642 -532C3642 -645 3575 -729 3446 -729H3055V0H3205V-289H3377C3442 -289 3470 -263 3470 -202L3468 -125C3468 -57 3472 -35 3491 0ZM3492 -511C3492 -446 3471 -414 3386 -414H3205V-604H3386C3468 -604 3492 -574 3492 -511ZM3818 0V-729H3668V0ZM4356 -604V-729H3844V0H3994V-314H4313V-439H3994V-604Z'
let outline
function wordmark(c,x,y,width){
 outline??=new Path2D(word)
 const k=width/4356
 c.save();c.translate(x-width/2,y+364*k);c.scale(k,k);c.fill(outline);c.restore()
 // The small copyright sign at the foot of the F.
 c.save();c.strokeStyle=c.fillStyle;c.lineWidth=.8
 const cx=x+width/2+2,cy=y+364*k-2.5
 c.beginPath();c.arc(cx,cy,3.7,0,7);c.stroke();c.beginPath();c.arc(cx,cy,1.6,.8,5.5);c.stroke();c.restore()
}
function star(c,x,y,r){
 c.beginPath()
 for(let i=0;i<8;i++){const a=i*Math.PI/4,q=i%2?r*.19:r;c.lineTo(x+q*Math.sin(a),y-q*Math.cos(a))}
 c.fill()
}
// The canvas is flat cloth, 1.2 mm to the pixel both ways: draw things in their
// real proportions. The badge is round and its picture has dark corners.
const disc=(c,crest,x,y,r)=>{c.save();c.beginPath();c.arc(x,y,r,0,7);c.clip();c.drawImage(crest,x-r*1.035,y-r*1.035,r*2.07,r*2.07);c.restore()}
export function badge(c,crest){if(crest?.naturalWidth)disc(c,crest,334,107,31)}
// The sewn badge has a white rim; the blue ring of the drawing is left out.
function patch(c,crest,x,y,r){
 if(!crest?.naturalWidth)return
 c.fillStyle='#f3f1ec';c.beginPath();c.arc(x,y,r,0,7);c.fill()
 disc(c,crest,x,y,r*.94)
 c.save();c.strokeStyle='#f3f1ec';c.lineWidth=r*.12;c.beginPath();c.arc(x,y,r*.94,0,7);c.stroke();c.restore()
}
// The goalkeeper wears the same badge as white lines.
let lines
function lineBadge(c,crest,x,y,r){
 if(!crest?.naturalWidth)return
 if(!lines){
  lines=document.createElement('canvas');lines.width=lines.height=256
  const q=lines.getContext('2d');q.drawImage(crest,0,0,256,256)
  const d=q.getImageData(0,0,256,256),p=d.data
  for(let i=0;i<p.length;i+=4){p[i+3]=Math.max(0,Math.min(255,(150-p[i])*2.4));p[i]=p[i+1]=p[i+2]=240}
  q.putImageData(d,0,0)
 }
 disc(c,lines,x,y,r)
}
const text=(c,str,x,y,size,w)=>{c.textAlign='center';c.font='bold '+size+'px "Helvetica Neue",Helvetica,Arial,sans-serif';c.fillText(str,x,y,w)}
const surnameOf=person=>(person.id>=1&&person.id<=10)||person.id===13?person.full.split(' ').slice(1).join(' '):person.name
// Sanserif's own shirts, for players and goalkeepers.
function printHome(c,shirt,person,no,crest){
 const keeper=shirt===keeperShirt,white='#f4f3f6'
 if(keeper){
  c.fillStyle='#ffffff09';for(let x=0;x<1024;x+=6)c.fillRect(x,0,1.5,512)
  lineBadge(c,crest,256,190,31)
 }else{
  for(const x of [256,768])stripes(c,x)
  c.fillStyle=white;wordmark(c,256,174,238)
  c.strokeStyle=white;c.lineWidth=1.1;c.beginPath();c.arc(170,81,9.6,0,7);c.stroke()
  text(c,'N',170,85.8,13.5,20);star(c,193,81,14.5)
  patch(c,crest,333,79,28.5)
  // The same badge again for the left leg of the shorts, see cloth.js.
  patch(c,crest,512,478,29)
 }
 c.fillStyle=white
 text(c,surnameOf(person).toUpperCase(),768,108,36,232);text(c,no,768,340,250,250)
}
export function printKit(ctx,shirt,person,no,crest,rival,tale){
 const c=ctx
 c.fillStyle='#'+shirt.toString(16).padStart(6,'0');c.fillRect(0,0,1024,512)
 if(person)printHome(c,shirt,person,no,crest)
 else{
  for(let x=0;x<1024;x+=16){
   c.fillStyle='#f4fdff1c';c.fillRect(x,0,1.8,512)
   c.fillStyle='#07141f40';c.fillRect(x+2,0,3,512)
  }
  for(let i=0;i<512;i+=3){c.fillStyle='#00030c12';c.fillRect(0,i,1024,1)}
  c.fillStyle=rival?.ink||'#f9f6ed'
  text(c,(rival?.name||'Les Rouges').slice(4).toUpperCase(),256,224,56,270)
  if(tale)text(c,tale.name.toUpperCase(),768,108,36,232)
  text(c,no,768,340,250,250)
  c.fillStyle='#dfbc72'
  text(c,'S F C   •   2 0 2 2',768,422,15,155)
  c.fillRect(134,445,34,17)
 }
 c.fillStyle='#ffffff';c.fillRect(0,0,18,16)
}
// Sock tops are as dark as the socks; collar and cuffs keep the trim colour.
export const homeSocks=(slot,x,y)=>slot===5&&y<-.4?4:slot
// Only the collar of the goalkeeper is lime, his cuffs are plain.
export const keeperTrim=(slot,x,y)=>slot===5&&(y<-.4||Math.abs(x)>.15)?y<-.4?4:2:slot
