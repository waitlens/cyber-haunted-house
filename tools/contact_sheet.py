"""Assemble the individual Cycles previews without re-rendering. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from math import ceil
root = Path(__file__).resolve().parents[1]
here = root / 'blender/previews'
models = [
    ('ghost','长发女鬼'),('paper','纸扎人 · 引魂'),('crawler','爬行鬼'),('visitor','陈远'),('friend','阿宁'),('companion','小路'),
    ('claw','缠线的手'),('paper_hand','扎纸手'),('crawler_hand','井底的手'),('grip','握持手'),('phone','录像手机'),('puppet','吊线娃娃'),
    ('locker','旧木柜'),('vent','通风口'),('doll','纸扎人'),('projector','镜中影'),('tv','雪花电视'),('strobe','闪烁灯管'),
    ('scanner','监控机'),('altar','供桌香炉'),('cart','转运床'),('well','封井'),('umbrella','油纸伞'),('desk','旧课桌'),
    ('sign','公寓木牌'),('tube','壁灯管'),('lamp','日光吊灯'),('cables','旧电线'),('monitor','监视屏'),('exhaust','排风扇'),
    ('lantern','白灯笼'),('prayers','红绳黄符'),('window','铁栅窗'),('apartment','住户门'),('notice','告示板'),('passage','楼梯间'),
    ('wall','霉斑墙裙'),('floor','水磨石砖'),('ceiling','天花板'),('corner','转角柱'),('doorframe','过厅门框'),('door','木框推拉门')
]
assert set(n for n,t in models) == set(p.stem for p in (root/'public/models').glob('*.glb'))
def font(size):
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',size,2)
side=340
gap=14
width=6*(side+gap)+gap
height=110+ceil(len(models)/6)*(side+gap+51)
bg=Image.new('RGB',(width,height),'#25241d')
draw=ImageDraw.Draw(bg)
draw.rectangle((18,30,29,77),fill='#983d30')
draw.text((47,15),'赛博鬼屋　  槐荫公寓 · 七号楼',font=font(46),fill='#ece4cc')
draw.text((width-22,56),f'实景与人物    /     {len(models)} 件',font=font(27),fill='#d8caa6',anchor='rm')
for i,(name,title) in enumerate(models):
    x=gap+i%6*(side+gap)
    y=110+i//6*(side+gap+51)
    bg.paste(Image.open(here/(name+'.png')).convert('RGB').resize((side,side),Image.Resampling.LANCZOS),(x,y))
    draw.rectangle((x,y+side,x+side-1,y+side+49),fill='#e1d7be')
    draw.text((x+14,y+side+23),f'{i+1:02d}',font=font(17),fill='#842f24',anchor='lm')
    draw.text((x+55,y+side+22),title,font=font(23),fill='#302c21',anchor='lm')
bg.save(here/'contact_sheet.png')
