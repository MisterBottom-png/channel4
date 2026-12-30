"""Sample the default HQ soxr 48 to 22.05 kHz response at 147 phases.
The runtime contains only numerical filter coefficients, no libsoxr code.
Call from game/ with: python engine/filter.py
"""
import numpy as np, soxr
N=272
table=np.full((147,2*N),np.nan,dtype='<f4')
for k in range(320):
 x=np.zeros(320*6,dtype='f')
 x[320*3+k]=1.
 y=soxr.resample(x,48000,22050)
 for i,z in enumerate(y):
  d=320*3+k-i*320//147
  if 1-N<=d<=N:table[(i*320)%147,d+N-1]=z
print(np.abs(table).max(), np.abs(table.sum(1)-1).max(), np.count_nonzero(np.isnan(table)))
x=np.random.default_rng(81406).uniform(-1,1,48000*2).astype('f')
y=soxr.resample(x,48000,22050)
t=np.arange(len(y))*320
q=(np.lib.stride_tricks.sliding_window_view(np.pad(x,(N-1,N)),N*2)[t//147]*table[t%147]).sum(1)
print(np.max(abs(y-q)), np.mean(abs(y-q)), float(np.std(q)), np.abs(table[:,0]).max())
assert np.mean(abs(y-q)) < 1e-6 and np.max(np.abs(table.sum(1)-1)) < .00001
table.tofile('engine/filter.bin')
