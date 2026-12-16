"""Run on Fountain.blend. Adds a water preview to a separate Blender scene file."""
import bpy as b
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
s=b.context.scene
out=Path(__file__).resolve().parents[1]/'art'
tip=b.data.objects['Outlet']
positions=[]
for frame in range(1,91):
    s.frame_set(frame)
    positions.append(tip.matrix_world.translation.copy())

def point(frame,t,lane=0):
    launch=frame-1-t*12
    i=int(launch)
    origin=positions[i].lerp(positions[i+1],launch-i)
    dest=Vector((-2.96+.105*sin(launch*.39),.23+.075*sin(launch*.52),.035))
    p=origin.lerp(dest,t)
    p.z+=4*t*(1-t)*(.92+.03*cos(launch*.63))
    p.y+=lane*(.065+.07*t)
    return p
def strand(name,r,m,lane):
    c=b.data.curves.new(name,'CURVE')
    c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=2;c.use_fill_caps=True
    line=c.splines.new('POLY')
    line.points.add(32)
    o=b.data.objects.new(name,c);s.collection.objects.link(o)
    c.materials.append(b.data.materials[m])
    for frame in range(33,80):
        a=max(0,min(1,(frame-66)/12))
        z=max(0,min(1,(frame-34)/12))
        c.bevel_depth=r if z>a else 0
        c.keyframe_insert(data_path='bevel_depth',frame=frame)
        for j,pt in enumerate(line.points):
            t=a+(z-a)*j/32
            p=point(frame,t,lane)
            if lane:p.z+=.035+.046*t
            pt.co=(*p,1)
            pt.radius=(.85+.81*t)*(1+.045*sin(2*frame-t*27))
            pt.keyframe_insert(data_path='co',frame=frame)
            pt.keyframe_insert(data_path='radius',frame=frame)
strand('Jet',.119,'Sky enamel',0)
strand('Ribbon',.062,'Pool blue',-.88)
strand('Glint',.019,'Sugar',-1.26)
for k in range(52):
    b.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8)
    o=b.context.object
    o.name='Spray'
    o.data.materials.append(b.data.materials[['Pool blue','Sugar','Sky enamel'][k%3]])
    for f in o.data.polygons:f.use_smooth=True
    start=34+k%31 if k<20 else 46+k%31
    life=12 if k<20 else 8+k%7
    for j in range(life+1):
        t=j/life
        if k<20:
            p=point(start+j,t)
            p.z+=sin(pi*t)*(.27*cos(k*7))
            p.y+=sin(pi*t)*.23*sin(5*k)
        else:
            p=point(start,1)
            p.x+=t*.7*cos(k*2.4)
            p.y+=t*.7*sin(k*2.4)
            p.z+=t*(1-t)*(1+k%4*.36)
        o.location=p
        r=(.042+k%4*.014)*sin(pi*t)**.5 if 0<j<life else 0
        o.scale=(r*1.35,r,r)
        for key in ['location','scale']:o.keyframe_insert(data_path=key,frame=start+j)
s.camera.location=(-3.45,-8,3.55)
s.camera.rotation_euler=(Vector((-1.32,0,.96))-s.camera.location).to_track_quat('-Z','Y').to_euler()
s.camera.data.ortho_scale=5.0
s.render.resolution_x=768
s.render.resolution_y=452
s.cycles.samples=5
s.frame_set(52)
s.render.filepath='/private/tmp/pp-pressure/shot'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(out/'Fountain-Preview.blend'),compress=True)
b.ops.render.render(animation=True)
