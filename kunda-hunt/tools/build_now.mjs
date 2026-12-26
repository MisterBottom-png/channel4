// Pack today's map and the walking network into two small files.
// Usage: node build_now.mjs ETAK_DIR PUBLIC_DIR
import fs from 'node:fs'; import path from 'node:path';
const [,, IN, OUT] = process.argv; const E0=626000,N0=6582000,E1=661000,N1=6607000;
const read = n => JSON.parse(fs.readFileSync(path.join(IN, n+'.json'),'utf8'));
const loc = c => [c[0]-E0, N1-c[1]];                       // metres right and down from the top left corner
const W=E1-E0,H=N1-N0;
function dp(p,tol){ if(p.length<3) return p; const keep=new Uint8Array(p.length); keep[0]=keep[p.length-1]=1; const st=[[0,p.length-1]];
 while(st.length){ const [a,b]=st.pop(); let m=0,k=-1; const [ax,ay]=p[a],dx=p[b][0]-ax,dy=p[b][1]-ay,L=dx*dx+dy*dy;
  for(let i=a+1;i<b;i++){ const x=p[i][0]-ax,y=p[i][1]-ay,t=L?Math.max(0,Math.min(1,(x*dx+y*dy)/L)):0,d=(x-t*dx)**2+(y-t*dy)**2; if(d>m){m=d;k=i;} }
  if(m>tol*tol){ keep[k]=1; st.push([a,k],[k,b]); } } return p.filter((_,i)=>keep[i]); }
function ringDp(r,tol){ if(r.length<5) return r; let k=0,m=-1; for(let i=1;i<r.length-1;i++){ const d=(r[i][0]-r[0][0])**2+(r[i][1]-r[0][1])**2; if(d>m){m=d;k=i;} } return [...dp(r.slice(0,k+1),tol),...dp(r.slice(k),tol).slice(1)]; }
function clip(r){ const M=60; for(const [ax,sg,lim] of [[0,1,-M],[0,-1,-(W+M)],[1,1,-M],[1,-1,-(H+M)]]){ const o=[]; for(let i=0;i<r.length;i++){ const a=r[i],b=r[(i+1)%r.length],da=a[ax]*sg-lim,db=b[ax]*sg-lim; if(da>=0) o.push(a); if((da>=0)!==(db>=0)){ const t=da/(da-db); o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]); } } r=o; if(!r.length) return r; } return r; }
const enc = p => { const o=[]; let x=0,y=0; for(const c of p){ const a=Math.round(c[0]),b=Math.round(c[1]); if(o.length&&a===x&&b===y) continue; o.push(a-x,b-y); x=a;y=b; } return o; };
const area = r => { let s=0; for(let i=0;i<r.length;i++){ const a=r[i],b=r[(i+1)%r.length]; s+=a[0]*b[1]-b[0]*a[1]; } return Math.abs(s/2); };
const polys = g => g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]; const lines = g => g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
const now={w:W,h:H,e:E0,n:N1,fill:{},line:{},names:[]}; let pts=0;
function fill(key,file,tol,min,ok=()=>true){ const out=now.fill[key]??=[]; for(const f of read(file)) if(ok(f.p)) for(const P of polys(f.g)){ const rs=[]; P.forEach((r,i)=>{ if(rs.length===0&&i) return; const q=clip(ringDp(r.map(loc),tol).slice(0,-1)); if(q.length<3||area(q)<(i?min*.5:min)) return; const e=enc(q); pts+=e.length/2; if(e.length>=6) rs.push(e); }); if(rs.length) out.push(rs); } }
fill('sea','e_201_meri_a',3,0); fill('field','e_303_haritav_maa_a',4,800); fill('open','e_304_lage_a',4,900,p=>p.tyyp_tekst!=='Liivane ala'); fill('sand','e_304_lage_a',2,100,p=>p.tyyp_tekst==='Liivane ala');
fill('yard','e_302_ou_a',3,200); fill('park','e_301_muu_kolvik_a',3,200); fill('wood','e_305_puittaimestik_a',4,700,p=>p.tyyp_tekst==='Mets'); fill('bush','e_305_puittaimestik_a',4,700,p=>p.tyyp_tekst!=='Mets');
fill('bog','e_306_margala_a',5,1000); fill('bog','e_307_turbavali_a',5,1000); fill('water','e_202_seisuveekogu_a',1.5,60); fill('water','e_203_vooluveekogu_a',1.5,60);
fill('house','e_401_hoone_ka',.7,12,p=>/Elu|Ehitatav/.test(p.tyyp_tekst)); fill('shed','e_401_hoone_ka',.7,12,p=>/Kõrval/.test(p.tyyp_tekst)); fill('ruin','e_401_hoone_ka',.7,12,p=>/Vare|Vundament/.test(p.tyyp_tekst));
const ln=(key,file,tol,ok=()=>true)=>{ const o=now.line[key]??=[]; for(const f of read(file)) if(ok(f.p)) for(const l of lines(f.g)){ const e=enc(dp(l.map(loc),tol)); if(e.length>=4) o.push(e); } };
ln('stream','e_203_vooluveekogu_j',2,p=>/Oja|Jõgi|Peakraav/.test(p.tyyp_tekst)); ln('ditch','e_203_vooluveekogu_j',3,p=>/^Kraav/.test(p.tyyp_tekst)); ln('rail','e_502_roobastee_j',1.5); ln('ride','e_503_siht_j',2);
// place names
for(const f of read('ehak').features){ const p=f.properties; let best=null,ba=0; for(const P of polys(f.geometry)){ const r=P[0].map(loc),a=area(r); if(a>ba){ba=a;best=r;} } let x=0,y=0,s=0; for(let i=0;i<best.length;i++){ const a=best[i],b=best[(i+1)%best.length],c=a[0]*b[1]-b[0]*a[1]; s+=c; x+=(a[0]+b[0])*c; y+=(a[1]+b[1])*c; } x/=3*s;y/=3*s; if(x>0&&y>0&&x<W&&y<H) now.names.push([p.asustusyksus.replace(/ (küla|linn|alevik|alev)$/,''),p.tyyp==='küla'?0:/alev/.test(p.tyyp)?1:2,Math.round(x),Math.round(y)]); }
fs.writeFileSync(path.join(OUT,'now.json'),JSON.stringify(now));
// walking network
const roads=read('e_501_tee_j'), KIND={'Põhimaantee':0,'Ramp või ühendustee':0,'Tugimaantee':1,'Kõrvalmaantee':2,'Tänav':3,'Muu tee':4,'Rada':5,'Kergliiklustee':6}, SURF={'Püsikate':0,'Kivikate':0,'Kruuskate':1,'Pinnas':2,'Muu':2};
const key=c=>Math.round(c[0]*2)+','+Math.round(c[1]*2), deg=new Map(), L=[]; for(const f of roads) for(const l of lines(f.g)){ const q=l.map(loc); L.push([q,f.p]); q.forEach((c,i)=>{ const k=key(c); deg.set(k,(deg.get(k)||0)+(i===0||i===q.length-1?1:2)); }); }
const nodes=[],id=new Map(),edges=[],names=['']; const nid=c=>{ const k=key(c); if(!id.has(k)){ id.set(k,nodes.length); nodes.push([Math.round(c[0]*2)/2,Math.round(c[1]*2)/2]); } return id.get(k); };
const nameIx=n=>{ if(!n) return 0; let i=names.indexOf(n); if(i<0){ i=names.length; names.push(n); } return i; };
for(const [q,p] of L){ let a=0; for(let i=1;i<q.length;i++){ const end=i===q.length-1; if(end||deg.get(key(q[i]))>2){ const seg=q.slice(a,i+1); let len=0; for(let j=1;j<seg.length;j++) len+=Math.hypot(seg[j][0]-seg[j-1][0],seg[j][1]-seg[j-1][1]); const A=nid(seg[0]),B=nid(seg.at(-1)); if(A!==B||len>5){ const s=dp(seg,1).slice(1,-1); edges.push([A,B,KIND[p.tyyp_tekst],SURF[p.teekate_tekst]??2,nameIx(p.karto_nimi||''),p.tee||0,Math.round(len*2)/2,s]); } a=i; } } }
// join pieces whose ends nearly touch
const par=nodes.map((_,i)=>i),find=i=>{ while(par[i]!==i) i=par[i]=par[par[i]]; return i; }; for(const e of edges) par[find(e[0])]=find(e[1]);
const grid=new Map(),gk=(x,y)=>Math.floor(x/20)+'_'+Math.floor(y/20); nodes.forEach((c,i)=>{ const k=gk(...c); (grid.get(k)||grid.set(k,[]).get(k)).push(i); }); let joins=0; const count=()=>{ const m=new Map(); nodes.forEach((_,i)=>m.set(find(i),(m.get(find(i))||0)+1)); return [...m.values()].sort((a,b)=>b-a); }; const before=count();
nodes.forEach((c,i)=>{ let b=12,k=-1; for(let dx=-20;dx<=20;dx+=20) for(let dy=-20;dy<=20;dy+=20) for(const j of grid.get(gk(c[0]+dx,c[1]+dy))||[]) if(find(j)!==find(i)){ const d=Math.hypot(c[0]-nodes[j][0],c[1]-nodes[j][1]); if(d<b){b=d;k=j;} } if(k>=0){ edges.push([i,k,5,2,0,0,Math.max(.5,Math.round(b*2)/2),[]]); par[find(i)]=find(k); joins++; } });
const main=(()=>{ const m=new Map(); nodes.forEach((_,i)=>m.set(find(i),(m.get(find(i))||0)+1)); return [...m].sort((a,b)=>b[1]-a[1])[0][0]; })();
// keep only what connects to the main network
const re=new Map(),nn=[]; nodes.forEach((c,i)=>{ if(find(i)===main){ re.set(i,nn.length); nn.push(c); } });
const flatN=[]; let px=0,py=0; for(const c of nn){ const a=Math.round(c[0]*2),b=Math.round(c[1]*2); flatN.push(a-px,b-py); px=a;py=b; }
const E=edges.filter(e=>re.has(e[0])).map(e=>{ const a=re.get(e[0]),b=re.get(e[1]); const s=[]; let x=Math.round(nn[a][0]*2),y=Math.round(nn[a][1]*2); for(const c of e[7]){ const u=Math.round(c[0]*2),v=Math.round(c[1]*2); s.push(u-x,v-y); x=u;y=v; } return [a,b-a,e[2],e[3],e[4],e[5],Math.round(e[6]*2),...s]; });
fs.writeFileSync(path.join(OUT,'roads.json'),JSON.stringify({names,nodes:flatN,edges:E}));
console.log('map points',pts,'now.json',(fs.statSync(path.join(OUT,'now.json')).size/1e6).toFixed(2),'MB; names',now.names.length,'; roads',L.length,'nodes',nn.length,'edges',E.length,'joins',joins,'pieces before',before.length,'after',count().length,'main share',(nn.length/nodes.length).toFixed(3),'roads.json',(fs.statSync(path.join(OUT,'roads.json')).size/1e6).toFixed(2),'MB');
