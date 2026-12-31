"""Cross-references between written histories, press reports and spatial records."""
from geo import to_wgs

# EHR building numbers. Match by identity and address, never just proximity.
matches = {
    '108003972':'recent-22', '108003975':'recent-21', '108003995':'recent-25',
    '108004084':'recent-18', '108004191':'recent-32', '108004257':'civic-9',
    '108004299':'recent-11', '108004323':'registers-10', '108004326':'civic-28',
    '108004513':'recent-30', '120270577':'registers-38', '120270584':'cement-25',
    '120270587':'registers-22', '120296354':'cement-33', '108004411':'civic-13',
    '108004457':'civic-48',
}

parish = 'https://e-kirik.eelk.ee/2022/koguduse-lugu-kunda-kogudus/'
updates = {
    'civic-0': dict(
        s='trace', acc='area', t=1918, tt='23 December 1918 · fire',
        h='The parish dates the fire to 23 December 1918. The earlier account by Jaik gives 1914. Accounts of the 1918 landing differ on whether shelling or men on shore started the fire.',
        r='The parish reported surviving foundations in 2022, cut by a later trench. The marker is approximate.',
        see=['map1931','relief','photo2025']),
    'civic-1': dict(f=1927,ft='1927–1928 · consecrated 8 January 1928'),
    'railport-37': dict(
        tt='Fire on 6 September 1938 · replacement station in 1939', t=1939,
        h='Postimees reported fire in the attic above the cooperative store and baggage room. Firefighters saved at least part of the building. Other reports describe total destruction. The replacement opened at a different site in 1939. The final removal date of the old building is unknown.',
        see=['map1931','photo1959','map1978']),
    'civic-13': dict(s='standing',r='The building register lists the school at Kasemäe tn 22 with first use in 1962.',
                     loc='Kasemäe tn 22, Kunda',see=['photo1959','map1978','photo2025']),
    'civic-48': dict(f=1962,acc='area',loc='Possible site at Koidu tn 9. The register identifies a department store here but gives no first-use year. The 1962 newspaper does not establish this address.',
                     see=['photo1959','map1978','photo2025']),
}
citations = {
    'civic-0': ('EELK · Koguduse lugu: Kunda kogudus (2022)',parish,
                'Torn süttis 23. detsembril 1918 ja kabel põles maani maha. Vundament on siiani alles, kuigi Nõukogude piirivalvurid on hiljem sellest kraavi läbi kaevanud.'),
    'civic-1': ('EELK · Koguduse lugu: Kunda kogudus (2022)',parish,
                'Teisel nelipühal, 6. juunil 1927 pani piiskop Jakob Kukk nurgakivi Kunda kirikule.'),
    'railport-37': ('Postimees, 7 September 1938, no. 242, p. 3 · Kunda jaamahoone leekides (indexed newspaper text)',
                    'https://dea.digar.ee/cgi-bin/dea?a=is&oid=postimeesew19380907&type=staticpdf#page=3',
                    'Tuli suutis hävitada kaupluseruumis vaid osaliselt lae, kuid sealt kaugemale ei jõudnud'),
    'civic-13': ('Viru Instituut · Kunda kooli aed, 2017, p. 35',
                 'https://viruinstituut.ee/wp-content/uploads/2018/03/Uurimist%C3%B6%C3%B6de-kokkuv%C3%B5tted-2017.pdf#page=35',
                 'Kui 1962. aastal valmis uus koolihoone Kasemäe tänavas, algas kooliaia rajamine Korismäe paesele pinnale.'),
    'civic-48': ('Punane Täht, 19 June 1962, p. 3 · Kundas avati uus kaubamaja',
                 'https://www.etera.ee/api/oai2/download/104255.pdf#page=3','Kundas avati uus kaubamaja'),
}


def register_reference(code):
    return dict(c='Ehitisregister · EHR ' + code,
                u='https://livekluster.ehr.ee/ui/ehr/v1/building/' + code)


def add_register(queries, records, point):
    """Return geometry for linked records and insert additional pre-1941 buildings."""
    linked = {}
    seen = set()
    for query in queries:
        for x in query['data']:
            code = x['ehrCode']
            if code in seen or x['buildingType']['code'] != 'H':
                continue
            seen.add(code)
            year = x['firstUseDate'] or ''
            key = matches.get(code)
            if not key and not (year.isdigit() and 1200 <= int(year) <= 1940):
                continue
            g = (x.get('geometry') or {}).get('geometry')
            if not g or g['type'] not in ('Point','Polygon'):
                continue
            poly = g['coordinates'][0] if g['type']=='Polygon' else None
            c = [sum(v)/len(v) for v in zip(*poly[:-1])] if poly else g['coordinates']
            if key:
                linked[key] = (code,poly)
                if key in ('civic-13','civic-48','civic-28'):
                    records[key].update(coords=to_wgs(*c),coords_source='Centre of the EHR building outline, record '+code)
                continue
            et = x['buildingName'].strip()
            address = ((x['buildingAddress'] or [''])[0] or '').split('vald, ')[-1]
            name = {'kuur':'Shed','laut':'Barn','majandushoone':'Outbuilding','maj.hoone':'Outbuilding',
                    'saun':'Sauna','seltsimaja':'Society house','kaevumaja':'Well house',
                    'varemed':'Ruins','puukuur':'Woodshed','leinamaja':'Funeral house'}.get(et.lower())
            home = 'elamu' in et.lower()
            label = name or ('Dwelling' if home else et)
            state = x['buildingState']['value']
            status = 'gone' if state=='Lammutatud' else 'ruin' if et=='Varemed' else 'standing'
            point('ehr-'+code,*c,n=label+' · '+(address or code),et=et,loc=address,
                  k='housing' if home else 'civic' if et.lower() in ('seltsimaja','leinamaja') else 'other',
                  s=status,how='register',d='thin',acc='exact' if poly else 'source',
                  f=int(year),ft=year+' (first use in register)',poly=poly,
                  w=f'The building register lists “{et}” with first use in {year}. The construction date has not been independently verified.',
                  r='Register status: '+state+'. This is an administrative record. The present condition has not been checked in the field.',
                  position='Building register geometry · '+code,src=[register_reference(code)],
                  see=['map1931','photo1959','map1978','photo2025'])
    return linked


def enrich(places, linked):
    for p in places:
        key = p['id']
        if key in linked:
            code, poly = linked[key]
            if poly and key!='civic-48':
                p['poly'] = poly
            p['src'].append(register_reference(code))
        if key in updates:
            p.update(updates[key])
            title,url,quote = citations[key]
            p['src'].insert(0,dict(c=title,u=url,q=quote,l='et'))


def aerial_checks(places):
    """Visual comparisons made in the national grid. Coordinates mark sites."""
    by_id = {p['id']:p for p in places}
    school = by_id['civic-12']
    school.update(
        loc='Rahvamaja tn 2, Kunda. In-ADS gives a parcel point at E 643224.72, N 6598880.77. The pin follows the large school complex just northwest of that point.',
        position='The 1978 map marks the school (шк.). The 1996 aerial photo shows its wings. The smaller building numbered 1966 in the map index is separate.',
        r='The school complex is absent in the 2012 photo. The building register still lists a school on this parcel.',
        t=2011,tt='After the 1996 photo and by the 2012 photo',
        see=['map1978','photo1996','photo2012','photo2025'])
    school['src'].extend([register_reference('108004056'),
        dict(c='Maa- ja Ruumiamet · In-ADS, Rahvamaja tn 2, Kunda',u='https://inaadress.maaamet.ee/inaadress/gazetteer?address=Kunda%20linn%2C%20Rahvamaja%20tn%202&results=3&features=EHITISHOONE,KATASTRIYKSUS')])
    cinema = by_id['recent-13']
    cinema.update(
        loc='Kasemäe tn 12, Kunda. The cinema and its replacement shop have separate entries at the same address.',
        position='Approximate centre of the former cinema in the 1996 photo, inside the triangle between the roads.',
        ft='1965 · first use in building register',f=1965,t=2003,
        r='The smaller 1996 building has given way to a larger shop in the 2012 photograph. The register gives 2005 as the shop’s first year and still lists the former cinema as existing.',
        see=['map1978','photo1996','photo2012','photo2025'])
    cinema['src'].extend([register_reference('108004456'),register_reference('120273031'),
        dict(c='Grossi Toidukaubad · Kunda store',u='https://grossitoidukaubad.ee/kauplused/',q='Kasemäe 12, Kunda, Lääne-Viru maakond',l='et')])
    for p in (cinema,school):
        p['src'].insert(0,dict(c='Maa- ja Ruumiamet · 1978 topographic map and aerial surveys of 1996 and 2012'))
    for key in ('recent-36','scan-84'):
        p = by_id[key]
        p['r'] = ('The roof visible here in 2012 is absent in the 2022 aerial photo. '
                  'This agrees with the laser scans, although the building register still lists the structure.')
        p['s'] = 'gone'
        p['src'].append(dict(c='Maa- ja Ruumiamet · 2012 and 2022 aerial surveys, compared at this footprint'))
