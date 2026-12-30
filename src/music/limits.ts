import { timingTag } from './mp3.ts'

/** decodeAudioData always owns a complete buffer. Check the source size
 * before reading it and reject oversized known counts before decoding.
 * Unknown codecs still need the native decoder to obtain a sample count. */
export class TrackLimit extends Error{}
const MiB=1024**2
export function limits(ram?:number,mobile=false){
  const small=ram!==undefined&&ram<=2
  const medium=mobile||ram!==undefined&&ram<=4
  return {input:(small?96:medium?160:256)*MiB,playback:(small?184:medium?306:540)*MiB,
    seconds:(small?8:medium?13:22)*60}
}
export type Limits=ReturnType<typeof limits>
export function allowSource(size:number,policy:Limits){
  if(size>policy.input)throw new TrackLimit('Choose a smaller file, up to '+policy.input/MiB+' MB on this device.')
}
export function allowPlayback(duration:number,channels:number,policy:Limits){
  const max=Math.min(policy.seconds,policy.playback/(48000*4*Math.max(1,channels)))
  if(duration>max)throw new TrackLimit('Choose a shorter song, up to '+Math.floor(max/60)+' minutes on this device.')
}
export function inspectSize(data:ArrayBuffer,policy:Limits){
  const bytes=new Uint8Array(data),tag=timingTag(bytes)
  if(tag)allowPlayback((tag.frames*1152-tag.delay-tag.padding)/tag.rate,2,policy)
  if(bytes.length<44)return
  const v=new DataView(data)
  if(v.getUint32(0)!==0x52494646||v.getUint32(8)!==0x57415645)return
  let rate=0,channels=0,stride=0
  for(let i=12;i+8<=data.byteLength&&i<1048576;){
    const type=v.getUint32(i),size=v.getUint32(i+4,true)
    if(type===0x666d7420&&size>=16&&i+24<=bytes.length){
      channels=v.getUint16(i+10,true)
      rate=v.getUint32(i+12,true)
      stride=v.getUint16(i+20,true)
    }
    if(type===0x64617461&&rate&&stride&&size+i+8<=bytes.length){
      allowPlayback(size/stride/rate,channels,policy)
      return
    }
    i+=8+size+(size&1)
  }
}

/** Share the CPU with beat inference only when a fourth or third core
 * and working memory are available. On a short clip the separate
 * neural window and chart worker can almost double peak use. Run that
 * window to completion first, as on memory-limited and long inputs.
 * This changes job order only, never the number of frames analyzed. */
export function overlap(seconds:number,cores:number,ram?:number,mobile=false){
  if(!(seconds>=30)||cores<3||ram!==undefined&&ram<=2)return false
  if(mobile||ram!==undefined&&ram<=4)return seconds<=210
  return seconds<=300
}

/** Each neural window has the same 1,500 frames once a song needs
 * multiple windows. Use the smallest pool with the same number of
 * passes. For four windows, two workers avoid a third model allocation
 * and leave the feature worker a core through both passes. */
export function poolSize(windows:number,cap:number,cores:number){
  const limit=Math.max(1,Math.min(windows,cap,(cores||2)-1))
  const passes=Math.ceil(windows/limit)
  return Math.ceil(windows/passes)
}
