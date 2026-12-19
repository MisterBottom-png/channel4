"""Builder for a record whose mapped building is later than June 2005 and whose plot was unbuilt then.
Use from a per-record script: from later import build; build(ID, dict(...)). Every text is site-specific input;
the builder only lays it out. Keys: name, ehr, first_use, ehrobs, summary, reason, a05, a05check, early, late,
mapobs, mapcheck, ground (finding text), groundv (values), trees, route, neighbours, season, web (list of search dicts
for ET), web_ru (list), construction (list), height (text), street (list), conflicts, follow, linked, extra_sources (dict),
extra_refs (list), validation (list), predecessor (text)."""
import sys; sys.path.insert(0,'research/tools')
from rec import *
TOPICS={'construction_and_materials':'wall and frame materials','basement_plinth_raised_voids':'plinth or basement','storeys_datum_floor_pitch':'storeys and floor levels','roof_heights_form_and_equipment':'roof','street_or_primary_face':'main face','opposite_face':'rear face','left_return':'left end wall','right_return':'right end wall','additional_faces_and_wings':'wings and extra faces','window_and_door_schedule':'windows and doors','balconies_galleries_canopies':'balconies and canopies','entrances_thresholds_steps_rails':'entrances and steps','finish_colours_seams_wear':'finishes and colours','businesses_text_ads_signs':'signs','technical_features_utilities':'service fittings','lighting_wires_road_furniture':'lamps, wires and street furniture','yards_sheds_garages_service_spaces':'yard buildings','play_sport_rug_frames_benches_bins':'play and yard equipment','type_specific_details':'type details'}
def build(I,d):
    r=load(I); A=['A05']; X=d.get('extra_refs',[]); E=['EHR'] if d.get('ehr') else []
    r['summary']=d['summary']; r['decision']='excluded'; r['decision_sources']=['A05','EARLY','LATE']+E+X; r['model_limit']='omit'
    r['reason']=d['reason']; r['linked_ids']=d.get('linked',[]); r['conflicts']=d.get('conflicts',[]); r['follow_up']=d['follow']
    r['searches']={
     'unmarked_2005':[{"where":f"records/{I}/inputs/aerial-2005.png","query":"Direct inspection at 4× of the outline position and 60 m round it","outcome":d['a05'],"refs":A}],
     'earlier_later_comparison':[{"where":f"records/{I}/inputs/aerial-1993-2000.png and aerial-2009.png","query":"Side-by-side with 2005, looking for any predecessor roof or clearing","outcome":d['early']+' '+d['late'],"refs":['EARLY','LATE','A05']}],
     'map_and_neighbour_check':[{"where":f"records/{I}/inputs/index.png","query":"Later outline laid on the 2005 image; neighbour outlines","outcome":d['mapobs'],"refs":['MAP','A05']}],
     'period_images_ET':d['web'],'period_images_RU':d['web_ru'],'archives_press_video':BLOCKED,
     'construction_and_changes':d['construction'],
     'height_and_ground':[{"where":f"records/{I}/inputs","query":"brief height record and wall_profile_2019.json","outcome":d['height'],"refs":['ALS09','WALL19']}],
     'street_and_adjacent_views':d['street']}
    r['sources']={
     'A05':aerial(I,'A05',d['a05'],d['a05check'],"Direct evidence of the plot in summer 2005.",True),
     'EARLY':aerial(I,'EARLY',d['early'],"North up, same frame.","Predecessor check."),
     'LATE':aerial(I,'LATE',d['late'],"North up, same frame.","Shows how far building had come four years after the target."),
     'MAP':mapsrc(I,d['mapobs'],d['mapcheck']),
     'ALS09':als(I,d['height']),'WALL19':wall(I,d['wall'])}
    if E: r['sources']['EHR']=ehr(I,d['ehr'],d['ehrobs'])
    r['sources']['MAP']['date']=d.get('mapdate','later register geometry')
    r['sources']['MAP']['basis']="The outline is the later register shape drawn on the 2005 image; the brief gives no plan year for it."
    r['sources'].update(d.get('extra_sources',{}))
    f={k:F('not_applicable',f"No building stood on the plot in June 2005, so there is nothing to record for {t}.",A) for k,t in TOPICS.items()}
    f['identity_and_use']=F('observed',d['identity'],['A05']+(E or ['MAP']))
    f['june_existence_and_condition']=F('observed',d['june'],A)
    f['renovation_timeline']=F('inferred',d['timeline'],['EARLY','A05','LATE']+E+X)
    f['plan_parts_dimensions_orientation']=F('measured_later',d['plan'],E or ['MAP'])
    f['ground_slope_drains_retaining_edges']=F('measured_later',d['ground'],['ALS09','WALL19'],d.get('groundv'))
    f['route_to_street_and_next_junction']=F('observed',d['route'],A)
    f['surfaces_paths_kerbs_parking']=F('observed',d['surfaces'],A)
    f['fences_gates_boundaries']=F('observed',d['fences'],A)
    f['trees_hedges_lawns_worn_paths']=F('observed',d['trees'],A)
    f['neighbours_sightlines_shared_objects']=F('observed',d['neighbours'],['A05','MAP'])
    f['vehicles_activity_season']=F('observed',d['season'],A)
    f['visual_validation']=F('inferred',d['predecessor'],['EARLY','A05','LATE'])
    r['findings']=f; r['parts']=[]; r['objects']=d.get('objects',[]); r['shared_object_refs']=d.get('shared',[])
    r['validation']=d['validation']; save(I,r)
