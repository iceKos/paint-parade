"""Blender 5.3: blender -b -t 8 -P tools/fountain.py [-- movie]"""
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
s.frame_end=90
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
def disc(n,p,m,y,z,r,d):
    b.ops.mesh.primitive_cylinder_add(vertices=36,radius=r,depth=d,rotation=(pi/2,0,0))
    return finish(b.context.object,n,p,m,(0,y,z),.026,2)
def sculpt(n,p,m,verts,faces,r=.01):
    mesh=b.data.meshes.new(n)
    mesh.from_pydata(verts,[],faces);mesh.update()
    o=b.data.objects.new(n,mesh);s.collection.objects.link(o)
    return finish(o,n,p,m,(0,0,0),r,2)
blue=mat('Sky enamel','1599F7',.26)
navy=mat('Blueberry','184598')
aqua=mat('Pool blue','58DBFF')
ink=mat('Rubber seal','231942')
base=group('Fountain')
tank=group('Pump',base,.17)
cap=group('Piston',tank,.98)
pipe=group('Spout',tank,.848)
outlet=group('Outlet',pipe)
outlet.location.x=-.541

def turn(name,p,m,profile,axis=False):
    n=32
    v=[];f=[]
    for z,r in profile:
        for i in range(n):
            a=2*pi*i/n
            u,w=r*cos(a),r*sin(a)
            v.append((-z,w,u) if axis else (u,w,z))
    for j in range(len(profile)-1):
        for i in range(n):
            a=j*n+i;k=j*n+(i+1)%n
            f.append((a,k,k+n,a+n))
    f.extend([list(reversed(range(n))),list(range(len(v)-n,len(v)))])
    ob=sculpt(name,p,m,v,f,0)
    for face in ob.data.polygons[-2:]:face.use_smooth=False
    return ob

def band(name,p,m,z,r,h,edge=.015,axis=False):
    turn(name,p,m,[(z,r-edge),(z+edge*.3,r-edge*.3),(z+edge,r),
        (z+h-edge,r),(z+h-edge*.3,r-edge*.3),(z+h,r-edge)],axis)

band('Rubber foot',base,navy,0,.509,.087)
band('Flanged base',base,gold,.042,.555,.151,.039)
band('Foot highlight',base,yellow,.145,.552,.038,.012)
band('Gasket',base,ink,.168,.436,.058)
for i in range(8):
    a=i*pi/4
    bead('Stud',base,milk,(.483*cos(a),.483*sin(a),.193),(.029,.029,.018))
turn('Bell',tank,blue,[(-.052,.345),(.019,.41),(.058,.441),(.105,.442),(.16,.424),
    (.27,.365),(.42,.291),(.54,.246),(.633,.238),(.73,.232)])
band('Lower seam',tank,aqua,.064,.444,.027,.01)
band('Collar',tank,gold,.567,.297,.132,.027)
band('Collar trim',tank,yellow,.656,.299,.028,.011)
turn('Head',tank,blue,[(.69,.21),(.709,.24),(.773,.257),(.875,.259),(.951,.238),(.98,.18)])
band('Seal',tank,navy,.96,.19,.057)
# White daisy, following the slope of the bell.
for i in range(6):
    a=2*pi*i/6
    x=.105*sin(a);z=.289+.093*cos(a)
    ob=bead('Petal',tank,milk,(x,-.369+(z-.289)*.5,z),(.065,.052,.089))
    ob.rotation_euler=(rad(-25),a,0)
bead('Pollen',tank,gold,(0,-.406,.29),(.082,.068,.081))
for side in [-1,1]:
    bead('Pivot rim',tank,navy,(0,side*.245,.843),(.102,.029,.102))
    bead('Pivot pin',tank,yellow,(0,side*.262,.843),(.063,.026,.063))
band('Piston shaft',cap,aqua,-.212,.142,.273)
band('Piston stripe',cap,milk,-.056,.145,.025,.009)
turn('Pressure cap',cap,gold,[(.004,.169),(.007,.219),(.023,.249),(.057,.263),(.098,.259),
     (.145,.229),(.175,.18),(.188,.125),(.19,.045)])
band('Cap piping',cap,yellow,.031,.262,.024,.009)
bead('Cap button',cap,yellow,(0,0,.19),(.098,.098,.029))
band('Spout seat',pipe,navy,.125,.193,.162,.022,True)
band('Brass tube',pipe,gold,.242,.148,.239,.016,True)
band('Tube band',pipe,honey,.369,.154,.043,.012,True)
turn('Rolled lip',pipe,yellow,[(.409,.132),(.438,.18),(.46,.194),(.505,.194),(.531,.179),
    (.54,.146),(.54,.127),(.523,.118),(.493,.113)],True)
band('Bore',pipe,ink,.491,.119,.026,.008,True)
band('Water seal',pipe,aqua,.514,.091,.012,.004,True)
# 30 fps. Tick 33 opens the valve, tick 45 clears the floor, tick 65 closes it.
poses=[(0,0,1,0,0),(9,0,1,0,0),(14,-1,.99,.044,1),(18,1,1,.015,0),
       (23,-2,.98,.085,3),(26,1,.967,.048,3),(30,-3,.943,.122,6),
       (33,-3.5,.93,.143,7),(36,10,1.07,.167,14),(39,3,1.013,.054,12),
       (43,7,1.043,.134,17),(46,4.5,1.008,.068,11),(50,7.4,1.049,.123,15),
       (54,4,1.019,.069,12),(58,7,1.046,.138,16),(62,4.3,1.01,.068,12),
       (65,6.5,1.025,.099,13),(69,-4,.96,0,-1),(73,2.5,1.025,.043,1),
       (77,-1,.99,0,0),(82,0,1,0,0),(90,0,1,0,0)]
for tick,lean,h,lift,pitch in poses:
    tank.rotation_euler.y=rad(lean)
    tank.scale=(1+(1-h)*.45,1+(1-h)*.45,h)
    cap.location.z=.98+lift
    pipe.rotation_euler.y=rad(pitch)
    for ob,key in [(tank,'rotation_euler'),(tank,'scale'),(cap,'location'),(pipe,'rotation_euler')]:
        ob.keyframe_insert(data_path=key,frame=tick+1)
for ob in (tank,cap,pipe):ob.animation_data.action.name='Pressure • '+ob.name
for tick,label in [(0,'Rest'),(12,'Pressure'),(33,'Open'),(45,'Splash'),(65,'Shut'),(82,'Settled')]:
    s.timeline_markers.new(label,frame=tick+1)
s.frame_set(1)
b.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.004))
floor=b.context.object;floor.name='Studio'
floor.data.materials.append(mat('Ice blue','B1E5FF',.9))
def aim(o,loc,target=(0,0,0.74)):
    o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add()
s.camera=b.context.object
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=2.14
aim(s.camera,(-4.4,-7.65,3.9))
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
s.frame_set(44)
s.render.filepath='//Fountain.png'
b.ops.wm.save_as_mainfile(filepath=str(out/'Fountain.blend'),compress=True)
s.render.filepath=str(out/'Fountain.png')
b.ops.render.render(write_still=True)

if 'movie' in sys.argv:
    s.render.resolution_percentage=54
    s.cycles.samples=5
    s.render.filepath='/private/tmp/pp-fountain/shot'
    b.ops.render.render(animation=True)

# Bake the editable meshes into four vertex-colored draw calls in the export only.
s.frame_end=91
s.frame_set(1)
enamel=mat('Candy enamel','FFFFFF',.31)
for parent in [base,tank,pipe,cap]:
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
b.ops.export_scene.gltf(filepath=str(out/'models'/'Fountain.glb'),use_selection=True,
    export_format='GLB',export_vertex_color='ACTIVE',export_animation_mode='SCENE',
    export_anim_scene_split_object=False,export_frame_range=True,export_force_sampling=True,export_anim_slide_to_zero=True)
