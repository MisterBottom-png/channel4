import sys,pickle,collections
sys.path.insert(0,sys.path[0])
from rzip import opened
z=opened('https://storage.googleapis.com/magentadata/datasets/e-gmd/v1.0.0/e-gmd-v1.0.0.zip',1<<24)
L=z.infolist();pickle.dump([(i.filename,i.header_offset,i.compress_size,i.file_size,i.compress_type) for i in L],open('data/egmd-index.pkl','wb'))
print(len(L),[i.filename for i in L[:4]])
c=[i for i in L if i.filename.endswith('.csv')][0];open('data/egmd.csv','wb').write(z.read(c))
