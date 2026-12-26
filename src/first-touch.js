// A queued pass, volley or jump belongs to one incoming ball. Only its
// receiver can keep an action on control. A ricochet starts a new contest.
export function endFlight(m,receiver){
 for(const p of m.p){
  if(p.up)delete p.up
  if(p.next&&(p!==receiver||p.next.flight!==m.travel?.token||p.next.until<m.elapsed))delete p.next
  // Automatic finishes on crosses have no input token.
  if(p.volley&&(p!==receiver||p.volley.flight&&p.volley.flight!==m.travel?.token||p.volley.until<m.elapsed))delete p.volley
 }
}

export function cancelStrike(p){
 delete p.volley
 delete p.up
}
