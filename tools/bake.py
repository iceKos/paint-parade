"""Run with blender -b art/Paint-Parade-Arena.blend -P tools/bake.py"""
import bpy as b
import os
scene=b.context.scene
for c in b.data.collections:
    if c.name.startswith(('09 •','10 •')):
        c.hide_render=True
for o in scene.objects:
    if o.type=='ARMATURE' or o.name.endswith(('_Face','Painted mesh')) or o.name.startswith(('Stream','Sparkle','Droplet','Splash','Jump trail','Ping')):
        o.hide_render=True
# Both interactive props are rendered separately in Three.js.
for prop in ('Spring','Fountain'):
    for o in b.data.objects[prop].children_recursive:
        o.hide_render=True
tiles=[o for o in scene.objects if o.name.startswith('Tile ') and o.type=='MESH']
cream=next(o.active_material for o in tiles if 'Paint' not in o.active_material.name)
for o in tiles:
    o.active_material=cream
print('Tiles',len(tiles),cream.name)
scene.cycles.samples=16
scene.render.resolution_percentage=90
scene.render.filepath=os.path.abspath('web/square.png')
b.ops.render.render(write_still=True)
