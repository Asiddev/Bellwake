"""Blender 5.x headless pass. See ASSETS.md for sources and preprocessing."""
import bpy, math, os
from mathutils import Vector, Matrix
from math import sin, cos, pi

def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath('.work/'+name+'.glb'))
    bpy.context.view_layer.update()
    return max((o for o in bpy.context.scene.objects if o.type=='MESH'),key=lambda o:len(o.data.polygons))

def reduce(obj,count):
    bpy.context.view_layer.objects.active=obj
    mod=obj.modifiers.new('Screen budget','DECIMATE')
    mod.ratio=min(1,count/len(obj.data.polygons))
    bpy.ops.object.modifier_apply(modifier=mod.name)

def save(name,animated=False):
    bpy.ops.export_scene.gltf(filepath=os.path.abspath('.work/ready'+name+'.glb'),
        export_format='GLB',export_animations=animated,export_animation_mode='NLA_TRACKS',
        export_frame_range=False,export_def_bones=False,export_yup=True,export_skins=True,
        export_image_format='AUTO',export_force_sampling=True,export_optimize_animation_size=True)

def kit():
    for key,limit in [('helmet',8000),('hammer',2900),('sword',3300),('anvil',6000),('guardian',11000)]:
        ob=load('raw'+key)
        ob.name=key
        reduce(ob,limit)
        # Bring the grip onto the bone origin, tip local +Z.
        if key in ('sword','hammer'):
            tilt=1.104 if key=='sword' else pi/2
            ob.data.transform(Matrix.Rotation(tilt,4,'Y')@ob.matrix_world)
            ob.matrix_world=Matrix.Identity(4)
            ob.data.transform(Matrix.Translation((0,0,.85 if key=='sword' else .71)))
            if key=='hammer':
                ob.data.transform(Matrix.Rotation(pi/2,4,'Z'))
        save(key)

def tint(name,col,metal=0.2,rough=.4,glow=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*col,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    if glow:
        p.inputs['Emission Color'].default_value=(*col,1)
        p.inputs['Emission Strength'].default_value=glow
    return m

# Build skinned sheets and swept fluted curves in the rest pose. All additions
# share one armature and four material batches, even the small gold details.
def barding(body,cat):
    rig=body.parent
    while rig and rig.type!='ARMATURE':rig=rig.parent
    if not rig:rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
    rig.data.pose_position='REST'
    bpy.context.view_layer.update()
    mats=[tint('Twilight enamel',(.045,.078,.19) if cat else (.11,.14,.21),.61,.32),
          tint('Relief gold',(.95,.49,.1),.62,.29),tint('Moonstone',(.08,.76,1) if cat else (.96,.09,.025),.1,.22,2),
          tint('Moon ivory',(.99,.87,.64),.2,.35),tint('Saddle',(.105,.033,.017),.07,.71),
          tint('Mantle',(.14,.044,.29) if cat else (.35,.015,.03),.1,.63)]
    verts=[];faces=[];indices=[];bones={}
    def sheet(bone,mat,rows,loop=False):
        offset=len(verts);n=len(rows[0])
        for j,row in enumerate(rows):
            for k,p in enumerate(row):
                bones.setdefault(bone,[]).append(len(verts))
                verts.append(p)
                if j and (k or loop):
                    t=offset+j*n+k;u=t-1 if k else t+n-1
                    faces.append((u-n,t-n,t,u));indices.append(mat)
    def pipe(bone,mat,path,radii,n=8):
        rows=[]
        for i,c in enumerate(path):
            v=Vector(path[min(len(path)-1,i+1)])-Vector(path[max(i-1,0)])
            v.normalize()
            if i==0:a=v.orthogonal().normalized()
            a=(a-v*a.dot(v)).normalized();b=v.cross(a)
            rows.append([Vector(c)+radii[i]*(a*cos(j*2*pi/n)+b*sin(j*2*pi/n)) for j in range(n)])
        sheet(bone,mat,rows,True)
    def trim(b,pts,r=.007,m=1):
        pipe(b,m,pts,[r]*len(pts),6)
    def gem(b,c,r):
        x,y,z=c
        pipe(b,1,[(x,y,z+k*r) for k in [-1.4,-.3,0,.3,1.4]],[.001,r*.81,r*.86,r*.81,.001],6)
        pipe(b,2,[(x,y,z+k*r) for k in [-1,0,1]],[.001,r*.93,.001],6)
    # Cascading fluted side plates, raised filigree borders and swept quillons.
    def plates(bone,x,y,z,r):
        for s in [-1,1]:
            for tier in range(3):
                w=r*(1-.11*tier)
                rows=[]
                for i in range(9):
                    a=i/8
                    row=[]
                    for j in range(19):
                        t=j/9-1
                        h=(.49-tier*.48-.59*a-.36*t*t+.15*abs(t)-.28*(1-t*t)**9*a)
                        bulge=.14*cos(t*1.6)+.26*sin(a*1.8)+.06*(1-abs(t))**9
                        row.append((s*(x+r*(bulge-tier*.042)),y+t*w+r*(tier*.13+a*.09),z+r*h))
                    rows.append(row)
                sheet(bone,0,rows)
                trim(bone,rows[-1],r*.046);trim(bone,rows[-2],r*.012,3)
                trim(bone,[row[9] for row in rows],r*.03)
                for k in [0,18]:trim(bone,[row[k] for row in rows],r*.028)
            gem(bone,(s*(x+r*.48),y,z-r*.04),r*.205)
            for j in range(3):
                a=y+r*(-.54+.5*j)
                pipe(bone,1,[(s*(x+r*k),a+r*l,z+r*h) for k,l,h in [(0,0,.16),(.19,.06,.44),(.28,.18,.73),(.36,.54,1.14+j*.2)]],[r*.175,r*.17,r*.105,.0004],7)
    if cat:
        plates('Chest',.19,-.405,.79,.226)
        plates('Hips',.18,.55,.845,.216)
        # Shaped caparison over the ribcage, seat and saddle bows.
        for layer in range(3):
            rows=[]
            for i in range(21):
                t=i/10-1
                row=[]
                for j in range(33):
                    a=(j/16-1)*[2.04,1.38,.81][layer]
                    x=(.238+.012*layer)*sin(a)
                    z=.795+(.25+layer*.037+.042*t*t)*cos(a)-.115*(1-abs(t))**2*(a/2)**4
                    row.append((x,.066+t*[.31,.27,.228][layer],z))
                rows.append(row)
            sheet('Spine',5 if layer==0 else 4,rows)
            for line in [rows[0],rows[-1],[row[0] for row in rows],[row[-1] for row in rows]]:
                trim('Spine',line,.007)
            if layer==2:
                for line in [rows[0],rows[-1]]:
                    trim('Spine',line,.037,4);trim('Spine',[(x,y,z+.032) for x,y,z in line],.007)
        for s in [-1,1]:
            pipe('Head',3,[(s*x,y,z) for x,y,z in [(.073,-1.008,.873),(.079,-1.03,.836),(.084,-1.039,.769),(.081,-1.027,.7),(.077,-.99,.642)]],[.024,.027,.02,.011,.0005],12)
            trim('Head',[(s*.055,-1.0,.943),(s*.125,-.963,.999),(s*.163,-.895,1.004),(s*.17,-.79,.954)],.016)
            for i in range(4):
                pipe('Head',0,[(s*.124,-.901,.943-i*.036),(s*.17,-.84,.953-i*.042),(s*.202,-.726,.964-i*.062),(s*.209,-.61,.995-i*.086)],[.022,.049,.038,.0005])
            for limb,y,z in [('Front_Lower_',-.345,.315),('Hind_Pastern_',.76,.166)]:
                b=limb+('L' if s>0 else 'R')
                for i in range(3):
                    zz=z+i*.046
                    path=[(.11*s,y,zz-.02),(.11*s,y,zz+.019),(.11*s,y,zz+.025)]
                    pipe(b,0,path,[.068,.074,.073],12)
                    pipe(b,1,path[1:],[.075,.075],12)
        gem('Head',(0,-.973,.995),.041)
        # Raised lunar diadem between the ears
        trim('Head',[(.078*cos(i*.235-.68),-.909,1.097+.078*sin(i*.235-.68)) for i in range(20)],.012)
    else:
        plates('Chest',.323,-.442,1.253,.32)
        plates('Hips',.329,.556,1.361,.292)
        for i in range(8):
            t=(i-3.5)/7
            path=[(t*.073,-1.182,2.152),(t*.108,-1.092,2.318),(t*.11,-.92,2.38-abs(t)*.053),(t*.142,-.734,2.28-abs(t)*.09),(t*.184,-.634,2.055+t*.147)]
            pipe('Head',5 if i%3 else 1,path,[.017,.032,.032,.022,.001])
        gem('Head',(0,-1.286,2.08),.056)
    me=bpy.data.meshes.new('Barding')
    me.from_pydata(verts,[],faces)
    for m in mats:
        m.use_backface_culling=False
        me.materials.append(m)
    for p,i in zip(me.polygons,indices):
        p.material_index=i;p.use_smooth=i not in (1,2)
    ob=bpy.data.objects.new('Barding',me)
    bpy.context.collection.objects.link(ob)
    ob.parent=rig;ob.matrix_parent_inverse=rig.matrix_world.inverted()
    for name,group in bones.items():
        ob.vertex_groups.new(name=name).add(group,1,'REPLACE')
    ob.modifiers.new('Rig','ARMATURE').object=rig
    rig.data.pose_position='POSE'
    for track in list(rig.animation_data.nla_tracks):
        if track.name not in ('Idle','Run','Gallop'):rig.animation_data.nla_tracks.remove(track)

def mounts():
    for key,cat in [('white',True),('war',False)]:
        body=load(key)
        reduce(body,31000 if cat else 38000)
        barding(body,cat)
        save('starstripe' if cat else 'destrier',True)

kit()
mounts()
