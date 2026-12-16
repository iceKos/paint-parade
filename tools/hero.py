import bpy as b,math,os
from mathutils import Vector
s=b.context.scene
for c in b.data.collections:
    if c.name.startswith(('03 •','09 •','10 •','07 •')): c.hide_render=True
for n,x,y,a,k in [('Poppy',2,-4,-28,1.12),('Kai',.06,-1.6,29,.90),('Sunny',5.1,-1,-34,.9),('Tango',-8,6,30,.5),('Vio',-7,2,30,.5),('Mint',-8,-5,30,.5)]:
    r=b.data.objects[n+' • Ride']
    r.location=x,y,0
    r.rotation_euler=(0,0,math.radians(a))
    r.scale=(k,)*3
cam=s.camera
cam.location=(0,-15,5.6)
cam.rotation_euler=(Vector((0,-3,2))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=32
cam.data.dof.use_dof=True
cam.data.dof.focus_distance=12.25
cam.data.dof.aperture_fstop=.19
s.cycles.samples=15
s.render.resolution_percentage=80
s.render.filepath=os.path.abspath('web/start.png')
b.ops.render.render(write_still=True)
