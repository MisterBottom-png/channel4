/** A deterministic variation seed for the island layout. Two MP3 decoders
 * can return slightly different floating point samples. Sample the source
 * bytes before Web Audio takes ownership, avoiding reliance on those rounding
 * differences, filenames, library order, or the user's audio device. This
 * small non-cryptographic fingerprint never participates in scoring. */
export function scenerySeed(bytes:Uint8Array){
  let start=0,end=bytes.byteLength
  // Skip common MP3 metadata, including attached artwork.
  if(end>10&&bytes[0]===73&&bytes[1]===68&&bytes[2]===51){
    let size=0
    for(let i=6;i<10;i++)size=128*size+(bytes[i]&127)
    size+=10+Number(bytes[3]===4&&!!(bytes[5]&16))*10
    if(size<end)start=size
  }
  if(end-start>128&&bytes[end-128]===84&&bytes[end-127]===65&&bytes[end-126]===71)end-=128
  const length=end-start
  // Deterministic, bounded work even on an hour-long local recording.
  let seed=0x811c9dc5^length
  const n=Math.min(length,32768)
  for(let i=0;i<n;i++){
    const at=start+Math.floor((i+.5)*length/n)
    seed=Math.imul(seed^bytes[at],0x1000193)
  }
  return seed>>>0
}
