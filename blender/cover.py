"""Render the title screen in Cycles from the same model sources as the game.
blender -b --python blender/cover.py -- --hero --final
"""
import sys,os
sys.path.insert(0,os.path.dirname(__file__))
import forge as F
from forge import *
import ghost as g, architecture as a, props as p

def hall():
    node('set',(0,0,0),None)
    with transform((-.85,0,0),(0,0,rad(8))):
        for j in range(3):
            y=j*4+.302
            with transform((0,y,0)):
                a.floor();a.ceiling()
                for k in [-1,1]:
                    with transform((k*2,0,0),(0,0,k*-pi/2)): a.wall()
                with transform((0,1,3.43)): a.cables()
                with transform((0,-1.1,3.39)): a.ceiling_light()
        with transform((0,5.235,0)): a.doorframe()
        label('red','逃  生  通  道',(0,4.819,3.106),.32)
        with transform((0,9.631,0)): a.doorframe()
        for i in range(7):
            z=2.614+random.uniform(-.569,.377)
            x=random.uniform(-1.839,-.093)
            y=random.uniform(1.357,7.1)
            with transform((x,y,z),(0,random.uniform(-.452,.452),random.uniform(-.328,.18))):
                g.charm((0,0,0),(0,0,0),random.uniform(.338,.761))
                rod('rubber',(0,0,0),(0,0,.948),.003)
        for k in [-1,1]:
            for i in range(3):
                with transform((k*1.72,1.513+i*2.6,1.521),(0,0,k*-pi/2)):a.tube()
        for x in [1.68,1.827]:
            with transform((x,-.201,1.564),(0,.391,-.548)): a.tube()
        with transform((1.49,3.19,1.816),(0,0,-.83),(.78,.78,.78)): a.sign()
        for j in range(7):
            cable('rubber',[(-2,3.1+j*.056,2.036),(-.938,3.29,2.305+j*.047),(-.111,3.414,2.52+j*.064),(1.423,3.196,2.214+j*.054),(2,3.309,3.412)],.021)
def grade():
    # procedural worn lacquer, cracks in paint, grease, and an etched roughness map.
    for name,mat in F.mats.items():
        t=mat.node_tree; bs=t.nodes.get('Principled BSDF')
        if bs.inputs['Emission Strength'].default_value>.001: continue
        def n(typ): return t.nodes.new('ShaderNode'+typ)
        def wire(a,b): t.links.new(a,b)
        vec=n('TexCoord').outputs['Object']
        scale=1
        if name in ('hair','silk','cowl','cloak'):
            mapping=n('VectorMath'); mapping.operation='MULTIPLY'
            mapping.inputs[1].default_value=(1.,1.,.252)
            wire(vec,mapping.inputs[0]); vec=mapping.outputs[0]
        def noise(k,d=5,rough=.631):
            f=n('TexNoise'); wire(vec,f.inputs['Vector'])
            f.inputs['Scale'].default_value=k; f.inputs['Detail'].default_value=d; f.inputs['Roughness'].default_value=rough
            return f.outputs['Fac']
        def ramp(f,values):
            ra=n('ValToRGB'); wire(f,ra.inputs[0]); elems=ra.color_ramp.elements
            for j,(x,v) in enumerate(values):
                item=elems[j] if j<2 else elems.new(x)
                item.position=x;item.color=(*v,1)
            return ra.outputs[0]
        micro=noise(435,4,.579)
        major=noise(26,8,.755)
        var=noise(105,6,.724)
        base=bs.inputs['Base Color'].default_value[:3]
        def tone(f): return tuple(i*f for i in base)
        if name in ['bone','tooth','ceramic']:
            tint=ramp(major,[(.322,color('1b070e')),(.376,color('55272c')),(.423,tone(.246)),(.491,tone(.813)),(.629,tone(1.032))])
        else:
            tint=ramp(major,[(.283,tone(.082)),(.458,tone(.633)),(.62,tone(1.16)),(.734,tone(2))])
        wire(tint,bs.inputs['Base Color'])
        rough=bs.inputs['Roughness'].default_value
        wire(ramp(var,[(.316,(rough*.24,)*3),(.765,(min(.931,rough*1.472),)*3)]),bs.inputs['Roughness'])
        last=None
        for fact,amount,strength in [(major,.0027,.226),(micro,.00046,.318)]:
            bump=n('Bump'); bump.inputs['Strength'].default_value=strength; bump.inputs['Distance'].default_value=amount
            wire(fact,bump.inputs['Height'])
            if last: wire(last,bump.inputs['Normal'])
            last=bump.outputs[0]
        wire(last,bs.inputs['Normal'])
def glare(sc):
    ng=bpy.data.node_groups.new('Halation','CompositorNodeTree');sc.compositing_node_group=ng
    ng.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    output=ng.nodes.new('NodeGroupOutput')
    current=ng.nodes.new('CompositorNodeRLayers').outputs['Image']
    for threshold,strength,size in [(1.1,.59,.25),(2.5,.406,.73)]:
        glow=ng.nodes.new('CompositorNodeGlare');glow.inputs['Type'].default_value='Fog Glow'
        for k,v in [('Size',size),('Threshold',threshold),('Strength',strength),('Saturation',1.32)]:
            glow.inputs[k].default_value=v
        ng.links.new(current,glow.inputs[0]); current=glow.outputs[0]
    ng.links.new(current,output.inputs[0])
def pose(o):
    o['body'].location=(.391,.022,0)
    o['spine'].rotation_euler=(.337,-.022,.174)
    o['face'].rotation_euler=(.077,-.213,-.391)
    o['mandible'].rotation_euler.x=.18
    o['armL'].rotation_euler=(-1.222,.113,-.281)
    o['forearmL'].rotation_euler=(-1.101,-.138,-.163)
    o['armR'].rotation_euler=(-.45,-.875,-.138)
    o['forearmR'].rotation_euler.x=-.436

def lighting():
    cen=(.354,-.21,1.80)
    lamp((-.382,-.906,2.643),cen,'8ad6e2',17,.68,width=.351)
    lamp((.462,-1.031,1.349),cen,'6ac7ff',1.82,.55)
    lamp((.892,.087,2.238),cen,'ff0532',162,.109,width=.866)
    lamp((.071,.524,2.024),cen,'08deff',32,.424,width=1.78)
    lamp((.663,-.531,1.863),cen,'ff0429',1.63,.32)
    lamp((.211,-.421,1.769),cen,'ff000c',.092,.044,kind='POINT')
    lamp((.361,-.439,1.749),cen,'ff0005',.075,.043,kind='POINT')
    lamp((-.072,-.411,1.397),cen,'05d5f6',3.04,.112,width=.027)
    lamp((.786,-.523,1.862),cen,'fe0233',4.1,.1,width=.017)
    lamp((.672,-.14,1.277),cen,'ff053b',6.2,.175,width=.151)
    lamp((-.87,3.688,1.816),(-.082,5.532,1.031),'17d3ff',271,1.524,kind='POINT')
    lamp((-2.297,2.638,1.782),(-.076,1.13,1.141),'ff0826',65,.41,kind='POINT')
    lamp((-.215,8.52,1.652),(-1.,4.5,1.316),'fd0c35',490,.862,kind='POINT')

def mist():
    gas=bpy.data.materials.new('haze');gas.use_nodes=True
    nodes=gas.node_tree.nodes
    nodes.remove(nodes.get('Principled BSDF'))
    vol=nodes.new('ShaderNodeVolumeScatter')
    vol.inputs['Color'].default_value=(.533,.709,.782,1)
    vol.inputs['Density'].default_value=.043
    vol.inputs['Anisotropy'].default_value=.36
    gas.node_tree.links.new(vol.outputs[0],nodes.get('Material Output').inputs['Volume'])
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,4.426,1.88))
    ob=bpy.context.object;ob.scale=(5.54,9.095,3.96);ob.data.materials.append(gas)

def main():
    init()
    g.ghost()
    use('face')
    with transform((0,-.041,1.818),scale=(.147,.147,.147)):
        random.seed(321)
        for k in [-1,1]:
            with transform(scale=(k,1,1)):
                for i in range(140 if HI else 27):
                    t=random.random()
                    u=random.uniform(-.133,.133)
                    m=random.choice(['hair','hair','rubber','silk','gun'])
                    r=random.uniform(.003,.009)
                    f=1+random.uniform(-.143,.123)
                    cable(m,[(.04,-.486,1.388),(.241+u,-.694,1.292+u),(.331+t*.486,-.86,1.011+u),(.574+t*.41,-.871,.671+u),
                      (.744+t*.482,-.69,.469+u),(.966+t*.48,-.522,-.31+u),(1.038+u,-.627,-1.217*f),
                      (1.162+t*.479,-.817,-1.851*f),(1.468+t*.658,-.982,-2.441*f)],
                      [r,r,r,r,r,r*.862,r*.827,r*.621,.001],5,4)
                for i in range(44 if HI else 6):
                    t=random.uniform(.0,.41)
                    r=random.uniform(.002,.009)
                    cable('hair',[(.16,-.75,1.28),(.384+t,-.98,.679+t),(.73+t,-.835,.341+t),(.953+t,-.648,.215+t),
                      (1.565+t,-.332,.136+t),(2.277+t,-.211,.181+2*t),(3.18+t,-.127,-.365+3*t)],
                      [r,r,r,r,r,r*.8,.001],5,4)
    hall()
    random.seed(717)
    for i in range(152):
        u=random.uniform(-.27,2.98)
        x=random.uniform(-1.75,.97)
        z=random.uniform(.618,2.85)
        l=random.uniform(.00071,.0091)
        with transform((x,u,z),(.167,.723+random.random(),.028)):
            box(random.choice(['crimson','crimson','ice','alloy','ceramic','coal']),(0,0,0),(l*.468,l*.324,l))

    obs=build()
    pose(obs);mist()
    lighting()
    final='--final' in args
    w=2560 if final else (1408 if '--study' in args else 896)
    sc=studio(w,w*9//16,20 if final else (12 if '--study' in args else 5),'120d19',.21)
    sc.cycles.max_bounces=3;sc.cycles.diffuse_bounces=1
    cam=camera((0,-1.56,1.56),(0,0,1.782),27.5,rad(-2))
    cam.dof.use_dof=True;cam.dof.focus_distance=1.18;cam.dof.aperture_fstop=2.24
    F.mats['white'].node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.165
    F.mats['ice'].node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=1.15
    sc.view_settings.look='AgX - High Contrast'
    grade();glare(sc)
    render(os.environ.get('HAUNTED_TITLE_PNG','/tmp/house-title.png'))
if __name__=='__main__': main()
