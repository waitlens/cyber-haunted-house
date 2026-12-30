"""Assemble the individual Cycles previews without re-rendering. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from math import ceil
root = Path(__file__).resolve().parents[1]
here = root / 'blender/previews'
models = [
    ('ghost','鬼面夜巡'),('visitor','游客'),('claw','鬼爪'),('grip','握持手'),('phone','手机手电'),('doll','寄身假人'),
    ('locker','封存柜'),('vent','通风口'),('tv','故障电视'),('projector','全息投影器'),('strobe','频闪警灯'),('scanner','幻视扫描仪'),
    ('altar','回魂祭台'),('cart','转运床'),('sign','霓虹灯牌'),('tube','红光灯管'),('lamp','吊灯'),('cables','线缆'),
    ('puppet','吊线人偶'),('monitor','窥视屏'),('lantern','魂灯'),('prayers','封印符阵'),('exhaust','排风扇'),('passage','离场通道'),
    ('wall','管线墙板'),('floor','金属地板'),('ceiling','天花板'),('corner','转角柱'),('doorframe','门廊'),('door','双扇闸门')
]
assert set(n for n,t in models) == set(p.stem for p in (root/'public/models').glob('*.glb'))
def font(size):
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',size,2)
side=340
gap=14
width=6*(side+gap)+gap
height=110+ceil(len(models)/6)*(side+gap+51)
bg=Image.new('RGB',(width,height),'#070911')
draw=ImageDraw.Draw(bg)
draw.rectangle((18,30,29,77),fill='#fd3354')
draw.text((47,15),'赛博鬼屋模拟器',font=font(46),fill='#ecf2f7')
draw.text((width-22,56),f'模型总览     /     {len(models)} 件',font=font(27),fill='#f73a53',anchor='rm')
for i,(name,title) in enumerate(models):
    x=gap+i%6*(side+gap)
    y=110+i//6*(side+gap+51)
    bg.paste(Image.open(here/(name+'.png')).convert('RGB').resize((side,side),Image.Resampling.LANCZOS),(x,y))
    draw.rectangle((x,y+side,x+side-1,y+side+49),fill='#111722')
    draw.text((x+14,y+side+23),f'{i+1:02d}',font=font(17),fill='#4fdcdc',anchor='lm')
    draw.text((x+55,y+side+22),title,font=font(23),fill='#f1f1f5',anchor='lm')
bg.save(here/'contact_sheet.png')
