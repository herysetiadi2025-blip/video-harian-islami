"""10-second style samples (Retro, Cinematic, Parallax 2.5D, Infographic, Doodle) on the same narration."""
import math, os, sys, subprocess, wave, json
import numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1080, 1920, 30
LEAD, TAIL = 0.3, 0.45
F = lambda n, s: ImageFont.truetype(os.path.join(HERE, "fonts", n), int(s))
SENTS = [  # (text with *keywords*, phrases (start,end) in voice time)
    ("Kenapa kota paling *terang* di Eropa, justru *runtuh?*", [(0.0, 1.94), (2.30, 3.06)]),
    ("Seribu tahun lalu, jalanan Cordoba sudah diterangi *lampu*, saat kota lain masih gelap.", [(4.52, 5.40), (5.74, 7.70), (8.20, 9.71)]),
]
LOGO = Image.open(os.path.join(HERE, "assets", "logo.png")).convert("RGBA"); LOGO.thumbnail((120, 120))


def syl(w): import re; return max(1, len(re.findall(r"[aiueoAIUEO]+", w)))
def clamp(x, a=0, b=1): return max(a, min(b, x))
def prog(t, t0, d): return clamp((t - t0) / d) if d > 0 else float(t >= t0)
def ease(x): return 1 - (1 - x) ** 3
def eio(x): return x * x * (3 - 2 * x)


def words_timed():
    """[(sentence idx, word, key, t_start)] in VIDEO time; phrases split at , . ? and words spread by syllables."""
    out = []
    for si, (txt, phr) in enumerate(SENTS):
        toks = txt.split()
        groups, cur = [], []
        for tk in toks:
            cur.append(tk)
            if tk.rstrip("*")[-1] in ",.?!": groups.append(cur); cur = []
        if cur: groups.append(cur)
        if len(groups) != len(phr): groups = [toks]; phr = [(phr[0][0], phr[-1][1])]
        for g, (p0, p1) in zip(groups, phr):
            tot = sum(syl(w) for w in g); acc = 0
            for w in g:
                out.append((si, w.replace("*", ""), "*" in w, LEAD + p0 + (p1 - p0) * acc / tot + 0.05)); acc += syl(w)
    return out


WT = words_timed()
def key_time(word): return next(t for _, w, k, t in WT if w.lower().startswith(word))


def draw_text(img, t, box, font, color, keycol, align="center", lh=1.25, shadow=None, hl=None, sent=None, rise=12):
    """Reveal words when spoken. box=(x0,y0,x1). Returns bottom y."""
    d = ImageDraw.Draw(img)
    x0, y0, x1 = box; maxw = x1 - x0
    ws = [w for w in WT if sent is None or w[0] in sent]
    lines, cur, curw = [], [], 0
    sp = font.getlength(" ")
    prev_s = ws[0][0] if ws else 0
    for w in ws:
        wl = font.getlength(w[1])
        if cur and (curw + sp + wl > maxw or w[0] != prev_s):
            lines.append(cur); cur, curw = [], 0
        cur.append(w); curw += (sp if len(cur) > 1 else 0) + wl; prev_s = w[0]
    if cur: lines.append(cur)
    y = y0; size = font.size
    for ln in lines:
        lw = sum(font.getlength(w[1]) for w in ln) + sp * (len(ln) - 1)
        x = x0 + (maxw - lw) / 2 if align == "center" else x0
        for si, wd, key, tw in ln:
            q = prog(t, tw, 0.22)
            if q > 0:
                col = keycol if key else color
                a = int(255 * clamp(q * 2)); yy = y + (1 - ease(q)) * rise
                if key and hl:
                    hq = prog(t, tw + 0.1, 0.3)
                    d.rectangle((x - 6, yy + size * 0.55, x + (font.getlength(wd) + 12) * hq - 6, yy + size * 1.15), fill=hl)
                if shadow: d.text((x + 3, yy + 4), wd, font=font, fill=shadow[:3] + (int(shadow[3] * a / 255),))
                d.text((x, yy), wd, font=font, fill=col[:3] + (a,))
            x += font.getlength(wd) + sp
        y += size * lh
    return y


def grain(img, amt, seed):
    rng = np.random.default_rng(seed)
    a = np.asarray(img.convert("RGB"), np.int16)
    n = rng.integers(-amt, amt + 1, (H // 2, W // 2, 1)).repeat(2, 0).repeat(2, 1)
    return Image.fromarray(np.clip(a + n, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def vignette(strength=0.5, col=(0, 0, 0)):
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    a = (np.clip(d - 0.55, 0, 1) / 0.85) ** 1.5 * 255 * strength
    v = np.zeros((H, W, 4), np.uint8); v[..., :3] = col; v[..., 3] = np.clip(a, 0, 255).astype(np.uint8)
    return Image.fromarray(v, "RGBA")


def skyline_poly(rng, base, top, x0, x1):
    pts = [(x0, base)]; x = x0
    while x < x1:
        r = rng.random(); bw = rng.uniform(60, 140); hg = rng.uniform(0.3, 1) * (base - top); y = base - hg
        if r < 0.3:
            mw = rng.uniform(26, 40); pts += [(x, y + 40), (x, y - 110), (x + mw / 2, y - 140), (x + mw, y - 110), (x + mw, y + 40)]; x += mw
        elif r < 0.65:
            pts += [(x, y + 30)] + [(x + bw / 2 + math.cos(a) * bw / 2, y + 30 - math.sin(a) * bw * .55) for a in np.linspace(math.pi, 0, 9)] + [(x + bw, y + 30)]; x += bw
        else:
            pts += [(x, y + 60), (x + bw, y + 60)]; x += bw
    return pts + [(x1, base), (x1, base + 2000), (x0, base + 2000)]


def bulb(d, cx, cy, s, on, line=(40, 30, 20), glow=(255, 210, 90)):
    if on > 0:
        for r in range(6, 0, -1):
            d.ellipse((cx - s * (0.5 + r * .12), cy - s * (0.5 + r * .12), cx + s * (0.5 + r * .12), cy + s * (0.5 + r * .12)), fill=glow + (int(18 * on),))
    d.ellipse((cx - s * .5, cy - s * .55, cx + s * .5, cy + s * .45), fill=(glow if on > 0.5 else (230, 225, 210)) + (255,), outline=line + (255,), width=max(3, int(s * .05)))
    d.rectangle((cx - s * .2, cy + s * .42, cx + s * .2, cy + s * .7), fill=(120, 120, 120, 255), outline=line + (255,), width=max(3, int(s * .05)))


# ------------------------------------------------------------------ 1. RETRO / VINTAGE
class Retro:
    name = "retro-vintage"
    def __init__(self):
        rng = np.random.default_rng(4)
        base = np.zeros((H, W, 3), np.float32); base[:] = (233, 214, 170)
        base += rng.normal(0, 6, (H, W, 1))
        self.bg = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).convert("RGBA")
        d = ImageDraw.Draw(self.bg)
        cx, cy = W / 2, 1400  # sunburst
        for k in range(36):
            a0, a1 = k * math.pi / 18, k * math.pi / 18 + math.pi / 36
            d.polygon([(cx, cy), (cx + math.cos(a0) * 1400, cy + math.sin(a0) * 1400), (cx + math.cos(a1) * 1400, cy + math.sin(a1) * 1400)], fill=(222, 196, 146, 255))
        d.ellipse((cx - 330, cy - 330, cx + 330, cy + 330), fill=(196, 92, 56, 255))
        for k in range(0, 660, 22):  # halftone bands in the sun
            d.line((cx - 330, cy - 330 + k, cx + 330, cy - 330 + k), fill=(180, 78, 46, 255), width=6)
        sk = skyline_poly(np.random.default_rng(2), 1640, 1420, -20, W + 20)
        d.polygon(sk, fill=(62, 52, 46, 255))
        d.rectangle((0, 1760, W, H), fill=(62, 52, 46, 255))
        d.rounded_rectangle((80, 390, W - 80, 1050), 24, fill=(240, 225, 188, 255), outline=(62, 52, 46, 255), width=4)
        for i in range(3):  # double border
            d.rectangle((24 + i * 14, 24 + i * 14, W - 24 - i * 14, H - 24 - i * 14), outline=(62, 52, 46, 255), width=4 if i != 1 else 2)
        self.vig = vignette(0.55, (60, 35, 15))
        self.fh = F("PlayfairDisplay-Italic.ttf", 76); self.fb = F("Poppins-ExtraBold.ttf", 46)
    def frame(self, t):
        dx, dy = math.sin(t * 7.3) * 1.5, math.cos(t * 5.1) * 1.5  # gate weave
        img = Image.new("RGBA", (W, H)); img.alpha_composite(self.bg, (int(dx), int(dy)))
        d = ImageDraw.Draw(img)
        # ribbon banner
        d.polygon([(70, 250), (W - 70, 250), (W - 110, 300), (W - 70, 350), (70, 350), (110, 300)], fill=(62, 52, 46, 255))
        d.text((W / 2, 300), "KISAH ANDALUSIA  •  ABAD KE-10", font=self.fb, fill=(233, 214, 170, 255), anchor="mm")
        draw_text(img, t, (110, 420, W - 110), self.fh, (62, 52, 46, 255), (176, 70, 40, 255), lh=1.22)
        q = ease(prog(t, key_time("lampu"), 0.6))
        if q > 0:  # stamp badge
            b = Image.new("RGBA", (420, 420)); bd = ImageDraw.Draw(b)
            pts = [(210 + math.cos(k * math.pi / 12) * (200 if k % 2 == 0 else 170), 210 + math.sin(k * math.pi / 12) * (200 if k % 2 == 0 else 170)) for k in range(24)]
            bd.polygon(pts, fill=(176, 70, 40, 255)); bd.ellipse((50, 50, 370, 370), outline=(233, 214, 170, 255), width=6)
            bd.text((210, 180), "LAMPU", font=self.fb, fill=(233, 214, 170, 255), anchor="mm")
            bd.text((210, 245), "JALAN", font=self.fb, fill=(233, 214, 170, 255), anchor="mm")
            b = b.rotate(-12 + (1 - q) * 30, resample=Image.BICUBIC, expand=True).resize((int(b.width * (1.6 - .6 * q)),) * 2)
            img.alpha_composite(b, (int(800 - b.width / 2), int(1230 - b.height / 2)))
        img.alpha_composite(self.vig)
        img = grain(img, 14, int(t * FPS))
        d = ImageDraw.Draw(img)
        rng = np.random.default_rng(int(t * FPS))
        for _ in range(2):  # scratches
            x = rng.uniform(80, W - 80); d.line((x, 0, x + rng.uniform(-8, 8), H), fill=(250, 240, 220, 60), width=2)
        img.alpha_composite(LOGO, (60, 60))
        return img


# ------------------------------------------------------------------ 2. CINEMATIC
class Cinematic:
    name = "cinematic"
    def __init__(self):
        S = 1.25  # oversized plate for the slow push-in
        w, h = int(W * S), int(H * S)
        g = np.linspace(0, 1, h)[:, None, None]
        top, mid, bot = np.array((14, 18, 40)), np.array((120, 60, 50)), np.array((230, 150, 80))
        sky = np.where(g < 0.62, top + (mid - top) * (g / 0.62), mid + (bot - mid) * ((g - 0.62) / 0.38))
        self.plate = Image.fromarray(np.broadcast_to(sky, (h, w, 3)).astype(np.uint8)).convert("RGBA")
        d = ImageDraw.Draw(self.plate)
        rng = np.random.default_rng(9)
        for _ in range(120):
            x, y = rng.uniform(0, w), rng.uniform(0, h * 0.45); r = rng.uniform(1, 2.6)
            d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 245, 220, int(rng.uniform(80, 220))))
        far = skyline_poly(np.random.default_rng(5), int(h * .74), int(h * .62), -20, w + 20)
        d.polygon(far, fill=(40, 26, 34, 255))
        self.lamps = [(rng.uniform(40, w - 40), rng.uniform(h * .76, h * .86)) for _ in range(40)]
        near = skyline_poly(np.random.default_rng(8), int(h * .9), int(h * .78), -20, w + 20)
        self.near = Image.new("RGBA", (w, h)); ImageDraw.Draw(self.near).polygon(near, fill=(12, 8, 14, 255))
        self.w, self.h = w, h
        self.fh = F("PlayfairDisplay-Italic.ttf", 74); self.vig = vignette(0.7)
        self.dust = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(1.5, 4), rng.uniform(5, 18)) for _ in range(60)]
    def frame(self, t):
        z = 1.0 + 0.12 * eio(clamp(t / 10.5))  # slow push-in
        pl = self.plate.copy(); d = ImageDraw.Draw(pl)
        lit = ease(prog(t, key_time("lampu") - 0.3, 1.4))
        for k, (x, y) in enumerate(self.lamps):  # lamps come on one by one
            on = clamp(lit * len(self.lamps) - k)
            if on > 0:
                fl = 0.85 + 0.15 * math.sin(t * 9 + k)
                for r in (26, 16, 8):
                    d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 190, 90, int(40 * on * fl * (30 - r) / 10)))
                d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(255, 225, 150, int(255 * on)))
        pl.alpha_composite(self.near)
        cw, ch = W / z * self.w / W / 1.25 * 1.25, H / z
        cw = self.w / 1.25 / z * 1.0; ch = self.h / 1.25 / z
        cx, cy = self.w / 2, self.h * 0.56
        crop = pl.crop((cx - cw / 2 * 1.0, cy - ch / 2, cx + cw / 2, cy + ch / 2)).resize((W, H), Image.BICUBIC)
        img = crop
        # light rays
        rays = Image.new("RGBA", (W, H)); rd = ImageDraw.Draw(rays)
        for k in range(5):
            a = -0.5 + k * 0.25 + math.sin(t * 0.3 + k) * 0.03
            rd.polygon([(W * 0.5, H * 0.55), (W * 0.5 + math.cos(a - 1.57) * 2200 - 60, H * .55 + math.sin(a - 1.57) * 2200), (W * 0.5 + math.cos(a - 1.57) * 2200 + 60, H * .55 + math.sin(a - 1.57) * 2200)], fill=(255, 200, 140, 14))
        img.alpha_composite(rays.filter(ImageFilter.GaussianBlur(20)))
        d = ImageDraw.Draw(img)
        for (x, y, r, sp) in self.dust:
            yy = (y - t * sp) % H; d.ellipse((x - r, yy - r, x + r, yy + r), fill=(255, 220, 170, 70))
        img.alpha_composite(self.vig)
        # text in the lower third
        sh = Image.new('RGBA', (W, H)); ImageDraw.Draw(sh).rectangle((0, 1120, W, 1800), fill=(0, 0, 0, 150)); img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(60)))
        txt = Image.new("RGBA", (W, H)); draw_text(txt, t, (90, 1180, W - 90), self.fh, (245, 235, 215, 255), (255, 186, 90, 255), lh=1.25, shadow=(0, 0, 0, 170), rise=0)
        img.alpha_composite(txt)
        fade = 1 - prog(t, 0, 0.6)  # fade from black
        d = ImageDraw.Draw(img)
        bar = 150  # letterbox
        d.rectangle((0, 0, W, bar), fill=(0, 0, 0, 255)); d.rectangle((0, H - bar, W, H), fill=(0, 0, 0, 255))
        if fade > 0: img.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(255 * fade))))
        img = grain(img, 6, int(t * FPS))
        img.alpha_composite(LOGO, (50, bar + 30))
        return img


# ------------------------------------------------------------------ 3. PARALLAX 2.5D
class Parallax:
    name = "parallax-2_5d"
    def __init__(self):
        rng = np.random.default_rng(12)
        self.layers = []  # (img, speed px/s, scale-depth)
        g = np.linspace(0, 1, H)[:, None, None]
        sky = (np.array((250, 196, 140)) * (1 - g) + np.array((120, 150, 190)) * g)
        sky = Image.fromarray(np.broadcast_to(sky[::-1], (H, W, 3)).astype(np.uint8)).convert("RGBA")
        sd = ImageDraw.Draw(sky); sd.ellipse((640, 820, 860, 1040), fill=(255, 236, 190, 255))
        self.sky = sky
        cols = [(170, 140, 160), (120, 96, 120), (78, 62, 84), (44, 34, 50)]
        for k, (base, top, sp) in enumerate([(1350, 1150, 10), (1480, 1260, 25), (1640, 1400, 55)]):
            lay = Image.new("RGBA", (W + 1000, H)); d = ImageDraw.Draw(lay)
            d.polygon(skyline_poly(np.random.default_rng(20 + k), base, top, -20, W + 1020), fill=cols[k] + (255,))
            if k == 2:
                for _ in range(30):
                    x, y = rng.uniform(0, W + 1000), rng.uniform(base - 60, base + 120)
                    if lay.getpixel((int(min(x, W + 999)), int(min(y, H - 1))))[3]: d.rounded_rectangle((x, y, x + 14, y + 22), 5, fill=(255, 210, 120, 255))
            self.layers.append((lay, sp))
        fg = Image.new("RGBA", (W + 2000, H)); d = ImageDraw.Draw(fg)  # foreground horseshoe arches + lanterns
        for i in range(6):
            x = i * 520
            d.rectangle((x, 1100, x + 70, H), fill=cols[3] + (255,))
            d.chord((x + 70 - 10, 1050, x + 520 + 10, 1500), 180, 360, fill=(0, 0, 0, 0), outline=cols[3] + (255,), width=60)
            d.line((x + 295, 1050, x + 295, 1180), fill=(30, 22, 30, 255), width=4)
            d.polygon([(x + 270, 1180), (x + 320, 1180), (x + 335, 1250), (x + 295, 1280), (x + 255, 1250)], fill=(255, 200, 100, 255), outline=(30, 22, 30, 255))
        d.rectangle((0, 1780, W + 2000, H), fill=cols[3] + (255,))
        self.fg = fg
        self.fh = F("Poppins-SemiBold.ttf", 64)
    def frame(self, t):
        img = self.sky.copy()
        cam = t * 1.0
        for lay, sp in self.layers:
            x = -(cam * sp) % 1000
            img.alpha_composite(lay, (int(round(-x)), 0))
        x = -(cam * 120) % 1040
        img.alpha_composite(self.fg, (int(round(-x)), 0))
        card = Image.new("RGBA", (W, H)); cd = ImageDraw.Draw(card)
        cd.rounded_rectangle((60, 220, W - 60, 860), 40, fill=(255, 255, 255, 150))
        img.alpha_composite(card.filter(ImageFilter.GaussianBlur(1)))
        draw_text(img, t, (110, 280, W - 110), self.fh, (40, 30, 48, 255), (214, 96, 60, 255), lh=1.3)
        img.alpha_composite(LOGO, (60, 60))
        return img


# ------------------------------------------------------------------ 4. INFOGRAPHIC
class Infographic:
    name = "infographic"
    def __init__(self):
        self.bg = Image.new("RGBA", (W, H), (244, 241, 234, 255))
        d = ImageDraw.Draw(self.bg)
        for y in range(0, H, 60): d.line((0, y, W, y), fill=(232, 228, 218, 255))
        self.fb = F("Poppins-ExtraBold.ttf", 210); self.fm = F("Poppins-Medium.ttf", 40); self.fs = F("Poppins-SemiBold.ttf", 58)
        rng = np.random.default_rng(3)
        self.cities = [(rng.uniform(140, 940), rng.uniform(1220, 1600)) for _ in range(22)]
        self.cordoba = (300, 1520)
    def frame(self, t):
        img = self.bg.copy(); d = ImageDraw.Draw(img)
        draw_text(img, t, (80, 230, W - 80), self.fs, (30, 34, 46, 255), (226, 120, 30, 255), lh=1.3, hl=(255, 214, 120, 255), rise=8)
        # counter
        t0 = key_time("seribu")
        q = ease(prog(t, t0, 1.3))
        if q > 0:
            d.text((W / 2, 900), f"{int(round(1000 * q)):,}".replace(",", "."), font=self.fb, fill=(30, 34, 46, 255), anchor="mm")
            d.text((W / 2, 1030), "TAHUN LALU", font=self.fm, fill=(120, 124, 136, 255), anchor="mm")
        # map panel
        p = ease(prog(t, 0.6, 0.6))
        if p > 0:
            d.rounded_rectangle((80, 1140, W - 80, 1680), 30, outline=(30, 34, 46, int(255 * p)), width=4)
            d.text((120, 1170), "EROPA, ABAD KE-10", font=self.fm, fill=(120, 124, 136, int(255 * p)))
            lit = prog(t, key_time("lampu"), 0.8)
            for k, (x, y) in enumerate(self.cities):
                d.ellipse((x - 12, y - 12, x + 12, y + 12), fill=(150, 154, 166, int(255 * clamp(p * 2 - k * 0.05))))
            x, y = self.cordoba
            if lit > 0:
                for r in (90, 60, 36):
                    d.ellipse((x - r * lit, y - r * lit, x + r * lit, y + r * lit), fill=(255, 196, 80, 60))
            d.ellipse((x - 18, y - 18, x + 18, y + 18), fill=((226, 120, 30) if lit > 0 else (150, 154, 166)) + (int(255 * p),))
            if lit > 0:
                d.line((x + 20, y - 20, x + 120, y - 120), fill=(30, 34, 46, int(255 * lit)), width=4)
                d.text((x + 130, y - 170), "Cordoba", font=self.fs, fill=(226, 120, 30, int(255 * lit)))
                d.text((x + 130, y - 105), "lampu jalan", font=self.fm, fill=(30, 34, 46, int(255 * lit)))
        # bar compare
        b = ease(prog(t, key_time("gelap") - 0.6, 0.9))
        if b > 0:
            for k, (lab, v, c) in enumerate((("Cordoba", 1.0, (226, 120, 30)), ("Kota lain", 0.12, (150, 154, 166)))):
                y = 1740 + k * 70
                d.text((100, y), lab, font=self.fm, fill=(30, 34, 46, 255))
                d.rounded_rectangle((340, y + 5, 340 + 600 * v * b, y + 45), 12, fill=c + (255,))
        img.alpha_composite(LOGO, (60, 60))
        return img


# ------------------------------------------------------------------ 5. DOODLE
class Doodle:
    name = "doodle"
    def __init__(self):
        self.bg = Image.new("RGBA", (W, H), (252, 251, 246, 255))
        d = ImageDraw.Draw(self.bg)
        for y in range(180, H, 64): d.line((0, y, W, y), fill=(200, 220, 240, 255), width=2)
        d.line((130, 0, 130, H), fill=(240, 160, 160, 255), width=3)
        self.fh = F("Kalam-Bold.ttf", 76)
    def wob(self, pts, seed, amp=3):
        rng = np.random.default_rng(seed)
        return [(x + rng.uniform(-amp, amp), y + rng.uniform(-amp, amp)) for x, y in pts]
    def stroke(self, d, pts, prog_, col, w, seed):
        """Draw a polyline progressively (0..1), wobbling every 4 frames (boiling line)."""
        if prog_ <= 0: return
        pts = self.wob(pts, seed)
        n = max(2, int(len(pts) * prog_)); d.line(pts[:n], fill=col, width=w, joint="curve")
    def frame(self, t):
        img = self.bg.copy(); d = ImageDraw.Draw(img)
        boil = int(t * FPS) // 4
        draw_text(img, t, (170, 230, W - 70), self.fh, (34, 34, 40, 255), (40, 90, 200, 255), lh=1.18, hl=(255, 236, 90, 200), rise=0)
        ink = (34, 34, 40, 255)
        # question mark doodle
        q = prog(t, 0.5, 1.0)
        circ = [(540 + math.cos(a) * 150, 1180 + math.sin(a) * 150) for a in np.linspace(math.pi * 1.1, math.pi * 2.6, 40)]
        qm = circ + [(560, 1330), (555, 1400)]
        if t < key_time("lampu"):
            self.stroke(d, qm, q, ink, 14, boil)
            if q >= 1: d.ellipse((540, 1450, 572, 1482), fill=ink)
        # bulb doodle drawn when "lampu" is spoken
        b = prog(t, key_time("lampu") - 0.1, 1.0)
        if b > 0:
            bul = [(540 + math.cos(a) * 160, 1150 + math.sin(a) * 170) for a in np.linspace(math.pi * 0.7, math.pi * 2.3, 50)]
            base = [(470, 1310), (470, 1400), (610, 1400), (610, 1310)]
            self.stroke(d, bul, b, ink, 12, boil)
            self.stroke(d, base, clamp(b * 1.5 - 0.5), ink, 12, boil + 1)
            for k in range(4): self.stroke(d, [(478, 1335 + k * 18), (602, 1335 + k * 18)], clamp(b * 2 - 1), ink, 6, boil + k)
            if b >= 0.7:
                for k in range(8):
                    a = math.pi + k * math.pi / 7
                    self.stroke(d, [(540 + math.cos(a) * 210, 1150 + math.sin(a) * 210), (540 + math.cos(a) * 280, 1150 + math.sin(a) * 280)], clamp((b - 0.7) * 4), (240, 170, 30, 255), 10, boil + 10 + k)
        # arrow + "Cordoba" label
        c = prog(t, key_time("cordoba"), 0.8)
        if c > 0:
            self.stroke(d, [(250, 1560), (330, 1520), (420, 1470)], c, (220, 60, 60, 255), 10, boil + 30)
            d.text((150, 1580), "Cordoba!", font=self.fh, fill=(220, 60, 60, int(255 * c)))
        img.alpha_composite(LOGO, (150, 60))
        return img


STYLES = {c.name: c for c in (Retro, Cinematic, Parallax, Infographic, Doodle)}
CUR = {}
def _init(name): CUR["s"] = STYLES[name]()
def _render(fi): return CUR["s"].frame(fi / FPS).convert("RGB").tobytes()


def main(name, voice_wav, out):
    import importlib.util
    with wave.open(voice_wav) as w:
        sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    dur = LEAD + len(a) / sr + TAIL; frames = math.ceil(dur * FPS); dur = frames / FPS
    sys.path.insert(0, HERE); sys.argv = ["x"]
    import render2
    mus = render2.make_music(dur, seed={"retro-vintage": 3, "cinematic": 1, "parallax-2_5d": 4, "infographic": 2, "doodle": 5}[name])
    n = int(dur * sr); track = np.zeros(n + sr, np.float32)
    act = a[np.abs(a) > 0.02]; a = a * (0.14 / (np.sqrt(np.mean(act ** 2)) + 1e-6)); a = np.tanh(a * 1.1) / np.tanh(1.1)
    i0 = int(LEAD * sr); track[i0:i0 + len(a)] += a
    track[:len(mus)] += mus[:len(track)] * 0.03
    track = track[:n]; k = int(0.3 * sr); track[-k:] *= np.linspace(1, 0, k)
    track *= 0.9 / max(1e-6, np.abs(track).max())
    wav = out + ".wav"
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((track * 32767).astype(np.int16).tobytes())
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-frames:v", str(frames), "-t", f"{dur:.3f}", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    with Pool(os.cpu_count(), initializer=_init, initargs=(name,)) as pool:
        for buf in pool.imap(_render, range(frames), chunksize=4): ff.stdin.write(buf)
    ff.stdin.close(); ff.wait(); os.remove(wav)
    print("done", out, f"{dur:.2f}s", frames)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
