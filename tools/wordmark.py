"""Construct the sliced title graphic from locally installed Noto Sans CJK."""
import random
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
font=TTFont('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',fontNumber=2)
glyphs=font.getGlyphSet()
def glyph(c,x,y,w,h):
    g=glyphs[font.getBestCmap()[ord(c)]]
    b=BoundsPen(glyphs);g.draw(b)
    l,t,r,z=b.bounds; sx=w/(r-l);sy=h/(z-t)
    pen=SVGPathPen(glyphs,ntos=lambda value:str(round(value,1)))
    g.draw(TransformPen(pen,(sx,0,0,-sy,x-l*sx,y+z*sy)))
    return pen.getCommands()
d=' '.join(glyph(c,58+248*i,28+(3 if i==2 else 0),235,253 if i!=3 else 246) for i,c in enumerate('赛博鬼屋'))
seal=' '.join(glyph(c,1084,51+75*i,63,63) for i,c in enumerate('模拟器'))
random.seed(43942)
flecks=''
for i in range(930):
    x=random.randrange(35,1140); y=random.randrange(24,282)
    w=int(random.expovariate(.31))+1
    h=int(random.expovariate(.79))+1
    flecks+=f'M{x} {y}h{w}l-{max(1,h//3)} {h}h-{w}z'
for i in range(86):
    x=random.randrange(61,968); y=random.randrange(27,280)
    w=random.randrange(17,95)
    flecks+=f'M{x} {y}l{w} -3h-{w}z'
s=f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="320" viewBox="0 0 1200 320">
<defs>
 <g id="mark" transform="translate(39 0) skewX(-9)" stroke-linejoin="bevel">
 <path fill="currentColor" stroke="currentColor" stroke-width="7" d="{d}"/>
 <path fill="#ff304a" d="M1072 29h83l6 8v240h-92V36z"/>
 <path fill="#10080e" stroke="#10080e" stroke-width="2" d="{seal}"/>
 </g>
 <mask id="cut"><rect width="1200" height="320" fill="white"/><path d="{flecks}"/></mask>
</defs>
<g mask="url(#cut)">'''
slabs=[(0,63,0),(63,69,-19),(69,115,0),(115,119,27),(119,124,12),(124,194,0),(194,201,-23),(201,206,11),(206,247,0),(247,249,-28),(249,320,0)]
for i,(y,y2,dx) in enumerate(slabs):
    s+=f'''<svg x="0" y="{y}" width="1200" height="{y2-y}" viewBox="0 {y} 1200 {y2-y}">
      <use href="#mark" color="#f41238" opacity=".96" x="{dx+7}" y="4"/>
      <use href="#mark" color="#29e3f0" opacity=".82" x="{dx-4}" y="-2"/>
      <use href="#mark" color="#f3f5ed" x="{dx}"/>
    </svg>'''
s+='''</g>
<path d="M5 199h139v4H5zM210 218h172v3H210zM978 118h193v4H978zM353 68h190v2H353z" fill="#ff1f43"/>
<path d="M28 71h106v3H28zM670 206h266v3H670zM857 248h157v3H857z" fill="#33f9f9"/></svg>'''
(Path(__file__).resolve().parents[1]/'tools/wordmark.svg').write_text(s,encoding='utf-8')
