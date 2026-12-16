"""Blender 5.3: blender -b -t 8 -P tools/candy_pad.py [-- movie]"""
import bpy as b
from math import sin, cos, pi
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
s.render.resolution_x=1100
s.render.resolution_y=770
s.render.resolution_percentage=100
s.view_settings.view_transform='Khronos PBR Neutral'
s.render.fps=30
s.frame_start=1
s.frame_end=60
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
def sculpt(n,p,m,verts,faces,r=.01):
    mesh=b.data.meshes.new(n)
    mesh.from_pydata(verts,[],faces);mesh.update()
    o=b.data.objects.new(n,mesh);s.collection.objects.link(o)
    return finish(o,n,p,m,(0,0,0),r,2)
base=group('CandyPad')
deck=group('Sherbet',base,.10)
box('Blueberry sole',base,indigo,(0,0,.035),(2.16,1.19,.09),.044)
box('Honey rim',base,gold,(0,0,.074),(2.13,1.175,.085),.042)
box('Jelly',deck,rose,(0,0,.018),(2.04,1.09,.125),.061)
box('Glaze',deck,pink,(0,0,.069),(2.01,1.06,.052),.025)
berry=mat('Cherry lacquer','BC125A')
box('Cherry lane',deck,berry,(0,0,.095),(1.69,.78,.026),.012)
for sign in [-1,1]:
    for j in range(13):
        o=box('Candy twist',deck,milk if j%2==0 else pink,((j-6)*.144,sign*.466,.093),(.144,.105,.065),.019,2)
        for v in o.data.vertices:v.co.x+=v.co.y*.54
    for j in range(3):
        bead('Jelly bean',deck,[yellow,mint,milk][j],(.93*sign,(j-1)*.244,.096),(.061,.083,.043))

def prism(name,parent,m,points,h,bevel):
    n=len(points)
    verts=[(x,y,z) for z in (0,h) for x,y in points]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces+=[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)]
    return sculpt(name,parent,m,verts,faces,bevel)

arrows=[]
shape=[(-.244,-.31),(-.016,-.31),(.246,0),(-.016,.31),(-.244,.31),(.008,0)]
for i in range(3):
    arrow=group('Chevron'+str(i),deck,.11)
    arrows.append(arrow)
    arrow.location.x=(i-1)*.526
    prism('Caramel edge',arrow,honey,shape,.045,.014)
    top=prism('Icing',arrow,milk if i!=1 else yellow,[(x*.87,y*.91) for x,y in shape],.04,.014)
    top.location.z=.035
    for tick in range(61):
        wave=max(0,cos(2*pi*(tick-5*i-3)/30))**4 if tick<30 else 0
        pulse=max(0,1-abs(tick-35-i*2)/5)
        arrow.location.z=.11+.038*wave+.104*pulse
        arrow.scale=(.86+.14*wave+.13*pulse,)*3
        arrow.keyframe_insert('location',frame=tick+1)
        arrow.keyframe_insert('scale',frame=tick+1)
for n,z in [(0,.10),(29,.10),(30,.10),(32,.036),(35,.164),(39,.081),(43,.112),(47,.10),(60,.10)]:
    deck.location.z=z
    deck.keyframe_insert('location',frame=n+1)
stars=[]
for i in range(10):
    a=i*2*pi/10+.17
    holder=group('Spark'+str(i),base)
    stars.append(holder)
    holder.rotation_mode='ZXY'
    points=[]
    for j in range(10):
        r=.134 if j%2==0 else .065
        u=pi/2+j*pi/5
        points.append((r*cos(u),r*sin(u)))
    prism('Sugar star',holder,[yellow,mint,milk,pink][i%4],points,.045,.009)
    for n in [0,30,*range(31,59),60]:
        t=max(0,min(1,(n-31-i%3)/(19+i%5)))
        holder.location=(cos(a)*(.81+t*.87),sin(a)*(.36+t*.85),.17+4*t*(1-t)*(.61+.21*(i%3)))
        holder.rotation_euler=(.68,.34*sin(6*t),a+t*4)
        holder.scale=(min(1,7*t)*(1-t*t),)*3
        for key in ['location','rotation_euler','scale']:holder.keyframe_insert(key,frame=n+1)
for frame,name in [(1,'Chase'),(31,'Contact'),(33,'Pressed'),(36,'Boost'),(58,'Ready')]:
    s.timeline_markers.new(name,frame=frame)
s.frame_set(1)
b.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.004))
floor=b.context.object;floor.name='Studio'
floor.data.materials.append(mat('Ice blue','BDB1FF',.9))
def aim(o,loc,target=(0,0,0.32)):
    o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add()
s.camera=b.context.object
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=3.65
aim(s.camera,(1.9,-7.65,7.4))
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
s.frame_set(40)
s.render.filepath='//CandyPad.png'
b.ops.wm.save_as_mainfile(filepath=str(out/'CandyPad.blend'),compress=True)
s.render.filepath=str(out/'CandyPad.png')
b.ops.render.render(write_still=True)

if 'movie' in sys.argv:
    s.render.resolution_percentage=54
    s.cycles.samples=5
    s.render.filepath='/private/tmp/pp-candy/shot'
    b.ops.render.render(animation=True)

# Bake the editable meshes into vertex-colored draw calls in the export only.
s.frame_end=61
s.frame_set(1)
enamel=mat('Candy enamel','FFFFFF',.31)
for parent in [base,deck,*arrows,*stars]:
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
b.ops.export_scene.gltf(filepath=str(out/'models'/'CandyPad.glb'),use_selection=True,
    export_format='GLB',export_vertex_color='ACTIVE',export_animation_mode='SCENE',
    export_anim_scene_split_object=False,export_frame_range=True,export_force_sampling=True,export_anim_slide_to_zero=True)
