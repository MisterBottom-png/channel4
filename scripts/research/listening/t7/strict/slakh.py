"""30 Slakh2100 redux songs: mix to 16-bit WAV, drum notes to JSON.
Takes the lowest-numbered songs whose mix came complete in the first 4 GB of the
archive, leaving out the ones the redux edition marks as omitted.
usage: slakh.py AUDIO_FOLDER MIDI_FOLDER OUT"""
import sys,os,glob,json,soundfile as sf,mido
src,notes,out=sys.argv[1:4];os.makedirs(out,exist_ok=True);refs={}
KIT={35:0,36:0,38:1,40:1,42:2,44:2,46:2,49:2,51:2,52:2,53:2,55:2,57:2,59:2}
UNSURE={37,39}  # side-stick and clap: neither right nor wrong as a snare
midi={os.path.basename(os.path.dirname(p)):p for p in glob.glob(notes+'/**/all_src.mid',recursive=True)}
for p in sorted((p for p in glob.glob(src+'/**/mix.flac',recursive=True) if '/omitted/' not in p),key=lambda p:p.split('/')[-2]):
    name=p.split('/')[-2]
    try:x,r=sf.read(p,dtype='int16')
    except Exception:continue
    if len(x)!=sf.info(p).frames or name not in midi:continue
    truth,soft,t=[[],[],[]],[[],[],[]],0
    for m in mido.MidiFile(midi[name]):
        t+=m.time
        if m.type!='note_on' or not m.velocity or m.channel!=9 or t>=len(x)/r:continue
        if m.note in KIT:(truth if m.velocity>=12 else soft)[KIT[m.note]].append(round(t,5))
        elif m.note in UNSURE:soft[1].append(round(t,5))
    sf.write(f'{out}/{name}.wav',x,r,subtype='PCM_16');refs[name]=dict(seconds=len(x)/r,truth=[sorted(set(q)) for q in truth],soft=[sorted(set(q)) for q in soft])
    if len(refs)==30:break
json.dump(refs,open(out+'/refs.json','w'));print(len(refs),'songs',round(sum(v['seconds'] for v in refs.values())/60,1),'min',[sum(len(v['truth'][k]) for v in refs.values()) for k in range(3)],'without drums',[k for k,v in refs.items() if not any(v['truth'])])
