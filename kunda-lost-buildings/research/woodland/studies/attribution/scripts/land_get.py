"""Загрузка общедоступных репродукций и данных, без учётных записей.
python scripts/land_get.py 'ew_25T35|kyfarm|w37|k37t'    # только проверка линии стрельб
Фильтр по имени. Метка времени внутри ответа WFS может менять хеш при повторной загрузке.
"""
from oj import *
import re,sys,requests,time
def fetch(which):
    for r in dt('land-inputs'):
        if not re.search(which,r['file']):continue
        f=W/r['file'];f.parent.mkdir(exist_ok=True,parents=True)
        if not f.exists():
            for n in range(3):
                try:
                    z=requests.get(r['url'],timeout=70)
                    z.raise_for_status()
                    if f.suffix.lower()in('.jpg','.png','.pdf')and z.content[:1]==b'<':raise ValueError('Ответ не является изображением')
                    if f.name.startswith('fg') or f.name=='kyfarm':z.json()
                    f.write_bytes(z.content)
                    break
                except (requests.RequestException,ValueError) as e:
                    print(f.name,e)
                    if n<2:time.sleep(2**n)
        if not f.exists():print('Нет файла',f.name)
        elif digest(f)!=r['sha256']:print('Проверить изменение',f.name)
if __name__=='__main__':fetch(sys.argv[1]if len(sys.argv)>1 else '.')
