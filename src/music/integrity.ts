import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { cooperate } from './pass.ts'

/** Content verification of packaged assets. A cold file:// launch or a
 * preview on a non-secure origin may have no Web Crypto. In either case
 * a matching byte count alone does not establish identity. */
export function checksum(bytes:Uint8Array){
  return bytesToHex(sha256(bytes))
}
/** Even on insecure origins keep a multi-megabyte verification interruptible. */
function* incremental(bytes:Uint8Array){
  const hash=sha256.create()
  for(let i=0;i<bytes.length;i+=65536){
    hash.update(bytes.subarray(i,i+65536))
    yield i/bytes.length
  }
  return bytesToHex(hash.digest())
}
export async function authentic(bytes:ArrayBuffer,expected:string,signal?:AbortSignal){
  signal?.throwIfAborted()
  if(globalThis.crypto?.subtle){
    try{
      const data=await crypto.subtle.digest('SHA-256',bytes)
      if(!signal?.aborted)return bytesToHex(new Uint8Array(data))===expected
    }catch{ /* A disabled implementation may reject rather than be absent. */ }
  }
  signal?.throwIfAborted()
  const b=new Uint8Array(bytes)
  return (signal?await cooperate(incremental(b),signal):checksum(b))===expected
}

/** Decode only finite little-endian binary16. No Float16Array browser
 * requirement. Check length and content before allocating the model. */
export function parameters(data:string,digest:string,count:number){
  const s=atob(data)
  if(s.length!==count*2||checksum(Uint8Array.from(s,c=>c.charCodeAt(0)))!==digest)throw Error('Incomplete local model')
  const p=new Float32Array(count)
  for(let i=0;i<p.length;i++){
    const u=s.charCodeAt(2*i)+256*s.charCodeAt(2*i+1)
    const exp=(u>>10)&31,base=u&1023
    if(exp===31)throw Error('Invalid value in local model')
    p[i]=(u&32768?-1:1)*(exp?(1+base/1024)*2**(exp-15):base*2**-24)
  }
  return p
}
