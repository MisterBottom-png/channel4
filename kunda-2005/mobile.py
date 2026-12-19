"""Portable support for the Kunda research project. Only 'fetch' uses the network."""
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlparse,parse_qs
from io import BytesIO
import argparse, hashlib, json, os, shutil, tarfile, zipfile, tempfile
ROOT=Path(__file__).resolve().parent
P=ROOT/'phone'
def read(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def digest(b):return hashlib.sha256(b).hexdigest()
def valid(b,wanted,label):
    if digest(b)!=wanted:raise SystemExit('Checksum mismatch for '+label)
def put(p,b):
    p.parent.mkdir(parents=True,exist_ok=True)
    fd,tmp=tempfile.mkstemp(dir=p.parent)
    try:
        with os.fdopen(fd,'wb') as f:f.write(b)
        os.replace(tmp,p)
    finally:
        if os.path.exists(tmp):os.remove(tmp)
def target(n):
    p=(ROOT/n).resolve()
    if not p.is_relative_to(ROOT):raise SystemExit('Unexpected path '+n)
    return p
def hashes():
    return {f:h for h,f in (s.split('  ',1) for s in (ROOT/'ORIGINAL-FILES.sha256').read_text(encoding='utf-8').splitlines())}
def unpack():
    marker=P/'.ready'
    if marker.is_file() and (ROOT/'data/links.json').exists() and (ROOT/'briefs/H0409.md').exists():return
    have=set(); expected=set(read(P/'contents.json')['index']); checks=hashes()
    with tarfile.open(P/'index.tar.xz','r:xz') as tar:
        for m in tar:
            n=m.name
            if not m.isfile() or n not in expected or n in have or m.size>25000000:raise SystemExit('Unexpected data entry '+n)
            b=tar.extractfile(m).read();valid(b,checks[n],n)
            t=target(n)
            if not t.exists():put(t,b)
            have.add(n)
    if have!=expected:raise SystemExit('Incomplete data archive. Extract the mobile pack again in a new directory.')
    put(marker,b'1\n')
def original(n):
    saved=P/'original'/n
    return saved if saved.is_file() else target(n)
def add(zpath):
    packs=read(P/'contents.json')['packs']; checks=hashes()
    with zipfile.ZipFile(zpath) as z:
        ns=z.namelist()
        which=next((k for k,v in packs.items() if sorted(v)==sorted(ns)),None)
        if not which:raise SystemExit('Expected one unmodified Kunda add-on ZIP. Do not reinstall the starter on a working project.')
        for name in ns:
            if z.getinfo(name).file_size>30000000:raise SystemExit('File larger than expected.')
            valid(z.read(name),checks[name],name)
        kept=added=0
        for n in ns:
            dest=target(n);b=z.read(n)
            if n.startswith('generated/') or (dest.exists() and digest(dest.read_bytes())!=checks[n]):
                dest=target('phone/original/'+n)
            if dest.exists():
                valid(dest.read_bytes(),checks[n],n);kept+=1;continue
            put(dest,b);added+=1
        print(f'{which} verified. {added} installed, {kept} already present. Existing work preserved.')
        if which=='Kunda-Comparison.zip':
            print('Run python3 kunda.py open ID for any case that needs its two comparison views.')
def check(restore_to=None):
    unpack()
    cat=read(P/'contents.json'); checks=hashes()
    missing=set();bad=[]
    generated={'generated/Kunda-2005-Research-Map.html','tools/tiles.json'}
    for n,h in checks.items():
        p=original(n)
        if not p.is_file():missing.add(n)
        elif digest(p.read_bytes())!=h:
            if n in generated and p==target(n):missing.add(n)
            else:bad.append(n)
    optional=set()
    for key,v in cat['packs'].items():
        optional.update(v)
        print(key, str(len(set(v)-missing))+' of '+str(len(v))+' source files available')
    missing_core=missing-optional
    if missing_core or bad:raise SystemExit('Missing base or changed source files. Keep any deliberate changes. '+str(sorted(missing_core)+bad)[:800])
    for n,h in cat['extras'].items():valid(target(n).read_bytes(),h,n)
    print('Starter verified. '+str(len(checks)-len(missing))+' of '+str(len(checks))+' original files verified, plus the original checksum list.')
    if restore_to:
        if missing:raise SystemExit('Add the remaining packs before restoring the complete original project.')
        out=Path(restore_to).resolve()
        if out.exists():raise SystemExit('Choose a new directory for the original edition.')
        out.mkdir(parents=True)
        for n in list(checks)+['ORIGINAL-FILES.sha256']:
            dst=out/n;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(original(n),dst)
        print('The original project files were restored in '+str(out)+'. Mobile research remains separate.')
def sources():
    for layer in read(ROOT/'data/dates/comparison.json'):
        for i,url in enumerate(layer['urls']):
            u=urlparse(url); q=parse_qs(u.query)
            if (u.scheme,u.netloc,u.path)!=('https','kaart.maaamet.ee','/wms/ajalooline') or layer['file'] not in ['Earlier.jpg','Later.jpg']:raise ValueError('Unexpected map source')
            box=list(map(int,q['BBOX'][0].split(',')))
            assert len(box)==4 and box[2]-box[0]==box[3]-box[1]==2700
            yield layer['file'][:-4],i,url,box
def fetch():
    """Fetch only the 8 public comparison tiles in the original source list."""
    import urllib.request
    from PIL import Image
    failures=[]
    for part,i,url,box in sources():
        p=P/'public'/f'{part}-{i}.jpg';meta=p.with_suffix('.json')
        if (ROOT/'data/dates'/(part+'.jpg')).exists():continue
        if p.exists() and meta.exists() and digest(p.read_bytes())==read(meta)['sha256']:continue
        try:
            with urllib.request.urlopen(url,timeout=30) as r:
                body=r.read(15000001);final=r.geturl()
            if len(body)>15000000 or urlparse(final).scheme!='https':raise ValueError('Unexpected response')
            with Image.open(BytesIO(body)) as im:
                if im.size!=(2700,2700) or im.format!='JPEG':raise ValueError('Expected a 2700 px JPEG')
                im.load()
            info=dict(source=url,resolved=final,downloaded=datetime.now(timezone.utc).isoformat(),bbox_3301=box,sha256=digest(body),credit='Maa- ja Ruumiamet')
            put(p,body);put(meta,json.dumps(info,ensure_ascii=False,indent=2).encode())
            print('Cached',p.name)
        except Exception as e:
            failures.append(p.name);print('Unavailable',p.name,str(e)[:160])
    if failures:raise SystemExit('Some public tiles unavailable. Use Kunda-Comparison.zip for offline coverage.')
    print('Reopen the current case with python3 kunda.py open ID. Check each image before making a claim.')
def compare(folder,bb):
    """Populate missing 1 m geospatial windows. Keep every existing observation intact."""
    from PIL import Image
    w,s,e,n=bb; missing=[]
    for part,stem in [('Earlier','aerial-1993-2000'),('Later','aerial-2009')]:
        out=folder/(stem+'.png');geo=out.with_suffix('.pgw')
        if out.is_file() and geo.is_file():continue
        full=ROOT/'data/dates'/(part+'.jpg')
        ref=P/'area'/(stem+'.png')
        a,b,c,d=read(P/'area/extent.json')['bbox_EPSG3301_W_S_E_N']
        if full.is_file():
            with Image.open(full) as im:
                assert im.size==(5400,5400)
                view=im.crop((w-641000,6601800-n,e-641000,6601800-s))
            used=[str(full.relative_to(ROOT))]
        elif w>=a and s>=b and e<=c and n<=d:
            with Image.open(ref) as im:
                assert im.size==(c-a,d-b)
                view=im.crop((w-a,d-n,e-a,d-s))
            used=[str(ref.relative_to(ROOT))]
        else:
            pieces=[];used=[];area=0
            for src,i,url,(x,y,r,t) in sources():
                if part!=src:continue
                l=max(x,w);u=min(t,n);v=max(y,s);h=min(e,r)
                if h<=l or u<=v:continue
                p=P/'public'/f'{src}-{i}.jpg';meta=p.with_suffix('.json')
                if not p.is_file() or not meta.is_file():continue
                item=read(meta)
                if item['source']!=url or digest(p.read_bytes())!=item['sha256']:continue
                pieces.append((p,(l-x,t-u,h-x,t-v),(l-w,n-u)))
                area+=(h-l)*(u-v);used.append(str(meta.relative_to(ROOT)))
            if area!=(e-w)*(n-s):
                missing.append(stem);continue
            view=Image.new('RGB',(e-w,n-s))
            for p,region,offset in pieces:
                with Image.open(p) as im:view.paste(im.crop(region),offset)
        png=BytesIO();view.save(png,'PNG')
        put(out,png.getvalue())
        put(geo,f'1\n0\n0\n-1\n{w+.5}\n{n-.5}\n'.encode())
        put(folder/(stem+'.source.json'),json.dumps(dict(files=used,bbox_3301=bb,credit='Maa- ja Ruumiamet',spacing_m=1),indent=2).encode())
    if missing:print('Missing '+', '.join(missing)+'. Use python3 mobile.py fetch or add Kunda-Comparison.zip, then reopen. Keep comparison checks pending.')
    return missing
if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__);cmds=cli.add_subparsers(dest='mode',required=True)
    for name in ['check','fetch']:cmds.add_parser(name)
    cmds.add_parser('add').add_argument('archive',nargs='+')
    cmds.add_parser('restore').add_argument('new_folder')
    args=cli.parse_args();unpack()
    if args.mode=='add':
        for f in args.archive:add(f)
    elif args.mode=='fetch':fetch()
    elif args.mode=='restore':check(args.new_folder)
    else:check()
