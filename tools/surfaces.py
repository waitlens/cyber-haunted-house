"""Original material swatches shared by Cycles and Three. Run before building the models.

The GLBs only carry atlas UVs and the base paint colours. One WebP supplies the
ageing on all surfaces, including the two different four-metre plaster sections.
"""
from math import cos, sin, pi
from pathlib import Path
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path(__file__).resolve().parents[1] / 'public/art'
rng = np.random.default_rng(106)
random.seed(106)
uniform = random.uniform


def grid(n):
    global size, x, y
    size = n
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n


def noise(w, h=None):
    """Smooth zero-mean noise with different horizontal and vertical periods."""
    a = rng.standard_normal((h or w, w), dtype=np.float32)
    if w == size and (not h or h == size):
        return a
    return np.asarray(Image.fromarray(a).resize((size, size), Image.Resampling.BICUBIC))


def fbm(weights):
    return sum(gain * noise(2 ** (i + 2)) for i, gain in enumerate(weights))


def curve(a, b, t):
    v = np.clip((t - a) / (b - a), 0, 1)
    return v * v * (3 - 2 * v)


def rgb(t, tint=(1., 1., 1.)):
    return t[:, :, None] * np.array(tint, dtype=np.float32)


def finish(t):
    return Image.fromarray(np.uint8(np.clip(t, 3, 255)))


def scratches(count, length, angle=None, jagged=False):
    sheet = Image.new('L', (size, size))
    pen = ImageDraw.Draw(sheet)
    for _ in range(count):
        a, b = uniform(0, size), uniform(0, size)
        rot = (uniform(0, pi) if angle is None else angle) + uniform(-.07, .07)
        d = 3 + length * random.random() ** 2
        strength = random.randint(40, 222)
        if jagged:
            def branch(x, y, r, dist, alpha, split):
                for _ in range(int(dist / 4)):
                    r += uniform(-.37, .37)
                    s = r + uniform(-.63, .63)
                    u, v = x + 4 * cos(s), y + 4 * sin(s)
                    pen.line((x, y, u, v), int(alpha), width=1+(alpha > 167))
                    if split and random.random() < .055:
                        branch(x, y, r+uniform(-1.5, 1.5), uniform(12, 65), alpha*.71, False)
                    x, y = u, v
                    alpha *= .985
            branch(a, b, rot, d, strength, True)
        else:
            pen.line((a, b, a+cos(rot)*d, b+sin(rot)*d), strength)
    return np.asarray(sheet, dtype=np.float32) / 255


def plaster():
    grid(1024)
    fine = noise(size)
    fault = fbm([.32, .42, .38, .36, .29, .24, .19, .14, .13])
    clumps = fbm([.51, .47, .57, .42, .33, .34, .24, .2, .16])
    grit = fbm([.08, .1, .12, .32, .28, .42, .45, .45, .54])
    runoff = .31 * noise(38, 3) + .28 * noise(143, 6) + .18 * noise(500, 19)
    # Saturated rising damp and leaks from the ceiling, with sharp tide lines.
    tide = np.maximum((y-.72)*4.6, (.31-y)*3.16) + fault * .18 + runoff * .24
    seep = curve(.27, .71, tide) * .77 + .26 * curve(.72, .766, tide)
    crust = curve(.32, .36, tide)-curve(.37, .41, tide)
    # Islands of missing limewash, with light edges and a colder, dark plaster beneath.
    chip = clumps + .48 * fault + .72 * seep
    peeled = curve(2.07, 2.26, chip)
    rim = curve(1.96, 2.07, chip) - peeled
    paint = 222 + grit*13 + fine*5 + clumps*6 + fault*10 - 23*runoff - 21*seep
    paint = paint*(1-.51*peeled) + 39*rim - 31*crust
    # Smaller capillary tracks that break before reaching the skirting board.
    drips = Image.new('L', (size, size))
    draw = ImageDraw.Draw(drips)
    for _ in range(45):
        u, v = uniform(0, size), random.choice([0, 0, 0, uniform(0, size)])
        for j in range(random.randint(2, 13)):
            a = u + uniform(-27, 27)
            b = v + uniform(-15, 15)
            width = random.randint(1, 6)
            ext = random.random() ** 2 * 380
            draw.polygon([(a-width, b), (a+width, b), (a+1, b+ext), (a-1, b+ext*.88)], random.randint(32, 194))
    drip = np.asarray(drips.filter(ImageFilter.GaussianBlur(1)), dtype=np.float32)/255
    mildew = curve(1.6, 2.6, .85*grit + clumps*.23 + seep*1.57 + runoff*.47)
    wet = np.clip(.69*seep + .36*drip + .09*(1+runoff), 0, 1)
    fracture = scratches(36, 235, jagged=True)
    base = rgb(paint) * (1 - rgb(wet, (.31, .36, .49)))
    base *= 1 - rgb(mildew, (.81, .78, .86))
    base *= 1 - rgb(fracture, (.83, .88, .91))
    return finish(base)


def timber():
    grid(512)
    warp = .004*noise(5, 1)+.003*noise(13, 4)+.0009*noise(26, 9)
    grain = x + warp
    for _ in range(4):
        dx, dy = x-uniform(.02, .98), (y-uniform(.03, .94))*.86
        grain += .035 * np.exp(-((dx/.093)**2 + (dy/.081)**2)) * np.sin(np.arctan2(dy, dx)+dx*45)
    ring = np.sin(grain * 244 + 5*noise(10, 2))
    pore = np.cos(grain*721 + 2*noise(56, 6))
    split = curve(1, 2.4, noise(179, 12)+.41*noise(440, 33)+.2*noise(size))
    shade = 192 + 17*ring + 8*pore + 22*noise(155, 5) + 19*noise(23, 3)
    shade += noise(400, 30)*18 + fbm([8, 6, 4, 6, 4, 5, 7, 8])
    shade *= 1-.38*split-.44*scratches(1500, 66, pi/2)-.46*scratches(53, 131, pi/2, True)
    scuff = curve(1.36, 1.84, noise(8) + .45*noise(29)+.35*noise(101)+.38*noise(size))
    return finish(rgb(shade) * (1+rgb(scuff, (.18, .29, .38))))


def oxide():
    grid(512)
    rust = fbm([.5, .49, .43, .35, .36, .27, .26, .25]) + .23*noise(188, 13)
    wear = curve(1.17, 1.39, rust) + .2*curve(1.5, 1.77, rust)
    scratches_ = scratches(1263, 24)
    shade = 214 + noise(size)*12 + 11*noise(81) + 16*rust - 102*scratches_
    return finish(rgb(shade) * (1-rgb(wear, (.44, .63, .71))))


def terrazzo():
    grid(512)
    specks = Image.new('RGB', (size, size), (191, 189, 178))
    d = ImageDraw.Draw(specks)
    for _ in range(13000):
        u, v = uniform(0, size), uniform(0, size)
        n = random.randint(3, 6)
        s = uniform(1.1, 3.8) * random.random() ** .5
        p = [(u+cos(i*2*pi/n)*s, v+sin(i*2*pi/n)*s*uniform(.6, 1.2)) for i in range(n)]
        col = random.choice([(143, 144, 137), (73, 73, 70), (237, 235, 213), (173, 146, 127), (233, 233, 225)])
        d.polygon(p, col)
    shade = fbm([7, 9, 11, 8, 8, 7, 11, 9]) - 78*scratches(1071, 50)
    shade -= 156*scratches(13, 241, jagged=True)
    return finish(np.asarray(specks)+rgb(shade))


def glass():
    grid(512)
    shade = 185 + fbm([16, 15, 15, 6, 4, 5, 5, 5]) + noise(211, 15)*13
    shade += np.sin(x*600)*16 + np.sin(y*450)*4
    condensation = noise(104, 3)*.34+noise(393, 23)*.26+noise(size)*.13
    return finish(rgb(shade-54*curve(.37, .88, condensation)-120*scratches(4, 300, jagged=True)))


def cloth():
    grid(512)
    stain = fbm([.5, .35, .34, .3, .36, .21, .15, .15])
    thread = noise(321, 11)*6 + noise(9, 455)*8 + noise(size)*7
    return finish(rgb(224+9*stain+thread)*(1-rgb(curve(1, 2.27, stain), (.31, .39, .44))))


def hem():
    grid(512)
    mottled = fbm([.36,.34,.36,.28,.27,.26,.19,.14]) + .33*noise(115,6)
    dye = y + mottled*.082
    tide = curve(.53,.96, dye) + .24*curve(.89,.93,dye)
    shade = noise(size)*7 + noise(321, 14)*6 + mottled*13
    return finish(rgb(228 + shade)*(1-rgb(tide,(.44,.51,.57))))


def paper():
    grid(512)
    tooth = noise(size)*11 + noise(220, 470)*4 + noise(209, 135)*6
    flecks = (noise(size) > 2.89) + scratches(1146, 9)*.5 + scratches(550, 15, .04)*.38
    mottled = fbm([.47, .26, .21, .23, .19, .19, .16])
    stock = 225 + tooth + 9*mottled - 113*flecks
    p = finish(rgb(stock)*(1-rgb(curve(.87, 1.42, mottled), (.23, .28, .34))))
    p.save(ART/'paper.webp', quality=93)
    return p


def bake():
    ART.mkdir(exist_ok=True, parents=True)
    atlas = Image.new('RGB', (2048, 2048))
    for i in range(2):
        atlas.paste(plaster(), (1024*i, 0))
    for i, make in enumerate([timber, timber, oxide, glass, terrazzo, cloth, paper, hem]):
        atlas.paste(make(), (512*(i%4), 1024+512*(i//4)))
    atlas.save(ART/'surfaces.webp', quality=93, method=6)


if __name__ == '__main__':
    bake()
