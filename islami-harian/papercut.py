"""Paper Cutout theme for render2.py (spec "theme": "papercut"). Layered torn-paper scenery with soft drop shadows,
small parallax, paper-sheet text card, swinging cut-out props and a torn-paper wipe between scenes."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1080, 1920
NIGHT = (38, 44, 82); NIGHT2 = (58, 62, 108); CITY_FAR = (44, 86, 98); CITY_NEAR = (28, 60, 70)
SAND = (196, 120, 72); SAND2 = (160, 90, 58); LAMP = (246, 196, 92); MOON = (244, 226, 170); CARD = (243, 232, 206)


def _noise(w, h, seed, amt=10):
    rng = np.random.default_rng(seed)
    n = rng.normal(0, amt, (h // 3 + 1, w // 3 + 1)).astype(np.float32)
    n = np.array(Image.fromarray(n).resize((w, h), Image.BICUBIC))
    return n


def paper(poly_img_fn, w, h, color, seed, shadow=(8, 12), blur=7, sh_alpha=90):
    """Draw a filled shape (poly_img_fn(draw)) as a sheet of paper with texture and a drop shadow."""
    m = Image.new("L", (w, h), 0); poly_img_fn(ImageDraw.Draw(m))
    arr = np.zeros((h, w, 4), np.float32)
    nz = _noise(w, h, seed, 7)
    for c in range(3): arr[..., c] = np.clip(color[c] + nz, 0, 255)
    arr[..., 3] = np.array(m, np.float32)
    sheet = Image.fromarray(arr.astype(np.uint8), "RGBA")
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sh = Image.new("RGBA", (w, h), (20, 12, 8, 0)); sh.putalpha(m.point(lambda v: v * sh_alpha // 255))
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    out.alpha_composite(sh, shadow); out.alpha_composite(sheet)
    return out


def torn(pts, rng, amp=5, step=14):
    """Jitter a polygon's edges so it looks hand-cut."""
    out = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        L = math.hypot(x1 - x0, y1 - y0); n = max(1, int(L // step))
        for k in range(n):
            f = k / n
            out.append((x0 + (x1 - x0) * f + rng.uniform(-amp, amp), y0 + (y1 - y0) * f + rng.uniform(-amp, amp)))
    return out


def skyline(rng, base_y, top_y, w, kind="far"):
    """Andalusian city: domes, horseshoe-arch walls, minarets."""
    pts = [(-40, H + 40), (-40, base_y)]
    x = -40
    while x < w + 40:
        r = rng.random()
        bw = rng.uniform(70, 150)
        hgt = rng.uniform(0.25, 0.7) * (base_y - top_y)
        y = base_y - hgt
        if r < 0.3:      # minaret
            mw = rng.uniform(34, 50)
            pts += [(x, base_y - hgt * 0.4), (x, y - 120), (x + mw / 2, y - 150), (x + mw, y - 120), (x + mw, base_y - hgt * 0.4)]
            x += mw
        elif r < 0.65:   # dome
            pts += [(x, y + 30)]
            for a in np.linspace(math.pi, 0, 9):
                pts.append((x + bw / 2 + math.cos(a) * bw / 2, y + 30 - math.sin(a) * bw * 0.55))
            pts += [(x + bw, y + 30)]
            x += bw
        else:            # flat block
            pts += [(x, y + 60), (x + bw, y + 60)]
            x += bw
    pts += [(w + 40, base_y), (w + 40, H + 40)]
    return pts


class PaperScene:
    def __init__(self, seed=3):
        rng = np.random.default_rng(seed)
        # base: night sky paper
        sky = np.zeros((H, W, 3), np.float32)
        g = np.linspace(0, 1, H)[:, None]
        for c in range(3): sky[..., c] = NIGHT[c] * (1 - g) + NIGHT2[c] * g
        sky += _noise(W, H, 1, 5)[..., None]
        self.base = Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
        # layers: (image, parallax amplitude px, phase)
        self.layers = []
        stars = Image.new("RGBA", (W + 60, H), (0, 0, 0, 0)); d = ImageDraw.Draw(stars)
        for _ in range(70):
            x, y = rng.uniform(0, W + 60), rng.uniform(820, 1350); r = rng.uniform(2, 4.5)
            d.polygon([(x, y - r * 2), (x + r * .6, y - r * .6), (x + r * 2, y), (x + r * .6, y + r * .6), (x, y + r * 2), (x - r * .6, y + r * .6), (x - r * 2, y), (x - r * .6, y - r * .6)], fill=(250, 236, 190, 200))
        moon = paper(lambda dd: (dd.ellipse((20, 20, 200, 200), fill=255), dd.ellipse((70, 0, 240, 170), fill=0)), 260, 240, MOON, 5)
        stars.alpha_composite(moon, (760, 830))
        self.layers.append((stars, 6, 0.0))
        far = skyline(rng, 1500, 1260, W + 80)
        self.layers.append((paper(lambda dd: dd.polygon(torn(far, rng, 3), fill=255), W + 80, H, CITY_FAR, 6, (6, 8), 6, 70), 12, 1.0))
        near = skyline(np.random.default_rng(seed + 7), 1640, 1420, W + 120)
        nl = paper(lambda dd: dd.polygon(torn(near, rng, 3), fill=255), W + 120, H, CITY_NEAR, 7, (8, 10), 7, 90)
        dl = ImageDraw.Draw(nl)
        for _ in range(26):  # warm lit windows / street lamps
            x, y = rng.uniform(20, W + 100), rng.uniform(1560, 1700)
            if nl.getpixel((int(x), int(y)))[3] > 200:
                dl.rounded_rectangle((x, y, x + 14, y + 22), radius=6, fill=LAMP + (255,))
        self.layers.append((nl, 20, 2.0))
        ground = [(-20, 1760), (W + 20, 1730), (W + 20, H + 20), (-20, H + 20)]
        self.layers.append((paper(lambda dd: dd.polygon(torn(ground, rng, 6), fill=255), W, H, SAND, 8, (0, -6), 8, 90), 0, 0.0))
        # text card (torn cream sheet) behind the narration zone
        card = [(46, 205), (W - 46, 190), (W - 40, 760), (52, 780)]
        self.card = paper(lambda dd: dd.polygon(torn(card, rng, 4, 18), fill=255), W, H, CARD, 9, (10, 14), 10, 110)

    def frame(self, t, card=True):
        img = self.base.copy()
        for lay, amp, ph in self.layers:
            dx = -amp / 2 + amp * 0.5 * math.sin(t * 0.35 + ph) if amp else 0
            img.alpha_composite(lay, (int(round(dx - (lay.width - W) / 2)), 0)) if lay.width > W else img.alpha_composite(lay, (int(round(dx)), 0))
        if card: img.alpha_composite(self.card)
        return img


_SH = {}


def shadowed(lay, key=None, off=(9, 12), blur=6, alpha=95):
    """Cut-out look for a prop/character layer: soft drop shadow underneath."""
    k = key if key is not None else None
    if k is not None and k in _SH: return _SH[k]
    pad = 30
    out = Image.new("RGBA", (lay.width + pad * 2, lay.height + pad * 2), (0, 0, 0, 0))
    sh = Image.new("RGBA", lay.size, (20, 12, 8, 0)); sh.putalpha(lay.getchannel("A").point(lambda v: v * alpha // 255))
    out.alpha_composite(sh, (pad + off[0], pad + off[1])); out = out.filter(ImageFilter.GaussianBlur(blur))
    out.alpha_composite(lay, (pad, pad))
    if k is not None: _SH[k] = out
    return out


def wipe(img, q, seed, color=(196, 120, 72)):
    """Torn paper strip sweeping across the screen; q in 0..1."""
    if q <= 0 or q >= 1: return
    rng = np.random.default_rng(seed)
    x = -700 + q * (W + 1400)
    pts = torn([(x - 420, -60), (x + 160, -60), (x + 420, H + 60), (x - 160, H + 60)], rng, 10, 30)
    w_ = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(pts, fill=255)
    sh = Image.new("RGBA", (W, H), (20, 12, 8, 0)); sh.putalpha(m.point(lambda v: v * 90 // 255))
    w_.alpha_composite(sh.filter(ImageFilter.GaussianBlur(12)), (18, 0))
    col = Image.new("RGBA", (W, H), color + (255,)); col.putalpha(m)
    w_.alpha_composite(col)
    img.alpha_composite(w_)
