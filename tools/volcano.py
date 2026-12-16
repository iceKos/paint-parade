"""blender -b art/Paint-Parade-Lava.blend -P tools/volcano.py -- bake|animate"""
import bpy as b, sys, math, random, json, re
from pathlib import Path
from mathutils import Vector
from math import pi,sin,cos,tau
s=b.context.scene
out=Path(__file__).resolve().parents[1]
cx,cy=-.29,-1.53
origin=Vector((cx,cy,.26))
def central(o):
    if not o.name.startswith(('Crater','Core','Lava flow','Dollop','Trim','Cinder','Bubbles')) or o.name.startswith('Crater island'):return False
    center=o.matrix_world@((Vector(o.bound_box[0])+Vector(o.bound_box[6]))*.5)
    return (center-origin).length<2.4
pieces=[o for o in s.objects if central(o)]
assert b.data.objects['Crater'] in pieces
if 'bake' in sys.argv:
    for o in pieces:o.hide_render=True
    s.render.filepath=str(out/'output'/'volcano-base.png')
    b.ops.render.render(write_still=True)
    import subprocess
    subprocess.run(['cwebp','-q','93',s.render.filepath,'-o',str(out/'web/volcano-base.webp')],check=True)
    sys.exit(0)

s.render.fps=30
s.frame_start,s.frame_end=1,451
targets=json.loads(re.search(r'export const vents=(.*)',(out/'web/rules.js').read_text()).group(1))[:5]
def empty(name,pos):
    o=b.data.objects.new(name,None)
    s.collection.objects.link(o)
    o.location=pos
    return o
cone=empty('Caldera',origin)
for o in pieces:
    o.parent=cone
    o.location-=origin
def hot(name,color):
    m=b.data.materials.new(name)
    m.use_nodes=True
    inputs=m.node_tree.nodes.get('Principled BSDF').inputs
    inputs['Base Color'].default_value=(*color,1)
    inputs['Emission Color'].default_value=(*color,1)
    inputs['Emission Strength'].default_value=.72
    return m
orange=hot('Molten orange',(1,.068,.003))
gold=hot('Solar yellow',(1,.51,.018))
cream=hot('White heat',(1,.89,.4))
meshes={}
animated=[cone]
def bead(name,m):
    if m not in meshes:
        b.ops.mesh.primitive_ico_sphere_add(subdivisions=2)
        o=b.context.object
        meshes[m]=o.data
        o.data.materials.append(m)
        for p in o.data.polygons:p.use_smooth=True
    else:
        o=b.data.objects.new(name,meshes[m])
        s.collection.objects.link(o)
    o.name=name
    animated.append(o)
    return o
ball=bead('Fireball',orange)
trail=[bead('Flame',gold if i%3 else orange) for i in range(10)]
flecks=[bead('Hot spot',cream if i==0 else gold) for i in range(6)]
rng=random.Random(107)
drops=[(bead('Spatter',[gold,orange,cream,orange][i%4]),i*2.4,rng.uniform(.5,1),rng.uniform(.07,.175)) for i in range(23)]
# Preview only. Live warnings are drawn by the game from the playable tile mask.
marker=empty('Warning area',(0,0,0))
for x in range(-2,3):
    for y in range(-2,3):
        if x*x+y*y<=4:
            b.ops.mesh.primitive_cube_add(size=1,location=(x,y,.025))
            o=b.context.object
            o.parent=marker
            o.scale=(.94,.94,.03)
            o.data.materials.append(orange)
def pose(o,pos,size):
    o.location=pos
    o.scale=(size,)*3 if isinstance(size,(float,int)) else size
    o.keyframe_insert('location',frame=f)
    o.keyframe_insert('scale',frame=f)
light=b.data.objects['Glow'].data
power=light.energy
for i,(x,y) in enumerate(targets):
    base=1+i*90
    for label,n in [('Warning',0),('Launch',24),('Impact',60)]:
        s.timeline_markers.new(f'{i+1} {label}',frame=base+n)
    def arc(u):
        return Vector((cx+(x-cx)*u,cy+(-y-cy)*u,1.62*(1-u)+.14*u+13.8*u*(1-u)))
    for n in range(91 if i==4 else 90):
        f=base+n
        u=(n-24)/36
        shake=max(0,min(n/23,(31-n)/8))
        stretch=.31*math.exp(-((n-25)/2.6)**2)-.19*math.exp(-((n-21)/2.8)**2)
        pose(cone,origin+Vector((sin(n*2),cos(n*2),0))*.059*shake,(1-stretch*.45,1-stretch*.45,1+stretch))
        light.energy=power*(1+shake*3)
        light.keyframe_insert('energy',frame=f)
        pose(marker,(x,-y,0),(.97+.03*cos(n*.5)) if n<60 else 0)
        p=arc(max(0,min(1,u)))
        r=.48*min(1,max(0,(n-22)/5),max(0,(64-n)/4))
        pose(ball,p,r)
        for j,o in enumerate(flecks):
            a=j*2.4+u*5
            pose(o,p+Vector((.8*sin(a),.8*cos(a),.48 if j%2 else -.48))*r,r*(.29 if j%2 else .21))
        for j,o in enumerate(trail):
            v=u-(j+1)*.019
            pose(o,arc(max(0,min(1,v))),.355*(1-j*.087) if 0<v<1 else 0)
        for j,(o,a,h,radius) in enumerate(drops):
            impact=n>=56
            t=(n-(60 if impact else 24))/(28*h)
            d=(2.08 if impact else .97)*t*h
            z=(.12 if impact else 1.51-.98*t)+4*t*(1-t)*h*2.16
            pos=Vector((x,-y,0) if impact else (cx,cy,0))
            if 0<=t<=1:pos+=Vector((d*cos(a),d*sin(a),z))
            pose(o,pos,radius*(1-t**3) if 0<=t<=1 else 0)
s.frame_set(43)
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(out/'art/Lava-Eruption.blend'),compress=True)
s.frame_set(1)
b.ops.object.select_all(action='DESELECT')
for o in pieces:o.select_set(True)
b.context.view_layer.objects.active=b.data.objects['Crater']
b.ops.object.convert(target='MESH')
b.ops.object.join()
for o in animated:o.select_set(True)
b.ops.export_scene.gltf(filepath=str(out/'art/models/Volcano.glb'),use_selection=True,
    export_format='GLB',export_animation_mode='SCENE',export_anim_scene_split_object=False,
    export_frame_range=True,export_force_sampling=True,export_anim_slide_to_zero=True)
