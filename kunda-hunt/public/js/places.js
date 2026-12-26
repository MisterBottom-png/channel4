// The pins, texts and sources, taken unchanged from the map "Soldiers in wartime Kunda".
const EE='https://eelis.ee/default.aspx?state=2;-294849174;est;eelisand;;&amp;comp=objresult=parandobj&amp;obj_id=', DB='https://db.esap.ee/object/', TJ='https://teejuht.esap.ee/';
export const SRC={
 war:['Estonian War Museum: the Germans reach the sea at Kunda, August 1941','https://esm.ee/teadus/sojasuvi-1941/punaarmee-11-laskurkorpuse-purustamine-ida-eestis-wehrmacht-jouab-kundas-soome-laheni-ja-poolitab-punaarmee-vaed-eestis-kahte-ossa/'],
 staff:['Soviet General Staff reports, August 1941 (in Russian)','https://www.kremnik.ru/node/433795'],
 coast:['War History Guide: German coast defence in Estonia 1941–44',TJ+'pohja-eesti/saksa-okupatsiooniaegne-rannakaitse-eestis-1941-1944/'],
 viru:['War History Guide: the war rolls over Virumaa, 1941',TJ+'pohja-eesti/sojavanker-veereb-ule-virumaa/'],
 posts:['War History Guide: Soviet border guard stations in Estonia',TJ+'eesti-ringreis/nsv-liidu-piirivalvekordonid-ja-nende-olulisemad-objektid-eestis/'],
 y44:['War History Guide: battles in Estonia, 1944',TJ+'eesti-ringreis/lahingud-eestis-1944-aastal/'],
 air:['Study of German air watching in Estonia 1942–44 (PDF, in Estonian)','https://militaarmuuseum.ee/vana/pdf/1999-6huseire-Eestis-1942-1944.pdf'],
 wiki:['Estonian Wikipedia: German occupation, coast defence','https://et.wikipedia.org/wiki/Saksa_okupatsioon_Eestis_(1941%E2%80%931944)'],
 navy:['Collection of Soviet navy papers, 1941 (PDF, in Russian)','https://tallinskij-perehod.ru/upload_files/pdf/zubkov_proriv_kbf.pdf'],
 border:['Soviet border guard reports, July 1941 (forum, in Russian)','https://www.pogranec.ru/showthread.php?t=34882&page=30'],
 camps:['US Holocaust Memorial Museum encyclopedia: Port Kunda camps','https://muse.jhu.edu/document/2343'],
 dk:['Danish war history site: the cement plant and forced labour (in Danish)','https://dengang.dk/dansk-cementfabrik-med-tvangsarbejdere/'],
 old:['Pre-war Estonian maps, 1:25 000 and 1:50 000 (Land and Spatial Development Board)','https://geoportaal.maaruum.ee/est/teenused/avalik-wms-teenus-p65.html']};
const dig=(n,c)=>[n,'https://dea.digar.ee/?a=d&d='+c], db=(n,c)=>['War History Database: '+n,DB+c], reg=(n,c)=>['State heritage register: '+n,EE+c];

/* e and n are metres on the Estonian map grid. p: 1 = Soviet 1940-41, 2 = German 1941-44, 3 = Soviet 1944-45, 0 = date not known. s: s = Soviet, g = German, u = not known */
export const PL=[
{id:'town-units',name:'Town commandant and other units',lab:'Commandant, units',e:643500,n:6598900,r:600,ll:'59.50336,26.53431',sure:'area',town:1,sub:'In town for certain, house not known',
 stays:[
 {p:1,s:'s',w:'June 1941',t:'Many Red Army men and political officers were brought into town for the deportation of 14 June. On 24 June a squad of a Soviet destruction battalion was ordered for Kunda. Its leaders were mostly border guard officers and party men.'},
 {p:2,s:'g',w:'August 1941 to 1944',t:'A German town commandant (Ortskommandant) was at work here by 19 August 1941. In May 1944 his office was still giving out tickets for a soldiers’ show. In March 1942 an Estonian defence battalion used the address “Kaitse pataljon, Kunda”. In March 1943 a customs border guard crew was in town. In spring 1943 farms in Kunda parish sowed with German army horses, so a unit with horses was close by. No source found so far gives a street or a house for any of them.'},
 {p:3,s:'s',w:'September 1944',t:'Major Ivanov’s Red Army unit was the first into town. Where it stayed is not known.'}],
 src:[dig('Virumaa Teataja, 10 August 1944','virumaavana19440810.1.6'),dig('Virumaa Teataja, 18 May 1944','virumaavana19440518.1.3'),dig('Virumaa Teataja, 26 March 1942','virumaavana19420326.1.6'),dig('Virumaa Teataja, 20 March 1943','virumaavana19430320.1.3'),dig('Postimees, 5 June 1943','postimeesew19430605.2.31'),dig('Virumaa Teataja, 11 June 1943','virumaavana19430611.1.2'),dig('Meie Elu, 20 June 1968','meieelukanada19680620.2.27'),dig('Viru Sõna, 25 September 1945','virusona19450925.2.18')]},
{id:'school',name:'Old school and people’s house',lab:'School, people’s house',e:643195,n:6598867,ll:'59.50316,26.52890',sure:'spot',town:1,sub:'German barracks and aircraft-watching post',
 stays:[
 {p:2,s:'g',w:'During the occupation',t:'The Germans turned the people’s house (rahvamaja) into barracks. It was joined to the school. Soldiers also put on shows in the hall, in November 1943 and January 1944. When the Germans left, they blew up the stage end.'},
 {p:2,s:'g',w:'Last year of the war',t:'Soldiers were put into the school as well. Lessons moved to Jõe street until the autumn of 1944.'},
 {p:2,s:'g',w:'June 1943 to February 1944',t:'The German air force kept an aircraft-watching post here, with a tower on the school roof. Posts like this usually had 5 to 12 men. Most leaders were German sergeants, and Estonians served in many of the crews.'}],
 now:'The school has been pulled down. The pin is by today’s Rahvamaja street.',
 src:[dig('Viru Sõna, 2 February 1945','virusona19450202.2.10'),dig('Talurahvaleht, 11 February 1945','talurahvaleht19450211.2.38'),dig('Virumaa Teataja, 28 November 1995','virumaateataja19951128.2.10.1'),dig('Virumaa Teataja, 23 November 1943','virumaavana19431123.1.4'),dig('Virumaa Teataja, 18 January 1944','virumaavana19440118.1.4'),dig('Viru Maaleht, 10 September 1934','virumaaleht19340910.1.6'),db('Kunda school','lv-1182'),SRC.air]},
{id:'harbour',name:'Kunda harbour',lab:'Harbour',e:643990,n:6601240,r:350,ll:'59.52418,26.54452',sure:'area',sub:'Soviet naval base 1941, German port, Soviet landing 1944',
 stays:[
 {p:1,s:'s',w:'12 July to August 1941',t:'For about a month Kunda was a small Soviet naval base. Patrol ships, motor boats and two torpedo boats worked from the bay. Their task was to stop landings, clear mines and hunt submarines. The commander was Captain 2nd rank B. P. Ptokhov. Border guards were at the port too. In early August German planes bombed a convoy of ships here.'},
 {p:2,s:'g',w:'August 1941 to September 1944',t:'From 14 August 1941 a battalion of Infantry Regiment 374 guarded the coast from Letipea to Vainupea. From 1942 the Kunda coast section had German units, one and a half companies of the Estonian Home Guard (Omakaitse) and two coast-watch posts. Captain Juhan Kallaste led the Home Guard units on this coast from spring 1942. In 1944 German supply ships used the harbour, and Soviet planes bombed ships here on 4 July. The sources do not say where the men slept or where the posts were.'},
 {p:3,s:'s',w:'From 21 September 1944',t:'That evening six Soviet torpedo boats landed marines here, led by Lieutenant Sadovin. They belonged to the 1st Battalion of the 260th Naval Infantry Brigade.'}],
 src:[SRC.navy,SRC.border,SRC.war,SRC.coast,SRC.wiki,dig('Eesti Päevaleht (Sweden), 27 January 1984, on Captain Kallaste','estdagbladet19840127.1.6'),dig('Meie Elu, 20 June 1968','meieelukanada19680620.2.27'),dig('Õhtuleht, 26 July 1980','ohtulehtkoorberg19800726.2.2.1'),['Soviet landings at Kunda and Loksa, 1944 (in Russian)','https://pobeda.elar.ru/issues/osvobozhdenie-tallinna/na-vode-i-na-sushe/']]},
{id:'kunda-post',name:'Kunda border post',lab:'Kunda border post',e:643613,n:6599370,r:120,ll:'59.50754,26.53662',sure:'area',town:1,sub:'Soviet border guards 1940–41',
 stays:[{p:1,s:'s',w:'July 1940 to August 1941',t:'An Estonian border guard station stood here, by the river north of the church park. Two pre-war maps mark it, and in 1930 it was in the former Kukerpalli shop. In July 1940 it went to the Soviet border guard like the others on this coast. On 14 June 1941 the families taken for deportation were first brought to the station.'}],
 now:'No house stands on the spot today.',
 src:[SRC.old,SRC.posts,dig('Virumaa Teataja, 11 June 1943','virumaavana19430611.1.2'),dig('Päevaleht, 11 November 1930','paevalehtew19301111.2.30.1')]},
{id:'cement-plant-camp',name:'Cement plant guards',lab:'Cement plant',e:643580,n:6598460,r:300,ll:'59.49938,26.53543',sure:'area',town:1,sub:'Plant guard and a prison camp, 1942–44',
 stays:[{p:2,s:'g',w:'1942 to summer 1944',t:'From early summer 1942 the plant had its own guard of 22 men with sentry posts. Soviet planes first bombed it on 31 August 1942. In September 1942 about 40 Roma people were locked up in a stone house on the plant grounds and made to work in the plant. Their guards were Estonians. In February 1944 the Germans took over running the plant.'}],
 now:'The stone house was still standing in 2006. The sources do not say which one it is, so the pin is on the wartime plant. The camp for Jewish prisoners was 10 km away, at Vanamõisa.',
 src:[SRC.camps,SRC.dk,['Joachim Lund: Port Kunda Cement and forced labour (in Danish)','https://www.researchgate.net/publication/307877778_FL_Smidth_Co_og_sporgsmalet_om_den_gamle_konsekvente_linie']]},
{id:'radar-train',name:'German radar train',lab:'Radar train',e:643150,n:6598430,r:300,ll:'59.49926,26.52782',sure:'area',town:1,sub:'Seven men living in a railway wagon, spring 1944',
 stays:[{p:2,s:'g',w:'Spring 1944',t:'A German radar on railway wagons was first set up in Kunda. Two German sergeants and five Estonians lived in one of the wagons. Soviet planes found it and kept attacking, so it was moved to Sangaste. The source does not name the siding, so the pin is on the old station.'}],
 src:[SRC.air]},
{id:'lontova',name:'Lontova',lab:'Lontova',e:644230,n:6599790,r:500,ll:'59.51109,26.54778',sure:'area',town:1,sub:'Soviet 11th Rifle Division, 7 August 1941',
 stays:[{p:1,s:'s',w:'7 August 1941',t:'On the day Kunda fell, the Soviet 11th Rifle Division was at Lontova. Its headquarters was at Kalvi manor. By the next day it had pulled back to the Pada river.'}],
 src:[SRC.war]},

{id:'ojakyla-camp',name:'Unknown army camp at Ojaküla',lab:'Unknown camp',e:640455,n:6598300,r:170,ll:'59.49900,26.48019',sure:'likely',tag:'Spot known, army and date not known',sub:'Dugouts and trenches in the wood, found on the laser scan',
 stays:[{p:0,s:'u',w:'Date not known',t:'Nine big square pits lie in this pine wood. Each is about 9 metres across and still about 1.5 metres deep, with an earth bank around it and a way in. They look like dugouts where soldiers lived. About 20 short trenches lie between them, the kind dug as shelter from bombs. More pits run on for about 700 m to the southeast, with at least six more dugouts.</p><p>No heritage list, war database or newspaper searched for this map mentions the camp. It could be Soviet from the summer of 1941, German from 1941–44, or a Soviet training camp from after the war.'}],
 now:'The wood is state forest by the Toolse river, about 3 km west of town, where roads 17170 and 17172 meet. The southeast part is on the other side of road 17172.',
 pic:{f:'img/scan-camp.webp',w:1140,h:855,alt:'Laser scan of the wood at Ojaküla with nine square pits circled and about twenty short trenches between them',cap:'Laser scan of the ground, with the trees taken away. White rings: the nine big pits. The short dark marks between them are trenches. The picture is 300 m wide.',o:[[435,37,36],[742,182,36],[324,234,36],[179,341,36],[809,364,36],[522,522,36],[858,533,36],[745,760,36],[580,767,36]]},
 src:[['Laser scan of the ground (Maa- ja Ruumiamet)','https://geoportaal.maaruum.ee/est/ruumiandmed/korgusandmed-p114.html'],SRC.old]},
{id:'toolse-battery',name:'Toolse gun battery',lab:'Toolse battery',e:637921,n:6601691,ll:'59.53025,26.43766',sure:'spot',sub:'Soviet 1941, German 1944, Soviet 1945',
 stays:[
 {p:1,s:'s',w:'June to August 1941',t:'This was Soviet navy battery no. 123, with four 130 mm guns. By one account the guns came from the warship Leningrad. They were pulled up Rohna hill on big sledges. Armed sailors stood at the road forks, and villagers could pass below the hill only if they faced the sea. On 6 August the guns fired at Haljala and hit some of their own retreating men. The crew then wrecked the guns and left for Narva. Two farmhouses close to the battery were blown up.'},
 {p:2,s:'g',w:'By May 1944',t:'The Germans put captured Soviet guns back on the hill. A list from May 1944 has the 7th battery of Naval Artillery Battalion 532 at Kunda. Sources give the guns as 130 mm or 152 mm. An earlier German battery, no. 502, was in place near Kunda by 13 August 1941, 3 km north of Selja village. That could be this same hill.'},
 {p:3,s:'s',w:'1945',t:'Soviet battery no. 613, with two 130 mm guns, was ready by the summer of 1945.'}],
 now:'Five gun pits with trenches are still there, in thick young forest just east of the Selja road, about 300 m south of the junction with the Toolse–Karepa road. Behind them is a sixth, square pit. It may have been a dugout for the crew.',
 pic:{f:'img/scan-toolse.webp',w:1000,h:860,alt:'Laser scan of the ground at Toolse with five gun pits and one square pit circled',cap:'Laser scan of the ground. Red rings: the five gun pits, all facing the sea. White ring: the square pit behind them. The picture is about 200 m wide.',r:[[148,105,72],[314,277,72],[330,430,72],[522,420,72],[712,580,82]],o:[[542,780,64]]},
 src:[db('Toolse battery','lv-0220'),reg('Rohna hill','-80798016'),['Soviet navy papers on the 130 mm battery at Kunda (forum, in Russian)','https://fortoved.ru/forum/index.php?t=msg&goto=62713&rid=0'],['Where the 130 mm guns for Kunda came from (in Russian)','https://vk.ru/@history1941-bez-nazvaniya'],dig('Virumaa Teataja, 15 August 1942','virumaavana19420815.1.4'),dig('Virumaa Teataja, 22 July 1943','virumaavana19430722.1.3'),dig('Virumaa Teataja, 30 December 1999','virumaateataja19991230.2.34.1'),SRC.navy,SRC.coast]},
{id:'toolse-post',name:'Toolse border post',lab:'Toolse border post',e:639119,n:6601174,ll:'59.52522,26.45847',sure:'spot',sub:'Soviet border guards 1940–41, burned down',
 stays:[{p:1,s:'s',w:'July 1940 to August 1941',t:'This was an Estonian border guard station. In July 1940 it went to the Soviet border guard. It became the 4th post of the 6th Border Detachment, which had its headquarters in Rakvere. On 29 July 1941 the post sent 25 men to Vihula. When the guards pulled out in August, they set fire to the station themselves. Villagers saved one of the buildings.'}],
 now:'Only a foundation is left. A laser scan also shows about eight pits on the ridge above the river, some 350 m to the east. No source says what they are.',
 src:[reg('Toolse station','1092165085'),SRC.border,SRC.posts,dig('Virumaa Teataja, 30 December 1999','virumaateataja19991230.2.34.1'),dig('Virumaa Teataja, 22 July 1943','virumaavana19430722.1.3')]},
{id:'army-hq',name:'Soviet 8th Army headquarters',lab:'8th Army HQ',e:647500,n:6601900,r:1400,ll:'59.52889,26.60694',sure:'area',sub:'Forest northeast of town, 2 to 6 August 1941',
 stays:[{p:1,s:'s',w:'2 to 6 August 1941',t:'The command post of the whole Soviet 8th Army moved to the woods northeast of Kunda on 2 August. It left on the evening of 6 August, the day before the Germans came. A Soviet report of 3 August places it in the forest east of Kunda. No source gives the exact spot, so the circle only shows the right area.'}],
 now:'The laser scan shows no group of dugouts in these woods. The staff was here for only four days.',
 src:[SRC.war,SRC.staff]},
{id:'malla-barracks',name:'German barracks in Malla wood',lab:'Malla barracks',e:645678,n:6597550,ll:'59.49051,26.57182',sure:'spot',sub:'Small German barracks, pit still visible',
 stays:[{p:2,s:'g',w:'No date recorded',t:'The Germans dug a pit in this wood, laid a limestone base and built a small wooden barracks on it. This comes from a local resident and is in the state heritage register.'}],
 now:'The 10 by 10 metre pit and the base can still be seen, about 500 m south of the road 20 crossroads by Kõrtsi. The laser scan shows about ten more pits like it in the same wood. If they belong together, this was a whole camp. Nobody has confirmed that. There was a Soviet reserve airfield about 1 km to the north after the war, so some pits could be from that time.',
 pic:{f:'img/scan-malla.webp',w:1140,h:855,alt:'Laser scan of Malla wood with the recorded barracks pit and eleven similar pits circled',cap:'Laser scan of the ground. Red ring: the recorded barracks. White rings: similar pits that no source explains. The picture is about 320 m wide.',r:[[321,613,34]],o:[[97,92,28],[399,91,28],[654,67,28],[321,193,28],[478,234,28],[601,301,28],[768,250,28],[986,224,28],[1081,215,28],[957,420,28],[185,461,28]]},
 src:[reg('site of the Germans’ barracks','-1519563503'),db('Malla reserve airfield','lv-1310')]},
{id:'malla-guns',name:'German guns by Malla manor',lab:'Malla guns',e:646720,n:6598669,r:500,ll:'59.50018,26.59096',sure:'area',sub:'German gun battery, August 1941',
 stays:[{p:2,s:'g',w:'8 August 1941',t:'The day after Kunda fell, Soviet gunboats saw a German gun battery on the high ground by Malla manor. It fired about 20 km out to sea. Soviet papers mention a German battery at Kunda several more times that August. The exact gun positions are not known.'}],
 src:[SRC.navy,SRC.staff]},
{id:'letipea-post',name:'Letipea border guards',lab:'Letipea border post',e:647412,n:6604445,r:500,ll:'59.55175,26.60713',sure:'area',sub:'Soviet border guards and a watchtower, 1940–41',
 stays:[{p:1,s:'s',w:'July 1940 to August 1941',t:'Soviet border guards built a wooden watchtower on the shore. A guard sat in it all day and watched the village and the sea. Local fishing boats had to be kept locked up by the lighthouse. The pin is on the pre-war border guard station, where the men most likely lived. A Soviet man, Ivan Benin, fell in a fight near here on 28 August 1941.'}],
 now:'Three U-shaped earth banks show on the laser scan in the wood to the south. Their age is unknown and they may be from the Cold War.',
 src:[dig('Virumaa Teataja, 9 May 1942','virumaavana19420509.1.3'),SRC.old,SRC.posts,db('Ivan Benin memorial, Letipea','lv-1260')]},
{id:'kunda-manor',name:'Kunda manor',lab:'Kunda manor',e:643095,n:6596510,ll:'59.48206,26.52557',sure:'likely',sub:'Burned by a Soviet destruction battalion, 1941',
 stays:[{p:1,s:'s',w:'Summer 1941',t:'The main house was a folk high school until 1940. A Soviet destruction battalion burned it down in 1941, so those men were here. Soviet border guards were often put up in empty farms and manors, so troops may also have lived here. No source found so far says so.'}],
 now:'The main house is still a ruin.',
 src:[SRC.posts,['Õpetajate Leht: the Virumaa folk high school in Kunda manor','https://www.opleht.ee/2015/08/mis-meile-muljet-avaldas/'],['Estonian Wikipedia: Kunda manor','https://et.wikipedia.org/wiki/Kunda_m%C3%B5is']]},

{id:'vanamoisa-camp',far:1,name:'Vanamõisa prison camp',lab:'Vanamõisa camp',e:639522,n:6590179,ll:'59.42646,26.45847',sure:'spot',sub:'Camp guards 1943–44, then German prisoners',
 stays:[
 {p:2,s:'g',w:'October 1943 to summer 1944',t:'Jewish men and women were held here in wooden barracks in the woods and forced to work in the mine and the cement plant. The guards were men of an Estonian SS training battalion under a few German SS men. Another study names a company of the 290th Estonian Defence Battalion as guards from 1 November 1943. One Danish article puts this camp at the cement plant itself.'},
 {p:3,s:'g',w:'After the war, until 1950',t:'German soldiers were held here as prisoners of war.'}],
 src:[SRC.camps,['Study of the Vaivara camps (PDF)','https://klooga.nazismvictims.ee/wp-content/uploads/2019/12/KZ-Vaivara.pdf'],SRC.dk,db('Vanamõisa camp','lv-0440'),reg('oil works housing','-1713092027')]},
{id:'sami-trenches',far:1,name:'Sämi trenches',lab:'Sämi trenches',e:647761,n:6585279,r:1200,ll:'59.37972,26.60017',sure:'area',sub:'Soviet line on the Kunda river, August 1941',
 stays:[{p:1,s:'s',w:'Until 9 August 1941',t:'By 7 August the Red Army had dug in on the east bank of the Kunda river, from Põlula to the Sämi bridge, with guns and heavy machine guns. The railway bridge was blown up that morning. The troops fled in the night of 8 to 9 August.'}],
 src:[SRC.viru]},
{id:'pada-manor',far:1,name:'Pada manor',lab:'Pada manor',e:653733,n:6590526,ll:'59.42466,26.70886',sure:'spot',sub:'Soviet division headquarters, August 1941',
 stays:[{p:1,s:'s',w:'Early August 1941',t:'Headquarters of the Soviet 118th Rifle Division for a few days. The main house was already a ruin, so the staff was probably in a side building. Two artillery regiments stood nearby.'}],
 src:[db('Pada manor','lv-1315'),SRC.war]},
{id:'kalvi-manor',far:1,name:'Kalvi manor',lab:'Kalvi manor',e:657950,n:6597167,ll:'59.48267,26.78795',sure:'spot',sub:'Soviet division headquarters, August 1941',
 stays:[{p:1,s:'s',w:'Early August 1941',t:'Headquarters of the Soviet 11th Rifle Division for a few days. Fighting reached the manor on 9 August.'}],
 src:[db('Kalvi manor','lv-1175'),SRC.war]},
{id:'unukse-trenches',far:1,name:'Unukse trenches',lab:'Unukse trenches',e:654376,n:6597289,ll:'59.48508,26.72502',sure:'likely',sub:'Unused wartime trenches, maybe Soviet',
 stays:[{p:1,s:'s',w:'Second World War, exact date unknown',t:'These trenches were dug but never needed in battle. The register does not say who dug them. On 8 August 1941 the Soviet 11th Rifle Division held the Pada river line here, so they may be Soviet.'}],
 src:[reg('trenches at Unukse','-1249060544'),SRC.war]},
{id:'haljala',far:1,name:'Haljala',lab:'Haljala',e:628573,n:6590311,r:900,ll:'59.43111,26.26578',sure:'area',sub:'German command posts 1941 and 1944',
 stays:[{p:2,s:'g',w:'August 1941 and from February 1944',t:'The German 254th Infantry Division, whose men took Kunda, had its command post here on the evening of 7 August 1941. From February 1944 the German naval commander for Estonia was based here.'}],
 src:[SRC.war,SRC.coast]}
];
export const WHO={s:'Soviet',g:'German',u:'Unknown army'};
export const SURE={spot:'Spot known',area:'Area known, exact spot not',likely:'Likely, not proven'};
export const PER=['Kunda changed hands twice. German infantry took it on 7 August 1941, and the German occupation ended on 21 September 1944.',
 'Soviet border guards took over the coast in July 1940. In July 1941 Kunda became a small naval base. In August the Red Army fell back through the town.',
 'German infantry took Kunda on 7 August 1941 at 15:30. The occupation lasted until 21 September 1944. Many of the men in German service here were Estonians.',
 'Soviet marines landed in Kunda harbour on the evening of 21 September 1944. Two days later Soviet units had orders to guard the coast from Kunda to Tallinn. Only the gun battery at Toolse has a known spot.'];
/* The year a walk to each pin ends in. A question mark means that no source gives the year. */
export const YEAR={'town-units':1941, 'school':1943, 'harbour':1941, 'kunda-post':1940, 'cement-plant-camp':1942, 'radar-train':1944, 'lontova':1941, 'ojakyla-camp':'19??','toolse-battery':1941, 'toolse-post':1940, 'army-hq':1941, 'malla-barracks':'194?','malla-guns':1941, 'letipea-post':1940, 'kunda-manor':1941, 'vanamoisa-camp':1943, 'sami-trenches':1941, 'pada-manor':1941, 'kalvi-manor':1941, 'unukse-trenches':'194?','haljala':1941};
/* Places where prisoners or families taken for deportation were held. They get a quiet ending, with no X and no stamp. */
export const QUIET=new Set(['cement-plant-camp','vanamoisa-camp','kunda-post']);
