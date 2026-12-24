// Keeps the pictures coming evenly. Once a second it looks at how long they
// took: too long, and the 3D picture gets fewer pixels; if that did not help,
// something else holds the screen back and the sharp picture returns for good.
export const levels=[1,.85,.72,.6]
const target=1/55
export function pacer(){
 let at=0,sum=0,n=0,calm=0,before=0,tried=false,raised=false,done=false
 // What the player saw, for the pause menu.
 const seen={time:0,frames:0,late:0,worst:0}
 return {
  get level(){return at},get scale(){return levels[at]},seen,
  // Returns true when the size of the picture has to change.
  frame(dt){
   if(!(dt>0)||dt>.25)return false
   seen.time+=dt;seen.frames++
   if(dt>.025)seen.late++
   if(dt>seen.worst)seen.worst=dt
   // One long picture is a hiccup, not a slow machine.
   sum+=Math.min(dt,.05);n++
   if(sum<1)return false
   const mean=sum/n;sum=n=0
   if(tried){
    tried=false
    if(mean>before*.93){at--;done=true;return true}
   }
   if(mean>target){
    calm=0
    if(done||at===levels.length-1)return false
    // It was sharpened too early: this is the size for this machine.
    if(raised){at++;done=true;return true}
    before=mean;at++;tried=true;return true
   }
   // Fast for a good while: sharpen, once.
   if(at&&!done&&!raised&&++calm>25){at--;raised=true;return true}
   return false
  }
 }
}
export function report(seen){
 if(seen.frames<40)return ''
 const fps=Math.round(seen.frames/seen.time),late=(seen.late/seen.frames*100)
 return fps+' images par seconde · '+(late<.05?'aucune':late.toFixed(late<10?1:0).replace('.',',')+' %')+' en retard · la plus longue '+Math.round(seen.worst*1000)+' ms'
}
