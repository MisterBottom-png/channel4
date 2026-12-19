"""Run a URL-addressable web search and print results. Usage: python websearch.py "query" ..."""
import requests,urllib.parse,re,html,sys,time,json
def ddg(q):
    u='https://html.duckduckgo.com/html/?q='+urllib.parse.quote(q)
    r=None
    for k in range(4):
        try:
            r=requests.get(u,timeout=30,headers={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) research-client'});break
        except Exception as e:
            time.sleep(3+3*k)
    if r is None:return u,0,[]
    L=[]
    for h,t in re.findall(r'class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>',r.text,flags=re.S)[:12]:
        m=re.search(r'uddg=([^&]+)',h);L.append((urllib.parse.unquote(m.group(1)) if m else h, html.unescape(re.sub('<[^>]+>','',t))))
    return u,r.status_code,L
if __name__=='__main__':
    for q in sys.argv[1:]:
        u,c,L=ddg(q);print(c,q,'->',len(L),'\n  ',u)
        for a,b in L:print('    ',a[:120],'|',b[:80])
        time.sleep(1.5)
