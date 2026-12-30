"""Shared geometry, glTF export, and Cycles studio. Coordinates in metres, front = -Y."""
from math import *
import os, sys, random
from pathlib import Path
from collections import defaultdict
from contextlib import contextmanager
import bpy
from mathutils import Vector as V, Matrix, Euler

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / 'public/models'
PREV = ROOT / 'blender/previews'
MODELS.mkdir(parents=True, exist_ok=True)
PREV.mkdir(parents=True, exist_ok=True)
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
HI = '--hero' in args
pi2 = pi*2
Z = V((0,0,1))
X = V((1,0,0))
Y = V((0,1,0))
def rad(a): return a*pi/180
def color(h):
    if not isinstance(h, str): return h
    return tuple(((int(h[i:i+2],16)/255. + .055)/1.055)**2.4 for i in (0,2,4))
def material(name, h, rough=.49, metal=.24, emit=0, glow=None):
    m=bpy.data.materials.new(name)
    if not m.use_nodes: m.use_nodes=True
    bs=m.node_tree.nodes.get("Principled BSDF")
    m.diffuse_color=bs.inputs['Base Color'].default_value=(*color(h),1)
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    if emit:
        bs.inputs['Emission Color'].default_value=(*color(glow or h),1)
        bs.inputs['Emission Strength'].default_value=emit
    mats[name]=m
    return m

def init(seed=71):
    global nodes, parts, active, font, mats, basis
    bpy.ops.wm.read_factory_settings(use_empty=True)
    nodes={}; parts={}; mats={}; active='body'; font=None
    basis=Matrix.Identity(4)
    random.seed(seed)
    # Author all surfaces in sRGB.
    for p in [
      ('void','080b12',.8,.02),('coal','171b23',.6,.18),('rubber','24252d',.74,.08),
      ('gun','303744',.4,.65),('edge','606777',.31,.7),('alloy','969da8',.28,.79),
      ('mirror','b2b3ba',.19,.86),('enamel','a7b3b4',.45,.28),('mist','637789',.43,.45),
      ('ceramic','d0cdc2',.38,.17),('porcelain','e4ded4',.28,.07),
      ('danger','ce253d',.43,.25),('oxide','802136',.49,.27),('wine','401523',.4,.23),
      ('stain','46101d',.23,.19),('brass','cb855a',.36,.63),('caution','f3a049',.46,.31),
      ('ocean','287586',.48,.4),('blue','274257',.46,.45),('silverblue','536679',.43,.52),
      ('red','f6153c',.23,.1,5.8),('crimson','e20b26',.31,.15,2.4),
      ('laser','ff756e',.24,.16,12,'ff262b'),('ice','29e3f3',.24,.17,4),
      ('aqua','1aafcd',.28,.15,2),('white','d4f3ff',.28,.17,4.8),
      ('purple','b471fa',.23,.17,3.5),('gold','ff9836',.37,.12,3.4)
    ]: material(*p)
    node('body',(0,0,0),None)

def node(name, pos, parent='body'):
    global active
    nodes[name]=(basis@V(pos),parent)
    parts[name]=([],[],[],[])
    active=name
def use(name='body'):
    global active
    active=name

@contextmanager
def transform(loc=(0,0,0),rot=(0,0,0),scale=(1,1,1)):
    global basis
    old=basis
    R=Euler(rot).to_matrix() if isinstance(rot,(tuple,list)) else rot
    basis=basis @ Matrix.Translation(V(loc)) @ R.to_4x4() @ Matrix.Diagonal((*scale,1))
    yield
    basis=old

def mesh(m,vs,fs,smooth=False):
    v,f,a,s=parts[active]; off=len(v)
    if basis.determinant()<0: fs=[tuple(reversed(face)) for face in fs]
    v.extend([basis@V(p) for p in vs])
    f.extend([tuple(i+off for i in face) for face in fs])
    if isinstance(m,list): a.extend(m)
    else: a.extend([m]*len(fs))
    if isinstance(smooth,list): s.extend(smooth)
    else: s.extend([smooth]*len(fs))

def bridge(m,rings,caps=True,smooth=True,cyclic=False,flip=False):
    n=len(rings[0]); count=len(rings)
    faces=[]; flags=[]
    for k in range(count-1+int(cyclic)):
        for j in range(n):
            i=(j+1)%n; u=k*n; v=(k+1)%count*n
            faces.append((u+j,u+i,v+i,v+j)); flags.append(smooth)
    if caps:
        faces+=[tuple(reversed(range(n))),tuple(range((count-1)*n,count*n))]
        flags+=[False,False]
    mesh(m, [p for r in rings for p in r], [tuple(reversed(f)) for f in faces] if flip else faces, flags)

def box(m,c,size,b=0,rot=None):
    # One segment chamfer, flat-shaded faces and thin catchlights on the edges.
    x,y,z=[s*.5 for s in size]
    if rot is not None:
        with transform(c,rot): box(m,(0,0,0),size,b)
        return
    if not b:
        bridge(m,[[(c[0]+x*i,c[1]+y*j,c[2]+z*k) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))] for k in (-1,1)],smooth=False)
        return
    b=min(b,min(x,y,z)*.96)
    vs=[]; idx={}; fs=[]
    for i in (-1,1):
        for j in (-1,1):
            for k in (-1,1):
                signs=(i,j,k)
                for a in range(3):
                    idx[i,j,k,a]=len(vs)
                    vs.append(V((c[0]+(x-b*(a!=0))*i,c[1]+(y-b*(a!=1))*j,c[2]+(z-b*(a!=2))*k)))
                fs.append([idx[i,j,k,a] for a in range(3)])
    for a in range(3):
        def ix(k,i,j,w):
            p=[0]*3; p[a]=k; p[(a+1)%3]=i; p[(a+2)%3]=j
            return idx[(*p,w)]
        for h in (-1,1):
            fs.append([ix(h,i,j,a) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))])
            for l in (-1,1):
                fs.append([ix(k,h,l,(a+d)%3) for k,d in ((-1,1),(1,1),(1,2),(-1,2))])
    for f in fs:
        v0,v1,v2=[vs[i] for i in f[:3]]
        if (v1-v0).cross(v2-v0).dot(v0-V(c))<0: f.reverse()
    mesh(m,vs,fs)

def panel(m,outline,y,depth):
    """Extruded x,z outline for armour plates."""
    poly=list(outline)
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,poly[1:]+poly[:1]))<0: poly.reverse()
    bridge(m,[[(x,y+k*depth/2,z) for x,z in poly] for k in (1,-1)],smooth=False)
def rim(m,c,size,cut=.05):
    x,y,z=c; w,d,h=size; w/=2; h/=2; k=min(cut,w*.9,h*.9)
    panel(m,[(x+u,z+v) for u,v in ((-w+k,-h),(w-k,-h),(w,-h+k),(w,h-k),(w-k,h),(-w+k,h),(-w,h-k),(-w,-h+k))],y,d)
def lathe(m,rows,n=16,smooth=True,off=0,caps=True,power=1):
    """Rows = (height, radiusX, radiusY, xShift, yShift)."""
    rings=[]
    for r in rows:
        z,a,b,x,y=(list(r)+[0,0,0])[:5]
        def exp(t): return copysign(abs(t)**power,t)
        rings.append([(x+a*exp(cos(pi2*i/n+off)),y+(b or a)*exp(sin(pi2*i/n+off)),z) for i in range(n)])
    bridge(m,rings,caps,smooth)
def ball(m,c,r,n=12,q=7,rot=None,power=1):
    if type(r) in (float,int): r=(r,)*3
    with transform(c,rot or (0,0,0)):
        rows=[]
        for i in range(q+1):
            t=(i/q-.5)*(pi-.002); u=cos(t)**power
            rows.append((r[2]*copysign(abs(sin(t))**power,t),r[0]*u,r[1]*u))
        lathe(m,rows,n,power=power)
def sweep(m,ps,r,n=8,smooth=True,closed=False,caps=True):
    ps=list(map(V,ps)); rings=[]
    v=None
    for i,p in enumerate(ps):
        d=ps[(i+1)%len(ps) if closed else min(i+1,len(ps)-1)]-ps[i-1 if closed else max(0,i-1)]
        d.normalize()
        if v==None: v=X if abs(d.x)<.92 else Y
        u=v.cross(d).normalized(); v=d.cross(u).normalized()
        a=r[i] if isinstance(r,list) else r
        w,h=a if isinstance(a,tuple) else (a,a)
        rings.append([p+u*(w*cos(pi2*j/n))+v*(h*sin(pi2*j/n)) for j in range(n)])
    bridge(m,rings,caps and not closed,smooth,closed)
def rod(m,a,b,r,n=10,smooth=True):
    sweep(m,[a,b],r,n,smooth)
def cyl(m,c,r,h,n=16,rot=None,smooth=True):
    a=Euler(rot).to_matrix()@Z if rot else Z
    rod(m,V(c)-a*h/2,V(c)+a*h/2,r,n,smooth)
def torus(m,c,R,r,rot=(0,0,0),n=24,q=7,start=0,end=pi2):
    loop=end-start>pi2-.0001
    with transform(c,rot):
        ps=[(R*cos(start+(end-start)*i/n),R*sin(start+(end-start)*i/n),0) for i in range(n+int(not loop))]
        sweep(m,ps,r,q,closed=loop)
def curve_path(ps,steps=4):
    p=list(map(V,ps)); pts=[]
    for i,(b,c) in enumerate(zip(p,p[1:])):
        a,d=p[max(i-1,0)],p[min(i+2,len(p)-1)]
        for j in range(steps):
            t=j/steps
            pts.append((2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)*.5)
    return pts+[p[-1]]
def cable(m,ps,r,n=7,steps=3):
    pts=curve_path(ps,steps)
    if isinstance(r,list):
        r=[r[i]+(r[i+1]-r[i])*j/steps for i in range(len(ps)-1) for j in range(steps)]+[r[-1]]
    sweep(m,pts,r,n)

def label(m,text,c,height,depth=.002,rot=(pi/2,0,0),space=1):
    global font
    if font is None: font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
    cr=bpy.data.curves.new('Text',type='FONT'); cr.body=text; cr.align_x='CENTER'; cr.align_y='CENTER'
    cr.font=font; cr.size=height*2.03; cr.space_character=space; cr.resolution_u=2; cr.extrude=depth*.5
    ob=bpy.data.objects.new('Text',cr); bpy.context.collection.objects.link(ob)
    dg=bpy.context.evaluated_depsgraph_get()
    tmp=ob.evaluated_get(dg)
    geo=tmp.to_mesh()
    with transform(c,rot):
        mesh(m,[v.co for v in geo.vertices],[tuple(p.vertices) for p in geo.polygons])
    tmp.to_mesh_clear()
    bpy.data.objects.remove(ob, do_unlink=True); bpy.data.curves.remove(cr)

def build(prefix=''):
    objects={}
    for name,(v,f,a,s) in parts.items():
        pos,parent=nodes[name]
        geo=None
        if v:
            geo=bpy.data.meshes.new(prefix+name)
            geo.from_pydata([tuple(p-pos) for p in v],[],f)
            keys=list(dict.fromkeys(a))
            for k in keys: geo.materials.append(mats[k])
            ids={k:i for i,k in enumerate(keys)}
            geo.polygons.foreach_set('material_index',[ids[k] for k in a])
            geo.polygons.foreach_set('use_smooth',s)
            geo.update()
        obj=bpy.data.objects.new(prefix+name,geo)
        bpy.context.collection.objects.link(obj)
        if parent:
            obj.parent=objects[parent]; obj.location=pos-nodes[parent][0]
        else: obj.location=pos
        objects[name]=obj
    bpy.context.view_layer.update()
    return objects

def export(name):
    bpy.ops.export_scene.gltf(filepath=str(MODELS/(name+'.glb')),export_format='GLB',
          export_animations=False,export_cameras=False,export_lights=False,
          export_tangents=False,export_texcoords=False,export_yup=True,export_materials='EXPORT')

def lamp(c,aim,tint,power,size=1,kind='AREA',width=None):
    data=bpy.data.lights.new('Studio',kind)
    data.energy=power; data.color=color(tint)
    ob=bpy.data.objects.new('Studio',data); bpy.context.collection.objects.link(ob)
    ob.location=c; ob.rotation_euler=(V(aim)-V(c)).to_track_quat('-Z','Y').to_euler()
    if kind=='AREA':
        data.shape='DISK'; data.size=size
        if width: data.shape='RECTANGLE'; data.size_y=width
    else: data.shadow_soft_size=size
    return ob

def camera(c,aim,lens=50,roll=0):
    cam=bpy.data.cameras.new('Lens'); cam.lens=lens; cam.clip_start=.015
    obj=bpy.data.objects.new('Lens',cam); bpy.context.collection.objects.link(obj)
    obj.location=c; obj.rotation_euler=(V(aim)-V(c)).to_track_quat('-Z','Y').to_euler()
    obj.rotation_euler.rotate_axis('Z',roll)
    bpy.context.scene.camera=obj
    return cam
def studio(w,h,samples=12,back='222238',power=.55):
    sc=bpy.context.scene
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'
    sc.cycles.samples=samples; sc.cycles.use_denoising=True
    sc.cycles.max_bounces=4; sc.cycles.diffuse_bounces=2; sc.cycles.glossy_bounces=2
    sc.cycles.sample_clamp_indirect=3.5
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.resolution_percentage=100
    sc.world=bpy.data.worlds.new('Night'); sc.world.use_nodes=True
    bg=sc.world.node_tree.nodes.get('Background'); bg.inputs[0].default_value=(*color(back),1)
    bg.inputs[1].default_value=power
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.render.image_settings.file_format='PNG'
    return sc
def render(path):
    bpy.context.scene.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)
def preview(name,view):
    # Place camera and lights relative to this particular model.
    c,aim,*extra=view
    scale=(V(aim)-V(c)).length/4
    lens=extra[0] if extra else 52
    fast='--quick' in args
    sc=studio(400 if fast else 720,400 if fast else 720,4 if fast else 12,'292c42',.65)
    camera(c,aim,lens)
    base=bpy.data.materials.new('Backdrop');base.use_nodes=True
    bs=base.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color('151a27'),1); bs.inputs['Roughness'].default_value=.68
    bpy.ops.mesh.primitive_plane_add(size=300,location=(0,0,{'grip':-.41,'claw':-.5,'ceiling':-30,'tube':-1.116,'sign':-1.207,'lamp':-30,'cables':-30}.get(name,-.014)))
    bpy.context.object.data.materials.append(base)
    t=V(aim)
    def key(p,col,pow,size): lamp(t+V(p)*scale,t,col,pow*scale**2,size*scale)
    key((-2,-2.7,3.5),'c1e4ff',255,2.7)
    key((1.5,-3,1),'d3e0fa',65,2)
    key((2.1,.85,1.7),'ff194a',425,1.8)
    key((-2.1,1.65,.45),'2ef5ff',356,1.6)
    key((0,3,4.1),'617dbc',185,2)
    if name in ('ceiling','lamp','cables'): key((-1.,-1.9,-3.5),'cae1ff',360,2.2)
    render(PREV/(name+'.png'))

def run(spec):
    targets=[a for a in args if not a.startswith('--')]
    for name,(make,view,*pose) in spec.items():
        if targets and name not in targets: continue
        print('Making',name,flush=True)
        init(); make(); obs=build()
        if '--preview' not in args: export(name)
        if '--export' not in args:
            if pose: pose[0](obs)
            preview(name,view)
