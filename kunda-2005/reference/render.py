import bpy,sys,os,math,numpy as np
from mathutils import Vector
from math import radians
args=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.abspath(args[0]),import_pack_images=False)
if 'oct' in args[3:]:
 bpy.ops.import_scene.gltf(filepath=os.path.abspath('work/context.glb'),import_pack_images=False)
sc.render.engine='CYCLES';sc.cycles.samples=int(args[2]);sc.cycles.use_denoising=False
sc.cycles.max_bounces=4;sc.cycles.diffuse_bounces=2;sc.cycles.glossy_bounces=2;sc.cycles.transparent_max_bounces=6
sc.render.resolution_x=int(args[1]);sc.render.resolution_y=int(args[1])*9//16;sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.27
sc.world=bpy.data.worlds.new('June')
sc.world.use_nodes=True;nt=sc.world.node_tree;nd=nt.nodes;links=nt.links
nd.clear()
def node(t):return nd.new(t)
out=node('ShaderNodeOutputWorld')
b=node('ShaderNodeBackground');b.inputs[0].default_value=(.63,.786,1.,1);b.inputs[1].default_value=.77
lp=node('ShaderNodeLightPath')
t=node('ShaderNodeTexCoord');sep=node('ShaderNodeSeparateXYZ');links.new(t.outputs['Normal'],sep.inputs[0])
mapn=node('ShaderNodeMapRange');mapn.inputs[1].default_value=-.9;mapn.inputs[2].default_value=.18;links.new(sep.outputs[2],mapn.inputs[0])
col=node('ShaderNodeValToRGB');links.new(mapn.outputs[0],col.inputs[0])
col.color_ramp.elements[0].color=(.055,.231,.496,1);col.color_ramp.elements[1].color=(.792,.865,.902,1);col.color_ramp.elements.new(.69).color=(.326,.571,.852,1)
bg=node('ShaderNodeBackground');links.new(col.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.21
mix=node('ShaderNodeMixShader');links.new(lp.outputs[0],mix.inputs[0]);links.new(b.outputs[0],mix.inputs[1]);links.new(bg.outputs[0],mix.inputs[2]);links.new(mix.outputs[0],out.inputs[0])
sun=bpy.data.lights.new('Sun','SUN');sun.energy=3.0;sun.angle=.072;sun.color=(1,.914,.793)
obj=bpy.data.objects.new('Sun',sun);sc.collection.objects.link(obj)
camdata=bpy.data.cameras.new('View');cam=bpy.data.objects.new('View',camdata);sc.collection.objects.link(cam);sc.camera=cam
views={
 'alt1':((27.54,1.32,-30.64),(21.72,1.12,-27.55),31.4),
 'alt2':((16.88,1.58,-32.55),(21.72,1.12,-27.55),34.5),
 'alt3':((27.58,1.32,-29.64),(21.72,1.12,-27.55),30.25),
 'swing':((27.50,1.52,-30.42),(21.72,1.03,-27.42),30.5),
 'swingHero':((27.54,1.32,-30.64),(21.72,1.12,-27.55),31.4),
 'swingLow':((26.86,1.51,-25.03),(21.72,1.11,-27.43),29.5),
 'swingWide':((41.55,9.3,-43.64),(15.96,4.1,-13.6),32),
 'oct':((39.081,2.006,-10.53),(22.039,-1.698,-18.07),28.4186),
 'test':((-56,12,56),(-6,8,0),35),
 'angle':((55.09,2.19,35.46),(21.89,8.60,8.65),44.95),
 'close':((43.63389,2.12515,28.26048),(32.2112,6.61227,12.46847),57.17),
 'western':((-47.28172,2.54735,25.47113),(-24.93231,9.71524,5.21958),27.13625),
 'match':((55.09,2.19,35.46),(21.89,8.60,8.65),46.1),
 'frame':((36.44,2.18,20.96),(30.29,2.615,12.76),30),
 'westframe':((-30.97,2.2,22.20),(-24.68,2.56,14.74),31),
 'facade':((47,4.28,26),(21,6.1,4.2),27),
 'court':((51,11.38,52),(7.81,7.38,.2),31.5),
 'site':((-66,68,99),(-3,1.3,-4),33),
 'yard':((-35,3.8,20),(-23,4.7,6),27),
 'entrance':((30.74,2.32,14.24),(27.36,2.451,7.08),29),
 'street':((52,17,-58),(8.2,6.6,0),32),
 'back':((-31.85,2.05,-16.3),(-27.2,2.13,-6.95),32),
 'low':((-51,3.8,32),(-19,7.9,3),25)
}
# Foreground beyond the edge of the survey, only used for the photo comparison.
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-29,-2.36))
apron=bpy.context.object;apron.dimensions=(116,12.04,6.17)
m=bpy.data.materials.new('Off-site paving');m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.235,.218,.204,1)
apron.data.materials.append(m)
for view in args[3:]:
 apron.hide_render=view not in ('match','close','western')
 for part in bpy.data.objects:
  if part.name.startswith('Context'):part.hide_render=view!='oct'
  if part.name.startswith('Cars_rear'):part.hide_render=view=='oct'
 if view not in views:continue
 a,t,l=views[view];cam.location=(a[0],-a[2],a[1]);V=Vector([t[0],-t[2],t[1]])-cam.location
 sc.render.resolution_y=int(args[1])*3//2 if view=='close' else int(args[1])*2//3 if view in ('match','western','oct','swingHero') else int(args[1])*9//16
 cam.rotation_euler=V.to_track_quat('-Z','Y').to_euler();camdata.lens=l
 if view=='oct':cam.rotation_euler.rotate_axis('Z',-.0104157)
 if view=='close':cam.rotation_euler.rotate_axis('Z',.026413)
 if view=='western':cam.rotation_euler.rotate_axis('Z',-.06568)
 if view=='match':cam.rotation_euler.rotate_axis('Z',.0143)
 obj.rotation_euler=Vector((-.38,.82,-1.14) if view in ('angle','close','match','frame','court','facade') else (.62,.73,-1.03) if view not in ('street','back','swing','swingLow','swingHero','swingWide','oct','alt1','alt2','alt3') else (-.96,-.41,-.69)).to_track_quat('-Z','Y').to_euler()
 sc.render.filepath=os.path.abspath('work/'+view+'.png')
 bpy.ops.render.render(write_still=True)
