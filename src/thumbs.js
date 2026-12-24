// Action buttons on a phone. Press and hold as before, then slide the thumb
// off the button to change the pass or the shot. The choices only appear
// around the button while it is held, so nothing is added to the screen.
const reach=26
// Same numbers as moves.js. 4 is the fake shot.
const layout={pass:{up:2,left:1,right:1,down:1},shot:{up:2,left:1,right:4,down:3}}
const arrows={up:'↑',left:'←',right:'→',down:'↓'}
export function thumbs(pad,petals,{key:keyOf,slides,name,hit,release,skill,abort}){
 const held=new Map()
 function hide(){petals.hidden=true;petals.replaceChildren()}
 function show(b,h){
  const {width,height,left,top}=b.getBoundingClientRect()
  const seen=new Set()
  petals.replaceChildren()
  petals.hidden=false
  for(const [dir,mod] of Object.entries(h.kind==='skill'?arrows:layout[h.kind])){
   if(h.kind!=='skill'&&seen.has(mod))continue
   seen.add(mod)
   const el=document.createElement('span')
   el.className=dir;el.dataset.mod=mod
   el.textContent=h.kind==='skill'?arrows[dir]:arrows[dir]+' '+name(h.key,mod)
   petals.append(el)
  }
  petals.style.left=left+width/2+'px';petals.style.top=top+height/2+'px'
  petals.style.setProperty('--gap',height/2+8+'px')
  // Keep every label on screen.
  for(const el of petals.children){
   const r=el.getBoundingClientRect(),over=r.right-(innerWidth-4)
   if(over>0)el.style.marginLeft=-over+'px'
  }
 }
 for(const b of pad.querySelectorAll('[data-act]')){
  b.onpointerdown=e=>{
   e.preventDefault();b.setPointerCapture(e.pointerId)
   const key=keyOf(b.dataset.act),kind=slides(key),h={key,kind,x:e.clientX,y:e.clientY,mod:0,done:false}
   held.set(b,h);hit(key)
   if(kind)show(b,h)
  }
  b.onpointermove=e=>{
   const h=held.get(b)
   if(!h?.kind||h.done)return
   const x=e.clientX-h.x,y=e.clientY-h.y
   if(h.kind==='skill'){
    if(Math.hypot(x,y)>reach){h.done=true;hide();skill(x,y)}
    return
   }
   const dir=Math.hypot(x,y)<reach?'':Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up'
   h.mod=dir?layout[h.kind][dir]:0
   for(const el of petals.children)el.classList.toggle('on',+el.dataset.mod===h.mod)
  }
  b.onpointerup=()=>{
   const h=held.get(b)
   if(!h)return
   release(h.key);held.delete(b);hide()
  }
  b.onlostpointercapture=b.onpointercancel=()=>{
   const h=held.get(b)
   if(!h)return
   held.delete(b);hide();abort(h.key)
  }
 }
 return {mod:key=>[...held.values()].find(h=>h.key===key)?.mod||0,clear(){held.clear();hide()}}
}
