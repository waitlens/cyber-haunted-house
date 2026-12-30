"""Night shift performer. Jointed Nuo mask, hair, wire harness and mechanical hands."""
import os,sys
sys.path.insert(0,os.path.dirname(__file__))
from forge import *

def surfaces():
    material('tooth','ece0cd',.32,.08)
    material('bone','d9cfb8',.41,.11)
    material('patina','877669',.48,.28)
    material('hair','16141d',.312,.37)
    material('silk','262033',.373,.29)
    material('lacquer','42131b',.29,.47)
    material('dried','600e16',.412,.18)
    material('cloak','221e29',.67,.12)
    material('cowl','333243',.59,.17)
    material('sash','83152a',.54,.18)
    material('seals','ddad68',.69,.08)
    material('goldwire','db9556',.277,.79)
    material('hot','fff6dd',.13,.07,24,'ff5a4e')

def face_y(x,z):
    return -1.07+.69*abs(x)**2+.33*max(0,z-.44)**2+.25*max(0,-z-.26)**2
def point(x,z,d=0): return (x,face_y(x,z)+d,z)
def surface(m,lines,thickness=.053,smooth=True):
    """Sculpt a shell from rows of control points in face space."""
    w=len(lines[0]); h=len(lines)
    pts=[point(*p) for row in lines for p in row]
    f=[]
    for i in range(h-1):
        for j in range(w-1):
            a=i*w+j
            f.append((a,a+1,a+w+1,a+w))
    if (V(pts[1])-V(pts[0])).cross(V(pts[w])-V(pts[0])).y>0:
        f=[tuple(reversed(g)) for g in f]
    marks=[smooth]*len(f)
    if thickness:
        N=len(pts)
        pts.extend([(x,y+thickness,z) for (x,y,z) in pts[:]])
        f.extend([tuple(i+N for i in reversed(g)) for g in f[:]])
        marks*=2
        for i,j in ([(i,i+1) for i in range(w-1)]+[(i+N-w+1,i+N-w) for i in range(w-1)]+
                    [(w+i*w,i*w) for i in range(h-1)]+[(w-1+i*w,2*w-1+i*w) for i in range(h-1)]):
            f.append((i,j,j+N,i+N));marks.append(False)
    mesh(m,pts,f,marks)
def incision(m,ps,r=.012):
    sweep(m,[point(*p) for p in ps],r,5)

def mask():
    ball('rubber',(0,.095,.064),(1.087,1.015,1.326),32,18)
    ball('void',(0,-.498,-.425),(.803,.476,.803),26,14)
    # The forehead is built around two arched, recessed sockets.
    for k in [-1,1]:
        with transform(scale=(k,1,1)):
            surface('bone',[
                [(.001,.111,-.069),(.163,.097,-.111),(.379,.198,-.121),(.661,.361,-.115),(.996,.462,-.032)],
                [(.001,.248,-.142),(.199,.236,-.179),(.412,.327,-.16),(.681,.449,-.121),(1.033,.528,-.063)],
                [(.001,.391,-.083),(.222,.386,-.092),(.439,.477,-.067),(.738,.592,-.053),(1.027,.625,-.034)],
                [(.001,.718),(.225,.726),(.517,.739,-.012),(.773,.746,-.017),(.953,.762,.002)],
                [(.001,1.034),(.201,1.029),(.414,1.003),(.641,.924),(.84,.838)],
                [(.001,1.316,.293),(.203,1.29,.248),(.403,1.222,.202),(.582,1.149,.171),(.747,1.034,.137)]
            ],.118)
            surface('void',[
               [(.099,.178,-.007),(.274,.218,-.003),(.492,.342,-.008),(.816,.475,.014),(.952,.513,.019)],
               [(.102,-.04,.011),(.287,-.049,-.011),(.507,.016,-.017),(.806,.147,.009),(.955,.286,.016)],
               [(.143,-.183,.006),(.272,-.201,.019),(.522,-.132,.012),(.751,-.051,.016),(.961,.187,.019)]
            ],.157)
            # Shuttered LED "pupil" and a narrow scorched eyelid.
            with transform(point(.432,.058,-.032),(0,-.312,.532)):
                ball('wine',(0,0,0),(.29,.05,.109),20,9)
                ball('crimson',(0,-.028,.013),(.238,.031,.072),20,9)
                ball('laser',(.006,-.057,.017),(.169,.021,.045),18,8)
                ball('hot',(.001,-.076,.017),(.048,.015,.053),14,7)
                ball('void',(.004,-.089,.017),(.011,.008,.057),10,6)
            incision('red',[(.211,-.008,-.072),(.407,.062,-.11),(.625,.144,-.065),(.77,.233,-.036)],[.004,.01,.008,.001])
            # Cheek plate with raised zygoma and temple flange
            surface('bone',[
              [(.141,-.091,-.054),(.259,-.114,-.073),(.45,-.091,-.086),(.683,-.016,-.072),(.951,.169,-.039)],
              [(.146,-.179,-.084),(.316,-.21,-.117),(.479,-.193,-.121),(.727,-.109,-.132),(1.019,.023,-.077)],
              [(.125,-.307,-.088),(.313,-.324,-.084),(.536,-.289,-.057),(.743,-.235,-.109),(.953,-.219,-.053)],
              [(.073,-.458,-.131),(.325,-.413,-.113),(.527,-.348,-.059),(.727,-.255,-.034),(.816,-.426,-.053)]
            ],.086)
            # Angular nasal bridge and deep shadow inside the arch
            surface('tooth',[
              [(.001,.163,-.155),(.079,.154,-.086),(.141,.111,-.032)],
              [(.001,-.084,-.221),(.09,-.086,-.123),(.146,-.131,-.032)],
              [(.001,-.225,-.286),(.109,-.24,-.161),(.186,-.266,-.06)],
              [(.001,-.303,-.154),(.107,-.278,-.094),(.179,-.308,-.059)]],.171,False)
            surface('void',[[(.016,-.276,-.162),(.064,-.293,-.142)],[(.024,-.395,-.118),(.112,-.367,-.118)]],.032,False)
            # Inlaid lower frown, chipped paint and blood trails
            incision('dried',[(.11,.119,-.124),(.23,.157,-.159),(.447,.273,-.168),(.745,.411,-.121),(.965,.479,-.092)],[.011,.026,.032,.023,.006])
            incision('lacquer',[(.258,-.117,-.078),(.433,-.097,-.091),(.607,-.035,-.091),(.802,.061,-.067)],[.016,.019,.022,.001])
            for j in range(4):
                x=random.uniform(.312,.636)
                incision('dried',[(x,-.124,-.104),(x-.004,-.189,-.125),(x+.013,random.uniform(-.372,-.246),-.117)],[.016,.01,.001])
            incision('patina',[(.815,.965,.044),(.785,.688,-.022),(.734,.571,-.058),(.746,.506,-.097),(.674,.375,-.122)],[.009,.008,.012,.006,.004])
            incision('dried',[(.93,.153,-.078),(.782,-.081,-.147),(.802,-.146,-.113),(.741,-.266,-.087)],[.011,.018,.01,.016])
            for j in range(3):
                x=.718+.037*j
                z=.52+.068*j
                incision('gun',[(x-.034,z+.016,-.125+j*.036),(x+.053,z,.006-j*.016)],.011)
            # Forehead sigil
            incision('dried',[(.014,.355,-.111),(.133,.597,-.061),(.058,.831,-.005),(.041,1.033,-.013)],[.004,.038,.016,.004])
            incision('oxide',[(.144,.436,-.113),(.241,.597,-.067),(.36,.65,-.041)],[.018,.025,.002])
            incision('red',[(.003,.424,-.085),(.056,.588,-.046),(.01,.713,-.012)],[.002,.014,.005])
            for z in [.499,.595,.701]:
                rod('gun',point(.342,z,.023),point(.342,z,-.109+(.09 if z>.59 else .024)),.022,8)
            # Exposed hinge
            rod('gun',(.822,0,-.299),(1.101,0,-.299),.331,16)
            rod('alloy',(1.092,0,-.299),(1.139,0,-.299),.258,16)
            rod('coal',(1.14,0,-.299),(1.166,0,-.299),.217,16)
            torus('red',(1.168,0,-.299),.171,.016,(0,pi/2,0),22)
            rod('danger',(1.156,0,-.299),(1.18,0,-.299),.101,8,False)
            cable('edge',[(.967,.24,-.215),(1.107,.188,-.579),(1.068,-.191,-.777),(.932,-.317,-.677)],.053)
            # Serrated upper row
            for j in range(6):
                x=.061+.114*j; z=-.43+.421*x*x
                h=[.211,.224,.193,.231,.162,.117][j]+random.uniform(-.023,.017)
                y=face_y(x,z)-.093
                sweep('tooth',[(x,y+.051,z+.051),(x,y-.007,z-.026),(x-.009,y-.011,z-h*.62),(x-.017,y+.023,z-h)],
                    [.053,.059,.038,.005],8)
            cable('tooth',[(.573,-.922,-.332),(.571,-.968,-.438),(.532,-1.002,-.578),(.48,-1.009,-.642)],[.063,.053,.024,.002],9)
    # Riveted centre line
    incision('gun',[(0,1.275,.191),(0,1.063,-.005),(0,.917,-.013),(0,.801,-.019)],.013)
    for z in [.867,.993]:
        incision('edge',[(-.043,z,-.03),(.043,z,-.03)],.014)

def jaw():
    for k in [-1,1]:
        with transform(scale=(k,1,1)):
            cable('gun',[(.925,.085,-.34),(.889,-.126,-.744),(.71,-.299,-.968),(.404,-.707,-1.097),(.028,-.807,-1.144)],.146,10)
            cable('crimson',[(.983,-.01,-.38),(.948,-.195,-.748),(.767,-.395,-.96),(.455,-.790,-1.088),(.037,-.917,-1.102)],.021)
            surface('bone',[
                [(.001,-.989,-.141),(.203,-.935,-.147),(.465,-.81,-.092),(.688,-.643,-.035),(.782,-.492,.023)],
                [(.001,-1.128,-.18),(.227,-1.073,-.173),(.492,-.953,-.145),(.712,-.753,-.069),(.787,-.561,-.017)],
                [(.001,-1.305,-.128),(.264,-1.224,-.133),(.517,-1.063,-.085),(.709,-.852,.02),(.817,-.649,.057)]],.143)
            for j in range(6):
                x=.057+j*.107; z=-.97+.633*x*x; y=face_y(x,z)-.117
                h=[.142,.139,.242,.186,.122,.222][j]
                sweep('ceramic',[(x,y-.004,z-.068),(x,y-.027,z),(x-.007,y-.032,z+h*.72),(x-.011,y-.023,z+h)],[.056,.055,.029,.002],8)
            cable('tooth',[(.614,-.831,-.856),(.668,-.887,-.699),(.677,-.911,-.544),(.651,-.87,-.426)],[.077,.057,.029,.002],9)
            incision('dried',[(.037,-1.022,-.186),(.167,-1.052,-.214),(.447,-.95,-.166),(.727,-.709,-.054)],[.008,.016,.015,.003])
            for j in range(2):
                x=.13+.162*j
                incision('lacquer',[(x,-.97,-.166),(x,-1.067,-.18),(x+.032,-1.199,-.14)],[.016,.009,.004])
            sweep('edge',[(.831,-.298,-.583),(.866,-.371,-.772),(.773,-.477,-.942),(.649,-.605,-1.018)],[.078,.087,.09,.051],7,False)
            rod('gun',(.022,-.959,-1.161),(.154,-.95,-1.153),.026,7)
            for i in range(3):
                cable('oxide' if i==1 else 'gun',[(.835+i*.049,-.212,-.738),(.831+i*.045,-.291,-.963),(.552+i*.076,-.453,-1.217),(.267,-.211,-1.609)],.019)
def horns():
    for k in [-1,1]:
        with transform(scale=(k,1,1)):
            ps=[(.618,-.374,.837),(.766,-.471,1.184),(.918,-.442,1.496),(.981,-.477,1.843),(1.137,-.639,2.301 if k==1 else 2.128)]
            rr=[.286,.248,.183,.104,.003]
            cable('lacquer',ps,rr,16,5)
            pts=curve_path(ps,5)
            for i in range(2,20):
                r=rr[i//5]+(rr[i//5+1]-rr[i//5])*(i%5)/5
                a,b=pts[i],pts[i+1]
                if i==2: tint='edge'
                elif i in [3,4,7]: tint='goldwire'
                elif i in [5,8]: tint='crimson'
                else: tint='hair' if i%2 else 'gun'
                rod(tint,a,a.lerp(b,.92),[r*(1.209 if i<6 else 1.068),r*.917],12)
            for j in range(3):
                cable('danger',[(.573+j*.026,-.77,1.073),(.817,-.72,1.091+.03*j),(1.02,-.465,1.103+.041*j),(1.076,-.211,.786),(1.299,.08,.426)],.021)
            # suspended rings and earrings
            torus('goldwire',(1.051,-.078,-.767),.233,.029,(pi/2,.6*k,.386),24)
            torus('alloy',(1.071,-.076,-.953),.126,.019,(pi/2,0,1.127),16)
            rod('goldwire',(1.069,-.064,-1.024),(1.064,-.037,-1.29),.054,8)
            for j in range(6):
                u=j*.72
                cable('sash' if j%3 else 'danger',[(1.065,-.043,-1.19),(1.064+.05*cos(u),-.09+.05*sin(u),-1.37),
                    (1.134+.127*cos(u),-.266+.106*sin(u),-1.64),(1.237+.106*cos(u),-.389+.144*sin(u),-1.764-random.random()*.317)],
                    [.016,.028,.022,.002],6,2)

def test_head():
    surfaces()
    with transform((0,0,1),scale=(.25,.25,.25)):
        mask(); jaw(); horns();hair()

def hair():
    # A broken mane of synthetic fibre and data cables. Detailed filaments only for key art.
    ball('hair',(0,.472,.738),(1.177,1.075,.981),26,18)
    for k in [-1,1]:
        with transform(scale=(k,1,1)):
            for i in range(22 if HI else 13):
                q=i/(21 if HI else 12)
                y=q*1.63-.538; h=random.uniform(1.336,1.819)
                d=random.uniform(.91,1.262)
                x=random.uniform(1.053,1.682)+.026*q
                t=random.uniform(-3.238,-1.721)
                u=random.uniform(-.682,.378)
                points=[(.019,y+.305,1.155-q*.22),(.434,y+.257,h-.07),(.901,y+.163,h-.208),
                    (d,y+.121,.866),(x,y,.11),(x+.143,y-.085,-.68),
                    (x+.324,y-.183,-1.383),(x+.497+u,y-.239,t*.82),(x+.947+u,y-.47,t)]
                thick=random.uniform(.088,.211)
                rr=[.134,.182,thick,thick*1.057,thick,.104,.071,.032,.002]
                cable('silk' if i%4==0 else 'hair',points,rr,7,4 if HI else 2)
                if HI:
                    for j in range(18):
                        phi=pi2*j/18
                        v=V((cos(phi),sin(phi),0))
                        strand=[V(p)+v*(rr[t]*random.uniform(.94,1.17))+V((.023*t*random.uniform(-1,1),0,.017*t*random.uniform(-1,1))) for t,p in enumerate(points)]
                        strand[-1].x+=random.uniform(-.28,.76)
                        strand[-1].z+=random.uniform(-.27,.26)
                        cable(random.choice(['hair','hair','silk','gun','rubber']),strand,[.014,.014,.012,.011,.012,.009,.007,.005,.001],5,5)
            for i in range(7 if HI else 4):
                x=.26*i+.27
                cable('hair' if i%2 else 'silk',[
                     (.06,-.418,1.497),(.416,-.539,1.463),(x*.34+.467,-.684,1.26),(x*.22+.566,-.789,1.166-.137*i),
                     (x*.14+.861,-.604,.854-.187*i),(x*.17+1.03,-.467,.332-.282*i)],
                     [.119,.136,.089,.066,.037,.001],7,4)
            # Wide arcs catch a coloured rim even in silhouette
            for i in range(5):
                y=random.uniform(-.29,.273)
                x=random.uniform(1.731,2.775)
                h=random.uniform(.562,1.627)
                ps=[(.727,.104,.98),(1.004,y,h),(x*.767,y+.324,h+.222),(x,y+.464,.743),
                    (x+.047,y+.398,-.681),(x-.437,y+.138,-1.468),(1.4,-.201,-2.669)]
                cable(['rubber','lacquer','gun','hair','coal'][i],ps,.043 if i%2 else .062,7,5)
                if i==2:
                    cable('crimson',[V(v)+V((0,-.062,0)) for v in ps[:4]],.009,5,5)
            for i in range(6 if HI else 2):
                x=random.uniform(1.064,1.292)
                y=random.uniform(-.7,-.281)
                cable('hair' if i else 'sash',[(.739,y,1.022),(x-.12,y-.122,.492),(x*.98,y-.118,.035),
                    (x,y,-.794),(x-.017,y-.086,-1.45),(x+.257,y-.314,-2.195),(x+.247,y-.707,-3.147)],
                    [.048,.037,.028,.021,.013,.009,.002],6,4)

def charm(loc,rot,height=1,flip=False):
    # folded paper exorcism seals
    with transform(loc,rot,scale=(height,height,height)):
        rim('seals',(0,0,-.501),(.331,.019,1.00),.05)
        for k in [-1,1]:
            box('dried',(.135*k,-.012,-.49),(.012,.006,.925))
            box('dried',(0,-.011,-.49+k*.461),(.255,.006,.011))
        rod('edge',(0,0,-.084),(0,-.032,-.084),.037)
        if HI:
            for i,c in enumerate('敕令封'):
                label('oxide',c,(0,-.019,-.219-.239*i),.237,.005)
        else:
            for i in range(3):
                box('sash',(0,-.013,-.178-i*.21),(.164,.008,.042))
                box('sash',(0,-.013,-.261-i*.21),(.127,.008,.021))
            box('dried',(0,-.015,-.476),(.029,.007,.609))
        for i in range(3): box('danger',((i-1)*.051,-.017,-.875),(.019,.004,.071),rot=(0,.292,0))

def talons():
    # Local wrist at zero, dorsal plates toward +Y.
    lathe('rubber',[(-.134,.056,.024),(-.108,.071,.028),(-.061,.063,.031),(-.012,.041,.03),(.027,.041,.033)],12,power=.72)
    with transform(rot=(0,0,pi)):
        rim('gun',(0,-.026,-.079),(.113,.022,.092),.019)
        rim('lacquer',(0,-.04,-.079),(.091,.012,.081),.016)
        torus('red',(0,-.049,-.079),.028,.003,(pi/2,0,0),16,5)
        torus('edge',(0,-.049,-.079),.036,.005,(pi/2,0,0),16,6)
        rod('coal',(0,-.05,-.079),(0,-.055,-.079),.021)
        rod('crimson',(0,-.054,-.079),(0,-.057,-.079),.011)
    for j in range(4):
        x=(j-1.5)*.034; r=.014
        z=-.128+.008*abs(j-1.6)
        lengths=[.064,.081,.071,.053]
        p=V((x,0,z))
        q=V((x*1.445,.01*(j%2),z-lengths[j]))
        r1=V((x*1.836,-.027+j*.005,z-lengths[j]-.038))
        t=V((x*1.954,-.062+j*.002,z-lengths[j]-.059))
        for a,b in [(p,q),(q,r1),(r1,t)]:
            rod('gun',a,b,.012,8)
            rod('bone',a.lerp(b,.107),a.lerp(b,.843),[.016,.012],7,False)
            ball('edge',a,.016,8,5)
            rod('coal',a-X*.016,a+X*.016,.011,8)
            rod('crimson',a-X*.017,a+X*.017,.005,8)
        end=t+V((.004*(j-1.5),-.089,-.023))
        cable('mirror',[r1,t,t.lerp(end,.615)+V((0,.003,-.009)),end],[.018,.014,.009,.0005],7,2)
        sweep('red',[r1+Y*.014,t+Y*.009-Z*.01,end],[.002,.003,.0001],5)
        cable('gun',[(x*.6,.025,-.004),(x,.046,-.081),(x,.026,-.119),q+Y*.015],.005,6,2)
    thumb=[(-.041,0,-.036),(-.071,-.011,-.058),(-.107,-.027,-.089),(-.127,-.067,-.112),(-.12,-.095,-.121),(-.094,-.157,-.131)]
    for j in range(4):
        rod('gun' if j%2==0 else 'bone',thumb[j],thumb[j+1],.019,8)
        ball('edge',thumb[j],.02,8,6)
    cable('mirror',thumb[3:],[.022,.016,.0005],8,2)
    cable('red',[(x-.012,y,z) for x,y,z in thumb[2:5]],.003,6,2)
    for z,r,h,m in [(-.009,.053,.019,'edge'),(.01,.053,.011,'rubber'),(.018,.056,.006,'red'),(.036,.054,.019,'gun'),(.051,.055,.005,'goldwire')]:
        cyl(m,(0,0,z),r,h,12)
def vambrace():
    lathe('coal',[(.016,.041),(.121,.059),(.244,.072),(.309,.058),(.342,.051)],12)
    for j in range(5):
        with transform(rot=(0,0,j*pi2/5)):
            cable('gun' if j!=1 else 'oxide',[(0,.034,.018),(.019,.061,.137),(.03,.069,.248),(.04,.028,.32)],.012,6)
            if j%2==0:
                cable('crimson',[(0,.057,.054),(.012,.075,.149),(.022,.088,.25)],.003,5)
            for i in range(3):
                with transform((0,.063+i*.009,.09+i*.074),(0,0,.48)):
                    panel('gun',[(-.042,.041),(-.039,-.006),(-.007,-.036),(.034,-.029),(.039,.062),(.021,.033)],0,.031)
                    box('edge',(0,.016,.01),(.04,.003,.007),rot=(0,.213,0))
    cyl('sash',(0,0,.277),.097,.027,14,rot=(.231,.116,.032))
def claw():
    surfaces(); talons(); vambrace()

def drape():
    # Fluted, torn hem. Offsets are deterministic so the panel edges meet.
    for layer in range(2):
        count=84 if HI else 39
        random.seed(88+layer)
        grid=[]
        for i in range(count+1):
            a=(i/count-.5)*pi*1.86+(.34 if layer else -.168)
            hem=.055+random.uniform(.009,.234)+(.292 if layer else .018)
            fr=cos(a*15)
            grid.append([])
            for h,r in [(1.36,.198),(1.126,.19),(.982,.231),(.874,.236),(.679,.256),(hem,.302)]:
                t=(1.36-h)/1.36
                x=a+.534*t; d=r+fr*(.02+.016*t)+layer*.032
                grid[-1].append((d*sin(x),d*.811*cos(x)+t*.072,h))
        for j in range(count):
            a=grid[j]; b=grid[j+1]
            m=('sash' if j==0 else 'cloak') if layer else ('silk' if j%3 else 'rubber')
            mesh(m,a+b,[(i,i+1,i+7,i+6) for i in range(5)],True)
        cable('sash',grid[0],.013)
    for j in range(9):
        k=(-1)**j; x=random.uniform(.138,.27)*k; y=random.uniform(-.08,.16)
        end=random.uniform(.022,.615)
        ps=[(x,y,1.45),(x*1.13,y-.022,1.125),(x*1.331,y-.08,.794),(x*1.596,y,.589),(x*1.679,y+.082,end)]
        cable('sash' if j in [1,4] else 'cowl',ps,[.016,.02,.016,.013,.003],6,3)
def ghost():
    surfaces()
    for s in [-1,1]:
        with transform((s*.107,0,0),(0,0,.113*s)):
            lathe('rubber',[(.06,.071),(.16,.067),(.299,.081),(.5,.068),(.79,.095),(.913,.11)],12)
            ball('gun',(0,-.071,.069),(.079,.143,.061),12,5)
            box('rubber',(0,-.072,.034),(.162,.287,.063),.025)
            for i in range(3):
                cyl('edge',(0,0,.149+.031*i),.087,.014,12)
    node('spine',(0,0,.922))
    drape()
    lathe('cloak',[(.939,.216,.161),(1.054,.192,.143),(1.187,.192,.144),
          (1.371,.238,.185),(1.468,.266,.162),(1.537,.298,.146),(1.574,.178,.113)],20)
    lathe('rubber',[(1.364,.12,.109),(1.653,.09,.086),(1.8,.11,.114)])
    for i in range(4):
        with transform((0,0,1.555+.024*i),(.153,-.146+i*.052,-.11)):
            lathe('sash' if i==2 else 'cowl',[(-.064,.215-i*.016,.185),(-.031,.274-i*.016,.196-i*.008),
                (.013,.236-i*.016,.177-i*.01),(.031,.179,.153)],20)
    for s in [-1,1]:
        cable('sash' if s<0 else 'cowl',[(.189*s,-.109,1.56),(.096*s,-.192,1.425),(.072*-s,-.169,1.219),(.186*-s,-.101,1.133),(.224*-s,0,1.091)],.037,7)
        for j in range(4):
            cable('gun' if j%2==0 else 'lacquer',[(.081*s,-.047,1.714),((.141+j*.026)*s,-.144,1.534),
                    ((.16+j*.029)*s,-.187,1.322-j*.059),(.063*s,-.195,1.244-j*.066),(-.207*s,-.119,1.139-.052*j)],.009+j*.002,7)
    charm((-.116,-.21,1.473),(.142,-.36,-.282),.259)
    charm((.156,-.179,1.219),(.215,.36,.431),.336)
    for i in [0,1,2]:
        with transform((0,0,.921+i*.054),(.028,.153-.133*i,0)):
            lathe('sash' if i==1 else 'gun',[(-.033,.234,.212),(.029,.228,.211)],16)
    for s,side in [(-1,'L'),(1,'R')]:
        node('arm'+side,(.278*s,0,1.491),'spine')
        with transform((s*.28,0,1.484),scale=(s,1,1)):
            ball('cowl',(0,0,-.081),(.119,.145,.162),14)
            sweep('cloak',[(0,0,-.048),(.03,0,-.261),(.057,0,-.378)],[.119,.106,.089],12)
            for j in range(3):
                with transform((j*.033,0,-.056*j),(0,.163*j,0)):
                    lathe('gun',[(-.031,.15,.169),(.011,.151,.17),(.073,.113,.135),(.104,.021,.064)],12,False)
                    lathe('lacquer' if j!=1 else 'edge',[(-.039,.152,.172),(-.021,.153,.173)],12,False)
            for j in [-1,1]:
                rod('alloy',(.097,j*.116,-.088),(.143,j*.097,.079),[.046,.001],8)
            for j in range(4):
                cable('cowl' if j!=2 else 'sash',[(.077+.019*j,.039,-.138),(.128+.018*j,.061,-.261),(.141+j*.018,.095,-.438),(.168+j*.024,.161,-.501-random.random()*.311)],[.021,.023,.018,.001],6)
        node('forearm'+side,(.339*s,0,1.14),'arm'+side)
        with transform((s*.339,0,.796),(0,0,-s*.94),scale=(s,1,1)):
            ball('rubber',(0,0,.338),.082)
            vambrace();talons()
    node('face',(0,-.041,1.818),'spine')
    with transform((0,-.041,1.818),scale=(.147,.147,.147)):
        mask(); horns(); hair()
        node('mandible',(0,-.008,-.348),'face')
        jaw()
    use()
def haunt(o):
    o['spine'].rotation_euler.x=.105
    o['face'].rotation_euler.y=.173
    o['face'].rotation_euler.z=.284
    o['armL'].rotation_euler.x=-.641
    o['armL'].rotation_euler.y=.342
    o['armR'].rotation_euler.x=.174
    o['armR'].rotation_euler.y=-.243
    o['forearmL'].rotation_euler.x=-.89
    o['forearmR'].rotation_euler.x=-.483
    o['mandible'].rotation_euler.x=.119
if __name__=='__main__':
    run({'ghost':(ghost,((1.412,-3.693,1.586),(0,0,1.107)),haunt),
         'claw':(claw,((-.541,.963,.138),(0,0,.006),51))})
