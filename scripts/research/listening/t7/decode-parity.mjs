/** Python and TypeScript event decoders on the same activations and clock.
 * usage: decode-parity.mjs MODEL ROOT PYTHON RUN [strict] */
import {readFileSync as file} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {fileURLToPath as local} from 'node:url'
const [model,root,python,name,kind]=process.argv.slice(2),{load}=await import(kind==='strict'?'./strict/detector.ts':'./detector.ts'),t7=load(new Uint8Array(file(model)))
const rows=JSON.parse(run(python,['-I','-c',`import sys,json,numpy as np,torch;sys.path.insert(0,sys.argv[1])
import lens;from choose import restore;from events import pick,clock,SEP,SLOPE
torch.set_num_threads(1);root=sys.argv[2];net,A=restore(root,sys.argv[3]);thr=json.loads(sys.argv[4]);gap=int(sys.argv[5]);ref={(r['key'],r['at']):r for s in (0,1) for r in json.load(open(root+f'/t6/t6-dev-{s}.json'))}
at=0;out=[]
for m in json.load(open(root+'/feat/mix-dev-0-2.json'))[:8]:
    x=np.fromfile(root+'/feat/mix-dev-0-2.i16','<i2',m['samples'],offset=at*2).astype('f4')/32767;at+=m['samples']
    with torch.no_grad():a=net(torch.from_numpy(lens.planes(lens.bands(x),A.get('pack','pack')[5:] or 'mean'))[None])[0].numpy().astype('f8')
    c=clock(np.array(ref[('mix-dev-0-2',m['at'])]['frames'],'i8'),m['n'],gap);c=c[c<=2*m['n']-10] if sys.argv[6]=='strict' else c;out.append([(c[pick(a[:,k].copy(),c,thr[k],SEP[k],SLOPE)[0]]*.005).round(6).tolist() for k in range(3)])
print(json.dumps(out))`,local(new URL('train',import.meta.url)),root,name,JSON.stringify(t7.cuts),String(t7.gap),kind??''],{encoding:'utf8',maxBuffer:1e8}))
const wave=new Int16Array(new Uint8Array(file(root+'/feat/mix-dev-0-2.i16')).buffer),meta=JSON.parse(file(root+'/feat/mix-dev-0-2.json','utf8'));let at=0,total=0,same=0
for(const [i,want] of rows.entries()){
 const x=Float32Array.from(wave.subarray(at,at+meta[i].samples),v=>v/32767);at+=meta[i].samples
 const e=t7.detect(x)
 want.forEach((w,k)=>{const g=e.filter(q=>q.kind===['impact','strike','tick'][k]).map(q=>+q.peak.toFixed(6));total+=w.length;same+=w.filter(v=>g.includes(v)).length;if(g.length!==w.length)console.log('scene',i,'class',k,'only Python',w.filter(v=>!g.includes(v)),'only TypeScript',g.filter(v=>!w.includes(v)),'length',meta[i].samples/48000)})
}
console.log({events:total,identical:same})
