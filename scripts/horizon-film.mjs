/** Encode the in-game 3.2 clips. Usage
 *   node scripts/postcards.mjs ../takes --film
 *   node scripts/horizon-film.mjs ../takes ../Sundrift-Worlds.mp4
 *
 * FFmpeg with libx264, FreeType and WOFF2 support is required.
 * Decoded audio and raw frames stay in the specified take folder. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync as file, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [directory,destination,selection]=process.argv.slice(2)
assert.ok(directory&&destination,'Provide the input folder and an output path')
assert.ok(!existsSync(destination),'Choose a new output file')
const order=[0,3,2,1,4,5,6]
const inks=['ffaa6a','ff95bc','ff7453','7affef','dba0ff','ffcd72','85d4ff']
const clips=selection?[...selection].map(Number):order
assert.ok(clips.length&&new Set(clips).size===clips.length&&clips.every(i=>order.includes(i)))
const titles='node_modules/@fontsource/saira/files/saira-latin-800-italic.woff2'
const words='node_modules/@fontsource/saira/files/saira-latin-600-normal.woff2'
assert.ok(existsSync(titles)&&existsSync(words))
const tags=[';FFMETADATA1','title=Sundrift • Seven horizons','artist=Sundrift']
const args=['-nostdin','-hide_banner','-v','error','-n']
const filters=[],sections=[]
let frameCount=0,ms=0

function label(font,size,ink,x,value){
  // All seven captions are the titles of the supplied recordings and
  // landmarks. Keep user strings out of the FFmpeg filter language.
  assert.match(value,/^[A-Za-z0-9 ]+$/)
  return 'drawtext=fontfile='+font+':fontsize='+size+':fontcolor=0x'+ink+
    ':x='+x+':y=497-text_h/2:text='+value
}

for(const [k,i] of clips.entries()){
  const folder=join(directory,String(i))
  const {name,world,title,from,duration,rate,width,height,fps,frames}=JSON.parse(file(join(folder,'take.json')))
  assert.deepEqual([width,height,fps,duration,frames.length],[832,468,30,4,120])
  assert.ok(rate===44100||rate===48000)
  for(const [j,frame] of frames.entries()){
    assert.equal(frame.t,from+j/fps)
    const image=file(join(folder,'frame'+String(j).padStart(4,'0')+'.jpg'))
    assert.ok(image.length>15000&&image.readUInt16BE(0)===0xffd8&&image.readUInt16BE(image.length-2)===0xffd9)
  }
  const track=join(folder,'music.f32')
  assert.equal(statSync(track).size,duration*rate*8)
  const pcm=file(track)
  let peak=0,rms=0
  for(let n=0;n<pcm.length;n+=4){
    const sample=pcm.readFloatLE(n)
    peak=Math.max(peak,Math.abs(sample))
    rms+=sample*sample
  }
  rms=Math.sqrt(rms*4/pcm.length)
  assert.ok(rms>.001&&rms<.8&&Number.isFinite(peak))
  console.log(world,name,title,frames.length,'frames',rate,'Hz')
  args.push('-threads','2','-framerate',String(fps),'-i',join(folder,'frame%04d.jpg'),
    '-f','f32le','-ar',String(rate),'-ac','2','-i',track)
  // Place the music and location in their own margin. No retiming,
  // frame interpolation, overlays on the sky, or grading of the scene.
  const ink=inks[i],count=String(order.indexOf(i)+1).padStart(2,'0')
  const video=[
    'scale=832:468:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
    'format=yuv420p','setsar=1','pad=832:526:0:0:color=0x091025',
    'drawbox=x=0:y=468:w=5:h=58:color=0x'+ink+':t=fill',
    label(titles,21,ink,23,count),label(titles,22,'f1f5ff',66,name.toUpperCase()),
    label(words,19,'bdc9e6',319,world),label(words,20,ink,'w-25-text_w',title),
  ]
  const gain=Math.min(1.16,.94/peak,.162/rms)
  const audio=['aresample=48000','volume='+gain,'afade=t=in:st=0:d=0.075','afade=t=out:st=3.84:d=0.16']
  filters.push('['+2*k+':v]'+video.join(',')+'[v'+k+']','['+(2*k+1)+':a]'+audio.join(',')+'[a'+k+']')
  sections.push('[v'+k+'][a'+k+']')
  const end=ms+duration*1000
  tags.push('[CHAPTER]','TIMEBASE=1/1000','START='+ms,'END='+end,'title='+name+' • '+title)
  ms=end
  frameCount+=frames.length
}
const meta=join(directory,'chapters-'+clips.join('')+'.txt')
writeFileSync(meta,tags.join('\n')+'\n')
const index=String(2*clips.length)
filters.push(sections.join('')+'concat=n='+clips.length+':v=1:a=1[v][a]')
args.push('-f','ffmetadata','-i',meta,'-filter_complex_threads','2','-filter_complex',filters.join(';'),
  '-map','[v]','-map','[a]','-map_metadata',index,'-map_chapters',index,
  '-c:v','libx264','-preset','fast','-crf','16','-colorspace','bt709','-color_primaries','bt709',
  '-color_trc','bt709','-pix_fmt','yuv420p','-g','60','-threads','3',
  '-c:a','aac','-b:a','192k','-movflags','+faststart',destination)
execFileSync('ffmpeg',args,{stdio:'inherit'})
const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams',
  '-show_chapters','-of','json',destination],{encoding:'utf8'}))
const [v,a]=info.streams
assert.deepEqual([Number(v.nb_frames),v.codec_name,v.r_frame_rate,v.width,v.height],[frameCount,'h264','30/1',832,526])
assert.deepEqual([a.codec_name,a.channels,a.sample_rate],['aac',2,'48000'])
assert.equal(info.chapters.length,clips.length)
assert.ok(Math.abs(Number(info.format.duration)-ms/1000)<1/30)
execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-i',destination,'-f','null','-'],{stdio:'inherit'})
console.log(destination,frameCount,'video frames verified,',ms/1000,'seconds')
