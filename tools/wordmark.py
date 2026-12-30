"""Hand-drawn pressure paths for the four brush letters and an intaglio stamp.
Run node tools/raster-title.mjs after generating the SVG for the in-game version.
"""
from math import hypot, sin, cos, pi
from pathlib import Path
from random import Random

from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

rng=Random(478)
rnd=rng.uniform
body=[]
dry=[]

def poly(path,points):
    path.append('M'+' '.join(f'{x:.1f},{y:.1f}' for x,y in points)+'z')


def drag(*points):
    """Each control point has an ink width. A strip of bristles follows the tangent."""
    path=[]
    for j,(b,c) in enumerate(zip(points,points[1:])):
        a=points[max(j-1,0)]
        d=points[min(len(points)-1,j+2)]
        n=max(3,round(hypot(b[0]-c[0],b[1]-c[1])*.209))
        for i in range(n):
            t=i/n
            path.append([v+.5*t*(w-u+t*(2*u-5*v+4*w-z+t*(3*(v-w)+z-u)))
                         for u,v,w,z in zip(a,b,c,d)])
    path.append(points[-1])
    strip=[]
    for i,(x,y,w) in enumerate(path):
        x0,y0=path[max(0,i-1)][:2]
        x1,y1=path[min(len(path)-1,i+1)][:2]
        dx,dy=x1-x0,y1-y0
        length=max(.01,hypot(dx,dy))
        f=.5*max(.4,w)/length
        strip.append((x,y,-dy*f,dx*f))
    def edge(a,b,offset,scatter):
        return [(x+u*offset+rnd(-scatter,scatter),y+v*offset+rnd(-scatter,scatter))
                for x,y,u,v in strip[a:b]]
    poly(body,edge(0,None,1,.988)+edge(0,None,-1,.988)[::-1])
    n=len(path)
    for s in [-1,1]:
        for i in range(3):
            a=rng.randrange(max(1,n//2))
            b=rng.randrange(a+1,n+1)
            k=rnd(.892,1.216)
            poly(body,edge(a,b,k*s,.62)+edge(a,b,(k-.115)*s,.4)[::-1])
        for i in range(3):
            a=rng.randrange(n-2)
            b=min(n,a+rng.randrange(2,12))
            k=rnd(.25,1.136)
            poly(dry,edge(a,b,k*s,.35)+edge(a,b,(k-.103)*s,.246)[::-1])


def cross(x,y,w,p=1,dy=-6):
    drag((x,y-3,1),(x+14,y+2,15*p),
         (x+w*.702,y+dy*.69,9*p),(x+w-13,y+dy-2,19*p),(x+w,y+dy+1,.7))


def down(x,y,h,w=20,slant=-5):
    drag((x-7,y-4,.6),(x,y+9,w),(x+slant*.5,y+h*.71,w*.754),
         (x+slant,y+h-11,w*.86),(x+slant-3,y+h+4,.687))


def sai():
    drag((99,3,1),(118,16,29),(122,33,3))
    drag((39,25,1),(36,46,23),(18,69,1))
    drag((31,43,1),(88,38,14),(169,32,11),(208,30,25),(193,54,2))
    cross(49,68,142,.751)
    cross(63,94,111,.694)
    down(91,46,74,16,1)
    down(154,44,72,17,-8)
    cross(15,121,205,1.136,-13)
    drag((81,109,1),(83,125,24),(60,151,16),(2,186,.4))
    drag((141,111,3),(173,138,13),(207,155,24),(243,158,.4))
    down(68,151,73,21,-3)
    drag((64,160,.567),(94,154,12),(149,149,13),(170,151,19))
    down(168,148,69,20,-9)
    drag((109,164,1),(122,178,21),(110,207,21),(83,232,13),(19,259,.3))
    drag((126,211,.6),(169,223,15),(204,242,26),(210,250,1))


def bo():
    cross(2,92,88,1.038,-15)
    drag((36,10,.34),(54,29,25),(51,93,17),(42,206,21),(33,260,1))
    cross(72,49,162,.953,-15)
    down(153,8,135,19,-5)
    drag((175,4,1),(197,11,18),(208,25,2))
    down(95,68,95,19,-7)
    cross(94,77,113,.826,-13)
    down(206,62,87,22,-9)
    cross(101,104,94,.62,-10)
    cross(99,133,91,.72,-12)
    cross(64,178,184,1.18,-21)
    drag((171,143,.618),(183,153,23),(180,212,20),(172,241,24),(144,216,1))
    drag((98,188,1),(117,202,21),(122,218,4))


def gui():
    drag((94,-5,.2),(107,8,29),(79,46,2))
    down(52,41,112,22,-2)
    drag((47,53,1),(124,42,13),(181,33,19),(195,37,26),(175,119,18),(168,139,.6))
    cross(55,95,127,.833,-18)
    cross(49,137,128,.888,-15)
    drag((95,51,1),(113,65,26),(101,142,21),(81,195,22),(45,236,13),(-9,265,1))
    drag((128,120,2),(129,143,23),(121,197,16),(127,226,23),
         (163,235,19),(218,224,24),(231,213,22),(225,176,1))
    drag((165,138,1),(174,149,19),(147,190,13),(195,175,2))
    drag((182,158,1),(200,171,17),(207,188,2))


def wu():
    drag((37,26,1),(55,44,21),(51,96,17),(42,154,21),(25,201,12),(-6,237,1))
    cross(51,36,157,1.183,-16)
    drag((183,19,.4),(201,28,24),(186,78,24),(181,86,1))
    cross(48,84,145,.934,-17)
    cross(62,115,163,.897,-19)
    drag((110,107,2),(118,120,21),(81,157,16),(130,150,12),(188,136,3))
    drag((162,118,1),(194,136,19),(205,153,7))
    down(143,146,90,24,-9)
    cross(68,192,143,.986,-19)
    drag((31,245,.41),(58,246,22),(132,232,16),(217,224,21),(250,228,.36))


def seal():
    font=TTFont('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',fontNumber=2)
    glyphs=font.getGlyphSet()
    outlines=[]
    for j,c in enumerate('模拟器'):
        g=glyphs[font.getBestCmap()[ord(c)]]
        b=BoundsPen(glyphs)
        g.draw(b)
        l,t,r,z=b.bounds
        sx=53/(r-l)
        sy=54/(z-t)
        pen=SVGPathPen(glyphs,ntos=lambda value:str(round(value,1)))
        g.draw(TransformPen(pen,(sx,0,0,-sy,1082-l*sx,72+64*j+z*sy)))
        outlines.append(pen.getCommands())
    return '<path fill="#f1d5ad" stroke="#f1d5ad" stroke-width="1.4" d="' + ''.join(outlines) + '"/>'


rows=[]
masks=[]
for letter,x,y,a,size in [(sai,31,25,-2,1),(bo,297,29,1,.985),(gui,542,19,-4,1.053),(wu,803,37,1,1)]:
    body.clear()
    dry.clear()
    letter()
    transform=f'translate({x} {y}) rotate({a} 120 130) scale({size}) skewX(-3)'
    rows.append(f'<path transform="{transform}" d="{"".join(body)}"/>')
    masks.append(f'<path transform="{transform}" d="{"".join(dry)}"/>')
flecks=[]
for i in range(1747):
    x=rnd(12,1152)
    y=rnd(24,292)
    r=min(2.78,rng.expovariate(.989))+.333
    poly(flecks,[(x,y),(x+.94*r,y-.5*r),(x+r*rnd(1,2.34),y),(x-.08*r,y+.761*r)])
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="320" viewBox="0 0 1200 320">
<defs><mask id="grain">
<rect width="1200" height="320" fill="white"/>
{''.join(masks)}
<path d="{''.join(flecks)}"/>
</mask></defs>
<g mask="url(#grain)" fill="#ede6d1" fill-rule="nonzero">
{''.join(rows)}
<g transform="rotate(2 1110 164)">
<path d="M1069 63l8-7 64 1 7 7 1 189-6 12-67 1-8-6 2-94-2-21z" fill="#993126"/>
<path d="M1075 65l64-1 3 6-1 186-65 2z" fill="none" stroke="#e3ae80" stroke-width="2.5"/>
{seal()}
</g></g></svg>'''
(Path(__file__).resolve().parents[1]/'tools/wordmark.svg').write_text(svg,encoding='utf-8')

# Reuse the cut of 鬼 for the small red chop on the browser tab.
body.clear()
gui()
icon=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
<path fill="#882820" d="M15 18l284-9 9 290-287 9z"/>
<path fill="none" stroke="#edd7aa" stroke-width="7" d="M31 30l254-7 10 261-263 11z"/>
<path fill="#f4e8c4" transform="translate(59 48) scale(.86)" stroke="#f4e8c4" stroke-width="6" d="{''.join(body[::7])}"/></svg>'''
(Path(__file__).resolve().parents[1]/'public/mark.svg').write_text(icon,encoding='utf-8')
