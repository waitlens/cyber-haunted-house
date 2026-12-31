"""Title still. Shoot the actual 407 model on a short section of corridor in Cycles.
blender -b --python blender/cover.py -- --hero --final
"""
import sys, os
sys.path.insert(0,os.path.dirname(__file__))
import forge as F
from forge import *
from details import seal, nail
import ghost as g, architecture as a, venue


def hall(hand=True):
    node('set',(0,0,0),None)
    with transform((-.864,0,0),(0,0,rad(-7))):
        # Mostly dark, consecutive bays gradually fill with suspended dust.
        for j in range(4):
            y=j*4+.534
            with transform((0,y,0)):
                a.floor();a.ceiling()
                for k in [-1,1]:
                    with transform((k*2,0,0),(0,0,k*-pi/2)):
                        a.wall()
                        if k==-1 and j!=2:
                            with transform((.134,-.143,1.94)): a.window()
                        else:
                            with transform((0,-.132,0)): a.apartment()
                        for i in [-1,1]:
                            if random.random()<.76: seal((1.34*i,-.118,2.382),.68,i*.372,-.163)
                if j!=2:
                    with transform((0,.36,3.53)): a.ceiling_light()
                    with transform((0,1.027,3.507)): a.cables()
        for y in (6.311,12.744):
            with transform((0,y,0)):
                a.doorframe()
                label('paper','西  廊',(0,-.312,3.123),.247)
        with transform((0,14.195,1.217)): a.window()
        with transform((0,5.219,2.423)): venue.prayers()
        for i in (-1,1):
            with transform((i*1.61,3.273,2.453)): venue.lantern()
        for j in range(4):
            cable('iron',[(-2,3.12+j*.068,2.513),(-1.121,3.223,2.71+j*.031),(.411,3.297,2.528+j*.089),(2,3.31,3.341)],.016)

    # The near side of the sliding door is deliberately close to the lens.
    x,y=.493,-.291
    box('tea',(x+.426,y+.071,1.365),(.831,.103,2.73))
    box('cedar',(x+.077,y+.035,1.365),(.15,.089,2.73),.004)
    for i in range(4):
        box('elm',(x+.135+i*.034,y+.011,1.366),(.012,.023,2.73),.002)
    box('walnut',(x+.027,y+.012,1.37),(.054,.061,2.738),.003)
    box('tea',(x+.036,y-.017,1.37),(.013,.018,2.738),.003)
    # A cracked enamel plate and one strip of paper pinned askew.
    with transform((x+.127,y-.026,1.666),(0,-.048,0)):
        box('enamel',(0,0,0),(.184,.013,.08),.005)
        box('patina',(0,-.007,0),(.169,.004,.066),.003)
        label('rice','407',(0,-.011,0),.056)
        for s in (-1,1): nail(.073*s,-.009,0,.004)
    seal((x+.15,y-.039,1.564),.327,.176,-.047,'saffron')
    nail(x+.15,y-.043,1.553,.006)
    for i in range(36):
        px=x+random.uniform(.014,.14)
        z=random.uniform(1.172,1.738)
        rod(random.choice(['bark','elm']),(px,y-.012,z),
            (px+random.uniform(-.005,.005),y-.012,z-random.uniform(.001,.042)),[.00081,.0002],4)
    if hand:
        # The hand is posed around the jamb, nails digging into the wood.
        with transform((.438,-.331,1.223),(.11,pi/2+.149,pi-.017)):
            g.fingers(.52)
            g.binding()
        cable('bone',[(.44,-.337,1.223),(.412,-.31,1.212),(.415,-.269,1.176),(.527,-.154,1.147)],
              [.025,.027,.033,.043],14,5)
        cable('thread',[(.406,-.378,1.238),(.419,-.362,1.202),(.442,-.344,1.153),
              (.45,-.362,1.057),(.433,-.344,.822)],.0019)
        cable('thread',[(.394,-.363,1.224),(.362,-.385,1.233),(.363,-.395,1.212),(.407,-.366,1.216),
             (.454,-.361,1.204),(.463,-.358,1.162),(.44,-.355,1.067),(.384,-.366,.833)],.0015)
    for i in range(486):
        p=(random.uniform(-1.53,.8),random.uniform(-.61,4.609),random.uniform(.539,2.82))
        ball(random.choice(['rice','paper','weave']),p,random.uniform(.001,.0031),5,3)


def pose(o):
    o['body'].location=(.389,0,0)
    o['spine'].rotation_euler=(.205,-.116,-.034)
    o['face'].rotation_euler=(-.122,-.351,-.223)
    o['mandible'].rotation_euler.x=.064
    o['armL'].rotation_euler=(-.422,.027,-.032)
    o['forearmL'].rotation_euler.x=-.074
    o['armR'].rotation_euler=(-.23,-.21,-.079)
    o['forearmR'].hide_render=True
    o['wristR'].hide_render=True
    # Slight tuck to let the folds spill over one another in the foreground.
    for v in o['armL'].data.vertices:
        v.co.y+=.004*sin(v.co.z*51+v.co.x*61)
    # Only gravity acts on the ends of loose strands as the head tilts.
    for v in o['face'].data.vertices:
        d=-v.co.z-.141
        drop=(d+sqrt(d*d+.004))*.5
        v.co.x-=.391*drop
        v.co.y-=.07*drop
    o['face'].data.update()


def haze():
    gas=bpy.data.materials.new('haze')
    if not gas.use_nodes: gas.use_nodes=True
    nodes=gas.node_tree.nodes
    nodes.remove(nodes.get('Principled BSDF'))
    vol=nodes.new('ShaderNodeVolumeScatter')
    vol.inputs['Color'].default_value=(.493,.611,.563,1)
    vol.inputs['Density'].default_value=.071
    vol.inputs['Anisotropy'].default_value=.371
    gas.node_tree.links.new(vol.outputs[0],nodes.get('Material Output').inputs['Volume'])
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,7.512,1.84))
    ob=bpy.context.object
    ob.scale=(7.12,14.941,3.799)
    ob.data.materials.append(gas)


def lighting():
    aim=(.336,-.205,1.528)
    lamp((-.463,-.673,2.107),aim,'c3d2a7',4.313,.367,width=.693)
    lamp((.311,-.752,1.5),aim,'cbccb1',.691,.331)
    lamp((.31,-.606,1.236),(.54,-.34,1.211),'dbcfaf',.311,.126)
    lamp((.112,-.612,1.784),(.288,-.246,1.577),'dde5d5',.398,.116)
    lamp((.69,-.607,1.736),(.471,-.396,1.51),'8aa491',.611,.132,width=.621)
    lamp((.827,.164,2.242),aim,'caa561',9.123,.163,width=.675)
    lamp((-.026,.488,1.737),aim,'accab2',13.3,.288,width=1.626)
    lamp((.282,-.418,1.887),(.39,-.332,1.25),'f9dcb0',.55,.394)
    lamp((-.715,1.833,2.62),(-.202,1.937,.651),'a8c8b6',33,.767)
    lamp((-.173,4.834,2.99),(-.081,4.967,.116),'d1dbc1',156,.186,width=1.727)
    lamp((-.871,3.371,1.832),(-.11,5.452,1.061),'cfb278',16,.412,kind='POINT')
    lamp((.514,9.224,1.328),(.111,5.032,1.33),'9abdac',281,1.589)


def finish(sc):
    # Ripples of moisture, pale translucence in the hands, soft halation on film.
    dress_materials()
    for name,mat in F.mats.items():
        bs=mat.node_tree.nodes.get('Principled BSDF')
        if name in ['wet','strand','lock','part']:
            bs.inputs['Roughness'].default_value=.322
            bs.inputs['Coat Weight'].default_value=.194
        if name in ['ash','bone','sinew']:
            bs.inputs['Subsurface Weight'].default_value=.103
            bs.inputs['Subsurface Scale'].default_value=.004
        if name in ['tile','tileDark','tilePale','grout']:
            bs.inputs['Roughness'].default_value=.156
            bs.inputs['Coat Weight'].default_value=.366
        if name in ['opal','glowPaper']: bs.inputs['Emission Strength'].default_value=.093
        if name=='fluorescent': bs.inputs['Emission Strength'].default_value=9.64
    ng=bpy.data.node_groups.new('Halation','CompositorNodeTree')
    sc.compositing_node_group=ng
    ng.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    output=ng.nodes.new('NodeGroupOutput')
    current=ng.nodes.new('CompositorNodeRLayers').outputs['Image']
    glow=ng.nodes.new('CompositorNodeGlare')
    glow.inputs['Type'].default_value='Fog Glow'
    for k,v in [('Size',.324),('Threshold',.655),('Strength',.423),('Saturation',.815)]:
        glow.inputs[k].default_value=v
    ng.links.new(current,glow.inputs[0])
    ng.links.new(glow.outputs[0],output.inputs[0])


def main():
    init()
    g.ghost()
    # Loose flyaway hairs, backlit against the deeper part of the hall.
    use('face')
    random.seed(44)
    with transform((0,-.066,1.564)):
        for s in [-1,1]:
            for i in range(51):
                a=random.uniform(-.946,.211)
                b=random.uniform(.047,.178)
                m=random.choice(['lock','part','wet','strand'])
                xy=[(0,.047,.144),(.05,-.022,.163),(.104,.116*a,.114),
                    (.124,.147*a,.028),(.116+b*.19,.187*a,-.149),
                    (.128+b*.453,.212*a,-.249),(.18+b*.263,.241*a,-.35),
                    (.188+b*.38,.24*a,-.511),(.163+b*.14,.274*a,-.603)]
                ps=[(s*x+random.uniform(-.011,.016),y+random.uniform(-.013,.012),
                     z+random.uniform(-.015,.015)) for x,y,z in xy]
                cable(m,ps,random.uniform(.00019,.00055),4,5)
    random.seed(78)
    hall()
    obs=build()
    pose(obs)
    haze()
    lighting()
    final='--final' in args
    w=2560 if final else (1408 if '--study' in args else 896)
    sc=studio(w,w*9//16,32 if final else (12 if '--study' in args else 5),'171b14',.12)
    sc.cycles.max_bounces=4
    sc.cycles.diffuse_bounces=2
    cam=camera((0,-1.504,1.442),(0,0,1.424),28.5,rad(-1.7))
    cam.dof.use_dof=True
    cam.dof.focus_distance=1.189
    cam.dof.aperture_fstop=3.17
    sc.view_settings.look='AgX - High Contrast'
    finish(sc)
    render(os.environ.get('HAUNTED_TITLE_PNG','/tmp/house-title.png'))


if __name__=='__main__': main()
