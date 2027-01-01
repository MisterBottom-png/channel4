// Labels describe the image itself. The title of a related record can refer
// to a different year. Keep the two dates separate in every view.
import {MUSEUM} from './museum.js';
import {SOURCES} from './war-sources.js';

const photos = [
  ['town','≈ 1930–1940','Kunda and the works across the fields','Кунда и завод за полями'],
  ['rail','1920–1940','Railway tracks inside the cement works','Пути на территории цементного завода'],
  ['cooperage','02.10.1938','The barrel factory','Бондарный цех'],
  ['works','1930–1940','The cement works','Цементный завод'],
  ['house','1930–1939','The director’s house in winter','Дом директора зимой'],
  ['union','1940','The cement workers’ trade union committee','Профком цементного завода'],
  ['school','≈ 1930–1940','Kunda primary school','Начальная школа Кунда'],
  ['manor','1930–1940','Kunda manor house','Главное здание мызы Кунда'],
  ['dam','1930–1940','The power station dam','Плотина электростанции'],
  ['harbour','1930–1940','Lontova harbour','Порт Лонтова'],
  ['beacon','1930–1940','Kunda lighthouse','Маяк Кунда']
];

const figures = [
  ['diary','07.08.1941','A bridge west of Kunda in the division diary','Мост западнее Кунда в журнале дивизии','diary','NARA · T315-1761 / 944'],
  ['orders','10.1943','Orders for the railway battery and the Toolse survey','Приказ о железнодорожной батарее и разведка у Тоолсе','Kunda-orders','NARA'],
  ['wire','07.02.1944','Report on wire and infantry positions','Донесение о проволоке и позициях пехоты','works44','NARA · T1022-2624 / 598'],
  ['railway','10.05.1944','Railway battery on the coastal defence map','Железнодорожная батарея на карте береговой обороны','Kunda-railway-1944','NARA · Maa- ja Ruumiamet'],
  ['flight','1941 / 1944','Flight indexes and coverage estimates. The photographs are still missing','Схемы полётов и расчёт покрытия. Самих снимков пока нет','Kunda-flight-gaps','NARA · Maa- ja Ruumiamet'],
  ['patch','1951 / 1959','Postwar air photographs around hollow G','Послевоенные аэроснимки у ямы G','Kunda-G-1951-1959','Maa- ja Ruumiamet · Fotoladu'],
  ['hollows','2021','Sixteen hollows in the laser survey','Шестнадцать ям на лазерной съёмке','Kunda-16-hollows-2021','Maa- ja Ruumiamet'],
  ['directions','','Directions of the banks beside the pits','Направления валов у ям','Kunda-bank-directions','Maa- ja Ruumiamet'],
  ['comparison','','How the ground shapes compare','Сравнение форм рельефа','Kunda-comparison','Maa- ja Ruumiamet',true],
  ['profiles','','Slopes through the narrow cuts','Продольные уклоны узких выемок','Kunda-sloping-cuts','Maa- ja Ruumiamet',true],
  ['sight','','Lines of sight from the woods to the sea','Видимость моря из леса','Kunda-to-sea','Maa- ja Ruumiamet']
];

export const EXHIBITS = [
  ...photos.map(([id,date,en,ru])=>({id,date,en,ru,photo:MUSEUM[id]})),
  ...figures.map(([id,date,en,ru,file,credit,finland])=>({
    id,date,en,ru,credit,finland,url:SOURCES[file]?.[2] ||
      SOURCES.archive[2].replace('ARCHIVES.md','figures/'+file+'.jpg')
  }))
].map(item=>({...item,src:'img/archive/'+item.id+'.webp'}));
export const EXHIBIT = Object.fromEntries(EXHIBITS.map(x=>[x.id,x]));

// Rahvusarhiiv, Estonian SSR commission, October 1944. The archive hosts
// the photographs. Link to the individual viewers with their original titles.
export const OCTOBER = [
  ['Kunda tsemenditehas.','The cement works, smoke over the roofs','Цементный завод, дым над крышами'],
  ['Kunda tsemenditehase elektrijõujaam.','The factory power station','Заводская электростанция'],
  ['Põlevkivi mahalaadimine Kunda tsemenditehase katlamaja kütteks.','Unloading oil shale for the boiler house','Выгрузка горючего сланца для котельной'],
  ['Kunda tsemenditehase töötav osa.','The working section of the plant','Действующая часть завода'],
  ['Purustatud katla remont Kunda tsemenditehases.','Repairing a destroyed boiler','Ремонт разрушенного котла'],
  ['Kunda tsemenditehas.','The cement works from across the railway','Цементный завод за железной дорогой'],
  ['Kunda tsemenditehase töölismajad.','Workers’ houses across a field','Дома рабочих за полем'],
  ['Kivide klompimine Kunda tsemenditehase vabriku jaoks.','Dressing stone by hand for the works','Ручная обработка камня для завода'],
  ['Kunda jõe sild.','The Kunda River bridge','Мост через реку Кунда'],
  ['Kunda jõe sild ja tsemenditehas.','The bridge and the cement works','Мост и цементный завод'],
  ['Kunda tsemenditehase jahuveski.','The factory flour mill','Заводская мукомольная мельница'],
  ['Kunda kosk.','Kunda waterfall','Водопад Кунда'],
  ['Kunda kosk ja tagavara elektrijaam.','The waterfall and reserve power station','Водопад и резервная электростанция'],
  ['Kunda elektrijaama tamm.','Power station dam','Плотина электростанции'],
  ['Kunda elektrijaama tamm.','The reservoir and dam','Водохранилище и плотина'],
  ['Kunda kosk.','The waterfall from the walk above','Вид сверху на водопад'],
  ['Maja, kus asus Kunda ametiühing ja parteikomitee 1941.a.','The house used by the union and party committee in 1941','Дом профсоюза и партийного комитета в 1941 году'],
  ['Ametnike elumaja Kundas.','Officials’ housing','Жилой дом служащих'],
  ['Kunda tsemenditehase peakontor.','The factory head office','Главная контора цементного завода'],
  ['Kunda tsemenditehase tsemenditorn.','The cement tower','Цементная башня']
].map(([et,en,ru],i)=>({et,en,ru,ref:'EFA.217.0.'+(175092+i),url:'https://www.meediateek.ee/photo/view?id='+(232779+i)}));
