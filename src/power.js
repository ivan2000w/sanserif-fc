// The host receives a bounded fraction, never a client-provided ball velocity.
export const level=ms=>Math.max(0,Math.min(1,ms/850))
export const strength=q=>Number.isFinite(q)?Math.max(0,Math.min(1,q)):.55
export const shotSpeed=q=>20+16*strength(q)
export const passSpeed=(speed,q)=>speed*(.68+.63*strength(q))
export function gauge(element){
 let action=null,hideAt=0
 const name=element.querySelector('strong'),percent=element.querySelector('b'),bar=element.querySelector('i')
 function paint(q){
  const n=Math.round(q*100)
  percent.textContent=n+' %'
  bar.style.width=n+'%'
  element.hidden=false
 }
 function cancel(){
  if(action)action.player.windup=0
  action=null;hideAt=0;element.hidden=true
 }
 return {
  get key(){return action?.key},
  // The chosen variation can still change while the button is held.
  rename(label){if(action&&name.textContent!==label)name.textContent=label},
  start(key,label,match,target){
   if(action)return
   action={key,start:performance.now(),player:match.active,turn:match.pk?.turn,target}
   name.textContent=label;paint(0)
  },
  update(match){
   if(!action){if(hideAt&&performance.now()>hideAt)cancel();return}
   if(match.delay||match.over||match.interval||match.active!==action.player||
    (match.pk?match.pk.stage!=='aim'||match.pk.turn!==action.turn:match.owner!==action.player&&!(match.travel?.kind==='pass'&&match.travel.target===action.player)))return cancel()
   const progress=level(performance.now()-action.start)
   if(!match.pk)action.player.windup=progress
   paint(progress)
  },
  release(key,match){
   if(key!==action?.key)return
   this.update(match)
   if(!action)return
   const result={...action,q:level(performance.now()-action.start)}
   action.player.windup=0;paint(result.q);hideAt=performance.now()+460;action=null
   return result
  },
  cancel,
  abort(key){if(action?.key===key)cancel()}
 }
}
