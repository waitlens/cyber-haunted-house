"""Performers in the lost tapes, in metres (+Z up, -Y forward).
blender -b --python blender/residents.py
Each action is one seamless loop. A joint, not a skinned mesh, carries each
rigid part so the GLB can share the house's indexed geometry and atlas.
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import forge as F
from forge import *
from details import seal, tassel
import ghost, people


def paper_hand():
    # The fingers are folded in three. Small crimson stitches run through the
    # back of the hand, where the square bamboo armature shows through.
    box('pith',(0,0,.139),(.035,.035,.314),.003)
    lathe('rice',[(-.103,.055,.022,.002,-.002),(-.065,.054,.025),(.006,.034,.02),(.05,.031,.018)],8,False,power=.52)
    for i in range(4):
        x=-.037+i*.025
        d=(i-1.39)*.008
        l=[.104,.123,.11,.082][i]
        sweep('rice',[(x,0,-.084),(x+d,.009,-.115),(x+1.7*d,.008,-.1-l*.54),
            (x+2*d,-.019,-.096-l*.84),(x+1.8*d,-.042,-.1-l)],
            [.016,.015,.013,.011,.005],4,False)
        rod('ochre',(x+1.6*d,.021,-.1-l*.54),(x+2*d,-.01,-.096-l*.84),.002,4)
        rod('cinnabar',(x-.007,.024,-.07),(x+.007,.023,-.053),.0018,4)
    sweep('paper',[(-.026,0,-.021),(-.064,-.018,-.047),(-.086,-.053,-.091),(-.084,-.073,-.117)],
          [.024,.023,.014,.008],5,False)
    for z,w,h,m in [(.021,.078,.033,'ochre'),(.048,.081,.027,'ink'),(.061,.082,.208,'cinnabar')]:
        lathe(m,[(z,w,w*.9),(z+h,w*.929,w*.881)],8,False,power=.68)
    with transform((0,.091,.04),(0,0,pi)): seal((0,0,0),.119,-.07,.03)


def paper():
    """A full-sized attendant in a cut-paper robe, pasted over a split reed frame."""
    material('vermilion','a63121',.87,0,tex='paper')
    material('folded','68251c',.88,0,tex='paper')
    material('burnt','3e2f24',.89,0,tex='paper')
    node('waist',(0,0,.906))
    for s,side in [(-1,'L'),(1,'R')]:
        node('shin'+side,(s*.121,0,.756),'waist')
        with transform((s*.121,0,0)):
            box('ink',(0,-.043,.067),(.144,.277,.103),.013)
            box('rice',(0,-.043,.017),(.156,.286,.024),.004)
            lathe('ink',[(.083,.073,.09),(.133,.072,.078),(.507,.09,.094),(.762,.087,.102)],8,False,power=.65)
            for h in [.129,.172]: box('ochre',(0,-.082,h),(.117,.011,.019))
    use('waist')
    # Double layered skirt. Tears separate the panels above two scorched hems.
    lathe('folded',[(.354,.272,.186),(.613,.254,.153),(.953,.191,.14)],12,False,power=.73)
    for i in range(16):
        a=i*pi2/16
        bottom=.387+random.random()*.045
        rimpts=[]
        for j in range(3):
            t=a+(j-1)*.198
            x,y=sin(t),-cos(t)
            rimpts.append((x*(.291+.019*(j%2)),y*(.195+.017*(j%2)),bottom+.01*(j%2)))
        mesh('vermilion' if i%2==0 else 'cinnabar',rimpts+
            [(x*.665,y*.728,.968) for x,y,z in rimpts],[(0,1,4,3),(1,2,5,4)])
        for x,y,z in rimpts[::2]:
            rod('burnt',(x,y,z),(x*.667,y*.731,.953),.0025,4)
        sweep('ochre',[(x,y,z+.023) for x,y,z in rimpts],.011,5,False)
    node('chest',(0,0,.943),'waist')
    lathe('vermilion',[(.893,.207,.142),(1.049,.182,.135),(1.311,.231,.145),
                        (1.378,.267,.133),(1.41,.146,.109)],12,False,power=.76)
    lathe('ink',[(.87,.223,.164),(.969,.217,.157),(1.006,.202,.151)],12,False,power=.74)
    lathe('ochre',[(.949,.224,.165),(.977,.218,.161)],12,False,power=.74)
    for s in [-1,1]:
        rod('pith',(s*.042,0,1.343),(s*.037,0,1.568),.017,6)
        sweep('ochre',[(0,-.132,1.401),(s*.131,-.146,1.284),(s*.122,-.139,1.121),
                         (s*.114,-.146,.989)],.009,5,False)
    lathe('ink',[(1.392,.112,.112),(1.444,.103,.097)],12,False,power=.72)
    for j in range(3):
        h=1.113+j*.063
        rod('ochre',(-.058,-.15,h),(.077,-.15,h+.011),.008,6)
        ball('gold',(.054,-.157,h+.009),.013,7,4)
    node('ribbon',(0,-.163,.974),'chest')
    seal((.01,-.175,.974),.505,.023,-.096,'saffron',True)
    for s in (-1,1):
        seal((s*.097,-.147,.944),.368,-s*.155,-.171,'paper',True)
    for s,side in [(-1,'L'),(1,'R')]:
        node('arm'+side,(s*.232,0,1.324),'chest')
        with transform((s*.254,0,1.32)):
            rod('pith',(0,0,.017),(0,0,-.376),.028,6)
            lathe('vermilion',[(-.245,.103,.112),(-.043,.095,.111),(.037,.078,.089)],8,False,power=.77)
            lathe('folded',[(-.237,.108,.117),(-.203,.108,.114)],8,False,power=.77)
            ball('bronze',(s*.038,0,-.25),(.041,.047,.044),8,5)
        node('elbow'+side,(s*.254,0,1.061),'arm'+side)
        with transform((s*.254,0,.796),(0,0,-s*.24),(s,1,1)):
            paper_hand()
    node('mask',(0,0,1.442),'chest')
    with transform((0,0,-.018)):
        people.portrait()
        # A second, darker smile laid across the original painted mouth.
        panel('ink',[(-.067,1.584),(-.026,1.572),(.016,1.568),(.062,1.593),
                     (.049,1.565),(.004,1.547),(-.041,1.562)],-.135,.008)
        for j in range(5):
            x=(j-2)*.017
            box('chalk',(x,-.141,1.566+x*x*6),(.012,.003,.006))
        for s in [-1,1]:
            for i in range(3):
                x=s*(.05+i*.009)
                sweep('ink',[(x,-.137,1.663),(x+s*.003,-.139,1.627),
                        (x-s*.002,-.13,1.594-.01*i)],[.0023,.0016,.0006],4)
            for j in range(4):
                a=(j+.4)*.393
                with transform((.074*s,-.1,1.825),(0,s*(.32+a),0)):
                    panel('cinnabar',[(-.013,0),(-.039,.095),(0,.128),(.031,.099),(.011,0)],0,.006)
                    rod('ochre',(0,-.006,0),(0,-.006,.119),.003,4)
            tassel((s*.184,-.073,1.761),1.53)
        torus('ochre',(0,-.133,1.82),.038,.007,(pi/2,0,0),14,4)
        panel('cinnabar',[(0,1.848),(-.028,1.82),(0,1.793),(.028,1.82)],-.137,.018)
    use()


def crawler_hand():
    ghost.surfaces()
    with transform(scale=(1.03,1.14,1.22)):
        ghost.fingers(.342,hook=.52)
    lathe('ash',[(-.004,.035,.024),(.04,.033,.029),(.126,.042,.036),(.241,.051,.046),(.318,.04,.037)],13)
    for i in range(7):
        h=.03+i*.017; w=.038+i*.0017
        with transform((0,0,h),(.183*sin(3.231*i),.167*cos(6*i),.165)):
            lathe(['hem','weave','fold','dirty'][i%4],[(-.014,w,w*.88),(.011,w+.001,w*.901)],11)
    for s in (-1,1):
        cable('vein',[(s*.02,.021,-.033),(s*.016,.026,.019),(s*.018,.043,.094),
              (s*.012,.037,.147),(s*.012,.038,.23)],[.001,.002,.004,.002,.001],5,2)


def crawler():
    """An emaciated, low-slung figure. Elbows and ankles follow planted palms and knees."""
    ghost.surfaces()
    material('shale','48554f',.79,0,tex='cloth')
    material('livid','737d72',.79,0,tex='hemp')
    node('thorax',(0,.177,.422))
    with transform((0,.052,.443),(pi/2,0,0)):
        ghost.draped('shale',[(-.334,.186,.146,0,.79),(-.256,.213,.172,.01,.97),
             (-.169,.168,.136,-.036,1),(-.071,.161,.139,-.072,1),
             (.024,.194,.158,-.087,1),(.162,.231,.169,-.066,.92),
             (.244,.24,.146,-.024,.71),(.314,.195,.101,.006,.48),
             (.368,.077,.064,.031,.46)],11,38,.016,.025)
        for i in range(7):
            z=.247-i*.061
            y=-.169-.074*sin((z+.14)*6.1)
            cable('livid',[(-.15,y+.113,z-.044),(-.087,y+.031,z),(-.005,y,z+.008),
                  (.09,y+.03,z),(.149,y+.11,z-.047)],[.006,.012,.016,.014,.004],6,2)
        cable('hem',[(0,-.166,.236),(0,-.246,.102),(0,-.237,-.061),(0,-.155,-.174),
                    (0,-.151,-.301)],[.011,.016,.018,.012,.009],6,2)
    for s in (-1,1):
        for j in range(5):
            x=s*(.13+j*.014)
            cable('livid',[(x,.227,.404),(x*1.14,.338,.317),(x*1.48,.446,.173),
                  (x*1.71,.53+random.random()*.22,.061)],[.028,.023,.012,.002],5,2)
    lathe('ash',[(.363,.056,.073,0,-.209),(.421,.069,.092,0,-.311),(.534,.065,.083,0,-.395)],14)
    node('skull',(0,-.418,.516),'thorax')
    with transform((0,-.447,.543)):
        ghost.visage()
        # Slack black mouth, teeth and a jaw that jerks with the throat click.
        ball('socket',(0,-.097,-.096),(.058,.023,.071),16,11)
        ball('void',(0,-.116,-.107),(.048,.012,.058),16,10)
        for s in [-1,1]:
            ball('socket',(s*.044,-.106,.006),(.04,.016,.032),14,8,(0,-s*.22,s*.23))
            ball('void',(s*.041,-.119,.002),(.027,.011,.021),14,8)
            ball('sclera',(s*.04,-.13,.004),(.006,.003,.008),8,6)
            for i in range(2):
                x=s*(.034+.019*i)
                sweep('socket',[(x,-.12,-.012),(x-s*.006,-.112,-.036),
                        (x+s*.009,-.101,-.081)],[.005,.003,.0004],5)
        for i in range(-3,4):
            x=i*.0097
            rod('hem',(x,-.127,-.061),(x,-.13,-.079+.003*(i%2)),[.005,.0035],7)
        node('jaw',(0,-.049,-.053),'skull')
        sweep('ash',[(-.068,-.063,-.061),(-.048,-.079,-.14),(0,-.087,-.17),
               (.045,-.079,-.14),(.069,-.063,-.057)],[.018,.023,.027,.023,.018],9)
        cable('tip',[(-.05,-.112,-.122),(0,-.115,-.151),(.049,-.112,-.121)],.009,7)
        use('skull')
        # Clumps swept back from the forehead, with heavy snagged strands on either side.
        ball('wet',(0,.04,.081),(.119,.116,.109),19,11)
        for i in range(29):
            x=-1+i/14
            s=1 if x>=0 else -1
            h=random.uniform(-.329,-.21)
            pts=[(.097*x,-.092+.033*x*x,.097),(.117*x,-.033,.16-.045*x*x),
                  (.132*x,.061,.171-.042*x*x),(.165*x,.15,.122),
                  (.197*x,.196,.039),(.221*x,.205,h)]
            if abs(x)>.55:
                pts[3:]=[(s*.136,-.033,.06),(s*.117,-.087,-.068),
                         (s*.138,-.112,-.161),(s*random.uniform(.1,.21),-.106,h)]
            cable('lock' if i%4 else 'strand',pts,[.012]+[.018]*(len(pts)-3)+[.014,.001],6,3)
            for j in range(2):
                q=[(u+random.uniform(-.023,.023),v-.016,w+random.uniform(-.024,.021)) for u,v,w in pts]
                cable('wet',q,.0019,4,2)
        for x in [-.093,.079,.103,-.026]:
            cable('strand',[(x*.71,-.07,.105),(x,-.141,.052),(x*.61,-.153,-.103),
                            (x*1.21,-.123,-.241)],[.008,.007,.005,.0003],6,3)
    # The folded sleeves stop short of the wrapped wrists.
    for s,side in [(-1,'L'),(1,'R')]:
        x=.214*s
        node('arm'+side,(x,-.207,.497),'body')
        elbow=(x+.122*s,-.207,.19)
        ball('shale',(x,-.207,.499),(.093,.101,.101),14,9)
        sweep('shale',[(x,-.21,.542),(x,-.207,.476),(x+.076*s,-.207,.32),elbow],
              [.065,.093,.074,.059],13)
        for j in range(4):
            p=V(elbow)+V((-.01*s,0,.023))*j
            rod('livid' if j%2 else 'hem',p,p+Z*.02,[.066,.071],12)
        node('elbow'+side,elbow,'arm'+side)
        wrist=(elbow[0]-.049*s,-.207,-.151)
        ball('livid',elbow,(.064,.068,.071),11,7)
        sweep('ash',[elbow,V(elbow)-Z*.101,V(wrist)+Z*.083,wrist],[.052,.058,.034,.035],12)
        for j in range(4):
            p=V(wrist)+V((.004*s,0,.026))*j
            rod(['dirty','hem','weave','hem'][j],p,p+Z*.03,[.043,.046],10)
        node('palm'+side,wrist,'elbow'+side)
        with transform(wrist,scale=(s,1,1.18)): ghost.fingers(.159,False)
        x=s*.135
        node('thigh'+side,(x,.282,.383))
        knee=(x+.16*s,.282,.014)
        sweep('shale',[(x,.282,.383),(x+.047*s,.282,.301),(x+.118*s,.282,.13),knee],
              [.108,.112,.083,.072],11)
        ball('livid',knee,(.078,.085,.082),12,7)
        node('calf'+side,knee,'thigh'+side)
        ankle=(x+.077*s,.282,-.424)
        sweep('livid',[knee,V(knee)-Z*.09,V(ankle)+Z*.129,ankle],[.081,.084,.057,.036],11)
        sweep('ash',[ankle,V(ankle)-Z*.072,V(ankle)-Z*.143],[.04,.046,.037],10)
        for j in range(5):
            ball('bone',V(ankle)+V(((j-2)*.016,0,-.147)),(.008,.018,.023),7,4)
    use()


def longhair():
    ghost.ghost()
    # Independent heavy hanks continue below the original fringe. A few
    # drops of well water and a single loop of thread catch the rim light.
    for s,side in [(-1,'L'),(1,'R')]:
        node('tress'+side,(s*.117,-.161,1.527),'face')
        for j in range(11):
            x=s*(.078+.005*j)
            h=random.uniform(.594,.938)
            pts=[(x*.57,-.094,1.647),(x,-.172,1.471),(x*1.19,-.22,1.344),
                 (x*1.34,-.241-.002*j,1.21+.018*sin(j)),(x*1.23,-.252,1.084),
                 (x*1.37+s*.013+.016*sin(j),-.258,h)]
            cable('wet' if j%4 else 'strand',pts,[.007,.01,.011,.007,.006,.0004],6,5)
            cable('lock',[(u+.007,v-.013,w-.021) for u,v,w in pts],.0013,4,3)
            if j%4==1: ball('water',pts[-1],(.003,.003,.007),7,5)
        if s==1:
            for i in range(2): torus('thread',(.129,-.251,1.088+.008*i),.041,.002,(0,.193,.14),13,4)
    use()


def twitch(o,t):
    beat=round(t*16)%16
    b=min(beat,12)
    tilt=.16 if b in [0,7] else 0
    o['spine'].rotation_euler=(.107+.027*cos(b*.48),-.047*sin(b*.76),.083*sin(b*.38))
    o['face'].rotation_euler=(.023+tilt,-.225-.091*cos(b*.54)+tilt*2.68,-.117+.124*sin(.86*b))
    o['mandible'].rotation_euler.x=.057+tilt*1.98
    for s,side in [(-1,'L'),(1,'R')]:
        o['arm'+side].rotation_euler=(-.081+.057*s,.101*-s,.024*s)
        o['forearm'+side].rotation_euler.x=-.177-.121*sin(b*.793+s*.9)
        o['wrist'+side].rotation_euler=(.1*sin(b*.93),-.16*s,.163*s)
        o['tress'+side].rotation_euler=(-.02+.044*cos(.48*b),.103+.046*sin(.779*b+s),.033*s)


def shuffle(o,t):
    # A stiff marionette step. The face snaps to a new angle first, then
    # the elbow hinges, then the streamers catch up.
    a=pi2*t
    snap=round(sin(a)*1.55)/2
    o['waist'].location.z=.906+.018*abs(sin(a))
    o['waist'].rotation_euler=(.022,.046*cos(a),.051*round(cos(a)*2))
    o['chest'].rotation_euler=(.047+.022*sin(a),-.058*cos(a),-.121*sin(a))
    o['mask'].rotation_euler=(-.133+.152*snap,.205+.157*snap,.139+.211*round(cos(a-.2)))
    o['ribbon'].rotation_euler=(-.15-.09*sin(2*a),.157*sin(a-.41),.037)
    for s,side in [(-1,'L'),(1,'R')]:
        o['shin'+side].rotation_euler.x=s*.208*sin(a)
        o['arm'+side].rotation_euler=(-.312-.194*s*snap,-s*(.167+.096*cos(a)),s*.11)
        o['elbow'+side].rotation_euler.x=-.414-.271*s*round(sin(a-.37))


def scramble(o,t):
    a=pi2*t
    o['thorax'].rotation_euler=(.052*sin(2*a),.097*cos(a),.109*sin(a))
    o['skull'].rotation_euler=(-.119+.071*sin(2*a),-.172+.122*cos(a),.184*sin(a))
    o['jaw'].rotation_euler.x=.123+.293*max(0,sin(a*4))
    for s,side in [(-1,'L'),(1,'R')]:
        lift=max(0,s*cos(a))**1.4
        y=-.176-.178*s*sin(a)
        z=.497-.047-.114*lift
        d=hypot(z,y)
        upper,lower=.307,.341
        # Planar inverse kinematics with elbows behind the hands. Mirrored
        # X offsets for the splayed elbows are already in the geometry.
        angle=atan2(y,z)+acos((upper**2+d*d-lower**2)/(2*upper*d))
        bend=-acos((d*d-upper**2-lower**2)/(2*upper*lower))
        o['arm'+side].rotation_euler.x=angle
        o['elbow'+side].rotation_euler.x=bend
        o['palm'+side].rotation_euler=(Matrix.Rotation(-angle-bend-1.478,3,'X') @
                Matrix.Rotation(pi+.217*s,3,'Z')).to_euler()
        hip=-.739+.171*s*cos(a)
        o['thigh'+side].rotation_euler.x=hip
        knee=.383-.369*cos(hip)
        o['calf'+side].rotation_euler.x=acos((knee-.086-.013*lift)/.438)-hip


def animate(rig,pose,name,frames,step):
    sc=bpy.context.scene
    sc.render.fps=24
    sc.frame_start=1
    sc.frame_end=1+frames
    for i in range(0,frames+1,step):
        f=i+1
        pose(rig,i/frames)
        for joint,ob in rig.items():
            if joint=='body': continue
            ob.keyframe_insert(data_path='rotation_euler',frame=f)
            if joint=='waist': ob.keyframe_insert(data_path='location',frame=f)
    sc.frame_set(1)
    if '--preview' not in args:
        bpy.ops.export_scene.gltf(filepath=str(MODELS/(name+'.glb')),export_format='GLB',
            export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
            export_nla_strips_merged_animation_name=name+'Loop',
            export_cameras=False,export_lights=False,export_tangents=False,
            export_texcoords=True,export_yup=True,export_materials='EXPORT')


CAST={
    'ghost':(longhair,twitch,48,3,((.594,-3.107,1.263),(0,0,.868),54),7),
    'paper':(paper,shuffle,36,3,((-.85,-3.37,1.327),(0,0,.965),54),10),
    'crawler':(crawler,scramble,24,1,((1.482,-2.188,1.063),(0,.053,.35),57),6)
}


def portraits(name,pose,rig):
    """Portrait stills shot entirely in the real corridor with the GLB rigs."""
    import cover
    ghost.surfaces()
    cover.hall(hand=False)
    # hall() adds only set geometry. Build its group separately.
    F.parts={'set':F.parts['set']}
    build()
    cover.haze()
    cover.lighting()
    if name=='ghost':
        pose(rig,.125)
        cam=(.272,-1.279,1.472); aim=(.024,-.092,1.303); lens=42
    elif name=='paper':
        pose(rig,.233)
        cam=(-.236,-1.341,1.575); aim=(.012,-.097,1.386); lens=40
    else:
        pose(rig,.183)
        cam=(.218,-1.49,.324); aim=(-.016,-.41,.476); lens=34
        lamp((-.408,-.853,.96),aim,'9da98e',2.7,.268,width=.476)
        lamp((.366,-.798,.302),aim,'e6d3a6',.51,.249)
        lamp((-.57,.316,.714),aim,'c8ccb1',6.4,.29)
    # A narrow softbox, like a strip of light falling through a door.
    lamp((-.529,-.386,1.639),aim,'d4d8ba',2.9,.206,width=.941)
    lamp((-.416,.368,1.495),aim,'b7c4ac',9.537,.274,width=.878)
    sc=studio(576,704,16,'151610',.117)
    lens=camera(cam,aim,lens,rad(-2.12))
    lens.dof.use_dof=True
    lens.dof.focus_distance=(V(cam)-V(aim)).length-.06
    lens.dof.aperture_fstop=4.2
    sc.view_settings.look='AgX - High Contrast'
    cover.finish(sc)
    render(os.environ.get('HOUSE_PORTRAITS','/tmp')+'/'+name+'-portrait.png')


if __name__=='__main__':
    targets=[a for a in args if not a.startswith('--')]
    for name,(make,pose,frames,step,view,f) in CAST.items():
        if targets and name not in targets: continue
        print('Making',name,flush=True)
        init(); make(); rig=build()
        if '--portraits' in args:
            portraits(name,pose,rig)
            continue
        animate(rig,pose,name,frames,step)
        if '--export' not in args:
            bpy.context.scene.frame_set(f)
            preview(name,view)
    if '--portraits' not in args:
        run({'paper_hand':(paper_hand,((-.331,.89,-.018),(0,0,.016),55)),
             'crawler_hand':(crawler_hand,((-.372,.96,.001),(0,0,.03),55))})
