import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

/** Content verification of packaged assets. A cold file:// launch or a
 * preview on a non-secure origin may have no Web Crypto. In either case
 * a matching byte count alone does not establish identity. */
export function checksum(bytes:Uint8Array){
  return bytesToHex(sha256(bytes))
}
export async function authentic(bytes:ArrayBuffer,expected:string){
  if(globalThis.crypto?.subtle){
    try{
      const data=await crypto.subtle.digest('SHA-256',bytes)
      return bytesToHex(new Uint8Array(data))===expected
    }catch{ /* A disabled implementation may reject rather than be absent. */ }
  }
  return checksum(new Uint8Array(bytes))===expected
}
