# Ilustracja kafla „Porównaj AI” (menu Pracowni): ciepła pracownia, tablet ze zdjęciem podzielonym suwakiem A/B,
# obok odbitki. Rysowane w 2× (1272×462), potem zmniejszone do 636×231 jak pozostałe kafle.
import math, random
import cairocffi as cairo
from PIL import Image, ImageFilter, ImageDraw, ImageFont, ImageChops
W, H = 1272, 462
random.seed(11)

def rr(c, x, y, w, h, r):
    c.new_sub_path(); c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi); c.close_path()

def lg(x0, y0, x1, y1, stops):
    g = cairo.LinearGradient(x0, y0, x1, y1)
    for o, col in stops: g.add_color_stop_rgba(o, *col)
    return g

def hexc(h, a=1.0):
    h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)

def surface():
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); return s, cairo.Context(s)

def to_pil(s):
    buf = bytes(s.get_data()); im = Image.frombuffer('RGBA', (W, H), buf, 'raw', 'BGRA', 0, 1); return im.copy()

# ---------- warstwa tła ----------
s, c = surface()
c.set_source(lg(0, 0, 0, H, [(0, hexc('#5B3B2A')), (0.55, hexc('#8A5A3C')), (1, hexc('#6E4630'))])); c.paint()
# okno z prawej: ciepłe światło
g = cairo.RadialGradient(1080, 80, 20, 1080, 80, 620)
g.add_color_stop_rgba(0, *hexc('#FFE2A8', 0.95)); g.add_color_stop_rgba(0.35, *hexc('#F2B46E', 0.55)); g.add_color_stop_rgba(1, *hexc('#F2B46E', 0))
c.set_source(g); c.paint()
# rama okna
c.set_source_rgba(*hexc('#FFF4DA', 0.55)); rr(c, 930, -30, 330, 300, 14); c.fill()
c.set_source_rgba(*hexc('#E9C58E', 0.9)); c.set_line_width(14)
for x in (930, 1095, 1260): c.move_to(x, -30); c.line_to(x, 270); c.stroke()
c.move_to(930, 120); c.line_to(1272, 120); c.stroke()
# półka z lewej, zdjęcia w ramkach
c.set_source(lg(0, 120, 0, 150, [(0, hexc('#A26D47')), (1, hexc('#6B442D'))])); c.rectangle(0, 132, 330, 18); c.fill()
for i, (x, w, h, col) in enumerate([(30, 70, 90, '#E8C9A0'), (115, 60, 78, '#C9D8E0'), (190, 80, 64, '#E3B8A8'), (285, 40, 52, '#D6E0C4')]):
    c.set_source_rgba(*hexc('#3A2618', 0.5)); rr(c, x + 6, 132 - h + 6, w, h, 4); c.fill()
    c.set_source_rgba(*hexc('#F7F0E4')); rr(c, x, 132 - h, w, h, 4); c.fill()
    c.set_source_rgba(*hexc(col)); c.rectangle(x + 7, 132 - h + 7, w - 14, h - 14); c.fill()
bg = to_pil(s)

# bokeh
bok = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(bok)
for _ in range(26):
    x, y, r = random.randint(380, 1260), random.randint(0, 250), random.randint(8, 26)
    d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 226, 170, random.randint(40, 95)))
bok = bok.filter(ImageFilter.GaussianBlur(6))
bg = Image.alpha_composite(bg, bok)
bg = bg.filter(ImageFilter.GaussianBlur(3))   # głębia ostrości: ściana i półka lekko rozmyte

# ---------- blat ----------
s, c = surface()
c.set_source(lg(0, 290, 0, H, [(0, hexc('#C08A5A')), (0.5, hexc('#A9744A')), (1, hexc('#8A5A36'))]))
c.move_to(0, 300); c.line_to(W, 285); c.line_to(W, H); c.line_to(0, H); c.close_path(); c.fill()
c.set_source_rgba(*hexc('#FFE9C4', 0.35)); c.set_line_width(3); c.move_to(0, 300); c.line_to(W, 285); c.stroke()
for i in range(16):   # słoje drewna
    y = 310 + i * 10 + random.randint(-3, 3)
    c.set_source_rgba(*hexc('#6E4428', 0.10 + random.random() * 0.08)); c.set_line_width(1.6)
    c.move_to(0, y)
    for x in range(0, W + 60, 60): c.line_to(x, y + 3 * math.sin(x / 140 + i))
    c.stroke()
desk = to_pil(s)
img = Image.alpha_composite(bg, desk)

# ---------- cienie (miękkie) ----------
sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(sh)
d.ellipse([360, 372, 930, 452], fill=(40, 20, 8, 150))              # pod tabletem
d.polygon([(70, 400), (300, 380), (330, 440), (90, 458)], fill=(40, 20, 8, 120))   # pod odbitkami
d.ellipse([1000, 360, 1230, 430], fill=(40, 20, 8, 110))
sh = sh.filter(ImageFilter.GaussianBlur(14))
img = Image.alpha_composite(img, sh)

# ---------- odbitki z lewej (dwie, wachlarz) ----------
def photo(c, cx, cy, w, h, ang, warm):
    c.save(); c.translate(cx, cy); c.rotate(ang)
    c.set_source_rgba(*hexc('#FFFDF7')); rr(c, -w / 2, -h / 2, w, h, 5); c.fill()
    m = 12; x0, y0, ww, hh = -w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m
    c.rectangle(x0, y0, ww, hh); c.clip()
    c.set_source(lg(0, y0, 0, y0 + hh, [(0, hexc('#F6C98A' if warm else '#C7D9E6')), (1, hexc('#E3A07C' if warm else '#9EB7C8'))])); c.paint()
    c.set_source_rgba(*hexc('#7E8F6C' if warm else '#6F8B78')); c.move_to(x0, y0 + hh * 0.62)
    c.curve_to(x0 + ww * .3, y0 + hh * .45, x0 + ww * .6, y0 + hh * .7, x0 + ww, y0 + hh * .55); c.line_to(x0 + ww, y0 + hh); c.line_to(x0, y0 + hh); c.close_path(); c.fill()
    c.set_source_rgba(*hexc('#FFF6D8', .9)); c.arc(x0 + ww * .7, y0 + hh * .3, ww * .09, 0, 2 * math.pi); c.fill()
    c.restore()
s, c = surface()
photo(c, 175, 402, 200, 140, -0.16, True)
photo(c, 235, 392, 200, 140, 0.10, False)
img = Image.alpha_composite(img, to_pil(s))

# ---------- tablet z porównaniem ----------
s, c = surface()
TX, TY, TW, TH = 420, 92, 450, 300
c.save(); c.translate(TX + TW / 2, TY + TH / 2); c.rotate(-0.025); c.translate(-TW / 2, -TH / 2)
# podstawka
c.set_source_rgba(*hexc('#2B2B2E')); c.move_to(TW * .42, TH - 4); c.line_to(TW * .58, TH - 4); c.line_to(TW * .64, TH + 30); c.line_to(TW * .36, TH + 30); c.close_path(); c.fill()
# obudowa
c.set_source(lg(0, 0, 0, TH, [(0, hexc('#3A3B40')), (1, hexc('#1E1F23'))])); rr(c, 0, 0, TW, TH, 26); c.fill()
c.set_source_rgba(*hexc('#FFFFFF', .18)); c.set_line_width(2); rr(c, 1.5, 1.5, TW - 3, TH - 3, 25); c.stroke()
SX, SY, SW, SH = 22, 20, TW - 44, TH - 40
c.save(); rr(c, SX, SY, SW, SH, 10); c.clip()
def scena(warm):
    c.set_source(lg(0, SY, 0, SY + SH, [(0, hexc('#F7CD8C' if warm else '#CBDCE8')), (0.7, hexc('#E7A27F' if warm else '#9DB6C9'))])); c.rectangle(SX, SY, SW, SH); c.fill()
    c.set_source_rgba(*hexc('#FFF4CF' if warm else '#F4F8FF', .95)); c.arc(SX + SW * .70, SY + SH * .30, 26, 0, 2 * math.pi); c.fill()
    for k, (h0, col) in enumerate([(0.56, '#8C9C75' if warm else '#7E9584'), (0.66, '#5F7350' if warm else '#55705E')]):
        c.set_source_rgba(*hexc(col)); c.move_to(SX, SY + SH * h0)
        for i in range(0, 9): c.line_to(SX + SW * i / 8, SY + SH * (h0 - 0.07 * math.sin(i * 1.3 + k)))
        c.line_to(SX + SW, SY + SH); c.line_to(SX, SY + SH); c.close_path(); c.fill()
    c.set_source(lg(0, SY + SH * .78, 0, SY + SH, [(0, hexc('#7A93A3' if warm else '#668AA4')), (1, hexc('#5B7486' if warm else '#4C6E88'))]))
    c.rectangle(SX, SY + SH * .78, SW, SH * .22); c.fill()
    # domek
    hx, hy = SX + SW * .30, SY + SH * .76
    c.set_source_rgba(*hexc('#C65C3C' if warm else '#B65A45')); c.rectangle(hx - 22, hy - 30, 44, 30); c.fill()
    c.set_source_rgba(*hexc('#5A3326')); c.move_to(hx - 28, hy - 30); c.line_to(hx, hy - 54); c.line_to(hx + 28, hy - 30); c.close_path(); c.fill()
c.save(); c.rectangle(SX, SY, SW / 2, SH); c.clip(); scena(True); c.restore()
c.save(); c.rectangle(SX + SW / 2, SY, SW / 2, SH); c.clip(); scena(False); c.restore()
# suwak
mx = SX + SW / 2
c.set_source_rgba(1, 1, 1, 1); c.rectangle(mx - 2, SY, 4, SH); c.fill()
c.set_source_rgba(0, 0, 0, .25); c.arc(mx, SY + SH / 2 + 3, 24, 0, 2 * math.pi); c.fill()
c.set_source_rgba(1, 1, 1, 1); c.arc(mx, SY + SH / 2, 23, 0, 2 * math.pi); c.fill()
c.set_source_rgba(*hexc('#1C201B'))
for sgn in (-1, 1):
    c.move_to(mx + sgn * 5, SY + SH / 2 - 8); c.line_to(mx + sgn * 14, SY + SH / 2); c.line_to(mx + sgn * 5, SY + SH / 2 + 8); c.close_path(); c.fill()
# znaczki A/B
for x, t in ((SX + 26, 'A'), (SX + SW - 26, 'B')):
    c.set_source_rgba(*hexc('#1C201B', .85)); c.arc(x, SY + 26, 17, 0, 2 * math.pi); c.fill()
c.restore()
# odblask szkła
c.set_source(lg(0, SY, SW, SY + SH, [(0, (1, 1, 1, .16)), (0.45, (1, 1, 1, 0)), (1, (1, 1, 1, 0))])); rr(c, SX, SY, SW, SH, 10); c.fill()
c.restore()
tab = to_pil(s)
img = Image.alpha_composite(img, tab)
# litery A/B na znaczkach (PIL, żeby wyglądały jak w aplikacji)
d = ImageDraw.Draw(img)
fnt = ImageFont.truetype('inter-700.ttf', 22)
import numpy as np
for x, t in ((TX + 22 + 26, 'A'), (TX + TW - 22 - 26, 'B')):
    cx, cy = x, TY + 20 + 26
    # przybliżenie obrotu −0,025 rad wokół środka tabletu
    ox, oy = TX + TW / 2, TY + TH / 2; a = -0.025
    rx = ox + (cx - ox) * math.cos(a) - (cy - oy) * math.sin(a); ry = oy + (cx - ox) * math.sin(a) + (cy - oy) * math.cos(a)
    d.text((rx, ry), t, font=fnt, fill=(255, 255, 255, 255), anchor='mm')

# ---------- z prawej: telefon i aparat ----------
s, c = surface()
c.save(); c.translate(1110, 392); c.rotate(0.35)
c.set_source(lg(-70, -40, 70, 40, [(0, hexc('#2F3035')), (1, hexc('#17181B'))])); rr(c, -78, -40, 156, 80, 14); c.fill()
c.set_source(lg(0, -32, 0, 32, [(0, hexc('#C7D9E6')), (1, hexc('#8FA9BC'))])); rr(c, -68, -31, 136, 62, 8); c.fill()
c.set_source_rgba(*hexc('#6F8B78')); c.move_to(-68, 8); c.curve_to(-30, -6, 10, 14, 68, 0); c.line_to(68, 31); c.line_to(-68, 31); c.close_path(); c.fill()
c.restore()
# aparat
c.save(); c.translate(1000, 300)
c.set_source(lg(0, -40, 0, 40, [(0, hexc('#3B3C40')), (1, hexc('#202125'))])); rr(c, -62, -34, 124, 74, 10); c.fill()
c.set_source_rgba(*hexc('#C9C2B4')); rr(c, -62, -34, 124, 16, 6); c.fill()
c.set_source(lg(-28, -28, 28, 28, [(0, hexc('#5E6573')), (1, hexc('#111216'))])); c.arc(6, 6, 27, 0, 2 * math.pi); c.fill()
c.set_source_rgba(*hexc('#89A2C6', .75)); c.arc(6, 6, 15, 0, 2 * math.pi); c.fill()
c.set_source_rgba(1, 1, 1, .7); c.arc(-1, -1, 4, 0, 2 * math.pi); c.fill()
c.set_source_rgba(*hexc('#C1401F')); c.arc(46, -20, 5, 0, 2 * math.pi); c.fill()
c.restore()
img = Image.alpha_composite(img, to_pil(s))

# ---------- lekka winieta (tylko brzegi) ----------
vg = Image.new('L', (W, H), 0); dv = ImageDraw.Draw(vg); dv.ellipse([-260, -200, W + 260, H + 220], fill=255)
vg = vg.filter(ImageFilter.GaussianBlur(70))
dark = Image.new('RGBA', (W, H), (40, 20, 8, 255)); dark.putalpha(ImageChops.invert(vg).point(lambda v: int(v * 0.45)))
img = Image.alpha_composite(img, dark)
# ---------- napis jak na pozostałych kaflach ----------
lab = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lab)
fnt = ImageFont.truetype('inter-700.ttf', 40)
d.text((56, H - 64), 'Porównaj AI', font=fnt, fill=(0, 0, 0, 230))
shadow = lab.filter(ImageFilter.GaussianBlur(5))
img = Image.alpha_composite(img, shadow); img = Image.alpha_composite(img, shadow)
d = ImageDraw.Draw(img); d.text((56, H - 64), 'Porównaj AI', font=fnt, fill=(255, 255, 255, 255))

out = img.convert('RGB').resize((636, 231), Image.LANCZOS)
out.save('porownaj.webp', 'WEBP', quality=84, method=6)
out.save('porownaj-podglad.png')
img.convert('RGB').save('porownaj-2x.png')
print('zapisano', out.size)
