"""Blender 5.3: blender -b -t 8 -P tools/item_box.py [-- movie]"""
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
s.frame_end=48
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
body=group('Parcel')
lid=group('Lid',body,1.05)
bow=group('Bow',lid,.31)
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
def star(x,y,z,r,m):
    v=[]
    for depth in [0,.035]:
        for i in range(8):
            angle=i*pi/4
            k=r*(.39 if i%2 else 1)
            v.append((x+k*cos(angle),y-depth,z+1.24*k*sin(angle)))
    f=[list(reversed(range(8))),list(range(8,16))]
    for i in range(8):
        j=(i+1)%8;f.append((i,j,j+8,i+8))
    sculpt('Twinkle',body,m,v,f,.008)
box('Parcel shell',body,purple,(0,0,.55),(1.49,1.36,1.09),.15,5)
box('Bottom piping',body,dark,(0,0,.09),(1.495,1.365,.18),.089)
box('Vertical sash',body,gold,(0,0,.541),(.277,1.399,1.08),.06)
box('Side sash',body,gold,(0,0,.54),(1.526,.28,1.08),.06)
box('Lid shadow',lid,rose,(0,0,.024),(1.57,1.456,.158),.071)
box('Candy lid',lid,pink,(0,0,.161),(1.631,1.504,.32),.097,4)
box('Cross ribbon',lid,gold,(0,0,.16),(1.659,.302,.35),.061)
box('Top sash',lid,yellow,(0,0,.16),(.31,1.538,.369),.065)
for sign in (-1,1):
    star(.548*sign,-.683,.71,.105,yellow)
    star(.55*sign,-.682,.36,.07,mint)
    for side in (-1,1):
        bead('Gold rivet',body,yellow,(.74*sign,side*.45,.29),(.042,.056,.056))
disc('Medallion shadow',body,honey,-.718,.547,.496,.105)
disc('Gilt frame',body,yellow,-.763,.547,.486,.102)
disc('Violet badge',body,indigo,-.807,.547,.412,.067)
# Raised question mark, drawn as a continuous rounded stroke.
c=b.data.curves.new('Mystery','CURVE')
c.dimensions='3D';c.bevel_depth=.062;c.bevel_resolution=2;c.resolution_u=4
sp=c.splines.new('BEZIER')
pts=[(-.159,.68),(-.107,.778),(.04,.803),(.161,.731),(.144,.61),(.023,.528),(0,.473)]
sp.bezier_points.add(len(pts)-1)
for pt,(x,z) in zip(sp.bezier_points,pts):
    pt.co=(x,-.86,z)
    pt.handle_left_type=pt.handle_right_type='AUTO'
o=b.data.objects.new('Question',c);s.collection.objects.link(o);o.parent=body;c.materials.append(milk)
for x,z in [pts[0],pts[-1],(0,.321)]:
    bead('Pearl',body,milk,(x,-.86,z),(.063,.063,.063) if z>.4 else (.079,.066,.079))
# Folded hollow ribbon loops, each with an inner and outer surface.
for sign in [-1,1]:
    v=[];f=[]
    for i in range(24):
        a=2*pi*i/24
        for back,t in [(-1,1),(1,1),(1,.68),(-1,.68)]:
            x=.348+.315*t*cos(a)
            z=.061+.46*x+.185*t*sin(a)
            v.append((x*sign,back*(.097+.096*x)+.04*cos(a),z))
    for i in range(24):
        for j in range(4):
            idx=[i*4+j,i*4+(j+1)%4,(i+1)%24*4+(j+1)%4,(i+1)%24*4+j]
            f.append(idx if sign==1 else idx[::-1])
    sculpt('Satin curl',bow,gold,v,f,.017)
    tail=box('Ribbon tail',bow,gold,(sign*.263,-.247,.062),(.201,.542,.073),.035)
    tail.rotation_euler=(rad(8),0,sign*rad(49))
box('Knot',bow,yellow,(0,0,.145),(.35,.42,.315),.123,5)
bead('Heart of bow',bow,pink,(0,-.204,.15),(.092,.053,.092))
# One cycle ends exactly at frame 49. Playback omits the repeated endpoint.
for frame,z,w,h,tilt,yaw,gap,flex in [
    (1,0,1,1,0,0,0,1),(6,0,1.10,.81,0,-4,0,.78),
    (9,.105,.92,1.17,-3,-2,0,.83),(16,.59,.99,1.02,-6,9,.055,1.16),
    (20,.635,1.026,.972,-4,12,.093,1.05),(24,.541,.994,1.01,1,9,.063,.97),
    (30,.065,.925,1.13,4,-5,0,1.1),(32,0,1.14,.754,0,-8,0,.67),
    (36,.132,.965,1.06,-2,-5,.048,1.14),(39,.147,1,1,0,-1,.012,1.06),
    (43,0,1.047,.92,0,1,0,.88),(46,0,.99,1.02,0,0,0,1.04),
    (49,0,1,1,0,0,0,1)]:
    body.location.z=z
    body.scale=(w,w,h)
    body.rotation_euler=(rad(-z*12),rad(tilt),rad(yaw))
    lid.location.z=1.05+gap
    lid.rotation_euler.y=rad(-tilt*.7)
    bow.scale=(1,1,flex)
    for ob,fields in [(body,['location','rotation_euler','scale']),(lid,['location','rotation_euler']),(bow,['scale'])]:
        for field in fields:ob.keyframe_insert(data_path=field,frame=frame)
for ob in [body,lid,bow]:ob.animation_data.action.name='Bounce '+ob.name
s.frame_set(1)
b.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.004))
floor=b.context.object;floor.name='Studio'
floor.data.materials.append(mat('Ice blue','B1E5FF',.9))
def aim(o,loc,target=(0,0,1.22)):
    o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add()
s.camera=b.context.object
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=3.58
aim(s.camera,(3.4,-7.65,4.57))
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
s.frame_set(16)
s.render.filepath='//ItemBox.png'
b.ops.wm.save_as_mainfile(filepath=str(out/'ItemBox.blend'),compress=True)
s.render.filepath=str(out/'ItemBox.png')
b.ops.render.render(write_still=True)

if 'movie' in sys.argv:
    s.render.resolution_percentage=54
    s.cycles.samples=5
    s.render.filepath='/private/tmp/pp-parcel/shot'
    b.ops.render.render(animation=True)

# Bake the editable meshes into three vertex-colored draw calls in the export only.
s.frame_end=49
s.frame_set(1)
enamel=mat('Candy enamel','FFFFFF',.31)
for parent in [body,lid,bow]:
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
    b.ops.object.join()
    o=b.context.object
    o.name=parent.name+' enamel'
    print(o.name,len(o.data.loop_triangles),o.data.color_attributes.active_color.name)
b.ops.object.select_all(action='DESELECT')
for obj in [body,*body.children_recursive]:obj.select_set(True)
b.context.view_layer.objects.active=body
b.ops.export_scene.gltf(filepath=str(out/'models'/'ItemBox.glb'),use_selection=True,
    export_format='GLB',export_vertex_color='ACTIVE',export_animation_mode='SCENE',
    export_anim_scene_split_object=False,export_frame_range=True,export_force_sampling=True,export_anim_slide_to_zero=True)
