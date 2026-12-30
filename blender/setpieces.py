"""Objects left in the sealed wing. Front = -Y, one unit is a metre."""
import os, sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from forge import *
from details import counter, nail, pull, seal, tassel, candle


def cart():
    # Enamel hospital trolley, cracked casters and the remains of a dust sheet.
    for i in (-1,1):
        x=i*.897
        for j in (-1,1):
            y=j*.342
            with transform((x,y,0),rot=(0,0,j*.43+i*.17)):
                torus('rubber',(-.049,0,.09),.071,.019,(pi/2,0,0),18,6)
                cyl('steel',(-.049,0,.09),.059,.048,12,(pi/2,0,0))
                for s in (-1,1):
                    rod('iron',(-.05,.028*s,.09),(0,.028*s,.183),.018,7)
                    cyl('bronze',(-.05,.032*s,.09),.017,.011,8,(pi/2,0,0))
            cyl('rust',(x,y,.198),.035,.038,10)
            cyl('enamel',(x,y,.52),.023,.64,10)
            cyl('tin',(x,y,.302),.034,.064,9)
        cable('enamel',[(x,-.342,.8),(x,-.342,1.071),(x,-.328,1.128),(x,-.28,1.14),
                        (x,.286,1.14),(x,.338,1.118),(x,.342,.81)],.023,8)
        for z in (.96,1.096):
            rod('tin',(x,-.335,z),(x,.335,z),.01)
        for j in (-1,0,1):
            cyl('rust',(x,j*.184,.95),.01,.304,6)
    for z in (.307,.761):
        box('jade' if z<.4 else 'enamel',(0,0,z),(1.946,.722,.056),.014)
        box('iron',(0,0,z+.025),(1.809,.651,.027),.007)
    box('rubber',(0,0,.829),(1.771,.693,.108),.041)
    for z in (.373,.453,.533):
        box('linen',(-.477,.052,z),(.613,.463,.095),.034,rot=(.017,-.01,z-.4))
    ball('weave',(.556,0,.896),(.297,.276,.092),12,7,power=.72)
    vs=[];fs=[]
    for i in range(28):
        x=-.86+i*1.72/27
        wrinkle=.016*sin(i*1.75)+.008*cos(i*.371)
        hump=.115*exp(-((x-.56)/.239)**2)+.077*exp(-((x+.084)/.362)**2)
        for j,(y,z) in enumerate([(-.412,.493+.127*cos(x*4.3)),(-.412,.667),(-.393,.817),
                (-.343,.895),(-.235,.913+hump*.65),(0,.914+hump),(.251,.931+hump*.62),
                (.343,.915),(.407,.768),(.412,.619-.066*sin(i*.62))]):
            vs.append((x,y+wrinkle,z+wrinkle))
            if i and j:
                a=len(vs)-1
                fs.append((a-11,a-1,a,a-10))
    mesh('linen',vs,fs,True)
    for i in (-1,1):
        x=i*.433
        for k in range(2):
            sweep('thread',[(x+k*.023,-.39,.681),(x,-.443,.819),(x,-.39,.94),
                            (x+k*.026,0,1.028),(x,.379,.94),(x+.012,.443,.808),
                            (x,.395,.663)],.006,6)
        seal((x,-.45,.858),.347,i*.074,-.062)


def altar():
    counter((0,0,0),1.652,.871,.723,'lacquer')
    for s in (-1,1):
        x=.739*s
        box('walnut',(x,0,.56),(.103,.592,.203),.006)
        for z in (.064,.653,.781):
            box('brass',(x,-.302,z),(.087,.091,.028))
        box('cedar',(x*.902,-.30,.618),(.082,.042,.367),.008,
            rot=(0,.511*s,0))
    box('rouge',(0,-.368,.734),(1.336,.023,.265),.007)
    box('ochre',(0,-.383,.622),(1.314,.011,.022))
    for i in range(7):
        x=(i-3)*.181
        box('wine',(x,-.383,.759),(.094,.008,.094),rot=(0,pi/4,0))
        box('gold',(x,-.39,.759),(.047,.008,.047),rot=(0,pi/4,0))
    # Ancestral tablet under a carved canopy.
    for z,w,d,h,m in [(.937,1.149,.381,.132,'cedar'),(1.018,1.175,.407,.045,'brass'),
                       (1.085,1.07,.361,.095,'lacquer'),(1.566,.969,.105,.904,'walnut'),
                       (1.986,1.151,.367,.097,'cedar'),(2.1,1.228,.42,.124,'lacquer'),
                       (2.181,1.268,.451,.044,'walnut'),(2.213,1.251,.439,.023,'gold')]:
        box(m,(0,.162,z),(w,d,h),.008)
    for i in range(-4,5):
        box('bark',(i*.1,.09,1.523),(.081,.116,.764),.008)
    for s in [-1,1]:
        with transform((s*.455,.011,1.13)):
            lathe('lacquer',[(0,.053),(.071,.067),(.137,.041),(.671,.042),(.742,.079),(.832,.082)],10)
            for z in (.083,.173,.653,.743): cyl('brass',(0,0,z),.055,.017,10)
        box('cedar',(.376*s,-.036,1.913),(.14,.093,.173),.012,rot=(0,.778,0))
        for i in range(3):
            box('walnut',((.521+i*.054)*s,.164,2.004+.092*i),(.128,.313,.109),.013)
        tassel((s*.573,-.08,2.041),1.56)
        seal((s*.321,.014,1.889),.51,s*.028,-.089)
        candle((s*.681,-.161,.873),.339-s*.045)
        # Offering bowls with mandarins.
        with transform((.408*s,-.181,.873)):
            lathe('porcelain',[(0,.061),(.032,.061),(.046,.103),(.084,.134),(.087,.108),(.061,.083)],14)
            for x,y,z in ((-.057,0,.114),(.023,.049,.117),(.037,-.049,.11),(0,0,.181)):
                ball('ochre' if y>0 else 'wax',(x,y,z),(.054,.053,.048),9,5)
                cyl('moss',(x,y,z+.048),.007,.007,6)
    for z,w in ((1.169,.429),(1.229,.368)):
        box('brass',(0,.115,z),(w,.236,.068),.008)
    rim('gold',(0,.061,1.572),(.299,.088,.671),.076)
    rim('ink',(0,.008,1.573),(.266,.039,.652),.081)
    for j,c in enumerate('先人之位'):
        label('gold',c,(0,-.014,1.776-j*.132),.131)
    panel('cedar',[(-.624,2.218),(-.357,2.242),(0,2.456),(.357,2.242),(.624,2.218)],.16,.304)
    for s in [-1,1]:
        rod('brass',(0,-.007,2.446),(.398*s,-.007,2.225),.015)
    # Tripod censer with curled handles, ash and three live sticks.
    with transform((0,-.217,.872)):
        for j in range(3):
            a=j*pi2/3-pi/2
            rod('bronze',(.123*cos(a),.123*sin(a),.009),(.09*cos(a),.09*sin(a),.107),[.018,.025],9)
        lathe('bronze',[(.044,.072),(.072,.125),(.131,.148),(.17,.123),(.181,.117),(.195,.134),(.212,.135)],19)
        for z,r in ((.091,.134),(.131,.147),(.182,.128),(.212,.135)):
            torus('brass',(0,0,z),r,.007,n=18,q=5)
        for s in (-1,1):
            cable('bronze',[(.134*s,0,.12),(.191*s,0,.15),(.204*s,0,.249),
                  (.183*s,0,.254),(.161*s,0,.209),(.131*s,0,.19)],.014,7)
        cyl('slate',(0,0,.212),.116,.009)
        for s in (-1,0,1):
            top=(s*.053,.018*s,.616-abs(s)*.039)
            rod('tea',(s*.021,0,.21),top,.005,6)
            ball('ember',top,.008,7,4)


def well():
    def polar(a,r,z): return (r*cos(a),r*sin(a),z)
    # Individually chipped wedge-shaped stones on staggered courses.
    lathe('grout',[(.012,.641),(.78,.641),(.78,.491),(.012,.491)],28,False,caps=False)
    for l in range(4):
        n=13 if l!=3 else 10
        for i in range(n):
            a=(i+l*.5)*pi2/n+.131
            r=random.uniform(.642,.669) if l!=3 else .713
            b=.463 if l!=3 else .426
            z=l*.205+random.uniform(.001,.005)
            pts=[]
            for h,d,v in [(0,.018,.038),(.017,0,.012),(.179,0,.012),(.201,.019,.033)]:
                pts.append([polar(a+t,q,z+h) for t,q in (
                           (v,r-d),(pi/n,r-d),(pi2/n-v,r-d),(pi2/n-v,b+d),(pi/n,b+d),(v,b+d))])
            bridge(random.choice(['stone','concrete','slate'] if l>1 else ['moss','slate','grout']),pts,True,False)
    cyl('water',(0,0,.361),.502,.012,32)
    for x,y,z,r in [(-.191,.098,.37,.073),(-.191,.098,.37,.113),(.266,-.184,.37,.066)]:
        torus('slate',(x,y,z),r,.003,n=20,q=4)
    for i in range(3):
        sweep('thread' if i!=1 else 'wine',[polar(a*pi2/34,.667+.006*i,
              .477+i*.022+.031*sin(a*.739+i*.66)) for a in range(34)],.01,6,closed=True)
    for i in range(9):
        a=i*pi2/9-.115
        with transform(rot=(0,0,a)):
            seal((0,-.688,.521+.022*sin(a*3)),.313+.05*cos(4*a),.09*sin(a*3),-.09,back=True)
            ball('rouge',(0,-.681,.511),.026,7,4)
    # A split wooden pail left on one side, old hemp rope trailing into water.
    with transform((.433,.265,.815),rot=(0,0,.31)):
        for i in range(12):
            a=i*pi2/12
            box('tea' if i%3 else 'elm',(.122*cos(a),.122*sin(a),.159),(.027,.068,.314),.004,rot=(0,.093,a))
        for h,r in ((.06,.136),(.245,.153)):
            lathe('iron',[(h,r),(h+.028,r),(h+.028,r-.007),(h,r-.007)],18,False,caps=False)
        cyl('walnut',(0,0,.028),.12,.019)
        torus('iron',(0,0,.285),.156,.009,(pi/2,0,0),16,6,end=pi)
    cable('weave',[(.431,.265,1.254),(.326,.267,1.21),(.208,.256,.909),(.096,.216,.372)],.016)
    for i in range(3):
        torus('weave',(-.419,-.324,.834+i*.029),.129-.003*i,.016,n=22,q=6)
    cable('weave',[(-.326,-.217,.905),(-.278,-.362,.911),(-.442,-.422,.925),
          (-.587,-.379,.843),(-.661,-.361,.753),(-.614,-.349,.598)],.016)


def umbrella():
    # A fallen oil-paper parasol resting on its bamboo handle and one rib.
    tilt=atan(.766/.542)
    with transform((0,-.024,.542*sin(tilt)+.005),rot=(tilt,0,.49)):
        cyl('pith',(0,0,-.208),.013,.973,10)
        cyl('tea',(0,0,-.657),.023,.214,10)
        cyl('brass',(0,0,-.75),.025,.025,10)
        cyl('walnut',(0,0,.184),.038,.096,12)
        cyl('elm',(0,0,-.032),.03,.092,10)
        for i in range(24):
            with transform(rot=(0,0,i*pi2/24)):
                p=[(0,0,.213),(.104,0,.194),(.376,0,.096),(.543,0,0)]
                sweep('pith',p,.005,5)
                rod('teak',(.028,0,-.033),(.284,0,.13),.006,5)
                for j in range(3):
                    a=pi2/24
                    r,_,z=p[j]; q,_,h=p[j+1]
                    band=[(r,0,z+.004),(q,0,h+.004),(q*cos(a),q*sin(a),h+.004),(r*cos(a),r*sin(a),z+.004)]
                    mesh('rouge' if i%7 else 'cinnabar',band,[(0,1,2,3)] if r else [(0,1,2)])
                    mesh('wine',[(x,y,b-.004) for x,y,b in band],[(2,1,0,3)] if r else [(2,1,0)])
                for radius,m in ((.539,'ochre'),(.512,'wine'),(.477,'ink'),(.101,'wine')):
                    h=.576*(.542-radius) if radius>.376 else .195
                    rod(m,(radius,0,h+.005),(radius*cos(pi/12),radius*sin(pi/12),h+.005),.005,4)
                if 13<=i<=17 or 3<=i<=5:
                    r=.348+.065*cos(1.78*i)
                    with transform((r,.029,.111+(.348-r)*.36),rot=(0,.357,0)):
                        for j in range(5):
                            ball('paper',(.019*cos(j*pi2/5),.019*sin(j*pi2/5),.005),(.013,.016,.005),6,3)
                        ball('tea',(.001,0,.008),.009,6,3)
        def on_paper(r,a):
            h=.576*(.542-r) if r>.376 else .195+(.104-r)*.36
            return r*cos(a),r*sin(a),h+.011
        for start,end,sign in [(13,18,1),(5,2,-1)]:
            twig=[on_paper(.537,(start-sign*.61)*pi/12)]
            for i in range(start,end,sign):
                r=.348+.065*cos(1.78*i)
                a=pi*i/12
                twig.append(on_paper(r+.04,a+.062))
                rod('dried',twig[-1],on_paper(r,a+.068),.004,5)
            for i,(a,b) in enumerate(zip(twig,twig[1:])):
                cable('dried',[a,(V(a)*.53+V(b)*.47)+Z*.006,b],[.009-i*.0015,.0065-i*.001,.007-i*.0014],5)
        cyl('ink',(0,0,.234),.049,.027,14)
        cyl('pith',(0,0,.268),.015,.056,10)


def desk():
    # School desk and tucked-in chair, a red exercise book and a tin enamel mug.
    for s in [-1,1]:
        for k in (-1,1):
            box('elm',(.476*s,k*.229+.108,.378),(.065,.064,.754),.006)
            box('iron',(.476*s,k*.229+.108,.033),(.069,.068,.066))
        box('tea',(.476*s,.111,.181),(.051,.46,.054),.004)
        box('elm',(.473*s,.11,.665),(.056,.45,.157),.004)
        box('tea',(0,.324,.589+s*.115),(.954,.035,.023))
    box('tea',(0,.331,.44),(.909,.037,.55),.006)
    box('walnut',(0,.112,.588),(.952,.511,.024))
    box('elm',(0,.093,.767),(1.1,.619,.061),.011)
    for i in [-2,-1,1,2]:
        box('tea',(.159*i,.093,.797),(.002,.603,.002))
    for j in range(17):
        x=random.uniform(-.4,.4)
        y=random.uniform(-.17,.336)
        rod('cedar',(x,y,.798),(x+.033,y+random.random()*.036,.798),.0018,4)
    with transform((-.147,-.275,0),rot=(0,0,-.173)):
        for s in [-1,1]:
            for t in [-1,1]:
                h=.439 if t>0 else .853
                box('elm',(.167*s,.146*t,h*.5),(.042,.042,h),.004)
            box('tea',(.166*s,0,.17),(.021,.283,.031),.004)
        box('tea',(0,-.16,.744),(.395,.051,.161),.011)
        for s in [-1,1]: nail(.144*s,-.185,.748)
        box('elm',(0,0,.452),(.411,.407,.046),.008)
    for x,y,z,a,m in ((-.169,.051,.817,.296,'dado'),(-.138,.075,.85,-.147,'dried'),
              (.176,.019,.816,.177,'ink'),(-.277,.01,.61,.087,'soot')):
        with transform((x,y,z),rot=(0,0,a)):
            box('rice',(0,0,0),(.175,.246,.028),.003)
            box(m,(-.088,0,0),(.012,.251,.032),.004)
            box(m,(0,0,.016),(.177,.252,.004))
            box('paper',(0,.044,.019),(.095,.061,.002))
            for i in range(3): box('cedar',(0,.035+.012*i,.021),(.073,.002,.001))
    with transform((.367,.243,.798)):
        cyl('enamel',(0,0,.064),.064,.125)
        torus('cedar',(0,0,.127),.065,.007)
        cyl('water',(0,0,.127),.061,.005)
        torus('enamel',(.064,0,.071),.043,.011,(pi/2,0,0),16,6)
    for i in [-1,1]:
        rod('ochre',(.198,-.126,.803),(.343,-.124+i*.104,.803),.006,6)
    seal((-.393,-.224,.782),.318,.093,-.117)


if __name__=='__main__':
    run({
        'cart':(cart,((1.736,-3.361,1.939),(0,0,.643))),
        'altar':(altar,((1.621,-4.122,1.947),(0,0,1.246))),
        'well':(well,((1.5,-2.43,2.13),(0,0,.533))),
        'umbrella':(umbrella,((-1.693,-.777,.951),(0,.081,.419))),
        'desk':(desk,((1.059,-1.942,1.415),(0,0,.493)))
    })
