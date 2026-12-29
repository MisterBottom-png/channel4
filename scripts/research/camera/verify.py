"""Decode the two-panel film. Validate each caption, cursor, picture and audio lag."""
import hashlib
import json
from pathlib import Path
import subprocess as sp
import sys
import numpy as np
from scipy import signal

root,film,report=(Path(x) for x in sys.argv[1:4])
def sha(p):
    with open(p,'rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def jsonfile(p):
    return json.loads(p.read_bytes())
def ff(*args):
    return ['ffmpeg','-nostdin','-v','error','-filter_threads','1','-threads','2',*map(str,args),'-']
def frames(h,*inputs):
    # Process one frame at a time to keep memory independent of film length.
    with sp.Popen(ff(*inputs,'-pix_fmt','gray','-f','rawvideo'),stdout=sp.PIPE) as p:
        for i in range(270):
            b=p.stdout.read(h*1280)
            assert len(b)==h*1280
            yield np.frombuffer(b,dtype=np.uint8).reshape((h,1280))
        assert not p.stdout.read(1) and p.wait()==0
def thumb(gray):
    return gray.reshape((90,8,160,8)).mean(axis=(1,3),dtype=np.float32)
info=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',film]))
v,a=info['streams'][:2]
assert (v['codec_name'],v['width'],v['height'],v['avg_frame_rate'],int(v['nb_frames']))==('h264',1280,1744,'30/1',270)
assert a['codec_name']=='aac' and int(a['sample_rate'])==48000 and a['channels']==2 and abs(float(a['duration'])-9)<.025
out=dict(sha256=sha(film),frames=270,fps=30,seconds=9,fromSecond=10,toSecond=19,
         picture='All 1280 by 720 game pixels reduced to 160 by 90 grayscale. MAE in 8-bit levels.',
         labels='GLIDE and DIVE templates at first and last frame, compared with every 30 Hz game state. Button totals use 60 Hz input edges.',
         panels=[],audio='Current capture stereo Web Audio compared to AAC between seconds 1 and 8',channels=[])
mix=np.frombuffer(sp.check_output(ff('-i',film,'-vn','-f','f32le','-ac','2','-ar','48000')),'<f4').reshape((-1,2))
assert len(mix)>=9*48000 and np.isfinite(mix).all()
source=np.fromfile(root/'surf-0'/'sound.f32','<f4').reshape((-1,2))
for c in range(2):
    ref=source[48000:384000,c].astype(float)
    arr=mix[48000:384000,c].astype(float)
    cross=signal.correlate(arr,ref,method='fft')
    lag=int(np.argmax(cross))-len(ref)+1
    similarity=float(cross.max()/np.sqrt((ref@ref)*(arr@arr)))
    assert lag==0 and similarity>.935,(lag,similarity)
    out['channels'].append(dict(lagSamples=lag,correlation=similarity))
images=[[],[]]
captions=[[],[]]
playheads=[[],[]]
for frame in frames(1744,'-i',film):
    for j,y in enumerate([96,920]):
        images[j].append(thumb(frame[y+104:y+824]))
        captions[j].append(frame[y+26:y+74,390:502].copy())
        strip=frame[y+39:y+64,510:1274].mean(axis=0)
        bright=np.flatnonzero(strip>220)
        assert 4<=len(bright)<=10, (j,len(playheads[j]),bright.tolist(),strip.max())
        playheads[j].append(float(bright.mean()+510))
for j,(folder,replay) in enumerate([('earlier','earlier-replay'),('surf-0','current-replay')]):
    cut=root/folder
    check=jsonfile(root/(replay+'.json'))
    data=jsonfile(cut/'inputs.json')
    assert check['match'] and check['correctScore']==check['correctGround']==check['correctControl']==check['verifiedFrames']==check['capturedFrames']==270
    presses=sum(1 for x in data['inputs'] if 10<=x['at']<19 and x['hold'])
    assert presses==[5,2][j]
    target=np.array([p['hold'] for p in data['telemetry']],dtype=bool)
    assert not target[0] and target[-1]
    roi=np.array(captions[j],dtype=float)
    glide=np.abs(roi-roi[0]).mean(axis=(1,2))
    dive=np.abs(roi-roi[-1]).mean(axis=(1,2))
    assert np.array_equal(dive<glide,target), np.flatnonzero((dive<glide)!=target)
    assert np.abs(glide-dive).min()>1
    err=np.array(playheads[j])-(526+716*np.arange(270)/270+1.5)
    assert np.max(np.abs(err))<5 and np.min(np.diff(playheads[j]))>0
    predicted=np.stack(images[j])
    expected=np.stack([thumb(f) for f in frames(720,'-framerate','30','-i',cut/'frame%05d.jpg')])
    maes={s:float(np.abs(predicted[3:-3]-expected[3+s:267+s]).mean()) for s in range(-3,4)}
    worst=float(np.abs(predicted-expected).mean(axis=(1,2)).max())
    assert min(maes,key=maes.get)==0 and worst<6,(maes,worst)
    out['panels'].append(dict(
        version='current' if j else 'previous',inputSha256=sha(cut/'inputs.json'),
        verifiedFrames=check['verifiedFrames'],presses=presses,
        matchingCaptions=int(np.count_nonzero((dive<glide)==target)),
        minCaptionMargin=float(np.abs(glide-dive).min()),maxCursorErrorPx=float(np.max(np.abs(err))),
        errorsByFrameOffset=maes,worstFrameMAE=worst))
    print(folder,'correct labels',len(target),'MAE',maes[0],'max',worst,'cursor',abs(err).max())
print(out['channels'])
report.write_text(json.dumps(out,indent=2)+'\n')
