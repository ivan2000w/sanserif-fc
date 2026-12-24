// Pictures made from public-domain scans, see tools/graphics. Each is fetched
// once; until it is there, and if it never arrives, a plain one stands in.
import * as T from 'three'
export const plain=(...rgba)=>{const t=new T.DataTexture(new Uint8Array(rgba),1,1);t.needsUpdate=true;return t}
export function decor(name,ready){
 if(typeof document==='undefined')return
 new T.TextureLoader().load('decor/'+name+'.webp',ready,undefined,()=>console.warn('decor/'+name))
}
