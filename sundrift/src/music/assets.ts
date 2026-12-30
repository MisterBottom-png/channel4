/** The single-file build already owns the encoded data. Fetching a large
 * data URL through the browser's network stack duplicates it and can
 * block input. Decode complete base64 quartets directly in small tasks. */
import { cooperate } from './pass.ts'
import { authentic } from './integrity.ts'

export function* dataSteps(url:string) {
  const pos=url.indexOf(',')
  if(pos<=0||pos>96||!url.startsWith('data:')||!url.slice(0,pos).endsWith(';base64'))throw Error('Invalid local asset')
  const n=url.length-pos-1
  if(n<=0||n%4||n>8*1024*1024)throw Error('Invalid asset length')
  const size=n/4*3-(url.endsWith('==')?2:url.endsWith('=')?1:0)
  const out=new Uint8Array(size)
  const type=Uint8Array as Uint8ArrayConstructor & {fromBase64?:(s:string)=>Uint8Array}
  let written=0
  for(let i=pos+1;i<url.length;i+=65536){
    const text=url.slice(i,i+65536)
    if(type.fromBase64){
      const part=type.fromBase64(text)
      out.set(part,written)
      written+=part.length
    }else{
      const data=atob(text)
      for(let j=0;j<data.length;j++)out[written++]=data.charCodeAt(j)
    }
    yield written/size
  }
  if(written!==size)throw Error('Incomplete model')
  return out.buffer
}
export async function binary(url:string,signal:AbortSignal,hash?:string){
  signal.throwIfAborted()
  let bytes:ArrayBuffer
  if(url.startsWith('data:'))bytes=await cooperate(dataSteps(url),signal)
  else{
    const response=await fetch(url,{signal,credentials:'omit'})
    if(!response.ok)throw new Error('Missing local analysis asset')
    bytes=await response.arrayBuffer()
  }
  if(hash&&!await authentic(bytes,hash,signal))throw Error('Local asset failed integrity check')
  signal.throwIfAborted()
  return bytes
}
