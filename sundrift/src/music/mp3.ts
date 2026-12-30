/** Some Web Audio decoders remove MP3 priming and end padding. Others
 * expose all MPEG frames, including priming. Only use an explicit LAME
 * delay/padding pair and exact frame-count agreement to tell them apart.
 * Never infer a cut from quiet samples or from an expected first beat. */
export type TimingTag={rate:number;frames:number;delay:number;padding:number}
const DECODER_DELAY=529

export function timingTag(bytes:Uint8Array):TimingTag|undefined {
  const match=(i:number,s:string)=>{
    if(i<0||i+s.length>bytes.length)return false
    for(let n=0;n<s.length;n++)if(bytes[i+n]!==s.charCodeAt(n))return false
    return true
  }
  let i=0
  if(match(0,'ID3')){
    if(bytes.length<10||bytes[3]<2||bytes[3]>4)return
    let size=0
    for(let j=6;j<10;j++){
      if(bytes[j]&128)return
      size=size*128+bytes[j]
    }
    i=10+size+(bytes[3]===4&&(bytes[5]&16)?10:0)
  }
  // Restrict trimming to MPEG-1 Layer III. Unknown layouts take the
  // browser's native path unchanged, including all non-MP3 formats.
  if(i+40>bytes.length||bytes[i]!==255||(bytes[i+1]&254)!==250)return
  const kbps=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0][bytes[i+2]>>4]
  const rate=[44100,48000,32000,0][(bytes[i+2]>>2)&3]
  if(!rate||!kbps)return
  const frameSize=Math.floor(144000*kbps/rate)+((bytes[i+2]>>1)&1)
  const mono=bytes[i+3]>>6===3
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const tag=i+4+(mono?17:32)
  if(tag+12>bytes.length||(!match(tag,'Info')&&!match(tag,'Xing')))return
  const flags=v.getUint32(tag+4)
  if(!(flags&1)||flags>15)return
  const frames=v.getUint32(tag+8)
  const pos=tag+12+(flags&2?4:0)+(flags&4?100:0)+(flags&8?4:0)
  if(!frames||pos+24>i+frameSize||pos+24>bytes.length)return
  if(!['LAME','Lavc','Lavf'].some(s=>match(pos,s)))return
  const delay=bytes[pos+21]*16+(bytes[pos+22]>>4)
  const padding=(bytes[pos+22]&15)*256+bytes[pos+23]
  if(delay<=0||delay>2304||padding<DECODER_DELAY||padding>3000||frames*1152<=delay+padding)return
  return {rate,frames,delay,padding}
}

export function keptFrames(tag:TimingTag|undefined,decoded:number,outRate:number){
  if(!tag)return
  const {rate,frames,delay,padding}=tag
  const ratio=outRate/rate
  // Allow for integer rounding when Web Audio resamples to 48 kHz.
  if(Math.abs(decoded-frames*1152*ratio)>4)return
  const skip=Math.round((delay+DECODER_DELAY)*ratio)
  const count=Math.round((frames*1152-delay-padding)*ratio)
  if(!(count>0&&skip>0&&skip+count<=decoded+4))return
  return {skip,count:Math.min(count,decoded-skip)}
}

export async function decodeAudio(bytes:ArrayBuffer) {
  const decoder=new OfflineAudioContext(2,1,48000)
  // decodeAudioData detaches bytes. Read the small tag before calling it.
  const info=timingTag(new Uint8Array(bytes))
  const audio=await decoder.decodeAudioData(bytes)
  const edit=keptFrames(info,audio.length,audio.sampleRate)
  if(!edit)return audio
  const trimmed=decoder.createBuffer(audio.numberOfChannels,edit.count,audio.sampleRate)
  for(let i=0;i<audio.numberOfChannels;i++){
    trimmed.copyToChannel(audio.getChannelData(i).subarray(edit.skip,edit.skip+edit.count),i)
  }
  return trimmed
}

