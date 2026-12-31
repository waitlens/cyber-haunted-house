"""Suspended and wall-mounted dressing. Coordinates match render/environment.js."""
import os, sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from forge import *
from details import nail, tassel, seal


def puppet():
    # Porcelain toy held up by two cotton strings. Feet 2.12 m above the floor.
    for s in (-1,1):
        x=.057*s
        ball('ink',(x,-.019,.043),(.053,.082,.044),12,6,power=.77)
        cyl('porcelain',(x,0,.149),.039,.193,11)
        rod('rouge',(x,.01,.123),(x,0,.143),.041)
        rod('rouge',(x,0,.162),(x,0,.17),.041)
        rod('wine',(s*.103,0,.499),(s*.179,-.008,.324),[.057,.08],10)
        rod('paper',(s*.178,-.008,.325),(s*.186,-.008,.31),.081)
        ball('porcelain',(s*.191,-.02,.283),(.043,.036,.061),10,6)
        if s==-1: node('strings',(0,0,.497))
        else: use('strings')
        rod('thread',(s*.111,.01,.495),(s*.179,0,1.406),.0035,5)
        torus('rust',(s*.179,0,1.393),.019,.005,(pi/2,0,0),10,4)
        use()
    lathe('rouge',[(.172,.187,.14),(.243,.163,.113),(.372,.112,.09),
        (.503,.143,.09),(.544,.106,.072),(.562,.057,.053)],14)
    for h,x,y,m in [(.183,.189,.144,'ochre'),(.341,.134,.102,'wine'),
           (.368,.124,.099,'wine'),(.393,.126,.098,'paper')]:
        lathe(m,[(h,x,y),(h+.023,x-.006,y-.005)],14,caps=False)
    for s in [-1,1]:
        rod('saffron',(.064*s,-.059,.534),(-.028*s,-.096,.413),.01,5)
        ball('wine',(.099*s,.091,.368),(.092,.034,.085))
    cyl('porcelain',(0,0,.576),.056,.094)
    node('skull',(0,0,.663))
    # Short blunt fringe, uneven glass eyes and faded red lips.
    ball('porcelain',(0,-.023,.679),(.168,.144,.174),18,12)
    ball('ink',(0,.022,.711),(.187,.153,.182),17,11)
    box('ink',(0,.086,.632),(.291,.171,.242),.048)
    for s in [-1,1]:
        ball('ink',(.149*s,.001,.656),(.048,.101,.187),10,8,power=.751)
        ball('coal',(.066*s,-.156,.674),(.032,.014,.026),12,7)
        ball('void',(.066*s,-.165,.674),(.022,.009,.022),9,6)
        ball('chalk',(.066*s+.007,-.174,.677),.005,7,4)
        ball('rouge',(.085*s,-.141,.616),(.03,.005,.017),10,6,rot=(0,0,s*.51))
        ball('wine',(.115*s,.064,.853),(.083,.033,.05),11,5,rot=(0,-.32*s,0))
        cable('ink',[(.026*s,-.159,.704),(.067*s,-.148,.721),(.102*s,-.134,.718)],.006,5)
    for i in range(-6,7):
        x=i*.022
        y=.055*(i/6)**2
        cable('ink',[(x*.71,-.044,.857),(x,-.122+y,.809),
              (x,-.159+y,.77),(x,-.167+y,.734-.008*sin(5*i))],
              [.034,.03,.021,.014],6)
    ball('rouge',(0,-.147,.581),(.021,.009,.011))
    rod('wine',(-.021,-.156,.582),(.019,-.155,.582),.002,4)
    for x,z,x2,z2 in [(-.049,.706,-.045,.69),(-.053,.646,-.032,.629),
              (-.032,.629,-.049,.616),(-.049,.616,-.031,.589),(-.049,.616,-.065,.596)]:
        rod('cedar',(x,-.164+(z-.675)**2*1.7,z),(x2,-.163+(z2-.675)**2*1.7,z2),.0016,4)
    use()


def monitor():
    # Steel mounting plate and video monitor. Screen centre x=-.089, z=.702.
    box('steel',(0,0,.622),(.491,.081,1.24),.02)
    for x in [-.354,.354]:
        box('iron',(x,-.228,.219),(.06,.482,.064),.004)
        rod('iron',(x,-.021,.019),(x,-.401,.212),.019,6)
    box('iron',(0,-.239,.274),(1.238,.542,.041),.009)
    box('rubber',(0,-.223,.686),(1.157,.406,.78),.036)
    rim('jade',(0,-.437,.684),(1.16,.063,.781),.039)
    rim('void',(-.089,-.474,.702),(.924,.046,.709),.061)
    rim('screen',(-.089,-.507,.702),(.871,.031,.662),.071)
    for j in range(13):
        box('iron',(.476,-.472,.976-j*.018),(.131,.009,.008))
    for j in range(3):
        y=.672-j*.104
        cyl('rubber',(.473,-.491,y),.04,.04,12,(pi/2,0,0))
        box('steel',(.473,-.513,y),(.013,.007,.053),rot=(0,.7*j,0))
    box('ember',(.478,-.48,.373),(.039,.011,.019))
    for i in range(17):
        for s in [-1,1]: box('iron',(s*.581,-.216,.977-.021*i),(.009,.216,.007))
    cable('rubber',[(.531,-.141,.481),(.643,-.167,.352),(.652,-.093,-.026),
                    (.404,-.052,-.087),(.223,-.052,.038),(.193,0,.343)],.016)


def lantern():
    # A paper mourning lantern, threaded to the ceiling at 3.53.
    cyl('thread',(0,0,.972),.008,.25,6)
    for h in (.269,.831):
        cyl('walnut',(0,0,h),.14,.059,16)
        cyl('ochre',(0,0,h-.008),.144,.009,16)
    shape=[(.294,.129),(.309,.16),(.336,.181),(.398,.208),
          (.544,.217),(.682,.211),(.752,.195),(.793,.177),(.812,.129)]
    lathe('glowPaper',shape,18)
    for h,r in shape[1:-1]: torus('teaDust',(0,0,h),r,.003,n=18,q=4)
    for i in range(12):
        a=pi2*i/12
        sweep('weave',[(r*cos(a),r*sin(a),h) for h,r in shape],.0024,4)
    tassel((0,0,.249),1.51)
    for a in (0,pi):
        with transform(rot=(0,0,a)):
            label('ink','奠',(0,-.219,.557),.241)


def prayers():
    # Sealed paper strips tied to a slack red cord spanning the room.
    for s in [-1,1]:
        x=s*1.76
        cyl('bronze',(x,0,1.089),.051,.047,9)
        rod('thread',(x,0,.842),(x,0,1.091),.009,6)
        rod('thread',(x,0,.837),(x*1.064,0,.898),.008,6)
        tassel((x,0,.842),1.417)
    def h(x): return .662+x*x*.063
    sweep('thread',[(i*.11,0,h(i*.11)) for i in range(-16,17)],.01,7)
    for i in range(-5,6):
        x=i*.298
        with transform((x,0,h(x)),rot=(0,0,random.uniform(-.23,.2))):
            ball('wine',(0,0,0),.021,7,4)
            seal((0,-.012,-.011),random.uniform(.401,.701),
                 random.uniform(-.136,.119),random.uniform(-.211,.219),
                 'saffron' if i%4 else 'rice',True)


def exhaust():
    # A noisy old extractor set into the plaster.
    rim('enamel',(0,0,.61),(1.184,.111,1.184),.083)
    rim('jade',(0,-.071,.61),(1.061,.044,1.061),.061)
    cyl('steel',(0,-.085,.61),.506,.043,28,(pi/2,0,0))
    cyl('void',(0,-.107,.61),.481,.013,28,(pi/2,0,0))
    for x in [-.525,.525]:
        for y in (.086,1.134): nail(x,-.055,y,.02)
    for i in range(7):
        z=i*.139+.189
        box('iron',(0,-.191,z),(1.093,.031,.019),.002)
    for x in (-.516,.516):
        box('steel',(x,-.131,.61),(.044,.141,1.047),.006)
    node('rotor',(0,-.151,.61))
    with transform((0,-.151,.61)):
        for i in range(4):
            with transform(rot=(0,i*pi/2,0)):
                panel('jade',[(.029,.084),(.04,.213),(-.006,.381),(-.021,.447),(.08,.448),
                           (.237,.366),(.271,.264),(.189,.161),(.117,.047)],0,.017)
        cyl('iron',(0,0,0),.132,.038,17,(pi/2,0,0))
        cyl('steel',(0,-.024,0),.071,.012,13,(pi/2,0,0))
    use()


def passage():
    # Daylight from a barred stairwell at the far end of the tape.
    for i in range(10):
        h=.163*i+.071
        y=.182+i*.349
        box('concrete',(0,y,h/2-.012),(2.97,.362,h+.024),.007)
        box('tile',(0,y,h),(3,.391,.031),.009)
        box('slate',(0,y-.112,h+.017),(2.911,.037,.005))
    for s in [-1,1]:
        x=s*1.551
        box('plaster',(x,2.16,1.961),(.22,4.321,3.92))
        box('dado',(x,2.129,.977),(.248,4.251,1.949))
        for j in range(5):
            y=.172+j*.768
            z=.469*y
            cyl('patina',(x*.781,y,z+.44),.032,.878,9)
        for h,r,m in [(.236,.021,'patina'),(.878,.041,'tea')]:
            rod(m,(x*.781,.012,h),(x*.781,3.684,h+1.717),r)
        box('walnut',(s*1.335,4.127,2.505),(.095,.124,2.553))
    box('dado',(0,3.864,.773),(2.884,.834,1.55))
    box('daybreak',(0,4.209,2.64),(2.881,.091,2.505))
    box('walnut',(0,4.137,1.589),(2.929,.128,.104))
    for j in range(9):
        x=(j-4)*.276
        box('iron',(x,4.141,2.726),(.017,.019,2.21))
    for z in (1.851,2.706,3.781):
        box('tea',(0,4.105,z),(2.702,.081,.056))
    box('plaster',(0,1.923,3.916),(2.918,3.863,.121))


SPECS={
 'exhaust':(exhaust,((.93,-2.076,1.018),(0,0,.611))),
 'passage':(passage,((1.742,-6.857,2.036),(0,1.384,1.763))),
 'puppet':(puppet,((.618,-2.241,.897),(0,0,.676)),lambda o:setattr(o['skull'].rotation_euler,'y',.244)),
 'monitor':(monitor,((1.121,-2.434,1.117),(0,-.197,.566))),
 'lantern':(lantern,((.614,-1.862,.791),(0,0,.548))),
 'prayers':(prayers,((1.471,-6.353,1.69),(0,0,.531)))
}
if __name__=='__main__':run(SPECS)
