"""Facebook cover 1640x624 + profile 720x720, same branding as the YouTube banner.
Mobile shows only the centre ~1110x624 (x 265..1375); keep everything important there.
Run: python3 channel/facebook/make_fb.py"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, ROOT)
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import render2 as R

W, H = 1640, 624
MX0, MX1 = (W - 1110) // 2, (W + 1110) // 2   # mobile-visible band

def cutout(box):
    """Cut a character out of the character sheet: flood the panel colour from the crop edges -> transparent."""
    sheet = Image.open(os.path.join(ROOT, "assets", "characters", "character_sheet.png")).convert("RGB")
    im = sheet.crop(box); w, h = im.size
    mark = (255, 0, 255)
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (0, h // 2), (w - 1, h // 2)):
        if im.getpixel((x, y)) != mark: ImageDraw.floodfill(im, (x, y), mark, thresh=18)
    a = np.array(im); hit = np.all(a == mark, axis=-1); a[hit] = (225, 227, 221); alpha = np.where(hit, 0, 255).astype(np.uint8)
    out = Image.fromarray(a).convert("RGBA"); out.putalpha(Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(0.8)))
    return out.crop(out.getbbox())

def paper(w, h, seed=11):
    rng = np.random.default_rng(seed)
    noise = np.array(Image.fromarray((rng.random((8, 20)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    tex = np.array(R.PAPER, np.float32)[None, None] * (0.96 + 0.05 * noise[..., None])
    xs = np.linspace(-1, 1, w)[None, :]; ys = np.linspace(-1, 1, h)[:, None]
    tex *= (1 - 0.18 * np.clip(xs ** 2 * 0.6 + ys ** 2 * 0.6, 0, 1))[..., None]
    img = Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
    pat = R.new(w, h); d = ImageDraw.Draw(pat)
    for yy in range(0, h + 160, 160):
        for xx in range(0, w + 160, 160):
            d.polygon(R.star_pts(xx, yy, 36, 25, 8, math.pi / 8), outline=R.rgba(R.BROWN, 16), width=2)
    img.alpha_composite(pat); return img

def shadowed(img, layer, x, y, blur=8, off=(6, 10), a=70):
    pad = blur * 3; sh = Image.new("RGBA", (layer.width + 2 * pad, layer.height + 2 * pad), (0, 0, 0, 0))
    m = Image.new("L", sh.size, 0); m.paste(layer.getchannel("A").point(lambda v: v * a // 255), (pad, pad)); sh.putalpha(m)
    sh = sh.filter(ImageFilter.GaussianBlur(blur)); img.alpha_composite(sh, (int(x + off[0] - pad), int(y + off[1] - pad))); img.alpha_composite(layer, (int(x), int(y)))

def cover():
    img = paper(W, H); d = ImageDraw.Draw(img)
    R.paste(img, R._glow(420), W / 2, H / 2, alpha=0.9)
    for y in (34, H - 34):   # ornamental bands like the video frame
        d.line((0, y, W, y), fill=R.rgba(R.BROWN), width=5)
        d.line((0, y + (9 if y > H / 2 else -9), W, y + (9 if y > H / 2 else -9)), fill=R.rgba(R.GOLD), width=2)
        for x in range(60, W, 230): d.polygon(R.star_pts(x, y, 15, 9, 8, math.pi / 8), fill=R.rgba(R.BROWN), outline=R.rgba(R.GOLD))
    # characters (from the approved character sheet), inside the mobile band
    rahman = cutout((60, 720, 480, 1360)); hasan = cutout((80, 2000, 480, 2680))
    for ch, cx, flip in ((rahman, MX0 + 95, False), (hasan, MX1 - 95, True)):
        ch = ch.transpose(Image.FLIP_LEFT_RIGHT) if flip else ch
        s = 420 / ch.height; ch = ch.resize((int(ch.width * s), 420), Image.LANCZOS)
        sh = R.new(W, H); ImageDraw.Draw(sh).ellipse((cx - 80, H - 90, cx + 80, H - 70), fill=(0, 0, 0, 50)); img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4)))
        shadowed(img, ch, cx - ch.width / 2, H - 80 - ch.height, blur=6, off=(5, 6), a=45)
    # decorations outside the mobile band (desktop only)
    for name, x0, y0, sz, rot in (("mosque", 120, 300, 170, 0), ("moon", 70, 120, 80, -8), ("quran", 1530, 330, 130, 6), ("scroll", 1560, 140, 95, 8)):
        R.paste(img, R.icon(name, sz, 1.0), x0, y0, rot=rot)
    # centre block: logo + title + tagline + pill
    logo = Image.open(os.path.join(ROOT, "assets", "logo.png")).convert("RGBA"); logo.putalpha(logo.getchannel("A").point(lambda v: 0 if v < 60 else v)); logo.thumbnail((150, 150), Image.LANCZOS)
    cx = W / 2
    shadowed(img, logo, cx - logo.width / 2, 70)
    words = [("Belajar", False), ("Sejarah", True), ("Islam", False)]; full = "Belajar Sejarah Islam"
    for fs in range(104, 60, -2):
        f = R.font(R.F_HAND, fs)
        if f.getlength(full) <= 680: break
    tw = f.getlength(full); x = cx - tw / 2; y = 330 - fs * 1.15
    for w_, key in words:
        col = R.ACC[0] if key else R.INK
        d.text((x + 3, y + 4), w_, font=f, fill=(0, 0, 0, 45)); d.text((x, y), w_, font=f, fill=R.rgba(col))
        if key: R.wavy(d, x, x + f.getlength(w_), y + fs * 1.22, 5, R.rgba(R.ACC[0]), 7)
        x += f.getlength(w_ + " ")
    ft = R.font(R.F_HAND, 40); tag = "Kisah & hikmah Islam dalam 1 menit"
    d.text((cx, 382), tag, font=ft, fill=R.rgba(R.ACC[2]), anchor="mm")
    fp = R.font(R.F_POP, 24); txt = "VIDEO BARU SETIAP HARI"
    pw = fp.getlength(txt) + 70; px, py = cx - pw / 2, 428
    d.rounded_rectangle((px, py, px + pw, py + 54), radius=27, fill=R.rgba(R.GREEN))
    d.text((cx, py + 27), txt, font=fp, fill=(255, 255, 255, 255), anchor="mm")
    print("tagline w", ft.getlength(tag), "pill w", pw, "title w", tw, "fs", fs, "text band", MX0 + 210, MX1 - 210)
    img.convert("RGB").save(os.path.join(HERE, "facebook-cover-1640x624.png"), optimize=True)
    pv = img.copy(); dp = ImageDraw.Draw(pv); dp.rectangle((MX0, 0, MX1, H - 1), outline=(255, 0, 0, 255), width=4)
    pv.convert("RGB").save(os.path.join(HERE, "cek-area-aman-cover.png"))

def profile():
    src = Image.open(os.path.join(os.path.dirname(HERE), "foto-profil-800x800.png")).convert("RGB")
    # FB crops to a circle and shows it small: zoom the emblem a bit so it fills the circle
    c = src.crop((70, 70, 730, 730)).resize((720, 720), Image.LANCZOS); c.save(os.path.join(HERE, "facebook-foto-profil-720x720.png"))
    pv = c.copy().convert("RGBA"); m = Image.new("L", c.size, 0); ImageDraw.Draw(m).ellipse((0, 0, 719, 719), fill=255)
    bg = Image.new("RGBA", c.size, (255, 255, 255, 255)); bg.paste(pv, (0, 0), m); bg.convert("RGB").save(os.path.join(HERE, "cek-foto-profil-bulat.png"))

if __name__ == "__main__":
    cover(); profile()
