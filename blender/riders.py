"""Sundrift character shop. Run from the game directory with Blender 4.3.
All dimensions use a right-handed, Y-up sketch space. The native file uses Z up.
The empty and rigid mesh pivots double as a compact glTF rig for Three.js.
"""
import bpy
import bmesh
import math
from math import sin, cos, pi, sqrt, atan2, radians
from pathlib import Path
from mathutils import Vector as V, Matrix as M
import sys

BASE = Path(__file__).resolve().parents[1]
ARGS = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
TAU = 2*pi
TO_BLENDER = M(((1,0,0),(0,0,-1),(0,1,0)))
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))
I = M.Identity(3)
def rot(x=0,y=0,z=0):
    return M.Rotation(z,3,'Z') @ M.Rotation(y,3,'Y') @ M.Rotation(x,3,'X')
def sp(x,n):
    return math.copysign(abs(x)**n,x)
def linear(c):
    return ((c+.055)/1.055)**2.4 if c > .04045 else c/12.92
def rgb(color):
    return tuple(linear(int(color[i:i+2],16)/255) for i in [0,2,4])
def to_b(p):
    return TO_BLENDER @ V(p)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'Sundrift • Board shop'
sc.render.film_transparent = True
sc.view_settings.view_transform = 'AgX'
sc.world = bpy.data.worlds.new('Dusk')
sc.world.color = (.055, .074, .2)

# Finish ids are stored in the horizontal UV coordinate for the game's material.
SHELL, FABRIC, VISOR, LAMP, RUBBER, ALLOY, CHROME, EYE = range(8)
swatches = {}
def color(name, code, finish=SHELL):
    key = (name, code, finish)
    if key not in swatches:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        c = rgb(code) + (1.0,)
        mat.diffuse_color = c
        mat['finish'] = finish
        shader = mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = c
        shader.inputs['Roughness'].default_value = [.26,.64,.095,.18,.55,.3,.15,.12][finish]
        shader.inputs['Metallic'].default_value = [.16,.0,.68,.1,.02,.57,.88,.25][finish]
        if finish in [LAMP, EYE]:
            shader.inputs['Emission Color'].default_value = c
            shader.inputs['Emission Strength'].default_value = 2.7
        swatches[key] = mat
    return swatches[key]

ivory = color('Alpine • enamel','f7f8ff')
porcelain = color('Pearl • shell','bbcde1')
silver = color('Titanium • hardware','91aec5', ALLOY)
black = color('Graphite • rubber','11172b', RUBBER)
cloth = color('Midnight • ripstop','20253e',FABRIC)
seams = color('Indigo • stitching','383e5b',FABRIC)
navy = color('Night • shell','1c203c')
steel = color('Gunmetal • chassis','3b4561',ALLOY)
foil = color('Iridescent • chrome','d8ebff',CHROME)
led = color('Arc • phosphor','c3faff',LAMP)
amber = color('Caution • enamel','ffb027')
flame = color('Fuel • LED','ff6920',LAMP)
teams = [
    dict(name='Sol', primary='fff7e6', secondary='ff580f', tertiary='ffad19', dark='293451',
         visor='132144', light='ff8524', eye='64ffff', fabric='FF4915', label='Corona'),
    dict(name='Nyx', primary='6234b2', secondary='ff328b', tertiary='d996ff', dark='211938',
         visor='241440', light='ff49c6', eye='ffacef', fabric='ff2286', label='Eclipse'),
    dict(name='Kai', primary='0acccd', secondary='1d4882', tertiary='c6ff3e', dark='142d4a',
         visor='092E4d', light='23faff', eye='8bfffd', fabric='08e8d8', label='Riptide'),
]
class Style:
    def __init__(self, team):
        self.name = team['name']
        self.glyph = team['label']
        for k, finish in zip(['primary','secondary','tertiary','dark','visor','light','eye','fabric'],
                             [SHELL,SHELL,SHELL,SHELL,VISOR,LAMP,EYE,FABRIC]):
            setattr(self,k,color(self.name+' • '+k.title(),team[k],finish))
        self.jacket = color(self.name+' • jacket',team['primary'] if self.name!='Kai' else team['secondary'],FABRIC)
        self.shell2 = color(self.name+' • coat panel',team['secondary'],FABRIC)
        self.white = self.name=='Sol'
        self.cat = self.name=='Nyx'
        self.ocean = self.name=='Kai'

class Part:
    def __init__(self, name):
        self.name = name
        self.v, self.f, self.paint, self.smooth = [], [], [], []
    def add(self, verts, faces, mat, smooth=True):
        offset = len(self.v)
        self.v.extend(to_b(v) for v in verts)
        for f in faces:
            self.f.append(tuple(offset+i for i in f))
            self.paint.append(mat)
            self.smooth.append(smooth)
    def grid(self, rings, mat, closed=True, cap=False, smooth=True):
        n = len(rings[0])
        verts = [v for ring in rings for v in ring]
        faces = [(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
                 for j in range(len(rings)-1) for i in range(n if closed else n-1)]
        if cap:
            faces.append(tuple(reversed(range(n))))
            faces.append(tuple(range(len(verts)-n,len(verts))))
        self.add(verts, faces, mat, smooth)
    def loft(self, mat, rings, power=1, n=16, r=I, off=(0,0,0), smooth=True):
        # rows are height, width-radius, depth-radius, optional horizontal and depth shift
        rows=[]
        for row in rings:
            y, w, d, cx, cz = (*row, *([0]*(5-len(row))))
            rows.append([V(off)+r@V((cx+w*sp(sin(i*TAU/n),power),y,cz+d*sp(cos(i*TAU/n),power))) for i in range(n)])
        self.grid(rows,mat,cap=True,smooth=smooth)
    def bulb(self, mat, loc, radii, p=1, n=16, m=10, r=I):
        rows=[]
        h,a = p if isinstance(p,tuple) else (p,p)
        for j in range(m+1):
            t = (j/m-.5)*pi*.999
            w = sp(cos(t),h)
            rows.append([V(loc)+r@V((radii[0]*w*sp(sin(i*TAU/n),a),radii[1]*sp(sin(t),h),radii[2]*w*sp(cos(i*TAU/n),a))) for i in range(n)])
        self.grid(rows,mat,cap=True)
    def panel(self, mat, points, thick=.01, r=I, off=(0,0,0), bevel=.0):
        # Outline in local XY, thickness in local Z, optional chamfer
        x=sum(p[0] for p in points)/len(points)
        y=sum(p[1] for p in points)/len(points)
        if bevel:
            layers=[(-thick*.5,1-bevel), (-thick*.32,1),(thick*.30,1),(thick*.5,1-bevel)]
        else:
            layers=[(-thick*.5,1),(thick*.5,1)]
        self.grid([[V(off)+r@V((x+(a-x)*s,y+(b-y)*s,z)) for a,b in points] for z,s in layers], mat, cap=True,smooth=False)
    def box(self, mat, loc, dims, r=I, bevel=.12):
        w,h,d = (x*.5 for x in dims)
        b=min(w,h)*bevel
        self.panel(mat,[(-w+b,-h),(w-b,-h),(w,-h+b),(w,h-b),(w-b,h),(-w+b,h),(-w,h-b),(-w,-h+b)],2*d,r,loc,min(.115,bevel))
    def disc(self, mat, loc, normal, radius, depth, n=16, bevel=.11):
        # Circular port perpendicular to the normal.
        nrm=V(normal).normalized()
        r=Y.rotation_difference(nrm).to_matrix()
        h=depth/2
        b=radius*(1-bevel)
        self.loft(mat,[(-h,.001,.001),(-h,b,b),(-h*.6,radius,radius),(h*.6,radius,radius),(h,b,b),(h,.001,.001)],n=n,r=r,off=loc)
    def pipe(self, mat, path, radius, n=7):
        pts=[V(x) for x in path]
        tangent=(pts[1]-pts[0]).normalized()
        norm = Z if abs(tangent.z)<.87 else X
        rows=[]
        for i,p in enumerate(pts):
            tangent = (pts[min(len(pts)-1,i+1)]-pts[max(i-1,0)]).normalized()
            bi = norm.cross(tangent).normalized()
            norm = tangent.cross(bi).normalized()
            rad = radius[i] if isinstance(radius,list) else radius
            rows.append([p+rad*(cos(j*TAU/n)*bi+sin(j*TAU/n)*norm) for j in range(n)])
        self.grid(rows,mat,cap=True)
    def make(self, parent, loc=(0,0,0), r=I):
        mesh = bpy.data.meshes.new(team.name+' • '+self.name)
        mesh.from_pydata(self.v,[],self.f)
        mats = list(dict.fromkeys(self.paint))
        for mat in mats: mesh.materials.append(mat)
        for poly,mat,sm in zip(mesh.polygons,self.paint,self.smooth):
            poly.material_index=mats.index(mat)
            poly.use_smooth=sm
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj=bpy.data.objects.new(team.name+self.name,mesh)
        col.objects.link(obj)
        obj.parent=parent
        obj.location=to_b(loc)
        obj.rotation_mode='QUATERNION'
        obj.rotation_quaternion=(TO_BLENDER@r@TO_BLENDER.transposed()).to_quaternion()
        return obj

def helmet(t):
    p=Part('Helmet')
    base = t.primary
    p.bulb(t.dark,(0,-.145,0),(.454,.332,.436),.82,n=28,m=14)
    p.bulb(base,(0,.026,-.036),(.49,.462,.478),.88,n=36,m=22)
    # Continuous wraparound glass with a graduated lower lip and rubber frame.
    def lens(u,v,h=0):
        e=abs(sin(u))
        low=-.301+.111*e**2+.047*math.exp(-u*u*10)
        high=.215+.023*e**2
        a=low+(high-low)*v
        b=sqrt(max(.01,1-((a+.012)/.555)**2))*(1+h)
        return V((.532*b*sin(u),a,.552*b*cos(u)+.004))
    def glass_band(mat,u0,u1,v0,v1,offset,steps=34,m=4):
        rows=[]
        for j in range(m+1):
            v=v0+(v1-v0)*j/m
            end=1-.080*(2*v-1)**2
            rows.append([lens(end*(u0+(u1-u0)*i/steps),v,offset) for i in range(steps+1)])
        p.grid(rows,mat,closed=False)
    glass_band(black,-1.47,1.47,-.034,1.04,-.005,m=14)
    glass_band(t.visor,-1.40,1.40,.008,.968,.022,m=18)
    glass_band(t.secondary,-1.32,1.32,.962,.998,.026,m=1)
    glass_band(foil,-1.32,1.32,.002,.024,.029,m=1)
    glass_band(t.dark,-1.32,1.32,-.041,-.015,.009,m=1)
    # Chin guard with inset vents and double gasket.
    p.loft(t.dark,[(-.467,.19,.245,0,.03),(-.444,.307,.33,0,.025),(-.397,.354,.387,0,.026),(-.363,.352,.392,0,.036)],.79,n=24)
    p.loft(base,[(-.4,.315,.305,0,.074),(-.374,.376,.366,0,.054),(-.316,.427,.417,0,.04),(-.26,.438,.437,0,.022),(-.212,.439,.406,0,.008)],.83,n=28)
    p.box(t.dark,(0,-.311,.479),(.198,.057,.032),rot(-.32),.43)
    p.box(t.light,(0,-.31,.495),(.118,.012,.008),rot(-.32))
    for s in (-1,1):
        for j in range(3):
            u=s*(.646+j*.085)
            p.box(t.dark,(.44*sin(u),-.30+.014*j,.428*cos(u)+.036),(.021,.070,.027),rot(0,u,s*-.46),.08)
        # Eye displays are set into the glass. Small changes of angle distinguish the riders.
        if t.white:
            u=s*.34
            p.bulb(t.eye,lens(u,.49,.038),(.035,.087,.015),.86,12,8,rot(0,u,-s*.095))
        elif t.cat:
            u=s*.37
            p.pipe(t.eye,[lens(u-s*.136,.42,.045),lens(u,.53,.045),lens(u+s*.136,.415,.045)], [.012,.024,.012],8)
        else:
            u=s*.338
            p.box(t.eye,lens(u,.472,.044),(.124,.041,.016),rot(0,u,s*.18),.78)
            p.box(t.eye,lens(u+s*.19,.441,.044),(.018,.04,.016),rot(0,u,s*.18),.34)
        for j in range(3):
            u=s*(.68+j*.079)
            p.box(t.light,lens(u,.295,.042),(.016,.043,.012),rot(0,u,-.27),.1)
        # Turbine headphones, nested rings and recessed bolts.
        for x,r,d,mat in [(.459,.231,.068,black),(.500,.197,.09,t.dark),(.545,.17,.036,t.secondary),(.568,.145,.029,base),(.587,.111,.016,t.dark),(.598,.083,.012,t.light)]:
            p.disc(mat,(s*x,-.015,-.014),(s,0,0),r,d,24)
        p.disc(t.dark,(s*.606,-.015,-.014),(s,0,0),.056,.009,20)
        p.box(t.eye,(s*.613,-.015,-.014),(.009,.077,.022),rot(-.66))
        for sign in (-1,1):
            p.disc(silver,(s*.569,.118*sign,-.10*sign),(s,0,0),.015,.012,8)
        # Profile stripes following the curved shell.
        for a,b,mat in [(.46,.555,t.secondary),(.612,.65,t.tertiary)]:
            rows=[]
            for j in range(19):
                v=.48+3.03*j/18
                rows.append([(.495*sp(sin(s*u),.88),.026+.468*sp(cos(s*u)*sin(v),.88),-.036+.485*sp(cos(s*u)*cos(v),.88)) for u in (a,b)])
            if s==-1: rows=[list(reversed(x)) for x in rows]
            p.grid(rows,mat,closed=False)
        if t.cat:
            # Swept feline sensor fins with luminous inserts.
            ear=[(-.166,-.05),(-.109,.192),(.032,.356),(.094,.309),(.146,.008)]
            pos=V((s*.30,.308,-.095))
            r=rot(-.34,.14*s,-s*.42)
            p.panel(t.dark,ear,.19,r,pos,bevel=.12)
            p.panel(t.secondary,[(x*.71,y*.69+.033) for x,y in ear],.023,r,pos+r@V((0,0,.1)),bevel=.16)
            p.panel(t.eye,[(x*.38,y*.48+.048) for x,y in ear],.01,r,pos+r@V((0,0,.115)),bevel=.12)
        elif t.ocean:
            p.box(black,(s*.445,.256,-.23),(.098,.31,.16),rot(-.64,0,s*.14))
            p.pipe(t.tertiary,[(s*.43,.302,-.20),(s*.445,.47,-.4),(s*.442,.55,-.496)],[.035,.03,.008])
        else:
            p.panel(base,[(-.18,-.045),(-.195,.049),(-.07,.116),(.25,.135),(.344,.094),(.108,-.023)],.091,rot(0,s*pi/2,-s*.28),(s*.438,.146,-.15),.17)
            p.panel(t.secondary,[(-.15,.016),(-.132,.052),(.26,.113),(.094,.041)],.012,rot(0,s*pi/2,-s*.28),(s*.484,.146,-.15))
    # Forehead racing crest and three tiny aerodynamic ribs.
    if t.ocean:
        for i in (-1,0,1):
            p.panel(t.tertiary if i==0 else t.dark,[(-.25,-.085),(-.15,.061),(.302,.281-.072*abs(i)),(.199,.012),(.20,-.085)],.059,rot(0,pi/2),(i*.12,.43-.014*abs(i),-.13),.14)
    elif t.white:
        r=rot(-.83)
        p.panel(t.secondary,[(-.111,.061),(0,-.041),(.111,.061),(.041,.061),(0,.023),(-.041,.061)],.014,r,(0,.342,.325))
        p.box(t.tertiary,(0,.397,.258),(.116,.018,.016),rot(-.95))
        for x in (-.097,0,.097):
            p.bulb(t.dark,(x,.458,-.14),(.023,.026,.097),.8,10,6,rot(.37))
    else:
        p.panel(t.tertiary,[(0,.091),(.073,.008),(0,-.063),(-.073,.008)],.018,rot(-.83),(0,.343,.337))
    p.box(t.dark,(0,0,-.511),(.32,.096,.043),bevel=.47)
    p.box(t.light,(0,0,-.536),(.221,.022,.013))
    return p

def torso(t):
    p=Part('Chest')
    p.loft(cloth,[(-.07,.2,.17),(.17,.18,.152),(.58,.278,.215),(.702,.269,.18),(.775,.168,.138)],.85)
    jacket=t.jacket
    # Bomber with gathered waist, front zipper, asymmetric zip pocket, knit collar.
    p.loft(black,[(.065,.204,.172),(.084,.234,.191),(.155,.233,.195),(.17,.209,.179)],.86,20)
    p.loft(t.shell2,[(.132,.244,.203),(.145,.245,.201),(.157,.237,.199)],.86,20)
    p.loft(jacket,[(.15,.236,.195),(.182,.272,.215),(.23,.275,.226),(.289,.26,.211,.008),
                   (.338,.251,.21),(.371,.242,.207,-.009),(.455,.256,.218),
                   (.564,.288,.233),(.647,.31,.215),(.699,.292,.195),(.752,.222,.153),(.761,.172,.137)],.85,20)
    p.loft(t.shell2,[(.603,.312,.219),(.644,.322,.232),(.693,.301,.214),(.727,.269,.184),(.762,.205,.168)],.85,20)
    p.loft(t.dark,[(.608,.317,.226),(.625,.318,.225)],.85,20)
    p.pipe(t.dark,[(0,.152,.203),(0,.224,.233),(.014,.341,.219),(.014,.451,.224),(0,.559,.241),(-.009,.631,.239),(0,.705,.216),(0,.75,.19)],.017)
    p.box(foil,(.003,.586,.26),(.029,.086,.02),rot(-.21,0,.15))
    p.box(t.dark,(.004,.564,.273),(.014,.02,.005),rot(-.21,0,.15))
    for s in (-1,1):
        p.box(t.dark,(s*.167,.312,.184),(.116,.153,.036),rot(.10,.51*s,-.10*s),.16)
        p.box(t.shell2,(s*.169,.354,.204),(.118,.054,.025),rot(.10,.51*s,-.10*s))
        p.box(t.light,(s*.163,.321,.209),(.053,.011,.014),rot(.10,.51*s,-.10*s))
    # Angular graphic brandmark, chest patch, reflective strips.
    p.disc(t.dark,(-.138,.535,.214),(-.37,.04,1),.072,.022,16)
    p.disc(t.tertiary,(-.139,.535,.229),(-.37,.04,1),.05,.013,16)
    p.box(t.dark,(-.139,.535,.245),(.085,.012,.014),rot(0,-.34,.36))
    for i in range(3):
        p.box(t.dark if t.white else t.tertiary,(.091+.039*i,.513,.229-.014*i),(.021,.087,.015),rot(0,.35,-.28))
    # A small high-tech dorsal pack.
    p.box(t.dark,(0,.439,-.231),(.376,.423,.172),bevel=.35)
    p.box(t.secondary,(0,.443,-.312),(.301,.316,.072),bevel=.39)
    p.box(steel,(0,.423,-.359),(.215,.237,.049),bevel=.34)
    for i in range(4): p.box(t.light,(0,.356+i*.043,-.388),(.142,.017,.026))
    for s in (-1,1):
        p.pipe(black,[(s*.22,.24,-.114),(s*.261,.412,-.074),(s*.286,.579,-.077),(s*.24,.703,-.116),(s*.19,.727,.018),(s*.215,.666,.161),(s*.226,.605,.155)],.032)
        p.box(silver,(s*.211,.645,.176),(.068,.073,.048),rot(0,s*.49))
    p.loft(black,[(.707,.178,.157),(.764,.197,.173),(.904,.133,.125)],.94,16)
    if t.cat:
        p.bulb(t.primary,(0,.688,-.211),(.341,.241,.205),.87,18,10,rot(-.2))
    p.loft(t.fabric,[(.659,.235,.234),(.681,.273,.263),(.716,.281,.274),(.752,.258,.261,.018),(.768,.263,.255),
                     (.802,.282,.242,-.021),(.86,.274,.221),(.878,.198,.18)],.96,24,rot(.05,0,.077))
    p.loft(t.fabric if t.white else t.tertiary,[(.657,.268,.24),(.696,.28,.266),(.733,.273,.257)],.95,22,rot(.022,0,-.1))
    p.bulb(t.fabric,(-.218,.782,-.072),(.13,.104,.125),.8,14,9)
    return p

def sash(t):
    p=Part('Scarf')
    tails = 1 if t.ocean else 2
    for k in range(tails):
        length= (1.51 if t.white else (1.64 if t.cat else 1.07)) * (1 if k==0 else .78)
        width=(.114 if t.white else (.066 if t.cat else .119)) * (1 if k==0 else .63)
        def point(u,v):
            y=(.195 if k==0 else -.085)*sin(u*pi*.93)+.174*sin(u*6.2+(.18 if not k else 1.) )*u + (.19 if k==0 else -.18)*u
            z=(.1 if k==0 else -.19)*u + .165*sin(u*4.34)*u
            reach = -length*u - (max(u-.90,0)*5*abs(v)*width)
            turn=.41*sin(6.7*u+.5)+.6*u
            w=width*(.55+.48*sin(pi*(.74*u+.11)))
            return V((reach, y+cos(turn)*v*w, z+sin(turn)*v*w+.03*(1-v*v)))
        for v1,v2,mat in [(-1,-.82,t.tertiary if not k else t.fabric),(-.82,.76,t.fabric),(.76,1,t.fabric)]:
            p.grid([[point(i/22,v1),point(i/22,(v1+v2)/2),point(i/22,v2)] for i in range(23)],mat,closed=False)
        for u in (.76,.823):
            p.grid([[point(x,v)+V((0,0,.005)) for v in (-.97,0,.97)] for x in (u,u+.035)],ivory if t.white else t.eye,closed=False)
    return p

def arms(t, s):
    side='L' if s>0 else 'R'
    p=Part('Sleeve'+side)
    main=t.jacket if s<0 or t.white else t.shell2
    p.loft(main,[(-.459,.099,.108),(-.431,.133,.128),(-.408,.126,.14),(-.359,.142,.138,.008),(-.33,.12,.128),(-.215,.146,.155),(-.129,.157,.157),(-.045,.159,.163),(.025,.149,.153),(.094,.119,.122),(.133,.073,.07),(.14,.02,.024)],.96)
    p.loft(t.shell2 if s<0 or t.white else t.tertiary,[(-.302,.144,.143),(-.283,.151,.149),(-.208,.156,.159),(-.187,.14,.15)],.94)
    p.loft(t.dark,[(-.243,.156,.155),(-.225,.158,.164)],.94)
    p.bulb(t.primary,(.089*s,-.045,.042),(.102,.147,.165),.76,14,9,rot(-.2,0,s*.14))
    p.disc(t.dark,(.155*s,-.063,.16),(.54*s,.08,1),.062,.023)
    p.disc(t.tertiary,(.165*s,-.063,.176),(.54*s,.08,1),.037,.018)
    p.bulb(black,(0,-.445,0),(.116,.116,.112),.92,12,8)
    q=Part('Cuff'+side)
    q.loft(t.dark,[(-.365,.086,.09),(-.318,.107,.099),(-.216,.123,.119),(-.111,.137,.14),(-.049,.135,.121),(-.021,.096,.11)],.97)
    q.loft(t.primary if s<0 else t.secondary,[(-.299,.112,.103),(-.27,.12,.116),(-.177,.131,.13),(-.135,.145,.143),(-.087,.139,.147),(-.06,.124,.113)],.82)
    q.box(t.dark,(0,-.191,.125),(.127,.219,.047),rot(.14),.32)
    q.box(t.light,(0,-.155,.155),(.053,.073,.011),rot(.14),.22)
    for i in range(2):
        q.box(silver,(0,-.217-i*.024,.147-i*.004),(.072,.011,.013),rot(.14))
    q.loft(t.tertiary,[(-.341,.104,.105),(-.321,.11,.11)],.91)
    # Padded glove. Four independent, slightly curled fingers and an opposed thumb.
    h=Part('Glove'+side)
    h.bulb(black,(0,-.087,0),(.095,.116,.069),.72,12,8)
    h.box(t.dark,(0,-.097,.054),(.147,.104,.044),bevel=.36)
    h.box(t.tertiary,(0,-.114,.078),(.092,.018,.012))
    for j in range(4):
        x=s*(j-1.42)*.045
        tip=[.104,.126,.116,.083][j]
        h.pipe(black,[(x,-.143,0),(x*1.14,-.143-tip*.52,-.003),(x*1.22,-.143-tip*.91,-.028),(x*1.24,-.143-tip,-.045)],[.026,.024,.021,.014],8)
        h.bulb(steel,(x,-.165,.024),(.02,.028,.012),.8,8,5)
    h.pipe(black,[(-s*.049,-.056,-.014),(-s*.109,-.081,-.022),(-s*.145,-.143,-.06),(-s*.145,-.16,-.075)],[.047,.042,.034,.022],9)
    return p,q,h

def pants(t):
    p=Part('Pelvis')
    p.bulb(cloth,(0,-.01,0),(.264,.173,.198),.83,16,10)
    p.loft(black,[(.017,.252,.189),(.037,.271,.196),(.113,.258,.192),(.122,.218,.173)],.85)
    p.box(steel,(0,.073,.196),(.162,.091,.041))
    p.box(t.tertiary,(0,.073,.222),(.084,.037,.013))
    for s in (-1,1):
        p.box(t.dark,(s*.221,.043,.13),(.109,.119,.088),rot(0,s*.65))
        p.box(silver,(s*.242,.054,.162),(.06,.046,.039),rot(0,s*.65))
    return p

def legs(t,s):
    side='L' if s>0 else 'R'
    p=Part('Thigh'+side)
    p.loft(cloth,[(-.592,.109,.133),(-.557,.129,.15),(-.495,.151,.162),(-.454,.139,.151),(-.407,.154,.172,.009),(-.306,.157,.171),(-.244,.163,.185),(-.145,.176,.19),(-.058,.164,.174),(.047,.128,.145),(.072,.086,.098)],.90)
    p.loft(seams,[(-.483,.153,.168),(-.46,.159,.17),(-.441,.14,.163)],.97)
    p.loft(black,[(-.372,.162,.178),(-.366,.169,.182),(-.297,.166,.18),(-.294,.158,.178)],.95)
    p.box(t.dark,(s*.118,-.264,.138),(.155,.225,.083),rot(-.04,s*.6),.25)
    p.box(t.secondary,(s*.133,-.228,.17),(.162,.084,.025),rot(-.04,s*.6),.29)
    p.box(silver,(s*.143,-.255,.188),(.049,.074,.024),rot(-.04,s*.6))
    p.bulb(black,(0,-.596,0),(.137,.151,.14),.89,14,8)
    q=Part('Shin'+side)
    q.loft(seams,[(-.563,.103,.119),(-.366,.105,.133),(-.292,.131,.149,0,-.02),(-.179,.139,.153,0,-.023),(-.009,.115,.129)],.88)
    q.loft(t.primary if s<0 or t.white else t.secondary,[(-.417,.12,.13),(-.37,.136,.154),(-.252,.145,.169,0,-.009),(-.205,.145,.166,0,-.011),(-.17,.126,.146)],.82)
    q.bulb(t.dark,(0,-.039,.094),(.152,.174,.098),.69,16,10,rot(.29))
    q.bulb(t.primary,(0,-.029,.146),(.128,.134,.078),.68,14,10,rot(.29))
    q.box(t.secondary,(0,-.031,.221),(.129,.041,.018),rot(.29),.3)
    q.box(t.dark,(0,-.292,.163),(.128,.17,.028),rot(0),.24)
    q.box(t.light,(0,-.292,.182),(.022,.115,.012))
    q.loft(t.tertiary,[(-.399,.13,.147),(-.374,.14,.157)],.78)
    h=Part('Boot'+side)
    h.loft(black,[(-.226,.119,.235,0,.067),(-.215,.143,.266,0,.067),(-.18,.148,.272,0,.07),(-.161,.144,.269,0,.071)],.62,20)
    h.loft(ivory,[(-.173,.148,.273,0,.064),(-.128,.151,.274,0,.067),(-.104,.145,.257,0,.063)],.63,20)
    h.loft(t.primary,[(-.129,.15,.272,0,.069),(-.07,.152,.269,0,.068),(-.036,.143,.251,0,.051),(.009,.139,.185,0,.017),(.105,.142,.163),(.141,.143,.155)],.64,20)
    h.loft(t.dark,[(.092,.147,.166),(.125,.157,.175),(.179,.159,.173),(.191,.126,.141)],.72)
    h.bulb(t.secondary,(0,-.037,.234),(.136,.076,.113),.76,14,7)
    for j in range(3):
        h.box(t.dark,(0,.071-j*.043,.159+j*.025),(.23,.035,.038),rot(-.34),.28)
    h.box(t.tertiary,(0,.026,.186),(.086,.045,.045),rot(-.34))
    for sign in (-1,1):
        h.disc(t.dark,(sign*.143,.007,-.009),(sign,0,0),.081,.025,12)
        h.disc(t.light,(sign*.16,.007,-.009),(sign,0,0),.046,.012,12)
        h.box(t.secondary,(sign*.143,-.111,.09),(.019,.032,.221),rot(.07))
    return p,q,h

def board(t):
    p=Part('Deck')
    # Longitudinal stations: tail to nose, width and rocker. Sol runs a snub twin tip,
    # Nyx a narrow swallow, Kai a broad swept hydrofoil.
    if t.cat:
        hull=[(-1.76,.10,.107),(-1.435,.243,.059),(-1.18,.285,.025),(-.78,.292,0),(-.15,.216,0),(.66,.27,0),(1.22,.274,.05),(1.54,.21,.122),(1.8,.127,.234),(2.02,.024,.313)]
    elif t.ocean:
        hull=[(-1.83,.188,.09),(-1.69,.294,.063),(-1.22,.356,.025),(-.83,.331,0),(0,.255,0),(.8,.309,0),(1.25,.331,.056),(1.55,.297,.142),(1.81,.16,.234),(1.91,.039,.249)]
    else:
        hull=[(-1.84,.089,.147),(-1.73,.201,.109),(-1.526,.265,.072),(-1.21,.296,.028),(-.76,.302,0),(0,.246,0),(.754,.274,0),(1.27,.303,.056),(1.58,.266,.125),(1.84,.176,.247),(1.98,.061,.302),(1.99,.008,.303)]
    def deck_layer(mat,top,bottom,w,lip):
        rows=[]
        for x,d,y in hull:
            z=d*w
            rows.append([(x,y+top,z*(1-lip)),(x,y+top-(top-bottom)*.24,z),(x,y+bottom+(top-bottom)*.2,z),(x,y+bottom,z*(1-lip)),(x,y+bottom,-z*(1-lip)),(x,y+bottom+(top-bottom)*.2,-z),(x,y+top-(top-bottom)*.24,-z),(x,y+top,-z*(1-lip))])
        p.grid(rows,mat,cap=True,smooth=False)
    deck_layer(t.primary,.025,-.054,1,.05)
    deck_layer(t.light,-.051,-.082,.989,.015)
    deck_layer(t.dark,-.081,-.156,.95,.12)
    deck_layer(t.secondary,-.15,-.178,.76,.14)
    deck_layer(t.light,-.177,-.191,.615,.13)
    for s in (-1,1):
        p.box(black,(s*.607,.043,0),(.51,.058,.481),rot(0,-s*.18),.32)
        p.box(steel,(s*.607,.066,0),(.388,.024,.453),rot(0,-s*.18),.28)
        for i in range(4): p.box(t.tertiary if i==0 else rubber,(s*(1.008+.06*i),.063,-.018),(.033,.015,.442),rot(0,.35*s,.096*s))
        for x in (-.845,.817):
            p.disc(silver,(x,.068,.18*s),(0,1,0),.024,.012,8)
        # Trims and piercings on the rail.
        rail=[(-1.357,-.011),(-1.295,.037),(-1.047,.062),(-.79,.047),(-.436,-.015),(.666,.009),(1.485,.114),(1.608,.133),(1.326,-.007),(.831,-.094),(-.842,-.165),(-1.301,-.14)]
        p.panel(t.dark,rail,.044,off=(0,0,s*.276),bevel=.06)
        p.panel(t.secondary,[(-1.37,.014),(-1.067,.095),(-.75,.039),(-.158,-.071),(-1.166,-.089),(-1.397,-.053)],.029,off=(0,0,s*.312),bevel=.06)
        p.panel(t.primary,[(.461,-.041),(1.417,.12),(1.786,.198),(1.479,.065),(.983,-.059),(.55,-.098)],.031,off=(0,0,s*.309))
        p.panel(t.light,[(-.63,-.086),(.794,-.047),(1.314,.031),(.908,-.065),(-.52,-.126)],.013,off=(0,0,s*.343))
        for i in range(4):
            p.box(t.dark,(-1.213+i*.081,-.005,.34*s),(.041,.078,.018),rot(0,0,-.55))
        p.box(led,(1.365,.044,s*.34),(.187,.021,.015),rot(0,0,.32))
        # Jet pods and winglets.
        p.bulb(t.dark,(-1.21,-.105,s*.182),(.441,.137,.144),.73,14,9,rot(0,0,-.072))
        p.disc(steel,(-1.534,-.097,s*.182),(-1,.11,0),.132,.216,16)
        p.disc(t.light,(-1.646,-.084,s*.182),(-1,.11,0),.119,.043,16)
        p.disc(led,(-1.672,-.083,s*.182),(-1,.11,0),.064,.01,16)
        shape=[(-1.914,.319),(-1.844,.371),(-1.72,.321),(-1.087,.035),(-1.331,-.041),(-1.695,.096)] if t.cat else [(-1.812,.184),(-1.7,.221),(-1.501,.158),(-1.081,.046),(-1.381,-.045),(-1.682,.023)]
        p.panel(t.primary,shape,.069,rot(.502*s),off=(0,0,.233*s),bevel=.16)
        p.panel(t.light,[(-1.701,.149),(-1.354,.063),(-1.52,.053)],.015,rot(.50*s),off=(0,0,.272*s))
        if t.ocean:
            p.panel(t.tertiary,[(-1.911,.292),(-1.78,.241),(-1.479,.068),(-1.676,.095)],.038,rot(.75*s),off=(0,0,.25*s))
    p.box(t.tertiary,(.042,.035,0),(.221,.022,.28),rot(0,.368),.42)
    p.box(black,(.042,.05,0),(.119,.017,.127),rot(0,.368),.42)
    p.box(t.light,(.008,-.199,0),(1.34,.016,.093))
    p.panel(t.secondary,[(1.241,-.23),(1.67,-.142),(1.894,0),(1.67,.142),(1.241,.23),(1.562,0)],.017,rot(pi/2,0,.288),(.04,-.277,0))
    return p
rubber=black

def point_down(v, forward):
    up=-V(v).normalized()
    right=up.cross(V(forward)).normalized()
    front=right.cross(up).normalized()
    return M((right,up,front)).transposed()

def build(t,i):
    global col
    col=bpy.data.collections.new(t.name+' • '+t.glyph)
    sc.collection.children.link(col)
    root=bpy.data.objects.new(t.name,None)
    root.empty_display_size=.28
    col.objects.link(root)
    root.location.x=(i-1)*4.5
    root['rider']=t.name
    root['board']=t.glyph
    root['rig']='Rigid hierarchy • Y-up glTF • lengths in metres'
    board(t).make(root)
    hip=V((-.23,.986,0))
    pants(t).make(root,hip,rot(0,.25))
    lean=rot(.2,.15,-.55)
    chest=torso(t).make(root,hip,lean)
    helmet(t).make(chest,(.08,1.228,.038),lean.transposed()@rot(.051,.84,-.16))
    sash(t).make(root,hip+lean@V((-.241,.769,-.086)),rot(0,.05,.024))
    for s in (-1,1):
        a,b,h=arms(t,s)
        ua=point_down((s*.371,-.235,.081*s),Z)
        fa=point_down((s*.308,-.18,.122),Z)
        shoulder=a.make(chest,(s*.29,.61,.006),lean.transposed()@ua)
        elbow=b.make(shoulder,(0,-.445,0),ua.transposed()@fa)
        h.make(elbow,(0,-.377,0),rot(-.22,.28*s,.09*s))
        a,b,h=legs(t,s)
        foot=V((s*.587,.295,-s*.034))
        th=hip+rot(0,.25)@V((s*.155,-.028,0))
        g=(foot-th)
        d=g.length
        u=g.normalized()
        pole=V((s*.72+.34,0,.86)).normalized()
        out=(pole-u*u.dot(pole)).normalized()
        along=(d*d+.596**2-.564**2)/(2*d)
        knee=th+u*along+out*sqrt(max(.001,.596**2-along**2))
        thighR=point_down(knee-th,pole)
        shinR=point_down(foot-knee,pole)
        thigh=a.make(root,th,thighR)
        b.make(thigh,(0,-.596,0),thighR.transposed()@shinR)
        h.make(root,foot,rot(0,.29+s*.433))
    return root

def bake_shader(mesh):
    # Combine material slots into one draw call per moving part. The original source
    # retains its separately editable materials. UV.x selects the game's paint shader.
    colors=[]
    texcoords=[]
    for f in mesh.polygons:
        material=mesh.materials[f.material_index]
        prop=((material['finish']+.5)/8,.5)
        rgba=tuple(material.diffuse_color)
        texcoords.extend(prop*f.loop_total)
        colors.extend(rgba*f.loop_total)
    uv=mesh.uv_layers.new(name='SundriftSurface')
    uv.data.foreach_set("uv",texcoords)
    vc=mesh.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='CORNER')
    vc.data.foreach_set("color",colors)
    mesh.polygons.foreach_set('material_index',[0]*len(mesh.polygons))
    mesh.materials.clear()
    mesh.update()

def export(rider):
    bpy.ops.object.select_all(action='DESELECT')
    parts=[rider] + list(rider.children_recursive)
    for obj in parts:
        obj.select_set(True)
        if obj.type=='MESH': bake_shader(obj.data)
    rider.location.x=0
    sc.view_layers[0].objects.active=rider
    dest=BASE/'assets'/(rider.name.lower()+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',use_selection=True,
        export_animations=False,export_yup=True,export_extras=False,export_materials='NONE',
        export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_texcoords=True,
        export_normals=True,export_apply=True,export_copyright='Sundrift • original board and rider')

def stage():
    def place(ob,loc,target):
        sc.collection.objects.link(ob)
        ob.location=to_b(loc)
        ob.rotation_euler=(to_b(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    data=bpy.data.cameras.new('Lineup')
    data.type='ORTHO'
    data.ortho_scale=13.8
    camera=bpy.data.objects.new('Lineup',data)
    place(camera,(1,4.35,22),(0,1.17,0))
    sc.camera=camera
    for name,power,size,clr,loc in [
        ('Sunrise',1500,7,(1,.70,.46),(4,6,6)),('Sky',1150,5,(.37,.55,1),(-5,5,4)),
        ('Water',620,5,(.07,.75,1),(0,-3,3)),('Rim',1750,5,(1,.22,.07),(2,5,-4))]:
        light=bpy.data.lights.new(name,'AREA')
        light.energy=power
        light.shape='DISK'
        light.size=size
        light.color=clr
        place(bpy.data.objects.new(name,light),loc,(0,1,0))
    sc.render.engine='CYCLES'
    sc.cycles.samples=14
    sc.cycles.use_denoising=False
    bpy.context.preferences.filepaths.save_version=0
    sc.render.resolution_x=1800
    sc.render.resolution_y=480
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    sc.render.filepath=str(BASE.parent/'scratch/checks/lineup.png')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.region_3d.view_distance=9.8
                space.region_3d.view_location=(0,0,1.1)
                space.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
                space.shading.color_type='MATERIAL'
                space.overlay.show_overlays=False

roots=[]
for i,preset in enumerate(teams):
    team=Style(preset)
    roots.append(build(team,i))
stage()
bpy.context.view_layer.update()
if '--web-only' not in ARGS:
    bpy.ops.wm.save_as_mainfile(filepath=str(BASE/'blender'/'Sundrift.blend'),compress=True)
if '--preview' in ARGS:
    bpy.ops.render.render(write_still=True)
for rider in roots: export(rider)
