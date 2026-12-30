"""Overhead props and wall machinery for the six stop walk-through. Front points down -Y."""
import os,sys
sys.path.insert(0,os.path.dirname(__file__))
from forge import *

def puppet():
    # A discarded puppet torso in a power loom. The head is still motorised.
    box('gun',(0,.047,1.183),(.739,.35,.084),.02)
    box('coal',(0,.047,1.123),(.563,.263,.035))
    for k in (-1,1):
        box('danger',(.249*k,-.114,1.182),(.139,.062,.039))
        cyl('brass',(.206*k,.036,1.059),.044,.124,8)
        sweep('alloy',[(.206*k,.036,1.047),(.186*k,.037,.812),(.188*k,.007,.519)],.008,6)
        cable('rubber',[(.31*k,.122,1.154),(.28*k,.059,.827),(.317*k,-.055,.62),(.224*k,.048,.41)],.023,7,4)
        cable('danger',[(.126*k,.123,1.132),(.148*k,.028,.673),(.269*k,.017,.539),(.206*k,.056,.41)],.009)
        for z in (.174,.247):
            box('edge',(.022*k,0,z),(.05,.092,.066),.008)
        ball('gun',(.208*k,.003,.426),.064,10,5)
        with transform((.232*k,.0,.405),(0,.188*k,.053)):
            lathe('porcelain',[(-.193,.042),(-.115,.051),(-.025,.064),(.05,.051)],10)
            cyl('edge',(0,0,-.18),.046,.031,10)
            for j in (-1,1):
                cable('rubber' if j==-1 else 'danger',[(j*.018,0,-.178),(j*.041,-.01,-.25),(j*.027,.012,-.311-j*.032)],.009,5)
    lathe('porcelain',[(.248,.119,.081),(.287,.123,.089),(.392,.189,.117),(.452,.18,.094),(.498,.073,.072)],16)
    lathe('gun',[(.286,.125,.092),(.323,.144,.103)],16)
    box('wine',(0,-.111,.331),(.108,.023,.135),.012)
    for i in range(4): box('red',(0,-.125,.293+i*.025),(.078,.007,.009))
    for i in range(6):
        x=(i-2.5)*.021
        cable(['oxide','rubber','edge'][i%3],[(x,.008,.18),(x*1.26,-.014,.092),(x*1.43,.021,.006+random.uniform(.002,.063))],.007,5)
    cyl('gun',(0,0,.515),.052,.106,10)
    node('skull',(0,0,.536))
    lathe('porcelain',[(.545,.051,.055,0,-.062),(.604,.084,.08,0,-.036),(.689,.112,.117,0,-.008),
      (.789,.114,.117),(.84,.072,.076),(.867,.02,.037)],18)
    ball('ceramic',(0,-.126,.658),(.017,.015,.028),8,5)
    ball('void',(0,-.111,.593),(.025,.009,.022),10,5)
    for k in (-1,1):
        with transform((.046*k,-.117,.706),(.032,.189*k,.298*k)):
            ball('void',(0,0,0),(.038,.017,.025),12,6)
            ball('crimson',(0,-.019,0),.01,8,5)
            for i in (-1,0,1):
                x=i*.013
                sweep('wine',[(x,-.011,-.014),(x+.007,-.006,-.047),(x-.004,.011,-.096+i*.012)], [.009,.005,.001],5)
        rod('gun',(.094*k,0,.704),(.139*k,0,.704),.032)
        torus('brass',(.133*k,0,.613),.041,.006,(pi/2,0,0),12,4)
        cable('rubber',[(.129*k,0,.706),(.175*k,.024,.682),(.139*k,.071,.561),(.034*k,.066,.499)],.011,6)
    for j in (-1,1):
        sweep('coal',[(j*.051,-.091,.818),(j*.023,-.114,.783),(j*.055,-.12,.757)],[.002,.006,.001],5)
    use()

def monitor():
    material('tubeGlass','0a1a22',.223,.58,.49,'132e41')
    # A shallow old phosphor display adapted to a wall. The live signal is a Three.js overlay.
    rim('rubber',(0,.118,.779),(2.168,.213,1.476),.114)
    rim('mist',(0,.043,.781),(2.068,.146,1.358),.104)
    rim('coal',(0,-.043,.781),(2.014,.075,1.289),.091)
    rim('void',(-.113,-.083,.781),(1.686,.064,1.165),.105)
    rim('tubeGlass',(-.113,-.12,.781),(1.596,.022,1.086),.086)
    # Override a special canvas frame using the same screen dimensions in the game.
    for s in (-1,1):
        for y in (.165,.097):
            box('gun',(s*1.092,y,.769),(.049,.056,1.13),.012)
        for z in (.056,1.504):
            panel('gun',[(s*.692,z-.047),(s*1.111,z-.047),(s*1.111,z+.047),(s*.692,z+.047)],-.01,.135)
            rod('edge',(s*.92,-.07,z),(s*.92,-.095,z),.022,6)
        box('ice',(s*.474,-.057,1.403),(.23,.068,.021))
    for i in range(12): box('edge',(.846,-.09,.353+i*.033),(.162,.013,.01))
    for z in (.931,1.187):
        rod('edge',(.84,-.072,z),(.84,-.126,z),.093,16)
        rod('gun',(.84,-.121,z),(.84,-.159,z),.071,12)
        box('alloy',(.84,-.161,z),(.018,.014,.132),rot=(0,-z*2.8,0))
    box('crimson',(.864,-.094,.238),(.092,.039,.045))
    for n in range(46):
        x=random.uniform(-.858,.369)
        box('aqua' if n%9==0 else 'blue',(x,-.134,.781+random.uniform(-.463,.445)),(random.uniform(.055,.367),.004,random.uniform(.003,.022)))
    # Phosphor burn-in of the eye. Each line is independently offset.
    for i in range(-16,17):
        dz=i*.016
        w=.597*sqrt(1-(i/16.3)**2)**1.68
        offset=random.uniform(-.015,.015)+(-.04 if i%7==0 else 0)
        box('crimson' if i%4 else 'red',(-.113+offset,-.14,.781+dz),(w*2,.003,.013))
    rod('void',(-.119,-.145,.781),(-.119,-.153,.781),.232,28)
    rim('laser',(-.116,-.157,.781),(.057,.005,.232),.021)
    box('enamel',(-.056,-.157,.877),(.055,.006,.048))
    for i in range(3):
        box('crimson',(-.759,-.159,.724+i*.115),(.261-i*.037,.003,.006))
    for i in range(2):
        cable('rubber' if not i else 'danger',[(-1,.11,.206),(-.935,-.063,.061),(-.678,-.09,.026),(-.492,-.016,.144+i*.029)],.017-i*.006,6)

def lantern():
    # Red paper with mechanical ribs, a seal on each face and a split thread tassel.
    material('paper','f2291b',.61,.036,1.55,'ff2111')
    material('vermilion','91101e',.53,.16)
    lathe('paper',[(.287,.124),(.324,.181),(.39,.22),(.49,.246),(.594,.246),(.682,.218),(.754,.177),(.791,.122)],28)
    for z,r in [(.326,.187),(.39,.224),(.455,.242),(.531,.25),(.612,.246),(.681,.222),(.743,.191)]:
        torus('vermilion',(0,0,z),r,.006,n=24,q=4)
    for j in range(8):
        with transform(rot=(0,0,(j+.5)*pi/4)):
            sweep('wine',[(0,-.132,.287),(0,-.229,.39),(0,-.259,.53),(0,-.222,.679),(0,-.126,.788)],.007,5)
    for z in (.274,.805):
        cyl('gun',(0,0,z),.144,.084,14)
        for i in (-1,1):cyl('brass',(0,0,z+i*.032),.148,.016,14)
        cyl('gold',(0,0,z),.151,.009,14)
    for a in [0,pi]:
        with transform(rot=(0,0,a)):
            rim('brass',(0,-.237,.542),(.171,.039,.292),.03)
            rim('coal',(0,-.259,.542),(.155,.017,.278),.023)
            label('gold','魂',(0,-.271,.534),.154)
            for k in [-1,1]:box('crimson',(0,-.274,.542+k*.108),(.078,.006,.009))
    cyl('gun',(0,0,.964),.019,.252)
    cyl('brass',(0,0,1.079),.065,.03)
    rod('danger',(0,0,.243),(0,0,.17),.022,8)
    ball('brass',(0,0,.18),.037,9,5)
    for j in range(12):
        a=pi*j/6
        sweep('danger' if j%2 else 'oxide',[(.016*cos(a),.016*sin(a),.174),(.031*cos(a),.029*sin(a),.107),(.041*cos(a),.038*sin(a),.015+random.uniform(-.01,.022))],[.008,.01,.006],5)

def prayers():
    material('vermilion','bd1534',.48,.155)
    # Sagging live wire with perforated slips of paper. Front and back are both printed.
    def height(x):return .779+.074*x*x
    cable('rubber',[(i*.48,0,height(i*.48)) for i in range(-4,5)],.024,8)
    cable('crimson',[(i*.48,-.022,height(i*.48)-.013) for i in range(-4,5)],.008,5)
    for s in [-1,1]:
        box('gun',(1.896*s,0,1.027),(.124,.187,.191),.026)
        box('gold',(1.896*s,-.096,1.041),(.062,.013,.093))
    for j in range(-7,8):
        x=j*.246;size=random.uniform(.52,.751)
        with transform((x,0,height(x)),(random.uniform(-.13,.17),random.uniform(-.18,.17),random.uniform(-.27,.27))):
            box('brass',(0,0,-.044),(.071,.081,.109),.008)
            w=random.uniform(.052,.077)
            shade='caution' if j%4 else 'enamel'
            panel(shade,[(-w,-.079),(-w,-size),(0,-size+.048),(w,-size-.023),(w,-.078)],0,.008)
            for a in [0,pi]:
                with transform(rot=(0,0,a)):
                    box('oxide',(0,-.006,-.165),(w*1.16,.003,w*1.16),rot=(0,.785,0))
                    box(shade,(0,-.009,-.165),(w*.65,.003,w*.65),rot=(0,.785,0))
                    box('oxide',(0,-.007,-.314),(.016,.003,.232))
                    for i in range(4):
                        box('oxide' if i%3 else 'wine',(0,-.009,-.256-i*.043),((1-.112*i)*w*1.42,.004,.019),rot=(0,.16*(i%2),0))
                    for k in (-1,1):
                        box('vermilion',(w*.79*k,-.006,-.269),(.007,.004,.322))
                        box('oxide',(k*.019,-.007,-.457),(.058,.004,.009),rot=(0,k*.822,0))
def exhaust():
    # Rotor and fireproof shroud. The rear ring throws red light through the vanes.
    rim('edge',(0,.099,1.132),(2.269,.157,2.264),.21)
    rim('gun',(0,.027,1.132),(2.177,.16,2.173),.184)
    rim('void',(0,-.05,1.132),(2.033,.029,2.031),.261)
    rod('crimson',(0,-.062,1.132),(0,-.078,1.132),.958,40)
    for s in (-1,1):
        for k in (-1,1):
            x,z=.905*s,1.132+.906*k
            rod('alloy',(x,-.061,z),(x,-.123,z),.05,6,False)
            box('coal',(x,-.124,z),(.065,.007,.012),rot=(0,.671,0))
        for j in range(5):
            box('caution',(.637*s+j*.064*s,-.069,1.132+.99*s),(.038,.011,.099),rot=(0,.493,0))
    for r,y,thick,col in [(.929,-.084,.043,'wine'),(.966,-.132,.032,'edge'),(.934,-.181,.036,'gun'),(.69,-.181,.009,'mist'),(.398,-.181,.009,'mist')]:
        torus(col,(0,y,1.132),r,thick,(pi/2,0,0),36,5)
    for i in range(10):
        with transform((0,-.187,1.132),(0,i*pi/5,0)):
            box('gun',(0,0,.558),(.021,.024,.81))
    rod('rubber',(0,-.083,1.132),(0,-.223,1.132),.219,16)
    rod('edge',(0,-.216,1.132),(0,-.25,1.132),.191,12,False)
    rod('coal',(0,-.244,1.132),(0,-.256,1.132),.149,12,False)
    label('enamel','07',(0,-.266,1.125),.212)
    node('rotor',(0,-.114,1.132))
    for j in range(7):
        with transform((0,-.114,1.132),(0,j*pi2/7,0)):
            panel('gun',[(-.038,.112),(-.211,.483),(-.269,.814),(-.156,.87),(.153,.856),(.212,.66),(.134,.288),(.114,.126)],0,.061)
            panel('coal',[(.043,.208),(-.069,.691),(-.052,.831),(.128,.818),(.173,.561)],-.033,.009)
            panel('mist',[(-.159,.422),(-.225,.814),(-.19,.84),(-.137,.428)],-.034,.011)
    use()

def passage():
    # An airlock beyond the final gate. The camera moves through the first frame before fading out.
    box('gun',(0,2.321,.006),(3.704,4.694,.105))
    box('coal',(0,2.321,3.456),(3.726,4.694,.126))
    for i in range(12):
        y=.181+.391*i
        box('blue',(0,y,.061),(2.124,.328,.019))
        for s in [-1,1]:
            box('edge',(s*1.284,y,.069),(.391,.327,.034))
    for s in [-1,1]:
        box('blue',(1.728*s,2.343,1.734),(.18,4.68,3.451))
        box('white',(1.455*s,2.283,.076),(.042,4.624,.039))
        for z in [.338,.785,1.178,1.758,2.093,2.859]:
            box('edge',(1.633*s,2.368,z),(.104,4.701,.049))
    for i in range(5):
        y=.328+1.02*i
        for s in (-1,1):
            box('gun',(s*1.534,y,1.701),(.273,.28,3.342),.041)
            box('ice',(s*1.398,y,1.48),(.036,.262,2.673))
            for z in [.355,2.416]:
                box('coal',(s*1.387,y,z),(.076,.302,.117))
            panel('gun',[(1.597*s,2.081),(1.597*s,3.217),(.476*s,3.217)],y,.246)
            box('white',(s*1.156,y-.061,2.786),(.053,.187,.697),rot=(0,-s*.792,0))
        box('edge',(0,y,3.071),(2.874,.272,.28),.036)
        box('white',(0,y,2.929),(1.817,.213,.036))
    box('mist',(0,4.659,1.722),(3.71,.136,3.375))
    rim('white',(0,4.527,1.485),(2.605,.2,2.958),.27)
    for s in [-1,1]:
        box('edge',(s*1.073,4.331,1.44),(.104,.247,2.96))
        box('ice',(s*1.016,4.261,1.472),(.037,.176,2.876))

SPECS={
 'exhaust':(exhaust,((1.647,-3.971,1.722),(0,0,1.114))),
 'passage':(passage,((2.518,-5.888,2.372),(0,1.256,1.644))),
 'puppet':(puppet,((.59,-2.069,.897),(0,0,.627)),lambda o:setattr(o['skull'].rotation_euler,'y',.288)),
 'monitor':(monitor,((1.571,-3.646,1.386),(0,0,.741))),
 'lantern':(lantern,((.677,-1.867,.777),(0,0,.548))),
 'prayers':(prayers,((1.73,-6.184,1.468),(0,0,.532)))
}
if __name__=='__main__':run(SPECS)
