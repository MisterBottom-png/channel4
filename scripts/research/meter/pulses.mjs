/** Count pulses between consecutive bar starts. Ignore an unclosed
 * measure at the end. Count missing calls as misses. */
export function pulseGroup(r){
  const hist=new Map()
  for(let j=1;j<r.downbeats.length;j++){
    const prev=r.downbeats[j-1],next=r.downbeats[j]
    const n=r.beats.filter(t=>t>=prev-.001&&t<next-.001).length
    hist.set(n,(hist.get(n)||0)+1)
  }
  return [...hist].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0]??null
}
