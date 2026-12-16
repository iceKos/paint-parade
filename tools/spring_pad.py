"""Blender 5.3: blender -b -t 8 -P tools/spring_pad.py [-- movie]"""
import bpy as b
from math import sin, cos, pi, radians as rad
from mathutils import Vector
from pathlib import Path
import sys

b.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).resolve().parents[1]/'art'
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=24
s.cycles.use_denoising=True
s.cycles.max_bounces=4
s.render.resolution_x=s.render.resolution_y=1000
s.render.resolution_percentage=100
s.view_settings.view_transform='Khronos PBR Neutral'
s.render.fps=30
s.frame_start=1
s.frame_end=36
s.world=b.data.worlds.new('Soft daylight')
s.world.color=(.62,.71,1)
def mat(name,hex,rough=.29,metal=.0):
    m=b.data.materials.new(name)
    c=tuple(((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(hex))+(1,)
    m.diffuse_color=c
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    for key,v in [('Base Color',c),('Roughness',rough),('Metallic',metal)]:
        shader.inputs[key].default_value=v
    return m
purple=mat('Grape enamel','8E43E9')
dark=mat('Berry piping','5423A4')
pink=mat('Strawberry lid','FF4794')
rose=mat('Raspberry lip','D81C6B')
gold=mat('Marigold satin','FFB309',.24,.18)
honey=mat('Tangerine','F57809')
yellow=mat('Buttercream','FFDF48',.25,.12)
milk=mat('Sugar','FFFDEA')
indigo=mat('Ink','361269')
mint=mat('Turquoise','53F1EC')
def group(name,parent=None,z=0):
    o=b.data.objects.new(name,None)
    s.collection.objects.link(o)
    o.empty_display_size=.1;o.parent=parent;o.location.z=z
    return o

def finish(o,name,p,m,loc,r=0,seg=3):
    o.name=name;o.parent=p;o.location=loc
    o.data.materials.append(m)
    for face in o.data.polygons:face.use_smooth=True
    if r:
        bevel=o.modifiers.new('Rounded edges','BEVEL')
        bevel.width=r;bevel.segments=seg;bevel.harden_normals=True
        o.modifiers.new('Soft normals','WEIGHTED_NORMAL')
    return o
def box(n,p,m,loc,size,r,seg=3):
    b.ops.mesh.primitive_cube_add(size=1)
    o=b.context.object;o.dimensions=size
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,n,p,m,loc,r,seg)
def bead(n,p,m,loc,scale):
    b.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1)
    o=finish(b.context.object,n,p,m,loc)
    o.scale=scale
    return o
def disc(n,p,m,y,z,r,d):
    b.ops.mesh.primitive_cylinder_add(vertices=36,radius=r,depth=d,rotation=(pi/2,0,0))
    return finish(b.context.object,n,p,m,(0,y,z),.026,2)
def sculpt(n,p,m,verts,faces,r=.01):
    mesh=b.data.meshes.new(n)
    mesh.from_pydata(verts,[],faces);mesh.update()
    o=b.data.objects.new(n,mesh);s.collection.objects.link(o)
    return finish(o,n,p,m,(0,0,0),r,2)
base=group('SpringPad')
deck=group('Deck',base)
coil=group('Helix',base,.122)
leaf=mat('Jade','15D675',.27)
teal=mat('Peacock','008570',.3)
deep=mat('Aubergine','372557',.33)
silver=mat('Pearl','E1FFFA')
def puck(n,p,m,x,y,z,r,h,segments=24):
    b.ops.mesh.primitive_cylinder_add(vertices=segments,radius=r,depth=h)
    return finish(b.context.object,n,p,m,(x,y,z),min(.016,h*.3),2)

box('Rubber boot',base,deep,(0,0,.052),(1.58,1.58,.104),.05)
box('Amber bumper',base,gold,(0,0,.096),(1.615,1.615,.123),.06)
box('Well',base,deep,(0,0,.145),(1.39,1.39,.064),.031)
puck('Coil seat',base,honey,0,0,.17,.55,.058,32)
puck('Seat inset',base,deep,0,0,.19,.46,.035,32)
# Three open turns of circular wire. The helix is anchored to the lower seat.
wire=b.data.curves.new('Spring steel','CURVE')
wire.dimensions='3D';wire.bevel_depth=.055;wire.bevel_resolution=2
wire.use_fill_caps=True
path=wire.splines.new('POLY')
path.points.add(96)
for i,pt in enumerate(path.points):
    t=i/96;a=6*pi*t+pi/2
    pt.co=(.423*cos(a),.423*sin(a),.72*t,1)
o=b.data.objects.new('Gold coil',wire);s.collection.objects.link(o);o.parent=coil;wire.materials.append(gold)
box('Underside',deck,deep,(0,0,.014),(1.338,1.338,.078),.039)
box('Landing rim',deck,yellow,(0,0,.076),(1.493,1.493,.148),.072,4)
box('Teal piping',deck,teal,(0,0,.132),(1.376,1.376,.099),.049)
box('Trampoline',deck,leaf,(0,0,.164),(1.318,1.318,.085),.042,4)
for x in [-.545,.545]:
    for y in [-.545,.545]:
        puck('Socket',deck,teal,x,y,.207,.077,.019,16)
        puck('Chrome bolt',deck,silver,x,y,.223,.052,.029,12)
        puck('Foot',base,deep,x*1.24,y*1.24,.166,.061,.028,12)
for y in [-.185,.19]:
    pts=[(-.417,-.075),(0,.19),(.417,-.075),(.417,-.244),(0,.007),(-.417,-.244)]
    for m,z in [(teal,.205),(milk,.222)]:
        v=[(x,y+dy,z+h) for h in [0,.034] for x,dy in pts]
        faces=[list(range(6)),list(reversed(range(6,12)))]
        for i in range(6):
            j=(i+1)%6;faces.append((j,i,i+6,j+6))
        sculpt('Up',deck,m,v,faces,.012)
for side in [-1,1]:
    for u in [-.32,0,.32]:
        box('Light',deck,milk,(u,side*.74,.076),(.163,.022,.048),.011)
# Contact on frame 1, full pressure on 7, launch at 10.
for tick,z in [(0,.395),(2,.32),(5,.173),(6,.169),(7,.29),(8,.585),(9,.842),
               (10,.805),(13,.308),(16,.482),(19,.367),(22,.411),(25,.395),(36,.395)]:
    deck.location.z=z
    coil.scale.z=(z-.122)/.72
    deck.keyframe_insert(data_path='location',frame=tick+1)
    coil.keyframe_insert(data_path='scale',frame=tick+1)
deck.animation_data.action.name='Launch • Platform'
coil.animation_data.action.name='Launch • Coil'
for frame,label in [(1,'Contact'),(7,'Compressed'),(10,'Launch'),(26,'Ready')]:
    s.timeline_markers.new(label,frame=frame)
s.frame_set(1)
b.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.004))
floor=b.context.object;floor.name='Studio'
floor.data.materials.append(mat('Ice blue','B1E5FF',.9))
def aim(o,loc,target=(0,0,0.47)):
    o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add()
s.camera=b.context.object
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=2.82
aim(s.camera,(3.1,-7.65,5.55))
for loc,power,size,tint in [((-3,-4,6),470,3.8,(1,.88,.78)),((4,-2,4),280,3,(.76,.91,1)),((1,3,5),600,3,(1,.82,.94))]:
    b.ops.object.light_add(type='AREA')
    light=b.context.object
    light.data.energy=power;light.data.size=size;light.data.color=tint;aim(light,loc)
for a in b.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_perspective='CAMERA'
        a.spaces.active.overlay.show_overlays=False
        a.spaces.active.shading.color_type='MATERIAL'
b.context.preferences.filepaths.save_version=0
s.frame_set(10)
s.render.filepath='//SpringPad.png'
b.ops.wm.save_as_mainfile(filepath=str(out/'SpringPad.blend'),compress=True)
s.render.filepath=str(out/'SpringPad.png')
b.ops.render.render(write_still=True)

if 'movie' in sys.argv:
    s.render.resolution_percentage=54
    s.cycles.samples=5
    s.render.filepath='/private/tmp/pp-spring/shot'
    b.ops.render.render(animation=True)

# Bake the editable meshes into three vertex-colored draw calls in the export only.
s.frame_end=37
s.frame_set(1)
enamel=mat('Candy enamel','FFFFFF',.31)
for parent in [base,deck,coil]:
    b.ops.object.select_all(action='DESELECT')
    parts=[o for o in parent.children if o.type in {'MESH','CURVE'}]
    for o in parts:o.select_set(True)
    b.context.view_layer.objects.active=parts[0]
    b.ops.object.convert(target='MESH')
    for o in b.context.selected_objects:
        mesh=o.data
        c=tuple(mesh.materials[0].diffuse_color)
        colors=mesh.color_attributes.new(name='Candy',type='BYTE_COLOR',domain='POINT')
        for v in colors.data:v.color=c
        mesh.materials.clear()
        mesh.materials.append(enamel)
    if len(parts)>1:b.ops.object.join()
    o=b.context.object
    o.name=parent.name+' enamel'
    print(o.name,len(o.data.loop_triangles),o.data.color_attributes.active_color.name)
b.ops.object.select_all(action='DESELECT')
for obj in [base,*base.children_recursive]:obj.select_set(True)
b.context.view_layer.objects.active=base
b.ops.export_scene.gltf(filepath=str(out/'models'/'SpringPad.glb'),use_selection=True,
    export_format='GLB',export_vertex_color='ACTIVE',export_animation_mode='SCENE',
    export_anim_scene_split_object=False,export_frame_range=True,export_force_sampling=True,export_anim_slide_to_zero=True)
