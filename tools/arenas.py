"""blender -b art/Paint-Parade-Arena.blend -P tools/arenas.py -- lava|candy"""
import bpy as b, random, math, sys
from pathlib import Path
from math import sin,cos,pi,tau
from mathutils import Vector
scene=b.context.scene
out=Path(__file__).resolve().parents[1]
key=sys.argv[-1]
lava=key=='lava'
assert key in ['lava','candy']
random.seed(332)
rand=random.uniform
pick=random.choice
# Retain the original projection, grid, lights and rounded curbs.
b.data.batch_remove(ids=[o for o in scene.objects if o!=scene.camera and o.type!='LIGHT' and not o.name.startswith(('Tile ','Kerbstone','Curved kerb','Playable grid'))])
b.data.orphans_purge(do_recursive=True)
col=b.data.collections.new('Lava Lagoon' if lava else 'Candy Circuit')
scene.collection.children.link(col)
def rgb(h):
    return tuple(((c/255+.055)/1.055)**2.4 for c in bytes.fromhex(h))+(1,)
def mat(name,h,glow=0,rough=.38):
    m=b.data.materials.new(name)
    m.use_nodes=True
    sh=m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color=rgb(h)
    sh.inputs['Base Color'].default_value=rgb(h)
    sh.inputs['Roughness'].default_value=rough
    if glow:
        sh.inputs['Emission Color'].default_value=rgb(h)
        sh.inputs['Emission Strength'].default_value=glow
    return m
def object3(n,data,loc):
    o=b.data.objects.new(n,data);col.objects.link(o);o.location=loc
    return o
def mesh(n,m,loc,v,f,bevel=0,smooth=False):
    d=b.data.meshes.new(n);d.from_pydata(v,[],f);d.materials.append(m);d.update()
    o=object3(n,d,loc)
    if smooth or bevel:
        for p in d.polygons:p.use_smooth=True
    if bevel:
        mod=o.modifiers.new('Edges','BEVEL');mod.width=bevel;mod.segments=3
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o
def rings(n,m,loc,profile,N=24,bevel=0,smooth=False):
    v=[];f=[]
    for z,r in profile:
        for i in range(N):
            a=tau*i/N;v.append((cos(a)*r,sin(a)*r,z))
    for k in range(len(profile)-1):
        for j in range(N):
            a=k*N+j;c=k*N+(j+1)%N;f.append((a,c,c+N,a+N))
    f.extend([list(reversed(range(N))),list(range(len(v)-N,len(v)))])
    return mesh(n,m,loc,v,f,bevel,smooth)
def cyl(n,m,x,y,z,r,h,N=24,bev=.025):
    return rings(n,m,(x,y,z),[(0,r),(h,r)],N,bev)
def ball(m,x,y,z,r,sy=1,sz=1,n='Dollop'):
    o=rings(n,m,(x,y,z),[(r*sin(j*pi/12),r*cos(j*pi/12)) for j in range(-6,7)],16,0,True)
    o.scale=(1,sy,sz);return o
def line(m,pts,r,n='Trim'):
    d=b.data.curves.new(n,'CURVE');d.dimensions='3D';d.bevel_depth=r;d.bevel_resolution=3;d.use_fill_caps=True
    sp=d.splines.new('POLY');sp.points.add(len(pts)-1)
    for p,v in zip(sp.points,pts):p.co=(*v,1)
    d.materials.append(m);return object3(n,d,(0,0,0))
def point(x,y,z,power):
    d=b.data.lights.new('Glow','POINT');d.color=(1,.17,.016);d.energy=power;d.shadow_soft_size=.7
    object3('Glow',d,(x,y,z))
def mix(hs):return [mat(h,h) for h in hs.split()]
rocks=mix('302335 48304A 251E30 553642 3F2C44')
hot=mat('Magma','ff5404',1.6)
light=mat('Liquid gold','ffae10',2)
lemon=mat('Flare','ffed6a',2)
gold=mat('Caramel','ffaf33')
cream=mat('Vanilla','fff4db')
berry,pink,lilac,cyan,mint,banana,choc,bread=mix('f93069 ff91c9 b274ef 3bdcfc 38e8a9 ffd834 732b49 e69852')
sweets=[berry,pink,lilac,cyan,mint,banana]
tiles=mix('726579 776b80 817286' if lava else 'ffdfcf ffe8d8 fff1df')
for o in list(scene.objects):
    if o.name.startswith('Tile '):
        o.active_material=pick(tiles)
    if o.name.startswith(('Kerbstone','Curved kerb')):
        i=int(o.name.rsplit('.',1)[-1]) if '.' in o.name else 0
        o.active_material=([rocks[1],rocks[1],rocks[0],gold] if lava else [berry,cream,pink,cream])[i%4]
# Procedural molten surface or pink strawberry soda.
sea=mat('Lagoon','FF4911' if lava else 'ffa5d7',rough=.26)
tree=sea.node_tree
sh=tree.nodes.get('Principled BSDF')
tex=tree.nodes.new('ShaderNodeTexNoise')
tex.inputs['Scale'].default_value=1.12 if lava else .68
tex.inputs['Detail'].default_value=2.8
tex.inputs['Distortion'].default_value=.68
coords=tree.nodes.new('ShaderNodeTexCoord')
tree.links.new(coords.outputs['Object'],tex.inputs['Vector'])
ramp=tree.nodes.new('ShaderNodeValToRGB')
cs=[(.25,'761239'),(.38,'db2220'),(.48,'ff4104'),(.53,'ff7801'),(.59,'ffd11e'),(.68,'ff6721')] if lava else [(.24,'bc66df'),(.48,'ff89cd'),(.54,'ffa6d5'),(.64,'ffddfa')]
for i,(p,h) in enumerate(cs):
    el=ramp.color_ramp.elements[i] if i<2 else ramp.color_ramp.elements.new(p)
    el.position=p;el.color=rgb(h)
tree.links.new(tex.outputs['Fac'],ramp.inputs[0]);tree.links.new(ramp.outputs[0],sh.inputs['Base Color'])
if lava:
    tree.links.new(ramp.outputs[0],sh.inputs['Emission Color']);sh.inputs['Emission Strength'].default_value=.79
mesh('Sea',sea,(0,0,-.164),[(-25,-22,0),(25,-22,0),(25,22,0),(-25,22,0)],[(0,1,2,3)])
cx,cy=-.29,-1.53
def around(n):
    for i in range(n):
        a=tau*i/n
        yield a,cos(a),sin(a)
def stone(x,y,r,h,z=-.21):
    if z<0 and abs(x)<9.68+r and abs(y)<8.5+r+h*.72:return
    o=rings('Basalt',pick(rocks),(x,y,z),[(0,r*.91),(h*.78,r),(h,r*.82)],random.randint(5,8),.035)
    o.rotation_euler=(rand(-.14,.14),rand(-.18,.18),rand(0,6))
def vent(x,y,r,h,z):
    rings('Crater',rocks[1],(x,y,z),[(0,r),(.19*h,r*.92),(.65*h,r*.66),(h,r*.49),(h,r*.405),(.68*h,r*.36)],13,.034)
    cyl('Core',light,x,y,z+h*.96,r*.433,.027,28,.008)
    for a,u,v in around(11):
        width=r*rand(.065,.126)
        length=pick([3,4,5,6,7])
        points=[(x+u*r*b,y+v*r*b,z+h*k) for b,k in [(.38,1.003),(.489,1.01),(.542,.882),(.597,.759),(.674,.625),(.759,.48),(.849,.30)][:length]]
        line(hot,points,width,'Lava flow')
        ball(hot,*points[-1],width,1,1.19)
        line(light,[(px+u*width*.81,py+v*width*.81,pz+width*.36) for px,py,pz in points[:-1]],width*.37)
        ball(light,x+u*r*.429,y+v*r*.429,z+h*1.035,width*1.13)
    for i in range(24):
        a=rand(0,tau);d=rand(.13,.77)*r
        ball(pick([hot,light,lemon]),x+d*cos(a),y+d*sin(a),z+h+rand(.08,.46),rand(.019,.053),1,1.43,'Cinder')
    for i in range(12):
        a=rand(0,tau);d=rand(.04,.38)*r
        ball(pick([hot,light,lemon]),x+d*cos(a),y+d*sin(a),z+h*.98,r*rand(.04,.11),1,rand(.9,1.8),'Bubbles')
    point(x,y,z+h+.15,42*r)
if lava:
    scene.view_settings.exposure=-.64
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.64,.48,.82,1)
    cyl('Crater island',rocks[0],cx,cy,0,2.03,.23,32)
    cyl('Molten ring',hot,cx,cy,.22,1.98,.06,40)
    for a,u,v in around(25):
        stone(cx+1.79*u,cy+1.79*v,.265,rand(.22,.49),.1)
    vent(cx,cy,1.54,1.14,.26)
    for x,y in [(-10,9.45),(10,9.45),(-4.7,11.1),(5.4,11.15)]:
        vent(x,y,1.68,1.65,-.22)
    for x,y in [(-8,10.5),(0,11.5),(8,10.5),(-11,5),(11,5),(-11,-3.7),(11,-3.7),(-8,-9.16),(8,-9.16)]:
        point(x,y,.87,145)
        for i in range(13):
            d=rand(0,1.56);a=rand(0,tau)
            stone(x+d*cos(a),y+d*sin(a),rand(.35,.79),rand(.5,2.22)*(1.1-d*.33))
    for i in range(110):
        x,y=rand(-15,15),rand(-10,13)
        if abs(x)<10.25 and abs(y)<8.7:continue
        stone(x,y,rand(.08,.36),rand(.17,.48))
    for i in range(190):
        x,y=rand(-15,15),rand(-10,13)
        if abs(x)<10 and abs(y)<8.5:continue
        ball(pick([hot,light,lemon]),x,y,rand(.04,1.63),rand(.017,.073),1,rand(1,2),'Cinder')
else:
    def lolly(x,y,z,r,m):
        cyl('Stick',cream,x,y,-.25,.085,z+.25,12)
        ball(cream,x,y,z,r,.33,1,'Lollipop')
        for i,paint in enumerate([m,cream]):
            pts=[]
            for j in range(94):
                a=j*.149+i*pi
                d=r*(.03+.0098*j)
                pts.append((x+d*cos(a),y-.25*r,z+d*sin(a)))
            line(paint,pts,r*.115,'Sugar twist')
        for sign in [-1,1]:
            ball(pink,x+sign*.143,y-.05,z-r,.191,.56,.72,'Bow').rotation_euler.y=-sign*.41
        ball(berry,x,y-.157,z-r,.105)
    def cake(x,y,z,r,color):
        cyl('Cake stand',cream,x,y,z,r,.135,48,.054)
        cyl('Sponge',bread,x,y,z+.12,.923*r,.48*r,48,.061)
        cyl('Jam',berry,x,y,z+.28*r,.929*r,.085*r,48)
        cyl('Buttercream',cream,x,y,z+.365*r,.934*r,.08*r,48)
        h=z+.54*r
        cyl('Icing',color,x,y,h,.95*r,.145*r,48,.071)
        for a,u,v in around(26):
            ball(color,x+.864*u*r,y+.864*v*r,h+.022*r,.115*r,1,rand(.8,1.53))
        for a,u,v in around(14):
            ball(cream,x+.735*u*r,y+.735*v*r,h+.148*r,.151*r,1,.86)
            ball(berry,x+.735*u*r,y+.735*v*r,h+.264*r,.082*r)
        for j in range(40):
            a=rand(0,tau);d=rand(.21,.61)*r
            ball(pick(sweets),x+d*cos(a),y+d*sin(a),h+.15*r,.025*r,2.3,.82,'Sprinkle').rotation_euler.z=a*3
        ball(cream,x,y,h+.16*r,.32*r,1,.5)
        ball(berry,x,y,h+.407*r,.226*r,1,1.09,'Cherry')
        line(mint,[(x,y,h+.56*r),(x+.08*r,y,h+.75*r),(x+.195*r,y,h+.81*r)],.031*r)
        ball(mint,x-.065*r,y,h+.692*r,.15*r,.56,.39,'Leaf').rotation_euler.y=.47
    def mac(x,y,z,r,m):
        for sign in [-1,1]:
            ball(m,x,y,z+sign*r*.177,r,1,.298,'Macaron')
        cyl('Filling',cream,x,y,z-.074*r,.988*r,.15*r,28,.037)
    cake(cx,cy,0,2.015,pink)
    for x,y in [(-8.8,9.96),(8.85,9.86),(-11.34,4.6),(11.36,4.6),(-11,-3.55),(11,-3.55),(-8.31,-9.53),(8.31,-9.53)]:
        r=rand(.86,1.12)
        cake(x,y,-.18,r,pick([lilac,cyan,pink]))
    for i,x in enumerate([-12.3,-10.5,-7.25,-4.64,-1.96,1.54,4.65,7.28,10.51,12.4]):
        lolly(x,9.06,rand(1.24,1.74),rand(.74,1.04),[berry,cyan,lilac,berry][i%4])
    for sign in [-1,1]:
        for j,y in enumerate([-6.6,-2.15,2,6.5]):
            lolly(sign*(10.44 if y<0 else 10.79),y,1.41,.77,[cyan,berry,lilac,mint][j])
        for i in range(14):
            x=rand(-12.8,12.8)
            mac(x,sign*rand(8.92,9.5),.03,rand(.4,.71),pick(sweets))
        for i in range(13):
            x=sign*rand(10.36,11.52);y=rand(-7,8.5)
            mac(x,y,.07,rand(.43,.71),pick(sweets))
    for i in range(315):
        x,y=rand(-14,14),rand(-10,12)
        if abs(x)<10.06 and abs(y)<8.56:continue
        ball(pick(sweets+[cream]),x,y,-.109,rand(.052,.18),pick([1,1,2.3]),1,'Candy').rotation_euler.z=rand(0,tau)
scene.cycles.samples=15
scene.render.resolution_percentage=90
scene.render.filepath='//'+key+'.png'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(out/'art'/('Paint-Parade-'+key.title()+'.blend')),compress=True)
scene.render.filepath=str(out/'art'/(key+'.png'))
b.ops.render.render(write_still=True)
