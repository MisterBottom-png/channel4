"""One difference per row in the main ablation sequence. Each name
identifies a complete pre-test configuration. No test bank access.
"""
def band(k,*fields):
    return [24+16*k+j for j in fields]
shared=[0,1,2,6,7,8,19,20]
strength=shared+[x for k in range(6) for x in [180+k,186+k]]+[21,22,23,9]
onsets=shared+sum([band(k,0,7) for k in range(6)],[])+[band(k,11)[0] for k in range(2,6)]
shape=shared+sum([band(k,1,6,14) for k in (1,2,3,4,5)],[])+[band(5,5)[0]]
edge=[0,1,2,6,7,8,19]+sum([band(k,6,7,14) for k in (1,2,3,4,5)],[])+[132,133]
decay=[0,1,2,6,7,8]+sum([band(k,1,6,7,13) for k in (1,2,4,5)],[])+[band(3,6)[0],20]
strike=[0,1,2,6,7,8]+sum([band(k,0,1,6,7,11,14) for k in (1,3,5)],[])
low=[0,1,2,19,22,23,24,25,28,29,39,136,137,147,148,158,159,169,170]
pluck=[0,1,2,6,9,15,19,24,25,28,29,40,41,136,137,147,148,158,169]
tone=[0,1,2,19,22,24,25,28,29,30,136,137,147,148,158,159,169,170,171]
plain=dict(columns=strength,outputs=[1,2],width=24,epochs=16,seed=129337,batch=2048,lr=.009,
           dropout=.065,decay=.015,skip=.0,extra=1.5,positive=1.9,ghost=1.36,near=1.25,kit=.7,
           sparse=0.,rank=0.,stable=0.,mine=0.,aux=0.,qat=False,tail=1.,focal=0.,
           other=1.,negative=1.,overlap=1.,clip=.0,noise=.0,joint=1.,soft=0.,dropbase=0.)
progress={}
def stage(name,**changes):
    global last
    last={**last,**changes}
    progress[name]=last
last=plain
stage('ordinary')
stage('ranked',rank=.23)
stage('paired',stable=.22)
stage('mined',mine=1.25)
stage('band',columns=onsets)
stage('renew',columns=shape)
stage('auxiliary',aux=.31)
stage('simulated',qat=True)
standard=last
alternatives={
   'metal':dict(columns=edge), 'wash':dict(columns=decay), 'impulse':dict(columns=strike),
   'offset':dict(skip=.51), 'light':dict(skip=.68,aux=.135,extra=2.2,rank=.17,mine=.63),
   'mined2':dict(mine=3.1), 'tail':dict(tail=1.75), 'focus':dict(focal=1.),
   'quiet':dict(ghost=2.9), 'masked':dict(positive=2.35,overlap=1.55,joint=1.9),
   'subtle':dict(sparse=.18,dropbase=.2,noise=.06,dropout=.08),
}
kick={**standard,'columns':low,'outputs':[0],'width':6,'rank':.14,'stable':.12,'mine':1.2,'aux':.16}
def options():
    return {**progress,**{k:{**standard,**v} for k,v in alternatives.items()},
        'drum':kick,'pluck':{**kick,'columns':pluck},'bass':{**kick,'columns':tone},
        'lowpair':{**kick,'columns':low,'skip':.64},'lowfocus':{**kick,'columns':low,'focal':1.},
        'lowmine':{**kick,'mine':3.,'negative':2.,'tail':1.4}}
