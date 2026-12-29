"""Verify the shipped highlights against the captures and their input replays.
Called from the project directory with a folder containing replay-N.json and
surf-N/{sound.f32,frameNNNNN.jpg,...}, the reel path, and the report path."""
import hashlib
import json
import os
from pathlib import Path
import subprocess as sp
import sys
import numpy as np
from scipy import signal
folder, reel, report = map(Path, sys.argv[1:4])
order = [0, 2, 1, 5, 3, 4]
def sha(path):
    with open(path,'rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def decode(*args):
    return sp.check_output(['ffmpeg','-nostdin','-v','error','-filter_threads','1','-threads','1',*map(str,args),'-'])
probe = json.loads(sp.check_output(['ffprobe','-v','error','-print_format','json','-show_streams','-show_chapters',reel]))
video, sound = probe['streams'][:2]
assert (video['codec_name'], video['width'], video['height']) == ('h264',1280,720)
assert (video['avg_frame_rate'], int(video['nb_frames'])) == ('30/1',1620)
assert (sound['codec_name'], int(sound['sample_rate']), sound['channels']) == ('aac',48000,2)
assert len(probe['chapters']) == 6 and float(video['duration'])==54
assert abs(float(sound['duration'])-54)<.025
def frames(*inputs):
    # Every thumbnail covers the image except the lower-left caption.
    return np.frombuffer(decode(*inputs,'-vf','scale=160:90:flags=area,format=gray','-f','rawvideo'),np.uint8).reshape((-1,90,160))
actual=frames('-i',reel)
mix=np.frombuffer(decode('-i',reel,'-f','f32le','-ac','2','-ar','48000'),'<f4').reshape((-1,2))
assert actual.shape[0]==1620 and len(mix)>=54*48000
assert np.max(np.abs(mix))<1 and np.isfinite(mix).all()
data = dict(reelSha256=sha(reel),frames=len(actual),seconds=54,layout='1280x720 H.264, stereo 48 kHz AAC',
    audio='Maximum normalized correlation near zero against raw stereo Web Audio before gain, fades and AAC. First and last 0.4 seconds excluded for audio.',
    picture='All 1620 frame pairs at 160x90 grayscale. Caption rectangle excluded. Errors in 8-bit levels.',
    clips=[])
for i,n in enumerate(order):
    cut=folder/('surf-'+str(n))
    chapter=probe['chapters'][i]
    assert (float(chapter['start_time']),float(chapter['end_time']))==(i*9,(i+1)*9)
    check=json.loads((folder/('replay-'+str(n)+'.json')).read_text())
    assert check['match'] and check['correctScore']==check['correctGround']==check['correctControl']==check['verifiedFrames']==check['capturedFrames']==270
    assert check['sha256']==sha(Path('assets')/(check['song']+'.mp3'))
    assert check['fps']==30 and check['duration']==9
    test=actual[270*i:270*(i+1)]
    ref=frames('-framerate','30','-i',cut/'frame%05d.jpg')
    assert ref.shape==test.shape
    valid=np.ones((90,160),bool)
    valid[68:,:82]=False
    err=np.abs(test.astype(np.float32)-ref)[:,valid]
    mae=err.mean(axis=1)
    assert mae.max()<10
    # Compare every output frame to all plausible neighbors in a small range.
    # This can expose a persistent +/- 1-frame video shift.
    diff={}
    for lag in range(-3,4):
        delta=test[3+lag:267+lag].astype(np.float32)-ref[3:267]
        diff[str(lag)]=round(float(np.abs(delta[:,valid]).mean()),4)
    assert min(diff,key=diff.get)=='0'
    offset=9*48000*i
    expected=np.fromfile(cut/'sound.f32','<f4').reshape(-1,2)
    assert len(expected)==9*48000
    sl=slice(19200,-19200)
    measured=mix[offset:offset+9*48000][sl]
    values=[]
    for c in range(2):
        x=measured[:,c].astype(np.float64)
        y=expected[sl,c].astype(np.float64)
        x-=x.mean()
        y-=y.mean()
        corr=signal.correlate(x,y,method='fft')
        centre=len(y)-1
        lag=int(np.argmax(corr))-centre
        similarity=float(corr[centre+lag]/np.sqrt(np.dot(x,x)*np.dot(y,y)))
        assert abs(lag)<=1 and similarity>.95, (i,c,lag,similarity)
        values.append(dict(lagSamples=lag,correlation=round(similarity,6)))
    print(check['song'],values,'MAE',round(float(mae.mean()),3),'worst frame',round(float(mae.max()),3),flush=True)
    data['clips'].append(dict(chapter=chapter['tags']['title'],at=i*9,videoInputSha256=sha(cut/'inputs.json'),
        telemetry=check,channelCheck=values,meanFrameError=round(float(mae.mean()),4),worstFrameError=round(float(mae.max()),4),
        errorsByFrameOffset=diff))
report.write_text(json.dumps(data,indent=2)+'\n')
