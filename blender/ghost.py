"""The keeper of room 407. Washed cotton, barefoot, one red thread at her wrist.
The spine, skirt, neck, jaw, elbows and wrists can be posed independently to crawl.
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from forge import *


def surfaces():
    for name,tint,r,tex in [
        ('bone','d0cfc1',.54,'paper'),('ash','b1afa0',.63,'cloth'),
        ('knuckle','93887e',.64,None),('sinew','b8b7a9',.58,None),
        ('vein','776c66',.63,None),('nail','5e5245',.36,'paper'),
        ('tip','302720',.36,None),('socket','352e2a',.73,None),
        ('sclera','cbc5ac',.42,None),('iris','151410',.21,None),
        ('part','130f0d',.58,None),('wet','0b0a09',.49,None),
        ('lock','131210',.52,None),('strand','221e19',.45,None),
        ('hem','827965',.73,'cloth'),('dirty','655947',.68,'cloth'),
        ('fold','c4c2b1',.7,'cloth'),('shift','deddd3',.8,'cloth'),('trail','deddd3',.84,'hemp')
    ]:
        material(name,tint,r,0.,tex=tex)


def fingers(curl=.77, detail=True):
    """Right hand. +Y is the back, thumb on the inside. Scale in metres."""
    lathe('bone',[(-.109,.023,.015,.007,-.003),(-.096,.046,.019,.001,-.003),
         (-.082,.051,.019,0,-.003),(-.051,.045,.022),(-.019,.037,.022),(.012,.033,.024)],16,power=.78)
    ball('ash',(-.025,-.012,-.05),(.024,.017,.043),12,7,(.1,.32,.07))
    # Tension in the back of the hand, knuckles, middle and distal phalanges.
    for i in range(4):
        x=[-.036,-.011,.014,.037][i]
        z=[-.091,-.097,-.091,-.083][i]
        l=[.099,.111,.103,.086][i]
        spread=[-.428,-.093,.196,.512][i]
        bend=curl*[.68,.92,1.16,1.44][i]
        w=[.0102,.0107,.0102,.009][i]
        p=V((x,-.003,z))
        q=p+V((l*.43*spread,.011+(.008 if i==0 else 0),-l*.436))
        r=q+V((l*.29*spread*.84,-l*.327*sin(bend*.74),-l*.315*cos(bend*.74)))
        tip=r+V((l*.24*spread*.36,-l*.26*sin(bend*1.33),-l*.255*cos(bend*1.33)))
        sweep('bone',[p+Z*.01,p,p.lerp(q,.48),q,q.lerp(r,.57),r],
              [w*1.3,w*1.17,w*.87,w,w*.83,w*.82],9)
        sweep('ash',[r+Z*.003,r,r.lerp(tip,.66),tip,tip+(tip-r)*.12],
              [w*.84,w*.88,w*.81,w*.64,w*.29],8)
        ball('ash',p+Y*.011,(w*1.104,w*.83,w*1.1),9,5)
        tendon=[(x*.32,.022,.017),(x*.56,.021,-.027),(x*.75,.019,-.053),(x,.01,z+.004)]
        cable('sinew',tendon,[.0014,.0021,.0025,.0012],6,2)
        # A split, dark nail lies flat against the last joint.
        nail_dir=V((0,cos(bend*1.33),-sin(bend*1.33)))
        u=r.lerp(tip,.24)+nail_dir*w*.83
        v=tip+nail_dir*w*.69
        end=tip+(tip-r)*(.21+.32*(i==0))+nail_dir*w*.47
        sweep('nail',[u,u.lerp(v,.276),v,end],[w*.41,w*.64,w*.62,w*.21],7)
        sweep('tip',[v,end, end+(end-v)*.18],[w*.655,w*.23,.0004],6)
        if detail:
            for k in [-1,1]:
                v=q+Z*.002*k+Y*(w*.967)
                sweep('knuckle',[v-X*w*.71-Y*.003,v,v+X*w*.77-Y*.003],[.0003,.00072,.0002],4)
            cable('knuckle',[p+Y*.017,p+Y*.019-Z*.006,q+Y*.009],[.0005,.001,.00028],4,2)
    thumb=[(-.019,-.006,-.019),(-.042,-.011,-.039),(-.063,-.023,-.056),
           (-.076,-.032,-.074),(-.082,-.036,-.094),(-.078,-.041,-.112)]
    cable('bone',thumb,[.019,.018,.013,.0117,.013,.009],10,3)
    ball('ash',thumb[-1],(.009,.009,.011),10,5)
    sweep('nail',[(-.09,-.036,-.098),(-.089,-.038,-.106),(-.086,-.041,-.115),
          (-.083,-.043,-.125)],[.004,.007,.005,.001],7)
    if detail:
        for k in [-1,1]:
            cable('vein',[(k*.011,.022,.026),(k*.018,.019,-.008),(k*.009,.022,-.031),
                  (k*.018,.018,-.049),(k*.029,.015,-.059)],[.0003,.001,.0008,.0006,.0002],4,3)


def binding():
    # Unravelling red thread, visible throughout the first-person view.
    for i in range(4):
        torus('thread',(.001*i,0,.029+i*.003),.0357,.0017,(.04*i,-.09+.051*i,.02),20,4)
    ball('wine',(.014,.032,.032),.006,8,5)
    cable('thread',[(.014,.034,.031),(.026,.028,.016),(.03,.02,-.002),(.013,.034,.016),
                     (.014,.033,.031),(.003,.028,.062),(-.027,.017,.08)],.0016,5)
    torus('bronze',(.014,.035,.028),.007,.0014,(pi/2,0,0),10,4)


def forearm():
    lathe('bone',[(0,.034,.023),(.032,.034,.025),(.071,.038,.029),
          (.179,.049,.046),(.243,.045,.042),(.29,.043,.04)],14)
    for s in [-1,1]:
        cable('sinew',[(s*.011,.022,.004),(s*.011,.025,.044),(s*.019,.023,.103),
                       (s*.025,.036,.162)],[.003,.0027,.003,.001],5,2)
    # A rolled wet cuff with uneven overlaps.
    lathe('fold',[(.123,.066,.057),(.14,.068,.062),(.163,.064,.056),
          (.224,.071,.069),(.247,.082,.07),(.26,.073,.068),(.307,.069,.062)],18)
    for z,r,col in [(.123,.064,'hem'),(.133,.066,'shift'),(.178,.068,'shift'),(.212,.071,'cotton')]:
        with transform((0,0,z),(.187*sin(z*72),.082*cos(z*49),.12)):
            lathe(col,[(-.009,r*.98,r*.94),(.003,r*1.05,r),(.014,r,r*.928)],16)


def claw():
    surfaces()
    fingers()
    binding()
    forearm()


def draped(m, profile, folds=13, n=52, softness=.012, irregular=0., knee=False):
    """Irregular radially pleated cotton. Rows go hem to neckline."""
    rings=[]
    for k,(z,rx,ry,cy,gain) in enumerate(profile):
        row=[]
        for j in range(n):
            t=pi2*j/n
            a=t+.061*sin(6*z+.9*t)*gain
            wave=(.71*cos(t*folds+.7*sin(t*5)+.7*z)+.31*sin(t*19-3*z))
            f=softness*wave*gain
            h=z+.004*sin(5*t+k*.4)*gain
            if k==0: h+=irregular*(random.random()*.68+.3+.25*sin(3*t))
            row.append((sin(a)*(rx+f),cy-cos(a)*(ry+f),h))
        rings.append(row)
    if knee:
        # Overlapping closes the crease when the figure drops to its knees.
        bridge(m,rings[5:])
        node('knees',(0,0,.597),'skirt')
        bridge(m,rings[:6])
        ball('trail',(0,0,.553),(.199,.133,.131),20,9)
    else:
        bridge(m,rings)
    return rings


def skirt():
    node('skirt',(0,0,.948))
    n=104 if HI else 64
    rings=draped('trail',[
       (.083,.264,.216,.042,1.61),(.173,.259,.215,.038,1.55),(.256,.254,.211,.033,1.42),
       (.372,.246,.194,.036,1.19),(.476,.229,.158,.01,1.12),(.553,.216,.151,.006,1.04),(.643,.204,.144,.006,.93),
       (.761,.204,.151,.005,.98),(.876,.185,.136,.0,.74),(.968,.172,.134,.0,.5),
       (1.051,.144,.11,0,.41)],15,n,.023,.067,True)
    for j in range(0,n,3):
        x,y,z=rings[0][j]
        cable('dirty' if j%2 else 'hem',[(x,y,z+.024),(x,y,z),(x-.005,y-.005,max(.008,z-random.uniform(.016,.085)))],
              [.003,.002,.0005],4,2)
    for s in (-1,1):
        with transform((s*.09,0,0),(0,0,s*.141)):
            lathe('ash',[(.032,.035,.05),(.089,.034,.038),(.157,.029,.033),
                (.247,.041,.046),(.379,.049,.059)],12)
            lathe('bone',[(.002,.043,.102,0,-.058),(.019,.046,.105,0,-.06),(.037,.045,.085,0,-.04),
                  (.063,.034,.058,0,-.012),(.094,.031,.034)],12,power=.82)
            for j in range(5):
                ball('ash',((j-2)*.017*s,-.152+j*.005,.016),(.011,.027-.002*j,.013),8,4)
    use()


def shroud():
    node('spine',(0,0,.948))
    draped('shift',[(.851,.191,.146,0,.72),(.904,.196,.144,.003,.82),(.96,.17,.135,-.002,.67),
        (1.049,.157,.112,-.003,.69),(1.163,.159,.115,-.02,.68),(1.246,.179,.123,-.012,.6),
        (1.315,.221,.097,-.007,.43),(1.361,.229,.08,-.006,.18),(1.389,.146,.078,-.01,.16),
        (1.403,.074,.054,-.016,.1)],11,44,.012,.009)
    lathe('ash',[(1.321,.061,.054,0,-.008),(1.416,.053,.056,0,-.02),
          (1.489,.05,.059,0,-.048),(1.543,.069,.067,0,-.049)],18)
    for s in (-1,1):
        cable('fold',[(s*.074,.037,1.386),(s*.098,-.05,1.395),(s*.062,-.101,1.339),
              (s*.016,-.141,1.241)],[.019,.026,.022,.011],8,3)
    cable('fold',[(0,-.145,1.254),(0,-.139,1.151),(0,-.117,1.059),(0,-.138,.96),(0,-.15,.873)],.008,6)
    for i,y in enumerate([-.15,-.134,-.124,-.136,-.157]):
        ball('porcelain',(.002,y,1.202-i*.075),.009,9,5)
    for s,side in [(-1,'L'),(1,'R')]:
        node('arm'+side,(.197*s,0,1.335),'spine')
        with transform((s*.207,0,0)):
            draped('shift',[(1.025,.072,.071,0,.98),(1.069,.076,.084,.012,1),
                    (1.11,.064,.068,.001,.83),(1.217,.074,.08,.01,.63),
                    (1.288,.082,.086,0,.46),(1.326,.072,.081,0,.48),
                    (1.358,.051,.062,0,.24),(1.372,.017,.025,0,.1)],7,22,.009,.012)
            for z in (1.052,1.113):
                with transform((0,.003,z),(.172*s,.075,.1)):
                    lathe('fold',[(-.013,.07,.082),(-.005,.079,.08),(.012,.067,.071)],14)
        node('forearm'+side,(.212*s,0,1.044),'arm'+side)
        with transform((.212*s,0,.78)):
            forearm()
            if s>0: binding()
        node('wrist'+side,(.212*s,0,.78),'forearm'+side)
        with transform((.212*s,0,.78),(0,0,-.29*s),scale=(s,1,1)):
            fingers(.44,HI)
    use()


def visage():
    """A shadowed human face, only glimpsed between fine locks of wet hair."""
    lathe('bone',[(-.114,.033,.033,0,-.035),(-.093,.068,.067,0,-.024),
          (-.062,.086,.086,0,-.015),(-.029,.098,.099,0,-.005),
          (.008,.098,.108),(.042,.1,.111,0,.004),(.105,.084,.097,0,.009),
          (.136,.052,.075,0,.017),(.147,.013,.025,0,.015)],32,power=.91)
    for s in [-1,1]:
        with transform((s*.041,-.101,.001),(.016,-s*.046,.311*s)):
            ball('socket',(0,.002,.001),(.036,.009,.025),18,8)
            ball('void',(.0,-.006,.001),(.031,.007,.016),18,7)
            ball('sclera',(0,-.011,.001),(.026,.005,.011),20,8)
            ball('iris',(-s*.006,-.015,.001),(.01,.003,.011),14,7)
            ball('porcelain',(-s*.006+.002,-.018,.003),.0017,7,4)
            for j in range(4):
                x=random.uniform(-.018,.015)
                sweep('socket',[(x,-.006,-.009),(x-.004,-.004,-.026),
                    (x+.006,.007,-random.uniform(.032,.076))],[.004,.002,.0006],5)
    lathe('ash',[(-.058,.018,.013,0,-.111),(-.052,.019,.02,0,-.109),
          (-.039,.015,.017,0,-.11),(.013,.006,.009,0,-.104)],12)
    for s in [-1,1]:
        ball('socket',(.009*s,-.124,-.056),(.005,.004,.0025),7,4)
    ball('socket',(0,-.096,-.092),(.035,.016,.04),18,12)
    ball('void',(0,-.106,-.092),(.031,.011,.033),16,10)
    sweep('tip',[(-.033,-.101,-.086),(-.017,-.116,-.073),(0,-.117,-.075),
                  (.017,-.116,-.073),(.031,-.101,-.088)],[.002,.004,.003,.004,.001],7)


def hair():
    # A heavy back curtain and uneven flat locks that fall in front of the eyes.
    ball('part',(0,.023,.039),(.111,.123,.121),28,14)
    lathe('wet',[(-.504,.108,.041,0,.151),(-.454,.167,.086,0,.14),(-.279,.149,.079,0,.128),
          (-.122,.12,.081,0,.087),(.012,.115,.106,0,.029),(.092,.083,.097,0,.029)],22)
    rng=random.Random(413)
    for i in range(23):
        a=i*pi2/23
        x,y=sin(a),-cos(a)
        # Let one eye show through a narrow slit in the fringe.
        if .185<x<.526 and y<0: continue
        spread=1+rng.uniform(-.04,.08)
        fall=rng.uniform(-.704,-.406)
        X1=.114*x
        Y1=.133*y
        points=[(.004,.011,.162),(.06*x,.072*y+.008,.153),(.099*x,.116*y,.108),
                (X1*1.036,Y1*1.063,.042),(X1*spread,Y1*1.086,-.046),
                (.126*x+rng.uniform(-.015,.011),.151*y-.013,-.152),
                (.149*x+rng.uniform(-.016,.016),.177*y-.014,-.271),
                (.153*x+rng.uniform(-.022,.022),.177*y-.022,-.372),
                (.173*x+.008,.205*y-.013,fall*.75),(.166*x+rng.uniform(-.023,.031),.174*y-.03,fall)]
        wr=rng.uniform(.016,.027)
        thick=[.019,.026,.027,wr,wr*.93,.026,.023,.019,.012,.001]
        # Keep the centre lengths monotone for short and long locks.
        points[-2]=(*points[-2][:2],(fall-.372)*.5)
        pts=curve_path(points,3 if HI else 2)
        steps=(len(pts)-1)//(len(points)-1)
        rows=[]
        for j,p in enumerate(pts):
            u=min(j//steps,len(thick)-2)
            v=j/steps-u
            r=(thick[u]*(1-v)+thick[u+1]*v)
            tangent=V((-y,x,0))
            normal=V((x,y,0)) if j>steps else V((x*.56,y*.56,.68))
            rows.append([p+tangent*(cos(a2*pi2/7)*r)+normal*(sin(a2*pi2/7)*r*.54) for a2 in range(7)])
        bridge('wet' if i%4 else 'lock',rows,flip=True)
        for j in range(34 if HI else 4):
            bias=rng.uniform(-.024,.024)
            thin=rng.uniform(.00028,.00112) if HI else rng.uniform(.0007,.0017)
            strands=[]
            for k,(u,v,w) in enumerate(points):
                slip=rng.uniform(-.003,.003)*(1+k*.25)
                strands.append((u-bias*y+x*.013+slip,v+bias*x+y*.014+slip,
                                w+.011 if k<3 else w+(.06*rng.random() if k>8 else 0)))
            cable(rng.choice(['part','lock','strand','wet']),strands,[thin]*9+[.0001],4,4 if HI else 2)
    # A few strands across the visible side leave the face partially legible.
    for j in range(31 if HI else 7):
        x=rng.uniform(-.018,.089)
        m=rng.choice(['wet','lock','part'])
        cable(m,[(0,-.051,.15),(x*.7,-.131,.09),(x,-.153,.017),(x*.92,-.166,-.077),
                 (x*.97+.009,-.188,-.193),(x*1.47,-.23,rng.uniform(-.52,-.28))],
              .00065 if HI else .0014,4,4 if HI else 2)


def ghost():
    surfaces()
    skirt()
    shroud()
    node('face',(0,-.066,1.564),'spine')
    with transform((0,-.066,1.564)):
        visage()
        hair()
        node('mandible',(0,-.009,-.06),'face')
        ball('ash',(0,-.055,-.121),(.055,.045,.028),16,7)
        cable('socket',[(-.032,-.089,-.107),(0,-.103,-.121),(.03,-.09,-.11)],.005,6,3)
    use()


def haunt(o):
    o['spine'].rotation_euler=(.092,-.031,.073)
    o['face'].rotation_euler=(.034,-.226,-.115)
    o['armL'].rotation_euler=(-.095,.166,.041)
    o['armR'].rotation_euler=(-.215,-.147,-.035)
    o['forearmL'].rotation_euler.x=-.121
    o['forearmR'].rotation_euler.x=-.42
    o['mandible'].rotation_euler.x=.073


def creep(o):
    # Also used to study contact and silhouette separately from the realtime rig.
    tilt=1.52
    o['body'].location.z=-.426
    o['skirt'].rotation_euler.x=-.138
    o['knees'].rotation_euler.x=1.647
    o['spine'].rotation_euler.x=tilt
    o['face'].rotation_euler=(-1.62,.14,-.084)
    R=Matrix.Rotation
    for s,k in [(-1,'L'),(1,'R')]:
        roll=-s*.154
        forward=.069-.116*s
        drop=(.522+.387*cos(tilt)-.051)/cos(roll)
        target=hypot(forward,drop)
        angle=atan2(-forward,drop)+acos((target**2+.291**2-.264**2)/(2*.291*target))
        elbow=-acos((target**2-.291**2-.264**2)/(2*.291*.264))
        o['arm'+k].rotation_euler=(R(-tilt,3,'X') @ R(roll,3,'Y') @ R(angle,3,'X')).to_euler()
        o['forearm'+k].rotation_euler.x=elbow
        o['wrist'+k].rotation_euler=(R(-angle-elbow,3,'X') @ R(-roll,3,'Y') @
                    R(-1.455,3,'X') @ R(pi+.27*s,3,'Z')).to_euler()


if __name__=='__main__':
    run({'ghost':(ghost,((.583,-2.923,1.255),(0,0,.865),53),haunt),
         'claw':(claw,((-.361,.863,.062),(0,0,.031),55))})
