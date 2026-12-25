// One volume for every sound of the game. Each source connects to
// speakers(ctx) instead of ctx.destination, so muting cuts all of them at once.
const masters=new WeakMap()
let loud=1

// Hearing is not linear: the square makes each step of the slider sound alike.
export const loudness=({sound,volume})=>sound?(volume/100)**2:0

export function speakers(ctx){
 let master=masters.get(ctx)
 if(!master){
  master=ctx.createGain();master.gain.value=loud;master.connect(ctx.destination)
  masters.set(ctx,master)
 }
 return master
}
// Works before the first tap too, when there is no audio context yet.
export function setLoudness(ctx,value){
 loud=value
 if(ctx)speakers(ctx).gain.setTargetAtTime(value,ctx.currentTime,.02)
}
// Dragging the slider to zero mutes; the last audible level is kept for later.
export function slide(settings,value){
 value=Math.max(0,Math.min(100,Math.round(value)))
 settings.sound=+(value>0)
 if(value)settings.volume=value
}
export const shown=({sound,volume})=>sound?volume:0
export const speakerIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4.5v-15L7 9z"/><path class="waves" d="M15.5 8.5a5 5 0 0 1 0 7M18.3 5.7a9 9 0 0 1 0 12.6"/><path class="cross" d="m16 9 6 6m0-6-6 6"/></svg>'
export const soundRow=hint=>'<div class="line soundRow"><span>Son du jeu'+(hint?' <small>'+hint+'</small>':'')+'</span><div><button id="mute" class="speaker">'+speakerIcon+'</button><input type="range" id="volume" min="0" max="100" step="5" aria-label="Volume du jeu"><output id="volumeNow" for="volume"></output></div></div>'
