"""Shared sources and search entries for the Toolse tee 15 yard (Kunda kordon): H0134, H0125, H0131, H0141."""
from rec import *
Q_ET='Kunda piirivalvekordon Toolse tee kordon hoone ajalugu 2005'
Q_RU='Кунда погранзастава кордон пограничная охрана Toolse tee здание'
Q_AD='"Toolse tee 15" Kunda'
U_LEP='https://adr-docs.karlerss.com/b8CAEfzJDT5fQisyv4bt55O9vmVH4MKc/Toolse tee 15, Kunda_YLEP_muudatus 3.docx.pdf'
U_SIS='https://adr-docs.karlerss.com/x05dJ0ud3osEIeVDSZGCQkJcISxA8PX7/Toolse tee 15, Kunda_Lisa 5_hoone sisekorraeeskiri_PPA.doc.pdf'
def obl(i,pin,chk,obs):
    return {"kind":"photo","date":"2013-05-14","basis":"Capture date in the Fotoladu file name and index.","location":f"records/{i}/evidence/F16680-2013-05-14.jpg","original_url":"https://fotoladu.maaruum.ee/?foto=16680","pinpoint":pin,"credit":CR+", kaldaerofoto 16680","visual_check":chk,"observation":obs,"june_use":"Later view (eight years after the target). Used for wall finish, storeys and openings where nothing suggests a change; roof coverings are checked against the 2005 image.","target_supported":False}
def docs():
    return {"kind":"document","date":"2012-10-29 and 2014-01-21","basis":"Lease date and form date quoted in the search result summaries.","location":"research/kordon/README.md","original_url":U_SIS,"pinpoint":"Search result summaries of two lease annexes for Toolse tee 15","credit":"Riigi Kinnisvara AS lease annexes, mirrored at adr-docs.karlerss.com","observation":"Lease no. Ü4504/12 of 29 October 2012 lets premises at 'Toolse tee 15, Kunda kordon'; the house rules of 21 January 2014 name an officer of the Kunda kordon as the after-hours contact. The documents themselves were not opened; only the search summaries were read.","june_use":"Names the site as the Kunda kordon (border guard station) seven years after the target. Use in 2005 is inferred.","target_supported":False}
def web(extra_et=None):
    return {
     'period_images_ET':[{"where":"https://www.google.com/search?q="+urllib.parse.quote(Q_AD),"query":Q_AD+" (session web search tool, 2026-12-19)","outcome":"One relevant hit: a lease annex for Toolse tee 15 naming the site 'Kunda kordon'. No photo.","refs":["DOCS"]},
       {"where":"https://www.google.com/search?q="+urllib.parse.quote(Q_ET),"query":Q_ET+" (session web search tool, 2026-12-19)","outcome":"Second lease annex for the same address; other hits concern border stations elsewhere. No period photo and no history of the Kunda station.","refs":["DOCS"]},
       {"where":"https://fotoladu.maaruum.ee/?foto=16680","query":"Oblique frames with a map point within 200 m of 642120 E, 6599415 N; contact sheet of 17 frames viewed","outcome":"Earliest frames are from 14 May 2013. Frame 16680 shows the whole yard from the west. Nothing from 2003–2007.","refs":["F16680"]}]+(extra_et or []),
     'period_images_RU':[{"where":"https://www.google.com/search?q="+urllib.parse.quote(Q_RU),"query":Q_RU+" (session web search tool, 2026-12-19)","outcome":"Only pages on Toolse castle and Kunda railway station. Nothing on the border station.","refs":[]}],
     'archives_press_video':BLOCKED}
