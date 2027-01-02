"""Кадры в помощь проверке хронологии. Числа координат относятся к уменьшенной копии 2400 px."""
from oj import *
from shore import nara, ink, terra, paper, plt, ImageOps

def panel(fig,y,label,sub,roll,p,crop,h=.128):
    im=nara(roll,p)
    cut=im.crop(tuple(int(z*u)for z,u in zip(crop,im.size*2)))
    cut=ImageOps.autocontrast(cut,cutoff=(1.1,.3))
    fig.text(.042,y+h+.036,label,color=ink,weight='bold',size=14,va='top')
    fig.text(.042,y+h+.015,sub,color=terra,size=10,va='top')
    a=fig.add_axes((.042,y-.008,.913,h))
    a.imshow(cut,cmap='gray',vmin=0,vmax=255)
    a.set_anchor('NW')
    a.axis('off')

def june():
    fig=plt.figure(figsize=(11.6,14),facecolor=paper)
    fig.text(.04,.953,'Кунда до и после пролёта 26 июня 1944 года',size=22,color=ink,weight='bold')
    fig.text(.04,.927,'Четыре записи об одном районе. Ни в одной нет указания на строительство у ям.',size=12,color=ink)
    panel(fig,.763,'12 июня    Доклад командира 285-й охранной дивизии в Раквере','Оборона сосредоточена на Кундаской бухте. T311-070  ·  1252, с. 12  ·  JW21–22','T311-070',1252,(.145,.694,.910,.795),.101)
    panel(fig,.567,'15 июня    Штурмовка полкового сапёрного взвода у Кунда','Расстояние от Андья в предыдущей строке относится к самолёту. T314-1019  ·  368 / 000363  ·  JW24','T314-1019',368,(.084,.467,.912,.565),.125)
    panel(fig,.346,'20 июня    Учение третьего батальона 113-го полка','Два батальона обозначают силу условного противника. T314-1017  ·  732 / 000727  ·  JW25','T314-1017',732,(.128,.420,.908,.510),.136)
    fig.text(.04,.302,'26 июня    GX 4129 SD   /   Проверена схема залёта. Изображения земли нет.',size=12.2,weight='bold',color=terra)
    panel(fig,.094,'3 июля    С участка Кайзера вывели первый и третий батальоны','Сводка, 17:50. Где находилась отдельная рота перед выездом, не указано. T314-1019  ·  447 / 000442  ·  JW27','T314-1019',447,(.067,.645,.902,.732),.128)
    fig.text(.041,.032,'NARA, RG 242. Вырезки с повышенным контрастом. Полные документы и переводы в evidence.csv.',size=10,color=ink)
    fig.savefig(F/'june.jpg',dpi=180,pil_kwargs={'quality':91,'optimize':True})
    plt.close(fig)
if __name__=='__main__':june()
