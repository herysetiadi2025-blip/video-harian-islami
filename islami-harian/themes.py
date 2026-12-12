"""Visual themes for render2.py (spec "theme": corporate | parallax | comic | doodle).
Each theme sets render2's palette globals (so icons, ayat cards and stickmen follow it), draws its own
background, text panel, keyword decoration, prop entrance, scene transition, end card and thumbnail.
Layout zones are shared by all themes: logo top-left, text panel y 200-800, props y 850-1500, footer below."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1080, 1920


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def prog(t, s, d): return clamp((t - s) / d) if d > 0 else float(t >= s)
def eo(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return x * x * (3 - 2 * x)
def eb(x, s=1.6): x = clamp(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2
def rgba(c, a=255): return tuple(c[:3]) + (int(a),)


def soft_shadow(lay, off=(0, 18), blur=18, alpha=70, col=(10, 14, 30)):
    pad = blur * 2 + max(abs(off[0]), abs(off[1]))
    out = Image.new("RGBA", (lay.width + pad * 2, lay.height + pad * 2), (0, 0, 0, 0))
    sh = Image.new("RGBA", lay.size, col + (0,)); sh.putalpha(lay.getchannel("A").point(lambda v: v * alpha // 255))
    tmp = Image.new("RGBA", out.size, (0, 0, 0, 0)); tmp.alpha_composite(sh, (pad + off[0], pad + off[1]))
    out.alpha_composite(tmp.filter(ImageFilter.GaussianBlur(blur))); out.alpha_composite(lay, (pad, pad))
    return out


def outlined(lay, width=9, col=(0, 0, 0), hard=(10, 12)):
    """Comic outline: dilate alpha, fill black, plus a hard offset shadow."""
    pad = width + max(hard) + 2
    a = Image.new("L", (lay.width + pad * 2, lay.height + pad * 2), 0); a.paste(lay.getchannel("A"), (pad, pad))
    a = a.point(lambda v: 255 if v > 60 else 0).filter(ImageFilter.MaxFilter(width * 2 + 1))
    out = Image.new("RGBA", a.size, (0, 0, 0, 0))
    sh = Image.new("RGBA", a.size, col + (255,)); sh.putalpha(a)
    out.alpha_composite(sh, hard); out.alpha_composite(sh); out.alpha_composite(lay, (pad, pad))
    return out


def paste(R, base, lay, cx, cy, alpha=1.0, scale=1.0, rot=0.0): R.paste(base, lay, cx, cy, alpha=alpha, scale=scale, rot=rot)


class Theme:
    name = "base"
    font = "Poppins-SemiBold.ttf"; size_max = 74; size_min = 40; maxw = 900; maxh = 470; text_y = 260; lh = 1.24
    align = "center"
    text_ink = (30, 30, 30); ghost = (170, 170, 170); key = (220, 60, 60)
    palette = {}
    chars_ok = True

    def __init__(self, R, spec):
        self.R, self.spec = R, spec
        for k, v in self.palette.items():
            if k == "ACC": R.ACC[:] = v
            else: setattr(R, k, v)
        self.cache = {}
        self.label = spec.get("label", "")
        if "show_chars" in spec: self.chars_ok = bool(spec["show_chars"])

    def get(self, k, fn):
        if k not in self.cache: self.cache[k] = fn()
        return self.cache[k]

    # --- hooks
    def bg(self, t, bounds, end_t): raise NotImplementedError
    def panel(self, layer, y0, th, q): pass
    def key_deco(self, d, layer, x, y, wl, size, u, col): pass
    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        e = eo(p)
        lay = self.get(("sh", id(lay)), lambda: soft_shadow(lay))
        paste(self.R, layer, lay, x, y + (1 - e) * 60, alpha=clamp(p * 2.5) * (1 - gone), scale=(0.92 + 0.08 * e) * (1 - 0.2 * gone), rot=rot)
    def char(self, lay): return lay
    def overlay(self, img, t, bounds, n, dur): pass
    def logo(self, img, A): paste(self.R, img, A.logo, 105, 118)

    # --- shared end card + thumbnail, coloured by the theme
    end_bg = None; end_disc = (255, 255, 255); end_title = (30, 30, 30); end_sub = (90, 90, 90); pill = (0, 120, 200); pill_txt = (255, 255, 255)
    def font_(self, name, size): return self.R.font(name, size)

    def pill_img(self, text, fs, col=None, tcol=None, f="Poppins-ExtraBold.ttf"):
        R = self.R; SS = R.SS; ft = self.font_(f, fs * SS); tw = ft.getlength(text)
        im = R.new(tw + 90 * SS, fs * SS * 2.1); d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=im.height // 2, fill=rgba(col or self.pill))
        d.text((im.width / 2, im.height / 2), text, font=ft, fill=rgba(tcol or self.pill_txt), anchor="mm")
        return R.down(im)

    def end(self, layer, A, sc, lt, t):
        R = self.R; d = ImageDraw.Draw(layer)
        if self.end_bg is not None:
            d.rectangle((0, 0, W, H), fill=rgba(self.end_bg, 255 * eo(prog(lt, 0, 0.35))))
        p = eo(prog(lt, 0.1, 0.6)); r = 330 * p
        if r > 2: d.ellipse((W / 2 - r, 760 - r, W / 2 + r, 760 + r), fill=rgba(self.end_disc))
        logo = A.get("biglogo", lambda: A.make_logo(380))
        paste(R, layer, logo, W / 2, 760 + math.sin(t * 2) * 5, alpha=p, scale=R.ease_back(prog(lt, 0.2, 0.6)))
        q = eo(prog(lt, 0.6, 0.5))
        d.text((W / 2, 1170 + (1 - q) * 20), A.spec.get("brand", "Belajar Sejarah Islam"), font=self.font_("Poppins-ExtraBold.ttf", 70), fill=rgba(self.end_title, 255 * q), anchor="mm")
        d.line((W / 2 - 240 * q, 1232, W / 2 + 240 * q, 1232), fill=rgba(self.pill, 255 * q), width=4)
        q2 = eo(prog(lt, 0.9, 0.5))
        d.text((W / 2, 1290), sc.get("thanks", "Terima kasih telah menyimak"), font=self.font_("Poppins-Medium.ttf", 44), fill=rgba(self.end_sub, 255 * q2), anchor="mm")
        q3 = R.ease_back(prog(lt, 1.3, 0.5))
        if q3 > 0:
            pl = A.get("endpill", lambda: self.pill_img(sc.get("cta", "Follow untuk kisah berikutnya"), 40))
            paste(R, layer, pl, W / 2, 1410, alpha=clamp(q3), scale=q3)

    thumb_font = "Poppins-ExtraBold.ttf"; thumb_ink = (30, 30, 30); thumb_key = (220, 60, 60)
    def thumb_base(self): return self.bg(0.0, [0, 99, 999], None)
    def thumb_headline_box(self): return (90, 330, W - 90, 760)
    def thumb_head_backdrop(self, img, box): pass

    def thumb(self, spec, A):
        R = self.R; th = spec.get("thumb", {})
        img = self.thumb_base(); d = ImageDraw.Draw(img)
        x0, y0, x1, y1 = self.thumb_headline_box()
        self.thumb_head_backdrop(img, (x0 - 40, y0 - 50, x1 + 40, y1 + 40))
        toks = R.parse_marked(th.get("headline", ""))
        for size in range(130, 50, -4):
            f = self.font_(self.thumb_font, size)
            lines = R.wrap_words([w for w, _ in toks], f, x1 - x0)
            if len(lines) * size * 1.16 <= (y1 - y0): break
        y = y0 + ((y1 - y0) - len(lines) * size * 1.16) / 2; wi = 0
        for ln in lines:
            x = (W - f.getlength(ln)) / 2
            for wd in ln.split(" "):
                key = toks[wi][1]
                d.text((x, y), wd, font=f, fill=rgba(self.thumb_key if key else self.thumb_ink))
                x += f.getlength(wd + " "); wi += 1
            y += size * 1.16
        if th.get("sub"):
            d.text((W / 2, y1 + self.thumb_sub_dy), th["sub"], font=self.font_("Poppins-SemiBold.ttf", 46), fill=rgba(self.thumb_sub), anchor="mm")
        if th.get("icon"):
            ic = R.icon(th["icon"], int(th.get("icon_size", 400)), 1.0)
            ic = self.thumb_icon(ic)
            paste(R, img, ic, self.thumb_icon_x, 1210, rot=th.get("icon_rot", -5))
        if th.get("tag"):
            paste(R, img, self.pill_img(th["tag"], 42), self.thumb_icon_x, 1520)
        self.thumb_extra(img, th)
        self.logo(img, A)
        return img
    def thumb_extra(self, img, th):
        if self.spec.get("show_chars"):  # stickman is the house character on every cover
            sm = self.R.stickman(th.get("pose", "point"), th.get("face", "smile"), 0.3, False, 1.0, False, 2)
            sm = self.char(sm)
            paste(self.R, img, sm, 270, 1600 - sm.height / 2 + 30)
    @property
    def thumb_icon_x(self): return 740 if self.spec.get("show_chars") else W / 2
    thumb_sub = (90, 90, 90); thumb_sub_dy = 125
    def thumb_icon(self, ic): return soft_shadow(ic)


# ====================================================================== CORPORATE
class Corporate(Theme):
    """Clean flat explainer: white canvas, navy text, blue/teal accents, rounded cards, soft shadows,
    keyword highlight boxes, progress bar, slide-panel transitions."""
    vignette_ok = False
    name = "corporate"
    font = "Poppins-SemiBold.ttf"; size_max = 72
    NAVY = (22, 34, 66); BLUE = (24, 110, 230); TEAL = (0, 170, 160); AMBER = (250, 170, 40)
    text_ink = NAVY; ghost = (190, 198, 214); key = BLUE
    palette = dict(INK=(22, 34, 66), BROWN=(22, 34, 66), CREAM=(255, 255, 255), PAPER=(244, 246, 250), GHOST=(170, 178, 195),
                   ACC=[(24, 110, 230), (250, 170, 40), (0, 170, 160), (90, 80, 220)], GREEN=(0, 150, 140), GOLD=(250, 170, 40), RED=(235, 80, 80))
    end_disc = (234, 241, 253); end_title = NAVY; end_sub = (100, 110, 135); pill = BLUE
    thumb_ink = (255, 255, 255); thumb_key = (255, 196, 60); thumb_sub = (22, 34, 66)

    def base(self):
        im = Image.new("RGBA", (W, H), (245, 247, 251, 255)); d = ImageDraw.Draw(im)
        for y in range(0, H, 54):
            for x in range(0, W, 54): d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(222, 227, 238, 255))
        return im

    def bg(self, t, bounds, end_t):
        img = self.get("base", self.base).copy()
        # two soft accent blobs drifting at the edges (never behind the text)
        bl = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(bl)
        x1, y1 = -140 + 30 * math.sin(t * .35), 1500 + 40 * math.cos(t * .3)
        x2, y2 = W + 120 + 30 * math.cos(t * .4), 980 + 50 * math.sin(t * .33)
        d.ellipse((x1 - 330, y1 - 330, x1 + 330, y1 + 330), fill=rgba(self.BLUE, 30))
        d.ellipse((x2 - 260, y2 - 260, x2 + 260, y2 + 260), fill=rgba(self.TEAL, 30))
        img.alpha_composite(bl)
        return img

    def panel(self, layer, y0, th, q):
        d = ImageDraw.Draw(layer)
        top, bot = y0 - 50, y0 + th + 34
        sh = self.get(("psh", int(bot - top)), lambda: soft_shadow(self._card(int(bot - top)), off=(0, 16), blur=22, alpha=40))
        paste(self.R, layer, sh, W / 2, (top + bot) / 2 + 8, alpha=q)

    def _card(self, h):
        im = Image.new("RGBA", (W - 100, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, W - 101, h - 1), 34, fill=(255, 255, 255, 255))
        d.rounded_rectangle((0, 0, 12, h - 1), 6, fill=rgba(self.BLUE))
        return im

    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u <= 0: return
        hl = Image.new("RGBA", layer.size, (0, 0, 0, 0)); hd = ImageDraw.Draw(hl)
        hd.rounded_rectangle((x - 8, y + size * .18, x - 8 + (wl + 16) * eo(u), y + size * 1.22), 12, fill=rgba(self.BLUE, 34))
        layer.alpha_composite(hl)

    def overlay(self, img, t, bounds, n, dur):
        d = ImageDraw.Draw(img)
        if self.label:
            f = self.font_("Poppins-ExtraBold.ttf", 30); tw = f.getlength(self.label)
            d.rounded_rectangle((W - 70 - tw - 50, 92, W - 70, 146), 27, fill=rgba(self.NAVY))
            d.text((W - 70 - (tw + 50) / 2, 119), self.label, font=f, fill=(255, 255, 255, 255), anchor="mm")
        end_t = bounds[n - 1] if n > 1 else dur
        p = clamp(t / max(1, end_t))
        d.rounded_rectangle((80, H - 120, W - 80, H - 110), 5, fill=(222, 227, 238, 255))
        if p > 0: d.rounded_rectangle((80, H - 120, 80 + (W - 160) * p, H - 110), 5, fill=rgba(self.BLUE))
        for i in range(1, n):  # navy panel sweeps across at each scene change
            q = prog(t, bounds[i] - 0.5, 1.0)
            if 0 < q < 1:
                a, b = eio(clamp(q * 2)), eio(clamp(q * 2 - 1))
                d.rectangle((W * b, 0, W * a, H), fill=rgba(self.NAVY))
                d.rectangle((W * b - 26, 0, W * b, H) if b > 0 else (0, 0, 0, 0), fill=rgba(self.BLUE))

    def thumb_base(self):
        img = self.bg(0.0, [0, 99, 999], None); d = ImageDraw.Draw(img)
        d.rounded_rectangle((50, 230, W - 50, 880), 40, fill=rgba(self.NAVY))
        d.rounded_rectangle((50, 230, 70, 880), 10, fill=rgba(self.AMBER))
        return img
    def thumb_headline_box(self): return (110, 290, W - 110, 820)
    thumb_sub_dy = 135


# ====================================================================== PARALLAX 2.5D
class Parallax(Theme):
    """Dusk Andalusian city in 4 depth layers drifting at different speeds, lamps that flicker,
    text on a dark glass panel, props with soft shadows."""
    name = "parallax"
    font = "Poppins-SemiBold.ttf"; size_max = 70
    text_ink = (250, 244, 230); ghost = (120, 112, 130); key = (255, 186, 80)
    palette = dict(INK=(36, 28, 44), BROWN=(70, 46, 40), CREAM=(250, 240, 220), PAPER=(240, 228, 205), GHOST=(150, 140, 150),
                   ACC=[(240, 150, 60), (220, 90, 80), (80, 160, 190), (120, 90, 170)], GREEN=(40, 130, 115), GOLD=(244, 190, 90), RED=(210, 70, 60))
    end_bg = (26, 22, 40); end_disc = (52, 42, 70); end_title = (250, 240, 220); end_sub = (255, 190, 100); pill = (230, 130, 60)
    thumb_ink = (250, 244, 230); thumb_key = (255, 186, 80); thumb_sub = (255, 210, 150)
    chars_ok = False

    def __init__(self, R, spec):
        super().__init__(R, spec)
        rng = np.random.default_rng(int(spec.get("pc_seed", 7)))
        g = np.linspace(0, 1, H)[:, None, None]
        top, mid, low = np.array((24, 22, 58.)), np.array((112, 62, 92.)), np.array((240, 150, 96.))
        sky = np.where(g < .55, top + (mid - top) * (g / .55), mid + (low - mid) * ((g - .55) / .45))
        self.sky = Image.fromarray(np.broadcast_to(sky, (H, W, 3)).astype(np.uint8)).convert("RGBA")
        d = ImageDraw.Draw(self.sky)
        for _ in range(110):
            x, y, r = rng.uniform(0, W), rng.uniform(0, 900), rng.uniform(1, 2.6)
            d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 245, 225, int(rng.uniform(60, 200))))
        m = Image.new("RGBA", (420, 420), (0, 0, 0, 0)); md = ImageDraw.Draw(m)
        for k in range(10, 0, -1): md.ellipse((210 - 80 - k * 12, 210 - 80 - k * 12, 210 + 80 + k * 12, 210 + 80 + k * 12), fill=(255, 220, 160, 9))
        md.ellipse((130, 130, 290, 290), fill=(255, 236, 196, 255))
        m = m.resize((180, 180), Image.LANCZOS)
        self.sky.alpha_composite(m, (965 - 90, 990 - 90))
        cols = [(92, 60, 96), (66, 42, 76), (44, 28, 54), (24, 16, 32)]
        self.layers = []
        for k, (base, top_, sp) in enumerate([(1500, 1250, 6), (1600, 1340, 14), (1720, 1450, 28)]):
            lw = W + 900
            lay = Image.new("RGBA", (lw * 2, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
            import papercut
            sk = papercut.skyline(np.random.default_rng(30 + k), base, top_, lw)
            for off in (0, lw):
                ld.polygon([(x + off, y) for x, y in sk], fill=rgba(cols[k]))
            lamps = []
            if k >= 1:
                for _ in range(22 if k == 1 else 12):
                    x, y = rng.uniform(0, lw), rng.uniform(base - 120, base + 60)
                    if lay.getpixel((int(x), int(min(H - 1, y))))[3] > 0: lamps.append((x, y))
            self.layers.append((lay, lw, sp, lamps, 3 if k == 1 else 4.5))
        # foreground: horseshoe arcade (the Mezquita look) moving fastest
        fw = 1100
        fg = Image.new("RGBA", (fw * 2, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(fg)
        for off in (0, fw):
            for i in range(2):
                x = off + i * 550
                fd.rectangle((x, 1560, x + 60, H), fill=rgba(cols[3]))
                fd.chord((x + 30, 1470, x + 580, 1900), 180, 360, fill=(0, 0, 0, 0), outline=rgba(cols[3]), width=46)
                for s in range(0, 9):  # red/white voussoir stripes
                    a = math.pi + s * math.pi / 9
                    cx, cy, rr = x + 305, 1685, 252
                    fd.line((cx + math.cos(a) * (rr - 22), cy + math.sin(a) * (rr - 22) * .78, cx + math.cos(a) * (rr + 18), cy + math.sin(a) * (rr + 18) * .78), fill=(70, 30, 34, 255), width=10)
            fd.rectangle((off, 1860, off + fw, H), fill=rgba(cols[3]))
        self.fg = (fg, fw, 48)
        self.glass = None

    def bg(self, t, bounds, end_t):
        img = self.sky.copy()
        for lay, lw, sp, lamps, r in self.layers:
            x = (t * sp) % lw
            img.alpha_composite(lay.crop((int(x), 0, int(x) + W, H)))
            if lamps:
                d = ImageDraw.Draw(img)
                for k, (lx, ly) in enumerate(lamps):
                    px = (lx - x) % lw
                    if px > W + 20: continue
                    fl = .8 + .2 * math.sin(t * 6 + k * 1.7)
                    for rr, a in ((r * 3.2, 22), (r * 1.8, 50)):
                        d.ellipse((px - rr, ly - rr, px + rr, ly + rr), fill=(255, 190, 100, int(a * fl)))
                    d.ellipse((px - r * .7, ly - r, px + r * .7, ly + r), fill=(255, 224, 150, 255))
        fg, fw, sp = self.fg
        x = (t * sp) % fw
        img.alpha_composite(fg.crop((int(x), 0, int(x) + W, H)))
        return img

    def panel(self, layer, y0, th, q):
        top, bot = int(y0 - 56), int(y0 + th + 40)
        g = self.get(("glass", bot - top), lambda: self._glass(bot - top))
        paste(self.R, layer, g, W / 2, (top + bot) / 2, alpha=q)

    def _glass(self, h):
        im = Image.new("RGBA", (W - 100, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, W - 101, h - 1), 36, fill=(20, 14, 32, 190), outline=(255, 200, 130, 90), width=2)
        return soft_shadow(im, off=(0, 14), blur=20, alpha=90, col=(0, 0, 0))

    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u > 0: d.rounded_rectangle((x, y + size * 1.2, x + wl * eo(u), y + size * 1.2 + 6), 3, fill=rgba(self.key))

    def overlay(self, img, t, bounds, n, dur):
        if self.label:
            d = ImageDraw.Draw(img); f = self.font_("Poppins-SemiBold.ttf", 30); tw = f.getlength(self.label)
            d.rounded_rectangle((W - 70 - tw - 50, 92, W - 70, 146), 27, fill=(20, 14, 32, 200), outline=(255, 200, 130, 140), width=2)
            d.text((W - 70 - (tw + 50) / 2, 119), self.label, font=f, fill=(255, 220, 170, 255), anchor="mm")

    def thumb_head_backdrop(self, img, box):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).rounded_rectangle(box, 40, fill=(20, 14, 32, 200), outline=(255, 200, 130, 110), width=3)
        img.alpha_composite(lay)


# ====================================================================== COMIC / POP ART
class Comic(Theme):
    """Pop-art comic page: halftone colour field per scene, thick black panel border, narration in a
    comic caption box (Bangers), props with heavy outlines + hard shadow, burst stickers, slash wipe."""
    name = "comic"
    font = "Bangers-Regular.woff"; size_max = 96; size_min = 56; maxw = 860; maxh = 450; lh = 1.08; text_y = 270
    text_ink = (15, 15, 15); ghost = (150, 150, 150); key = (225, 30, 45)
    palette = dict(INK=(15, 15, 15), BROWN=(15, 15, 15), CREAM=(255, 255, 255), PAPER=(255, 250, 235), GHOST=(130, 130, 130),
                   ACC=[(225, 30, 45), (0, 120, 220), (255, 200, 0), (0, 165, 90)], GREEN=(0, 165, 90), GOLD=(255, 200, 0), RED=(225, 30, 45))
    FIELDS = [((255, 214, 0), (255, 150, 0)), ((0, 190, 235), (0, 120, 220)), ((255, 110, 160), (230, 40, 110))]
    end_bg = (255, 214, 0); end_disc = (255, 255, 255); end_title = (15, 15, 15); end_sub = (225, 30, 45); pill = (225, 30, 45)
    thumb_font = "Bangers-Regular.woff"; thumb_ink = (15, 15, 15); thumb_key = (225, 30, 45); thumb_sub = (15, 15, 15)
    chars_ok = False

    def field(self, i):
        c1, c2 = self.FIELDS[i % len(self.FIELDS)]
        im = Image.new("RGBA", (W, H), rgba(c1)); d = ImageDraw.Draw(im)
        cx, cy = W / 2, 1180
        for k in range(28):  # sunburst rays
            a0 = k * 2 * math.pi / 28; a1 = a0 + math.pi / 28
            d.polygon([(cx, cy), (cx + math.cos(a0) * 2200, cy + math.sin(a0) * 2200), (cx + math.cos(a1) * 2200, cy + math.sin(a1) * 2200)], fill=rgba(c2, 70))
        step = 30  # halftone: dots grow toward the bottom corners
        for y in range(0, H + step, step):
            for x in range(0, W + step, step):
                xo = x + (step / 2 if (y // step) % 2 else 0)
                r = 2 + 9 * clamp((math.hypot(xo - cx, y - cy) - 380) / 1100)
                d.ellipse((xo - r, y - r, xo + r, y + r), fill=rgba(c2, 150))
        return im

    def bg(self, t, bounds, end_t):
        i = 0
        while i + 1 < len(bounds) and t >= bounds[i + 1] - 0.0: i += 1
        img = self.get(("f", i), lambda: self.field(i)).copy()
        return img

    def panel(self, layer, y0, th, q):
        top, bot = int(y0 - 50), int(y0 + th + 30)
        g = self.get(("cap", bot - top), lambda: self._cap(bot - top))
        paste(self.R, layer, g, W / 2 + 6, (top + bot) / 2 + 6, alpha=q)

    def _cap(self, h):
        im = Image.new("RGBA", (W - 90, h + 24), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rectangle((14, 14, W - 91, h + 23), fill=(15, 15, 15, 255))
        d.rectangle((0, 0, W - 105, h + 9), fill=(255, 255, 255, 255), outline=(15, 15, 15, 255), width=7)
        return im

    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        e = eb(p, 2.2)
        lay = self.get(("ol", id(lay)), lambda: outlined(lay))
        paste(self.R, layer, lay, x, y, alpha=clamp(p * 4) * (1 - gone), scale=max(0.01, e) * (1 - 0.3 * gone), rot=rot + (1 - clamp(p * 1.3)) * 12)

    def char(self, lay): return outlined(lay, width=5, hard=(8, 9))

    def burst(self, text, size):
        R = self.R; s = size; im = Image.new("RGBA", (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        pts = [(s / 2 + math.cos(k * math.pi / 10) * (s * .48 if k % 2 == 0 else s * .34), s / 2 + math.sin(k * math.pi / 10) * (s * .48 if k % 2 == 0 else s * .34)) for k in range(20)]
        d.polygon([(x + 10, y + 12) for x, y in pts], fill=(15, 15, 15, 255))
        d.polygon(pts, fill=(255, 255, 255, 255), outline=(15, 15, 15, 255), width=7)
        lines = text.split("\n")
        fs = int(s * .2)
        while fs > 20 and max(self.font_("Bangers-Regular.woff", fs).getlength(l) for l in lines) > s * .56: fs -= 2
        f = self.font_("Bangers-Regular.woff", fs)
        for j, ln in enumerate(lines):
            d.text((s / 2, s / 2 + (j - (len(lines) - 1) / 2) * fs * 1.05), ln, font=f, fill=rgba(self.key), anchor="mm", stroke_width=0)
        return im

    def overlay(self, img, t, bounds, n, dur):
        d = ImageDraw.Draw(img)
        d.rectangle((0, 0, W, 34), fill=(15, 15, 15, 255)); d.rectangle((0, H - 34, W, H), fill=(15, 15, 15, 255))
        d.rectangle((0, 0, 34, H), fill=(15, 15, 15, 255)); d.rectangle((W - 34, 0, W, H), fill=(15, 15, 15, 255))
        if self.label:
            f = self.font_("Bangers-Regular.woff", 44); tw = f.getlength(self.label)
            x1 = W - 70; x0 = x1 - tw - 50
            d.polygon([(x0 + 10, 100), (x1 + 10, 92), (x1 + 4, 160), (x0 + 14, 166)], fill=(15, 15, 15, 255))
            d.polygon([(x0, 92), (x1, 84), (x1 - 6, 150), (x0 + 4, 156)], fill=rgba(self.key), outline=(15, 15, 15, 255))
            d.text(((x0 + x1) / 2, 121), self.label, font=f, fill=(255, 255, 255, 255), anchor="mm")
        for i in range(1, n):  # diagonal slash wipe (slow enough to read as a transition, not a cut)
            q = prog(t, bounds[i] - 0.6, 1.2)
            if 0 < q < 1:
                a, b = eio(clamp(q * 2)), eio(clamp(q * 2 - 1))
                xa, xb = (W + 700) * a, (W + 700) * b
                d.polygon([(xb, 0), (xa, 0), (xa - 700, H), (xb - 700, H)], fill=(15, 15, 15, 255))
                d.polygon([(xa - 40, 0), (xa, 0), (xa - 700, H), (xa - 740, H)], fill=(255, 255, 255, 255))

    def thumb_head_backdrop(self, img, box):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        x0, y0, x1, y1 = box
        d.rectangle((x0 + 16, y0 + 16, x1 + 16, y1 + 16), fill=(15, 15, 15, 255))
        d.rectangle(box, fill=(255, 255, 255, 255), outline=(15, 15, 15, 255), width=8)
        img.alpha_composite(lay)
    def thumb_icon(self, ic): return outlined(ic)
    def thumb_base(self): return self.field(0)
    def logo(self, img, A): paste(self.R, img, A.logo, 120, 130)


# ====================================================================== DOODLE
class Doodle(Theme):
    """Sketchbook: white dotted paper, blue-ink handwriting, highlighter keywords, props drawn on with a
    reveal stroke and 'boiling' line jitter, ink stickman, hand-drawn underline and scribble accents."""
    name = "doodle"
    font = "Kalam-Bold.ttf"; size_max = 80; lh = 1.2
    INKC = (28, 40, 96)
    text_ink = INKC; ghost = (196, 200, 214); key = (210, 50, 60)
    palette = dict(INK=(28, 40, 96), BROWN=(28, 40, 96), CREAM=(255, 255, 255), PAPER=(252, 251, 246), GHOST=(170, 175, 195),
                   ACC=[(210, 50, 60), (30, 120, 200), (30, 150, 100), (240, 170, 30)], GREEN=(30, 150, 100), GOLD=(240, 170, 30), RED=(210, 50, 60))
    end_disc = (255, 248, 200); end_title = INKC; end_sub = (210, 50, 60); pill = (30, 120, 200)
    thumb_font = "Kalam-Bold.ttf"; thumb_ink = INKC; thumb_key = (210, 50, 60); thumb_sub = (30, 120, 200)

    def base(self):
        rng = np.random.default_rng(5)
        a = np.full((H, W, 3), (252, 251, 246), np.float32) + rng.normal(0, 2.2, (H, W, 1))
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert("RGBA"); d = ImageDraw.Draw(im)
        for y in range(40, H, 48):
            for x in range(36, W, 48): d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(205, 212, 228, 255))
        # spiral binding holes on the left edge
        for y in range(120, H - 60, 120):
            d.ellipse((14, y - 14, 42, y + 14), fill=(230, 230, 236, 255), outline=(190, 194, 206, 255), width=3)
        return im

    def bg(self, t, bounds, end_t): return self.get("base", self.base).copy()

    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u <= 0: return
        hl = Image.new("RGBA", layer.size, (0, 0, 0, 0)); hd = ImageDraw.Draw(hl)
        w = (wl + 14) * eo(u)
        hd.polygon([(x - 7, y + size * .42), (x - 7 + w, y + size * .38), (x - 7 + w, y + size * 1.14), (x - 7, y + size * 1.18)], fill=(255, 232, 70, 140))
        layer.alpha_composite(hl)

    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        # draw-on: reveal left->right with a soft edge, then boil (1-2 px jitter every 4 frames)
        q = eio(clamp(p * 1.25))
        if q < 1:
            w_, h_ = lay.size
            m = np.clip((np.arange(w_)[None, :] - (w_ + 60) * q + 60) / -60.0, 0, 1)
            m = (np.broadcast_to(m, (h_, w_)) * 255).astype(np.uint8)
            a = np.minimum(np.asarray(lay.getchannel("A")), m)
            lay = lay.copy(); lay.putalpha(Image.fromarray(a))
        b = int(t * 30) // 4
        jx, jy = math.sin(b * 12.9898 + k) * 1.6, math.cos(b * 78.233 + k) * 1.6
        paste(self.R, layer, lay, x + jx, y + jy, alpha=1 - gone, scale=1 - .2 * gone, rot=rot + math.sin(b * 3.1 + k) * .6)

    @property
    def thumb_icon_x(self): return 740
    def thumb_extra(self, img, th):
        sm = self.R.stickman("point", "smile", 0.3, False, 1.0, False, 2)
        paste(self.R, img, sm, 250, 1560 - sm.height / 2 + 30)

    def overlay(self, img, t, bounds, n, dur):
        if self.label:
            d = ImageDraw.Draw(img); f = self.font_("Kalam-Bold.ttf", 40); tw = f.getlength(self.label)
            x1 = W - 70; x0 = x1 - tw - 40
            d.polygon([(x0, 96), (x1, 90), (x1 + 4, 150), (x0 - 4, 156)], fill=(255, 232, 70, 200))
            d.text(((x0 + x1) / 2, 120), self.label, font=f, fill=rgba(self.INKC), anchor="mm")



# ====================================================================== INFOGRAPHIC
class Infographic(Corporate):
    """Data explainer: blueprint grid, numbered fact badge per scene ("FAKTA 1/3"), teal/coral/yellow flat
    palette, thick marker underline on keywords, bar-slide transition. Stickman allowed (show_chars)."""
    name = "infographic"
    NAVY = (20, 40, 60); BLUE = (0, 150, 160); TEAL = (0, 150, 160); AMBER = (255, 190, 40); CORAL = (240, 100, 80)
    text_ink = NAVY; ghost = (185, 196, 206); key = (0, 140, 150)
    palette = dict(INK=(20, 40, 60), BROWN=(20, 40, 60), CREAM=(255, 255, 255), PAPER=(240, 245, 247), GHOST=(160, 172, 182),
                   ACC=[(0, 150, 160), (255, 190, 40), (240, 100, 80), (90, 110, 200)], GREEN=(0, 150, 160), GOLD=(255, 190, 40), RED=(240, 100, 80))
    end_disc = (224, 244, 244); end_title = NAVY; end_sub = (240, 100, 80); pill = (0, 150, 160)
    thumb_ink = (255, 255, 255); thumb_key = (255, 200, 60); thumb_sub = NAVY

    def base(self):
        im = Image.new("RGBA", (W, H), (240, 245, 247, 255)); d = ImageDraw.Draw(im)
        for x in range(0, W, 60): d.line((x, 0, x, H), fill=(222, 232, 236, 255), width=2 if x % 240 else 3)
        for y in range(0, H, 60): d.line((0, y, W, y), fill=(222, 232, 236, 255), width=2 if y % 240 else 3)
        return im

    def bg(self, t, bounds, end_t): return self.get("base", self.base).copy()

    def _card(self, h):
        im = Image.new("RGBA", (W - 100, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, W - 101, h - 1), 26, fill=(255, 255, 255, 255), outline=rgba(self.NAVY), width=4)
        d.rounded_rectangle((0, 0, W - 101, 14), 7, fill=rgba(self.TEAL))
        return im

    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u > 0: d.rounded_rectangle((x - 4, y + size * 1.02, x - 4 + (wl + 8) * eo(u), y + size * 1.02 + 12), 6, fill=rgba(self.AMBER))

    def overlay(self, img, t, bounds, n, dur):
        d = ImageDraw.Draw(img)
        content = [i for i in range(n) if i + 1 < len(bounds) and bounds[i + 1] - bounds[i] < 900]
        nscene = max(1, sum(1 for i in range(n - 1)) if n > 1 else 1)
        i = 0
        while i + 1 < n and t >= bounds[i + 1]: i += 1
        if i < n - 1 or n == 1:
            f = self.font_("Poppins-ExtraBold.ttf", 30)
            lab = f"{self.label}  {i + 1}/{n - 1}" if self.label else f"{i + 1}/{n - 1}"
            tw = f.getlength(lab)
            d.rounded_rectangle((W - 70 - tw - 50, 92, W - 70, 146), 12, fill=rgba(self.NAVY))
            d.text((W - 70 - (tw + 50) / 2, 119), lab, font=f, fill=rgba(self.AMBER), anchor="mm")
        for k in range(1, n):  # three bars slide across at each scene change
            q = prog(t, bounds[k] - 0.5, 1.0)
            if 0 < q < 1:
                for j, c in enumerate((self.TEAL, self.AMBER, self.NAVY)):
                    qq = clamp(q * 1.3 - j * 0.15)
                    a, b = eio(clamp(qq * 2)), eio(clamp(qq * 2 - 1))
                    y0 = j * H / 3
                    d.rectangle((W * b, y0, W * a, y0 + H / 3 + 1), fill=rgba(c))

    def thumb_base(self):
        img = self.base().copy(); d = ImageDraw.Draw(img)
        d.rounded_rectangle((50, 230, W - 50, 880), 30, fill=rgba(self.NAVY))
        d.rounded_rectangle((50, 230, W - 50, 250), 10, fill=rgba(self.AMBER))
        return img


def dip(img, t, bounds, n, col, half=0.3):
    """Dip to a solid colour around each scene change (alpha peaks at the boundary)."""
    for i in range(1, n):
        q = 1 - abs(t - bounds[i]) / half
        if q > 0:
            img.alpha_composite(Image.new("RGBA", img.size, rgba(col, 255 * eio(q))))


def label_chip(img, R, text, font, fg, bg, outline=None, radius=27):
    if not text: return
    d = ImageDraw.Draw(img); f = R.font(font, 30); tw = f.getlength(text)
    d.rounded_rectangle((W - 70 - tw - 50, 92, W - 70, 146), radius, fill=rgba(bg), outline=rgba(outline) if outline else None, width=2)
    d.text((W - 70 - (tw + 50) / 2, 119), text, font=f, fill=rgba(fg), anchor="mm")


# ====================================================================== MINIMALIST
class Minimalist(Theme):
    """Warm white, one accent, lots of empty space, thin rules, no boxes. Dip-to-background transitions."""
    vignette_ok = False
    name = "minimalist"
    font = "Poppins-SemiBold.ttf"; size_max = 70; maxh = 440; text_y = 280
    ACC_ = (16, 140, 110)
    text_ink = (17, 24, 39); ghost = (205, 205, 200); key = ACC_
    palette = dict(INK=(17, 24, 39), BROWN=(17, 24, 39), CREAM=(255, 255, 255), PAPER=(245, 245, 244), GHOST=(170, 170, 170),
                   ACC=[(16, 140, 110), (230, 170, 60), (60, 110, 200), (200, 80, 70)], GREEN=(16, 140, 110), GOLD=(220, 170, 60), RED=(210, 80, 70))
    end_disc = (234, 244, 240); end_title = (17, 24, 39); end_sub = (16, 140, 110); pill = (17, 24, 39)
    thumb_ink = (17, 24, 39); thumb_key = ACC_; thumb_sub = (110, 110, 110)

    def bg(self, t, bounds, end_t): return self.get("b", lambda: Image.new("RGBA", (W, H), (245, 245, 244, 255))).copy()
    def panel(self, layer, y0, th, q):
        d = ImageDraw.Draw(layer)
        d.line((W / 2 - 60 * q, y0 - 46, W / 2 + 60 * q, y0 - 46), fill=rgba(self.ACC_), width=4)
    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u > 0: d.line((x, y + size * 1.18, x + wl * eo(u), y + size * 1.18), fill=rgba(self.ACC_), width=3)
    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        e = eo(p)
        paste(self.R, layer, lay, x, y + (1 - e) * 40, alpha=clamp(p * 1.6) * (1 - gone), scale=1 - 0.1 * gone, rot=rot)
    def overlay(self, img, t, bounds, n, dur):
        dip(img, t, bounds, n, (245, 245, 244), 0.45)
        if self.label:
            d = ImageDraw.Draw(img); f = self.font_("Poppins-Medium.ttf", 28)
            d.text((W - 70, 119), self.label, font=f, fill=(120, 120, 120, 255), anchor="rm")
            d.line((W - 70 - f.getlength(self.label), 142, W - 70, 142), fill=rgba(self.ACC_), width=2)
    def thumb_head_backdrop(self, img, box):
        d = ImageDraw.Draw(img); d.line((W / 2 - 70, box[1] + 10, W / 2 + 70, box[1] + 10), fill=rgba(self.ACC_), width=5)


# ====================================================================== SWISS / EDITORIAL
class Swiss(Theme):
    """International style: off-white, black, one red, strict grid, rules, big numerals, left-aligned bold text,
    straight wipes along the grid."""
    vignette_ok = False
    name = "swiss"
    font = "Poppins-ExtraBold.ttf"; size_max = 76; maxw = 900; maxh = 470; text_y = 300; align = "left"; lh = 1.14
    RED_ = (220, 38, 38)
    text_ink = (10, 10, 10); ghost = (200, 198, 192); key = RED_
    palette = dict(INK=(10, 10, 10), BROWN=(10, 10, 10), CREAM=(255, 255, 255), PAPER=(246, 244, 238), GHOST=(150, 150, 150),
                   ACC=[(220, 38, 38), (10, 10, 10), (40, 90, 200), (230, 170, 30)], GREEN=(30, 130, 90), GOLD=(230, 170, 30), RED=(220, 38, 38))
    end_disc = (236, 232, 222); end_title = (10, 10, 10); end_sub = RED_; pill = RED_
    thumb_ink = (10, 10, 10); thumb_key = RED_; thumb_sub = (10, 10, 10)

    def base(self):
        im = Image.new("RGBA", (W, H), (246, 244, 238, 255)); d = ImageDraw.Draw(im)
        for k in range(1, 12):
            x = 90 + k * (W - 180) / 12; d.line((x, 0, x, H), fill=(234, 231, 223, 255), width=1)
        d.line((90, 230, W - 90, 230), fill=(10, 10, 10, 255), width=3)
        d.line((90, H - 150, W - 90, H - 150), fill=(10, 10, 10, 255), width=2)
        d.rectangle((W - 90 - 60, H - 150 - 60, W - 90, H - 150), fill=rgba(self.RED_))
        return im
    def bg(self, t, bounds, end_t): return self.get("b", self.base).copy()
    def key_deco(self, d, layer, x, y, wl, size, u, col): pass
    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        e = eo(p)
        paste(self.R, layer, lay, x + (1 - e) * 90, y, alpha=clamp(p * 2) * (1 - gone), scale=1, rot=rot)
    def overlay(self, img, t, bounds, n, dur):
        d = ImageDraw.Draw(img)
        i = 0
        while i + 1 < n and t >= bounds[i + 1]: i += 1
        f = self.font_("Poppins-SemiBold.ttf", 26)
        if i < n - 1:
            d.text((200, 196), f"{i + 1:02d} / {n - 1:02d}", font=self.font_("Poppins-ExtraBold.ttf", 30), fill=rgba(self.RED_), anchor="ls")
        if self.label: d.text((W - 90, 196), self.label.upper(), font=f, fill=(10, 10, 10, 255), anchor="rs")
        d.text((90, H - 112), "BELAJAR SEJARAH ISLAM", font=f, fill=(10, 10, 10, 255), anchor="lm")
        for k in range(1, n):  # red block wipes down along the grid
            q = prog(t, bounds[k] - 0.5, 1.0)
            if 0 < q < 1:
                a, b = eio(clamp(q * 2)), eio(clamp(q * 2 - 1))
                d.rectangle((0, H * b, W, H * a), fill=rgba(self.RED_))
    def logo(self, img, A): paste(self.R, img, A.make_logo(110) if False else A.logo, 105, 118)
    def thumb_head_backdrop(self, img, box):
        d = ImageDraw.Draw(img); d.rectangle((90, box[1] - 10, 150, box[1] + 50), fill=rgba(self.RED_))


# ====================================================================== FLAT DESIGN
class Flat(Theme):
    """Bright solid colour field per scene, floating flat shapes, rounded white card, pop + float props,
    circular iris transition."""
    vignette_ok = False
    name = "flat"
    font = "Poppins-ExtraBold.ttf"; size_max = 72; maxh = 450
    FIELDS = [(255, 214, 120), (140, 214, 200), (255, 170, 150), (170, 190, 255)]
    SHAPES = [(255, 120, 90), (60, 170, 160), (80, 110, 220), (255, 196, 60)]
    text_ink = (40, 44, 60); ghost = (200, 200, 210); key = (240, 90, 70)
    palette = dict(INK=(40, 44, 60), BROWN=(40, 44, 60), CREAM=(255, 255, 255), PAPER=(255, 250, 240), GHOST=(160, 160, 170),
                   ACC=[(240, 90, 70), (60, 170, 160), (80, 110, 220), (255, 196, 60)], GREEN=(60, 170, 160), GOLD=(255, 196, 60), RED=(240, 90, 70))
    end_bg = (255, 214, 120); end_disc = (255, 255, 255); end_title = (40, 44, 60); end_sub = (240, 90, 70); pill = (240, 90, 70)
    thumb_ink = (40, 44, 60); thumb_key = (240, 90, 70); thumb_sub = (40, 44, 60)

    def scene_of(self, t, bounds):
        i = 0
        while i + 1 < len(bounds) and t >= bounds[i + 1]: i += 1
        return i
    def bg(self, t, bounds, end_t):
        i = self.scene_of(t, bounds)
        col = self.FIELDS[i % 4]
        if i + 1 < len(bounds) - 1:  # smooth colour crossfade into the next scene (no full-screen flash)
            q = eio(prog(t, bounds[i + 1] - 0.45, 0.9))
            if q > 0: col = tuple(int(a + (b - a) * q) for a, b in zip(col, self.FIELDS[(i + 1) % 4] if i + 1 < len(bounds) - 2 else (self.end_bg or col)))
        if i > 0 and t < bounds[i] + 0.45:
            q = eio(prog(t, bounds[i] - 0.45, 0.9)); prev = self.FIELDS[(i - 1) % 4]
            col = tuple(int(a + (b - a) * q) for a, b in zip(prev, col))
        img = Image.new("RGBA", (W, H), rgba(col)); d = ImageDraw.Draw(img)
        sp = [(80, 900, 70, 0), (990, 1000, 50, 1), (120, 1780, 90, 2), (960, 1700, 60, 3), (540, 1860, 40, 0)]
        for k, (x, y, r, c) in enumerate(sp):
            yy = y + math.sin(t * 1.2 + k) * 14; col = self.SHAPES[(c + i) % 4]
            if k % 2: d.rounded_rectangle((x - r, yy - r, x + r, yy + r), r // 3, fill=rgba(col))
            else: d.ellipse((x - r, yy - r, x + r, yy + r), fill=rgba(col))
        return img
    def panel(self, layer, y0, th, q):
        top, bot = int(y0 - 50), int(y0 + th + 30)
        d = ImageDraw.Draw(layer)
        d.rounded_rectangle((50, top + 10, W - 50, bot + 10), 44, fill=(0, 0, 0, int(28 * q)))
        d.rounded_rectangle((50, top, W - 50, bot), 44, fill=(255, 255, 255, int(255 * q)))
    def key_deco(self, d, layer, x, y, wl, size, u, col): pass
    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        e = eb(p, 2.0)
        paste(self.R, layer, lay, x, y + math.sin(t * 2 + k) * 8, alpha=clamp(p * 3) * (1 - gone), scale=max(0.01, e) * (1 - 0.3 * gone), rot=rot + math.sin(t * 1.5 + k) * 2)
    def overlay(self, img, t, bounds, n, dur):
        label_chip(img, self.R, self.label, "Poppins-ExtraBold.ttf", (255, 255, 255), (40, 44, 60))
        d = ImageDraw.Draw(img)
    def thumb_base(self): return self.bg(0.0, [0, 99, 999], None)
    def thumb_head_backdrop(self, img, box):
        d = ImageDraw.Draw(img); d.rounded_rectangle((box[0], box[1] + 10, box[2], box[3] + 10), 44, fill=(0, 0, 0, 30))
        d.rounded_rectangle(box, 44, fill=(255, 255, 255, 255))


# ====================================================================== MEMPHIS
class Memphis(Theme):
    """Cream field, slowly rotating zigzags/squiggles/dots/triangles in the margins, bold black text on a
    white card with black border and pink offset shadow, yellow iris transition."""
    vignette_ok = False
    name = "memphis"
    font = "Poppins-ExtraBold.ttf"; size_max = 72; maxh = 450
    PINK = (255, 105, 150); YEL = (255, 205, 40); TEAL_ = (0, 175, 165); COB = (40, 70, 200)
    text_ink = (15, 15, 15); ghost = (190, 190, 190); key = COB
    palette = dict(INK=(15, 15, 15), BROWN=(15, 15, 15), CREAM=(255, 255, 255), PAPER=(252, 244, 228), GHOST=(150, 150, 150),
                   ACC=[(40, 70, 200), (255, 105, 150), (0, 175, 165), (255, 205, 40)], GREEN=(0, 175, 165), GOLD=(255, 205, 40), RED=(255, 105, 150))
    end_disc = (255, 255, 255); end_title = (15, 15, 15); end_sub = PINK; pill = COB
    thumb_ink = (15, 15, 15); thumb_key = COB; thumb_sub = (15, 15, 15)

    def deco(self, t):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        for y in range(1010, 1180, 34):  # dot grid left of the stage
            for x in range(70, 240, 34): d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(15, 15, 15, 255))
        zz = [(760 + k * 34, 880 + (0 if k % 2 else 30) + math.sin(t * 1.5) * 6) for k in range(8)]
        d.line(zz, fill=rgba(self.PINK), width=12, joint="curve")
        sq = [(80 + k * 10, 1830 + math.sin(k * .5 + t * 2) * 22) for k in range(40)]
        d.line(sq, fill=rgba(self.TEAL_), width=12, joint="curve")
        a = t * 0.4
        tri = [(950 + math.cos(a + k * 2.094) * 70, 1780 + math.sin(a + k * 2.094) * 70) for k in range(3)]
        d.polygon(tri, fill=rgba(self.YEL), outline=(15, 15, 15, 255), width=5)
        d.pieslice((-90, 1250, 110, 1450), 270, 450, fill=rgba(self.COB))
        d.ellipse((W - 60, 1380, W + 80, 1520), outline=rgba(self.PINK), width=14)
        return im
    def bg(self, t, bounds, end_t):
        img = self.get("b", lambda: Image.new("RGBA", (W, H), (252, 244, 228, 255))).copy()
        img.alpha_composite(self.deco(t)); return img
    def panel(self, layer, y0, th, q):
        top, bot = int(y0 - 50), int(y0 + th + 30)
        d = ImageDraw.Draw(layer)
        d.rectangle((62, top + 16, W - 38, bot + 16), fill=rgba(self.PINK, 255 * q))
        d.rectangle((50, top, W - 50, bot), fill=(255, 255, 255, int(255 * q)), outline=(15, 15, 15, int(255 * q)), width=6)
    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u > 0: d.rectangle((x - 4, y + size * .62, x - 4 + (wl + 8) * eo(u), y + size * 1.14), fill=rgba(self.YEL))
    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        e = eb(p, 1.8)
        paste(self.R, layer, lay, x, y + math.sin(t * 2.2 + k) * 7, alpha=clamp(p * 3) * (1 - gone), scale=max(0.01, e) * (1 - 0.3 * gone), rot=rot + math.sin(t * 1.7 + k) * 3)
    def overlay(self, img, t, bounds, n, dur):
        label_chip(img, self.R, self.label, "Poppins-ExtraBold.ttf", (15, 15, 15), self.YEL, outline=(15, 15, 15), radius=0)
        d = ImageDraw.Draw(img)
        for i in range(1, n):
            q = prog(t, bounds[i] - 0.8, 1.6)
            if 0 < q < 1:
                r = 1300 * eio(clamp(q * 2)); a = 1 - eio(clamp(q * 2 - 1))
                ir = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                ImageDraw.Draw(ir).ellipse((W / 2 - r, H / 2 - r, W / 2 + r, H / 2 + r), fill=rgba(self.YEL, 255 * a))
                img.alpha_composite(ir)
    def thumb_base(self): return self.bg(0.0, [0, 99, 999], None)
    def thumb_head_backdrop(self, img, box):
        d = ImageDraw.Draw(img); x0, y0, x1, y1 = box
        d.rectangle((x0 + 16, y0 + 16, x1 + 16, y1 + 16), fill=rgba(self.PINK))
        d.rectangle(box, fill=(255, 255, 255, 255), outline=(15, 15, 15, 255), width=7)


# ====================================================================== RETRO / VINTAGE
class Retro(Theme):
    """Aged cream paper, double frame, serif italic text, brick red + mustard, gentle film grain, vignette,
    1 px gate weave, film dissolve."""
    name = "retro"
    font = "PlayfairDisplay-Italic.ttf"; size_max = 76; maxh = 450; lh = 1.2
    BRICK = (170, 64, 40); MUST = (200, 150, 50); DARK = (60, 44, 34)
    text_ink = DARK; ghost = (205, 190, 165); key = BRICK
    palette = dict(INK=(60, 44, 34), BROWN=(60, 44, 34), CREAM=(250, 240, 220), PAPER=(234, 223, 200), GHOST=(160, 145, 125),
                   ACC=[(170, 64, 40), (200, 150, 50), (60, 120, 120), (120, 80, 50)], GREEN=(60, 120, 110), GOLD=(200, 150, 50), RED=(170, 64, 40))
    end_disc = (240, 228, 204); end_title = DARK; end_sub = BRICK; pill = BRICK
    thumb_font = "PlayfairDisplay-Italic.ttf"; thumb_ink = DARK; thumb_key = BRICK; thumb_sub = (100, 80, 60)

    def base(self):
        rng = np.random.default_rng(3)
        a = np.full((H, W, 3), (234, 223, 200), np.float32) + rng.normal(0, 5, (H, W, 1))
        yy, xx = np.mgrid[0:H, 0:W]; dd = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
        a *= (1 - 0.22 * np.clip(dd - 0.5, 0, 1))[..., None]
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert("RGBA"); d = ImageDraw.Draw(im)
        d.rectangle((28, 28, W - 28, H - 28), outline=rgba(self.DARK), width=5)
        d.rectangle((44, 44, W - 44, H - 44), outline=rgba(self.DARK), width=2)
        for (x, y) in ((44, 44), (W - 44, 44), (44, H - 44), (W - 44, H - 44)):
            d.polygon([(x, y - 14), (x + 14, y), (x, y + 14), (x - 14, y)], fill=rgba(self.BRICK))
        return im
    def bg(self, t, bounds, end_t):
        b = self.get("b", self.base); f = int(t * 30)
        dx, dy = round(math.sin(f * 0.9) * 1), round(math.cos(f * 1.3) * 1)
        img = Image.new("RGBA", (W, H), (234, 223, 200, 255)); img.alpha_composite(b, (dx, dy))
        return img
    def panel(self, layer, y0, th, q):
        d = ImageDraw.Draw(layer)
        d.line((W / 2 - 200, y0 - 40, W / 2 + 200, y0 - 40), fill=rgba(self.BRICK, 255 * q), width=2)
        d.polygon([(W / 2, y0 - 50), (W / 2 + 10, y0 - 40), (W / 2, y0 - 30), (W / 2 - 10, y0 - 40)], fill=rgba(self.BRICK, 255 * q))
    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u > 0: d.line((x, y + size * 1.25, x + wl * eo(u), y + size * 1.25), fill=rgba(self.BRICK), width=3)
    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        lay = self.get(("sep", id(lay)), lambda: self._sepia(lay))
        e = eo(p)
        paste(self.R, layer, lay, x, y + (1 - e) * 30, alpha=clamp(p * 1.5) * (1 - gone), scale=1 - .1 * gone, rot=rot)
    def _sepia(self, lay):
        a = np.asarray(lay).astype(np.float32); rgb = a[..., :3]
        g = rgb @ np.array([.3, .59, .11]); tint = np.stack([g * 1.0 + 30, g * .9 + 18, g * .72], -1)
        a[..., :3] = np.clip(rgb * .55 + tint * .45, 0, 255)
        return soft_shadow(Image.fromarray(a.astype(np.uint8), "RGBA"), off=(6, 10), blur=8, alpha=60, col=(60, 40, 20))
    def char(self, lay): return lay
    def overlay(self, img, t, bounds, n, dur):
        if self.label:
            d = ImageDraw.Draw(img); f = self.font_("Poppins-SemiBold.ttf", 28); tw = f.getlength(self.label.upper())
            x1 = W - 80; x0 = x1 - tw - 70
            d.polygon([(x0, 94), (x1, 94), (x1 - 18, 120), (x1, 146), (x0, 146), (x0 + 18, 120)], fill=rgba(self.DARK))
            d.text(((x0 + x1) / 2, 120), self.label.upper(), font=f, fill=(234, 223, 200, 255), anchor="mm")
        # film grain (new each frame, low) + a rare light scratch
        rng = np.random.default_rng(int(t * 30))
        g = (rng.random((H // 4, W // 4)) * 255).astype(np.uint8)
        gi = Image.fromarray(g).resize((W, H), Image.NEAREST)
        lay = Image.new("RGBA", (W, H), (60, 40, 20, 0)); lay.putalpha(gi.point(lambda v: 18 if v > 200 else 0))
        img.alpha_composite(lay)
        if int(t * 30) % 47 < 2:
            d = ImageDraw.Draw(img); x = rng.uniform(120, W - 120)
            d.line((x, 60, x + rng.uniform(-6, 6), H - 60), fill=(255, 250, 235, 70), width=2)
        dip(img, t, bounds, n, (234, 223, 200), 0.45)


# ====================================================================== CINEMATIC
class Cinematic(Theme):
    """Dark teal-orange atmosphere, slow dolly on the backdrop, light rays, drifting dust, vignette,
    letterbox bars, elegant text with soft shadow, dip-to-black transitions."""
    name = "cinematic"
    font = "Poppins-Medium.ttf"; size_max = 66; maxh = 430; text_y = 300; lh = 1.28
    text_ink = (245, 238, 225); ghost = (90, 100, 110); key = (255, 176, 90)
    palette = dict(INK=(30, 26, 30), BROWN=(60, 40, 30), CREAM=(250, 240, 220), PAPER=(240, 228, 205), GHOST=(150, 140, 130),
                   ACC=[(240, 150, 70), (60, 150, 160), (220, 90, 70), (120, 90, 170)], GREEN=(40, 130, 120), GOLD=(240, 180, 90), RED=(210, 80, 60))
    end_bg = (10, 14, 20); end_disc = (26, 34, 44); end_title = (245, 238, 225); end_sub = (255, 176, 90); pill = (200, 110, 50)
    thumb_ink = (245, 238, 225); thumb_key = (255, 176, 90); thumb_sub = (200, 210, 215)
    chars_ok = True

    def __init__(self, R, spec):
        super().__init__(R, spec)
        S = 1.12; w, h = int(W * S), int(H * S)
        g = np.linspace(0, 1, h)[:, None, None]
        top, mid, bot = np.array((8, 26, 34.)), np.array((24, 60, 70.)), np.array((150, 80, 40.))
        sky = np.where(g < .6, top + (mid - top) * (g / .6), mid + (bot - mid) * ((g - .6) / .4))
        pl = Image.fromarray(np.broadcast_to(sky, (h, w, 3)).astype(np.uint8)).convert("RGBA"); d = ImageDraw.Draw(pl)
        import papercut
        sk = papercut.skyline(np.random.default_rng(int(spec.get("pc_seed", 9))), int(h * .93), int(h * .8), w)
        d.polygon(sk, fill=(6, 12, 16, 255))
        rays = Image.new("RGBA", (w, h), (0, 0, 0, 0)); rd = ImageDraw.Draw(rays)
        for k in range(6):
            a = -0.9 + k * 0.32
            rd.polygon([(w * .5, h * .8), (w * .5 + math.sin(a) * 2600 - 50, h * .8 - math.cos(a) * 2600), (w * .5 + math.sin(a) * 2600 + 50, h * .8 - math.cos(a) * 2600)], fill=(255, 190, 120, 16))
        pl.alpha_composite(rays.filter(ImageFilter.GaussianBlur(24)))
        self.plate = pl; self.S = S
        yy, xx = np.mgrid[0:H, 0:W]; dd = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
        v = np.zeros((H, W, 4), np.uint8); v[..., 3] = (np.clip(dd - .55, 0, 1) / .8 * 200).astype(np.uint8)
        self.vig = Image.fromarray(v, "RGBA")
        rng = np.random.default_rng(4)
        self.dust = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(1.5, 3.5), rng.uniform(6, 16)) for _ in range(50)]

    def bg(self, t, bounds, end_t):
        z = 1 + 0.08 * eio(clamp(t / 40))  # slow dolly, float precision
        cw, ch = W * self.S / (self.S * z) * 1.0, H / z
        cw = W / z; ch = H / z
        cx, cy = self.plate.width / 2, self.plate.height * .55
        img = self.plate.transform((W, H), Image.EXTENT, (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2), Image.BICUBIC)
        d = ImageDraw.Draw(img)
        for (x, y, r, sp) in self.dust:
            yy = (y - t * sp) % H; d.ellipse((x - r, yy - r, x + r, yy + r), fill=(255, 220, 170, 60))
        img.alpha_composite(self.vig)
        return img
    def panel(self, layer, y0, th, q):
        sh = self.get(("sh", int(th)), lambda: Image.new("RGBA", (W, int(th + 200)), (0, 0, 0, 0)))
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).rectangle((0, y0 - 60, W, y0 + th + 40), fill=(0, 0, 0, int(110 * q)))
        layer.alpha_composite(lay.filter(ImageFilter.GaussianBlur(40)))
    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u > 0: d.line((x, y + size * 1.22, x + wl * eo(u), y + size * 1.22), fill=rgba(self.key, 200), width=2)
    def char(self, lay): return outlined(lay, width=3, col=(240, 220, 190), hard=(0, 0))
    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        lay = self.get(("gl", id(lay)), lambda: soft_shadow(lay, off=(0, 0), blur=26, alpha=120, col=(255, 190, 120)))
        e = eo(clamp(p * .8))
        paste(self.R, layer, lay, x, y + (1 - e) * 30, alpha=clamp(p * 1.2) * (1 - gone), scale=0.96 + .04 * e, rot=rot)
    def overlay(self, img, t, bounds, n, dur):
        dip(img, t, bounds, n, (0, 0, 0), 0.45)
        d = ImageDraw.Draw(img); bar = 110
        d.rectangle((0, 0, W, bar), fill=(0, 0, 0, 255)); d.rectangle((0, H - bar, W, H), fill=(0, 0, 0, 255))
        if self.label:
            f = self.font_("Poppins-Medium.ttf", 26)
            d.text((W - 70, bar + 60), " ".join(self.label.upper()), font=f, fill=(230, 220, 200, 200), anchor="rm")
    def logo(self, img, A): paste(self.R, img, A.logo, 105, 110 + 70)
    def thumb_head_backdrop(self, img, box):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).rectangle((0, box[1] - 20, W, box[3] + 20), fill=(0, 0, 0, 120))
        img.alpha_composite(lay.filter(ImageFilter.GaussianBlur(30)))


THEMES = {c.name: c for c in (Corporate, Parallax, Comic, Doodle, Infographic, Minimalist, Swiss, Flat, Memphis, Retro, Cinematic)}
def make(R, spec): return THEMES[spec["theme"]](R, spec)
