"""Determine the JAAH feature window centre from a synthetic test alone.

Requires vamp==1.1.0, NNLS Chroma and NumPy. Uses the same extraction call
and zero-based CSV row convention as pychord_tools.third_party. No music,
annotations, model data or alignment results are read.
"""
import json
import numpy as np
import vamp
sr,step=44100,2048
block=16384
# Single short test bursts at known sample-aligned positions. Average
# harmonics only over the burst duration, with wide silence on both sides.
samples=np.zeros(step*279,dtype=np.float32)
locations=np.array([28,65,112,159,236])*step
width=1536
axis=np.arange(-width,width)
for centre,freq in zip(locations,[110,440,880,330,220]):
    burst=np.cos(2*np.pi*axis*freq/sr)*np.hanning(2*width)
    samples[centre+axis]=burst
_,spec=vamp.collect(samples,sr,"nnls-chroma:nnls-chroma",output="semitonespectrum",step_size=step)["matrix"]
peaks=[];rows=[];centroids=[]
for i in locations//step:
    local=np.linalg.norm(spec[i-9:i+10],axis=1)
    # Whitening can make the sidelobes louder than the centre. Measure
    # the complete non-zero support, and independently the centre of mass.
    frames=np.arange(i-9,i+10)
    active=frames[local>1e-6]
    peaks.append(int(frames[local.argmax()]))
    rows.append([int(active.min()),int(active.max())])
    centroids.append(float(i-np.average(frames,weights=local)))
delay=locations-np.mean(rows,axis=1)*step
result=dict(sampleRate=sr,block=block,hop=step,burstsSamples=locations.tolist(),peakRows=peaks,
            nonzeroRanges=rows,centroidHops=centroids,
            offsets=delay.tolist(),offsetSeconds=float(np.median(delay)/sr))
print(json.dumps(result,indent=2))
assert np.max(np.abs(delay-block//2))==0
assert np.max(np.abs(np.array(centroids)-block/(2*step)))<.03
