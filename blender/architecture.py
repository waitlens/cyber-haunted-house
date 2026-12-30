"""Worn structural modules and household fixtures of a 1970s walk-up. Front = -Y."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from forge import *
from details import nail, seal, pull, patina_spots


def floor():
    box('grout',(0,0,-.086),(4,4,.152))
    # Small square terrazzo tiles, on a darker bed of grout. Actual gaps catch the light.
    for i in range(8):
        for j in range(8):
            x,y=-1.75+i*.5,-1.75+j*.5
            shade=random.choice(['tile']*6+['tilePale']*2+['tileDark'])
            box(shade,(x,y,-.027-random.random()*.002),(.489,.489,.054))
    for x,y in [(-.75,1.25),(1.25,-.75)]:
        with transform((x,y,.001)):
            mesh('grout',[(-.22,.25,0),(-.208,.25,0),(-.094,.059,0),(.071,-.01,0),
                 (.106,-.05,0),(.248,-.167,0),(.11,-.054,0),(.066,-.017,0),(-.101,.05,0)],
                 [tuple(reversed(range(9)))])


def wall():
    box('plaster',(0,.055,1.8),(4,.26,3.6))
    box('dado',(0,-.074,.638),(4,.012,1.276))
    for z,h,m,y in [(1.288,.033,'patina',-.091),(1.345,.007,'patina',-.088),
                    (.09,.18,'slate',-.102),(.19,.027,'basalt',-.108),(3.39,.19,'concrete',-.098)]:
        box(m,(0,y,z),(4,.033,h))
    rod('iron',(-2,-.129,3.133),(2,-.129,3.133),.026,8)
    for x in (-1.61,1.19):
        box('rust',(x,-.117,3.137),(.048,.092,.09))
    # Paint peeling back down to old lime and mortar.
    for k in range(39):
        x=random.uniform(-1.95,1.82)
        z=random.choice([random.uniform(.19,.38),random.uniform(.37,1.255)])
        w=random.uniform(.006,.102)
        h=min(1.26-z,w*random.uniform(.28,1.78))
        pts=[(x,-.081,z),(x+w*.84,-.081,z-.02),(x+w,-.081,z+h*.66),
             (x+.52*w,-.081,z+h*.48),(x+.41*w,-.081,z+h),(x+.19*w,-.081,z+h*.81)]
        mesh(random.choice(['concrete','slate','moss','plaster']),pts,[tuple(range(6))])


def ceiling():
    box('concrete',(0,0,3.64),(4,4,.22))
    for y in (-1.928,1.928):
        box('plaster',(0,y,3.421),(4,.144,.275),.007)
    # One run of leaking iron pipe and its couplings, not a gridded industrial ceiling.
    for x,r,z,m in [(1.549,.043,3.204,'iron'),(1.421,.019,3.214,'steel')]:
        rod(m,(x,-2,z),(x,2,z),r,10)
        for y in (-1.46,1.51):
            rod('rust',(x,y-.046,z),(x,y+.046,z),r+.008,10)
            box('iron',(x,y,3.392),(.016,.021,.326))
    for x in [-.58,.55]:
        box('slate',(x,0,3.524),(.011,4,.014))


def corner():
    box('plaster',(0,0,1.8),(.414,.414,3.6),.007)
    box('dado',(0,0,.648),(.42,.42,1.296),.008)
    for z,r,h,m in [(.119,.456,.238,'slate'),(1.285,.432,.034,'patina'),(3.332,.481,.366,'concrete')]:
        box(m,(0,0,z),(r,r,h),.006)
    for s in (1,-1):
        box('bark',(s*.201,-.209,1.337),(.026,.038,2.157))
    for a in (0,pi/2,pi):
        with transform(rot=(0,0,a)):
            seal((.028,-.22,1.961),.497,.07)
    for i in range(3):
        sweep('thread',[(x*.223,y*.223,1.665+.015*i+x*.017*y) for x,y in ((1,-1),(1,1),(-1,1),(-1,-1))],
              .005,5,closed=True)


def doorframe():
    # Pockets for the two sliding panels are empty. Clear opening = 2.256 metres.
    box('plaster',(0,0,3.087),(4,.37,1.026))
    for a in [0,pi]:
        with transform(rot=(0,0,a)):
            for k in [-1,1]:
                x=1.574*k
                box('plaster',(x,-.177,1.327),(.902,.144,2.66))
                box('dado',(x,-.246,.642),(.876,.017,1.284))
                box('slate',(x,-.26,.074),(.87,.046,.148))
                box('patina',(x,-.256,1.287),(.909,.027,.04))
                box('cedar',(k*1.175,-.217,1.35),(.103,.242,2.7),.009)
                box('elm',(k*1.221,-.278,1.317),(.053,.096,2.639))
                seal((1.392*k,-.278,2.455),.492,k*.09)
            for z,h in [(2.512,.143),(2.904,.063)]:
                box('cedar',(0,-.221,z),(2.516,.226,h),.007)
            for i in range(7):
                x=(i-3)*.316
                box('glass',(x,-.204,2.725),(.309,.034,.281))
                box('tea',(x-.16,-.242,2.725),(.035,.079,.3))
            box('tea',(0,-.219,3.123),(1.549,.128,.377),.012)
            box('walnut',(0,-.276,3.123),(1.417,.045,.328),.004)
            for k in [-1,1]:
                nail(.73*k,-.287,3.122,.016)
            # Old shallow brass threshold.
            box('bronze',(0,-.173,.012),(2.301,.065,.018))
            box('brass',(0,-.189,.024),(2.296,.012,.006))


def door():
    for s,group in [(-1,'shutterL'),(1,'shutterR')]:
        node(group,(0,0,0))
        box('tea',(.567*s,0,.483),(1.132,.079,.966))
        box('glass',(.567*s,0,1.697),(1.109,.042,1.499))
        for a in [0,pi]:
            with transform(rot=(0,0,a)):
                k=-s if a else s
                for x in (.049,1.093):
                    box('cedar',(x*k,-.041,1.249),(.081,.059,2.498),.004)
                for z,h in [(.092,.139),(.853,.111),(1.006,.056),(2.433,.088)]:
                    box('cedar',(.574*k,-.044,z),(1.126,.069,h),.004)
                for i in range(4):
                    box('elm' if i%3 else 'tea',((.205+.249*i)*k,-.042,.473),(.238,.026,.614))
                for x in (.329,.58,.83):
                    box('cedar',(x*k,-.037,1.696),(.034,.047,1.392))
                for z in (1.364,1.72,2.07):
                    box('cedar',(.576*k,-.035,z),(1.024,.049,.032))
                box('bark',(.143*k,-.048,1.167),(.118,.056,.52),.004)
                box('bronze',(.143*k,-.079,1.157),(.064,.018,.256),.006)
                box('void',(.143*k,-.092,1.157),(.042,.012,.209),.004)
                seal((k*.353,-.079,1.86),.432,k*.113)
        use()


def ceiling_light():
    for x in (-.594,.594):
        for i in range(2):
            rod('iron',(x,.064*(-1)**i,0),(x,.067*(-1)**i,-.292),.006,6)
        box('enamel',(x,0,-.292),(.162,.238,.079),.013)
    box('enamel',(0,0,-.322),(1.538,.199,.087),.007)
    for s in [-1,1]:
        box('jade',(0,s*.117,-.363),(1.543,.102,.012),rot=(-s*.54,0,0))
        rod('fluorescent' if s<0 else 'oldTube',(-.653,s*.057,-.409),(.653,s*.057,-.409),.027,10)
        for k in [-1,1]:
            x=.664*k
            rod('steel',(x-.023,s*.057,-.408),(x+.023,s*.057,-.408),.031,9)
            box('ceramic',(.711*k,s*.057,-.39),(.054,.071,.092),.008)
    cable('rubber',[(0,0,.012),(.072,.02,-.165),(.044,.08,-.29)],.007,5)


def tube():
    box('enamel',(0,0,0),(1.229,.076,.176),.007)
    for s in (-1,1):
        x=s*.565
        box('ceramic',(x,-.074,0),(.077,.135,.139),.009)
        rod('steel',(x-.055,-.09,0),(x+.055,-.09,0),.033,9)
        nail(x,-.142,.037)
    rod('oldTube',(-.516,-.09,0),(.516,-.09,0),.03,12)
    patina_spots(0,-.039,0,1.116,.142)
    cable('rubber',[(.608,0,.01),(.684,0,-.064),(.722,.019,.128),(.786,.025,.294)],.008,5)


def cables():
    for s in (-1,1):
        box('ceramic',(1.872*s,0,-.079),(.083,.121,.147),.004)
        cyl('iron',(1.871*s,0,-.161),.023,.054,7)
    for i in range(3):
        y=i*.041-.04
        depth=[.291,.356,.71][i]
        cable('rubber' if i!=1 else 'tea',[(-1.877,y,-.142),(-1.19,y*1.35,-depth*.81),(-.047,y,-depth),
               (1.351,y*1.47,-depth*.79),(1.876,y,-.16)],.008 if i!=2 else .013,5,4)
    with transform((-.047,.041,-.70),(.063,.074,.089)):
        lathe('bakelite',[(-.097,.042),(-.043,.039),(-.023,.022),(.006,.011)],12)
        lathe('ceramic',[(-.242,.018),(-.224,.045),(-.19,.058),(-.159,.054),(-.111,.031),(-.091,.028)],12)


def sign():
    # Weathered apartment name, hand painted on old timber.
    for s in [-1,1]:
        box('iron',(s*.093,.033,0),(.059,.084,1.476))
    box('tea',(0,0,0),(.457,.097,1.526),.009)
    box('oldPaint',(0,-.048,0),(.424,.011,1.481))
    for k in [-1,1]:
        box('bark',(k*.207,-.059,0),(.019,.019,1.497))
        box('bark',(0,-.059,k*.741),(.427,.019,.019))
        for s in (-1,1):
            nail(s*.153,-.058,k*.674,.014)
    for i,c in enumerate('槐荫公寓'):
        label('chalk',c,(0,-.06,.472-.314*i),.241)
    patina_spots(0,-.065,0,.364,1.421,24,'cedar')


def window():
    """Frosted courtyard window and the bent exterior grille."""
    box('walnut',(0,.016,0),(2.398,.046,1.805))
    for k in (-1,1):
        for i in range(3):
            for j in range(3):
                x=k*(.203+i*.375)
                z=(j-1)*.54
                box('glass' if (k==1 and i==2 and j==0) else 'opal',(x,-.013,z),(.371,.036,.543))
            box('cedar',(x+.18*k,-.056,0),(.033,.061,1.682))
        for z in [-.274,.274]:
            box('cedar',(.572*k,-.058,z),(1.129,.063,.048))
        for x in [.034,1.158]:
            box('tea',(x*k,-.054,0),(.08,.116,1.805),.007)
        box('tea',(0,-.053,k*.848),(2.391,.113,.097),.006)
        box('iron',(0,-.141,k*.596),(2.336,.034,.023))
        for i in range(4):
            x=k*(.157+.283*i)
            rod('iron',(x,-.138,-.819),(x,-.138,.826),.012,6)
    box('concrete',(0,-.093,-.933),(2.608,.262,.088),.006)
    for i in (-1,1):
        box('bronze',(.031*i,-.118,-.12),(.049,.019,.153))
    box('brass',(0,-.13,-.117),(.164,.027,.031),rot=(0,-.16,0))
    # A little cracked glass.
    for a,b,c in [(-.938,.502,-.741),(-.784,.36,-.625),(-.782,.363,-.87)]:
        rod('coal',(a,-.033,b),(c,-.033,b-.162),.004,4)


def apartment():
    """An inaccessible side flat, with transom, letter slot, bell and fuse box."""
    box('walnut',(0,0,1.367),(1.284,.089,2.727))
    for s in (-1,1):
        box('cedar',(s*.677,-.043,1.385),(.105,.152,2.77),.004)
        box('elm',(s*.614,-.073,1.151),(.048,.064,2.278))
        for z,h in ((.541,.85),(1.58,1.077)):
            x=.289*s
            box('tea',(x,-.048,z),(.53,.029,h),.006)
            for k in (-1,1):
                box('elm',(x+.246*k,-.069,z),(.021,.026,h-.073))
                box('elm',(x,-.07,z+k*(h/2-.047)),(.513,.024,.022))
    for z in (.044,1.004,2.192,2.724):
        box('cedar',(0,-.053,z),(1.388,.137,.089),.005)
    for i in range(4):
        box('glass',((i-1.5)*.303,-.062,2.447),(.269,.031,.376))
    box('brass',(-.491,-.079,1.011),(.107,.034,.282),.007)
    rod('bronze',(-.49,-.084,1.065),(-.49,-.169,1.065),.032)
    ball('brass',(-.49,-.156,1.065),.057,12,6)
    box('bronze',(0,-.113,.863),(.43,.051,.112),.004)
    box('void',(0,-.143,.871),(.396,.034,.061))
    box('brass',(0,-.165,.893),(.418,.009,.027))
    box('rouge',(0,-.092,1.58),(.441,.009,.444),rot=(0,.786,0))
    label('ink','福',(0,-.101,1.58),.288)
    box('enamel',(0,-.087,2.041),(.339,.028,.144))
    box('patina',(0,-.104,2.041),(.317,.009,.122))
    label('chalk','407',(0,-.111,2.041),.091)
    box('jade',(-.98,-.04,1.825),(.343,.161,.511),.012)
    box('iron',(-.98,-.126,1.902),(.238,.033,.192))
    box('glass',(-.98,-.146,1.905),(.194,.009,.153))
    for i in range(4):
        box('slate',(-.98,-.122,1.627+i*.028),(.188,.021,.011))
    for i in (-1,1):
        rod('rubber',(-.98+i*.06,-.032,2.067),(-.98+i*.06,-.027,3.039),.012,6)
    box('ceramic',(-.857,-.049,1.319),(.093,.066,.151),.005)
    rod('bakelite',(-.857,-.078,1.318),(-.857,-.097,1.318),.025)
    seal((.491,-.123,1.919),.406,.141)


def notice():
    # Cork message board. The paper/information layer is painted by Three.
    box('tea',(0,0,0),(1.857,.059,1.124))
    box('patina',(0,-.03,0),(1.788,.028,1.046))
    for s in [-1,1]:
        box('elm',(s*.908,-.044,0),(.057,.072,1.133),.006)
        box('cedar',(0,-.048,.537*s),(1.884,.081,.062),.006)
        for k in [-1,1]:
            nail(.893*s,-.086,.538*k,.012)
    for i in range(5):
        x=(i-2)*.322
        z=random.uniform(-.087,.138)
        with transform((x,-.047,z), (0,random.uniform(-.124,.084),0)):
            box('paper' if i%2 else 'rice',(0,0,0),(.296,.002,.438))
            box('ink' if i%2 else 'cinnabar',(0,-.003,.149),(.183,.002,.019))
            for j in range(9):
                w=random.uniform(.15,.24)
                box('oldPaint',(w*.5-.121,-.003,.094-.026*j),(w,.002,.005))
            nail(0,-.003,.201,.01)


SPECS={
    'wall':(wall,((2.99,-7.55,3.47),(0,0,1.80))),
    'floor':(floor,((3.12,-6.77,6.25),(0,0,0),54)),
    'ceiling':(ceiling,((3.23,-6.94,-1.653),(0,0,3.413),49)),
    'corner':(corner,((2.739,-5.102,2.568),(0,0,1.81),48)),
    'doorframe':(doorframe,((2.66,-7.953,3.057),(0,0,1.79))),
    'door':(door,((2.085,-4.42,2.42),(0,0,1.25)),lambda obs:setattr(obs['shutterR'].location,'x',.225)),
    'tube':(tube,((.762,-2.432,.461),(.072,0,.024))),
    'lamp':(ceiling_light,((1.3,-2.08,-1.412),(0,0,-.25),49)),
    'cables':(cables,((1.71,-5.91,-1.40),(0,0,-.405))),
    'sign':(sign,((1.113,-2.56,.41),(0,0,0))),
    'window':(window,((2.144,-4.128,.813),(0,0,-.015))),
    'apartment':(apartment,((1.656,-5.076,1.946),(-.155,0,1.51))),
    'notice':(notice,((1.13,-3.241,.624),(0,0,0))),
}
if __name__=='__main__': run(SPECS)
