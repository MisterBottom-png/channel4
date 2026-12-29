/** Offline input for external scientific models. Defaults to our own
 * tracks and can process a supplied local test file. Uses the same 48 kHz Web Audio path as the game. */
import { chromium } from 'playwright'
import { existsSync, mkdirSync, readdirSync, openSync, writeSync, closeSync } from 'node:fs'
import { join, basename,extname } from 'node:path'
const out=process.argv[2]||'research/pcm'
mkdirSync(out,{recursive:true})
const sets=['tests/recordings','tests/holdout','tests/fixtures','assets']
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath,args:['--disable-dev-shm-usage']})
try{
  const page=await browser.newPage()
  await page.context().setOffline(true)
  await page.setContent('<input type=file>')
  const files=process.argv.slice(3)
  for(const path of files.length?files:sets.flatMap(dir=>readdirSync(dir).filter(x=>x.endsWith('.mp3')).sort().map(x=>join(dir,x)))){
    const name=basename(path,extname(path))
    const dst=join(out,name+'.f32')
    if(existsSync(dst))continue
    await page.setInputFiles('input',path)
    const length=await page.evaluate(async()=>{
      const data=await document.querySelector('input').files[0].arrayBuffer()
      window.decoded=await new OfflineAudioContext(2,1,48000).decodeAudioData(data)
      return window.decoded.length
    })
    const fd=openSync(dst,'wx')
    for(let i=0;i<length;i+=192000){
      const samples=await page.evaluate(k=>{
        const a=window.decoded,left=a.getChannelData(0),right=a.getChannelData(a.numberOfChannels-1)
        const n=Math.min(192000,a.length-k)
        const arr=new Float32Array(2*n)
        for(let j=0;j<n;j++){arr[2*j]=left[k+j];arr[2*j+1]=right[k+j]}
        const b=new Uint8Array(arr.buffer)
        let s=''
        for(let j=0;j<b.length;j+=16000)s+=String.fromCharCode(...b.subarray(j,j+16000))
        return btoa(s)
      },i)
      writeSync(fd,Buffer.from(samples,'base64'))
    }
    closeSync(fd)
    console.log(name,length/48000)
  }
}finally{await browser.close()}
