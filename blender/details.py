"""Small recurring handmade details of the boarding house."""
from forge import *


def seal(pos, h=.36, angle=0., tilt=0., paper='saffron', back=False):
    """A pasted or dangling strip of paper. Red strokes are mesh, not a font."""
    with transform(pos, (tilt,angle,0), (h,h,h)):
        panel(paper,[(-.155,0),(.155,0),(.152,-.992),(.031,-.974),
                     (-.044,-1.01),(-.158,-.988)],0,.009)
        for rot in ([0,pi] if back else [0]):
            with transform(rot=(0,0,rot)):
                for x in [-.132,.132]:
                    box('cinnabar',(x,-.006,-.5),(.008,.003,.91))
                for z in [-.048,-.947]:
                    box('cinnabar',(0,-.006,z),(.268,.003,.009))
                # Three hooks, central column and a looped tail, drawn as ink wedges.
                strokes = [
                    [(-.11,-.166),(-.056,-.083),(-.076,-.174)],
                    [(-.06,-.185),(.009,-.087),(.079,-.171),(.014,-.135)],
                    [(.058,-.086),(.117,-.147),(.108,-.187)],
                    [(-.097,-.235),(.082,-.204),(.116,-.23),(-.1,-.264)],
                    [(-.02,-.188),(.025,-.157),(.005,-.417)],
                    [(-.081,-.286),(.058,-.256),(.075,-.305),(-.064,-.313)],
                    [(-.095,-.386),(-.023,-.316),(-.034,-.382)],
                    [(.016,-.329),(.079,-.358),(.101,-.423)],
                    [(-.102,-.451),(.107,-.394),(.079,-.447),(-.071,-.488)],
                    [(-.028,-.421),(.019,-.59),(-.02,-.856),(.063,-.728),(.021,-.694),(.055,-.54)],
                    [(-.087,-.575),(.109,-.498),(.104,-.532),(-.046,-.621)],
                    [(-.051,-.631),(-.092,-.513),(-.066,-.724),(.1,-.582)],
                    [(-.105,-.923),(-.093,-.865),(.096,-.849),(.087,-.907)]
                ]
                for pts in strokes:
                    if sum(a*d-b*c for (a,b),(c,d) in zip(pts,pts[1:]+pts[:1])) < 0:
                        pts.reverse()
                    mesh('cinnabar',[(x,-.008,z) for x,z in pts],[tuple(range(len(pts)))])


def tassel(pos,scale=1):
    with transform(pos,scale=(scale,)*3):
        rod('thread',(0,0,.01),(0,0,-.046),.005,6)
        ball('bronze',(0,0,-.035),.013,8,4)
        for i in range(7):
            a=pi2*i/7
            sweep('rouge' if i%3 else 'wine',[(.006*cos(a),.006*sin(a),-.046),
                   (.009*cos(a),.009*sin(a),-.062),(.015*cos(a),.015*sin(a),-.161+random.random()*.02)],
                   [.005,.006,.003],4)


def nail(x,y,z,r=.009):
    rod('bronze',(x,y,z),(x,y-.006,z),r,7)
    box('coal',(x,y-.006,z),(r*1.3,.002,r*.19),rot=(0,.38,0))


def pull(x,y,z,r=.043):
    """Brass drawer escutcheon with a hanging loop."""
    rod('bronze',(x,y,z),(x,y-.014,z),r*1.19,16)
    rod('brass',(x,y-.014,z),(x,y-.043,z),r*.36,9)
    torus('brass',(x,y-.033,z-r),r,.007,(pi/2,0,0),18,5)


def counter(pos, width, height, depth, m='cedar'):
    with transform(pos):
        for s in (-1,1):
            for k in (-1,1):
                x,y=s*(width/2-.074),k*(depth/2-.061)
                box(m,(x,y,height*.49),(.074,.074,height*.98),.007)
                box('walnut',(x,y,.042),(.078,.078,.084),.003)
            box('tea',(x,0,height-.118),(.053,depth-.111,.142),.006)
            box('walnut',(x,0,.193),(.043,depth-.116,.047),.003)
            box(m,(0,s*(depth/2-.061),height-.105),(width-.174,.041,.119),.004)
        box(m,(0,0,height-.029),(width,depth,.058),.008)
        box('tea',(0,0,height-.014),(width+.009,depth+.007,.015))


def candle(pos,h=.28):
    with transform(pos):
        cyl('brass',(0,0,.042),.071,.022)
        lathe('bronze',[(0,.044),(.016,.061),(.049,.022),(.126,.015),(.149,.071),(.167,.082)])
        lathe('wax',[(.15,.028),(.163,.032),(.15+h,.029),(.156+h,.018)])
        for j in range(6):
            a=pi2*j/6
            rod('rouge',(.029*cos(a),.029*sin(a),.15+h),(.031*cos(a),.031*sin(a),.15+h*random.uniform(.42,.98)),[.006,.002],5)
        cyl('coal',(0,0,.162+h),.003,.03,6)
        lathe('wick',[(.169+h,.005),(.181+h,.015),(.207+h,.011,.011,.002),(.246+h,.001,.001,.012)],9)


def patina_spots(x,y,z,w,h,n=13,m='rust'):
    for i in range(n):
        px=x+random.uniform(-.5,.5)*w
        pz=z+random.uniform(-.5,.5)*h
        s=random.uniform(.004,.028)
        mesh(m,[(px,y,pz),(px+s*.51,y,pz-s*random.uniform(.3,2)),
                (px+s*.88,y,pz-s*.4),(px+s,y,pz+s*.42),(px+s*.34,y,pz+s*.45)],[(0,1,2,3,4)])
