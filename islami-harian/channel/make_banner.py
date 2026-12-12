"""YouTube channel banner 2560x1440 in the video style (cream paper, handwriting, stickman).
Safe area (visible on every device) = centre 1546x423 -> x 507..2053, y 508..931. Run: python3 channel/make_banner.py"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import render2 as R

BW, BH = 2560, 1440
SX0, SY0, SX1, SY1 = (BW - 1546) // 2, (BH - 423) // 2, (BW + 1546) // 2, (BH + 423) // 2

def paper():
    rng = np.random.default_rng(11)
    noise = np.array(Image.fromarray((rng.random((14, 24)) * 255).astype(np.uint8)).resize((BW, BH), Image.BICUBIC), np.float32) / 255
    fine = np.array(Image.fromarray((rng.random((BH // 4, BW // 4)) * 255).astype(np.uint8)).resize((BW, BH), Image.BICUBIC), np.float32) / 255
    tex = np.array(R.PAPER, np.float32)[None, None] * (0.96 + 0.04 * noise[..., None] + 0.02 * fine[..., None])
    xs = np.linspace(-1, 1, BW)[None, :]; ys = np.linspace(-1, 1, BH)[:, None]
    tex *= (1 - 0.2 * np.clip(xs ** 2 * 0.6 + ys ** 2 * 0.7, 0, 1))[..., None]
    img = Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
    pat = R.new(BW, BH); d = ImageDraw.Draw(pat)
    for yy in range(0, BH + 200, 200):
        for xx in range(0, BW + 200, 200):
            d.polygon(R.star_pts(xx, yy, 46, 32, 8, math.pi / 8), outline=R.rgba(R.BROWN, 16), width=2)
    img.alpha_composite(pat)
    return img

def bands(img):
    # ornamental borders just outside the TV/desktop crop lines, like the video frame
    d = ImageDraw.Draw(img)
    for y in (SY0 - 40, SY1 + 40):
        d.line((0, y, BW, y), fill=R.rgba(R.BROWN), width=7)
        d.line((0, y + (12 if y > BH / 2 else -12), BW, y + (12 if y > BH / 2 else -12)), fill=R.rgba(R.GOLD), width=3)
        for x in range(80, BW, 320):
            d.polygon(R.star_pts(x, y, 22, 14, 8, math.pi / 8), fill=R.rgba(R.BROWN), outline=R.rgba(R.GOLD))

def main():
    img = paper()
    R.paste(img, R._glow(700), BW / 2, BH / 2, alpha=0.9)
    bands(img)
    d = ImageDraw.Draw(img)
    cy = BH / 2
    # logo left inside safe area
    logo = Image.open(os.path.join(os.path.dirname(HERE), "assets", "logo.png")).convert("RGBA"); logo.thumbnail((300, 300), Image.LANCZOS)
    sh = Image.new("RGBA", logo.size, (0, 0, 0, 0)); sh.putalpha(logo.getchannel("A").point(lambda v: v * 70 // 255))
    sh = sh.filter(ImageFilter.GaussianBlur(9))
    lx = SX0 + 40
    img.alpha_composite(sh, (lx + 8, int(cy - logo.height / 2) + 14)); img.alpha_composite(logo, (lx, int(cy - logo.height / 2)))
    # title (handwriting) with wavy underline on the keyword
    tx = lx + logo.width + 60
    words = [("Belajar", False), ("Sejarah", True), ("Islam", False)]
    maxw = SX1 - tx - 50
    for fs in range(160, 60, -2):
        f = R.font(R.F_HAND, fs)
        if f.getlength("Belajar Sejarah Islam") <= maxw: break
    x = tx; y = cy - 40 - fs * 1.15
    for w, key in words:
        col = R.ACC[0] if key else R.INK
        d.text((x + 4, y + 5), w, font=f, fill=(0, 0, 0, 45)); d.text((x, y), w, font=f, fill=R.rgba(col))
        if key: R.wavy(d, x, x + f.getlength(w), y + fs * 1.2, 6, R.rgba(R.ACC[0]), 9)
        x += f.getlength(w + " ")
    title_w = x - tx
    # tagline
    ft = R.font(R.F_HAND, 60)
    d.text((tx + 6, cy - 10), "Kisah & hikmah Islam dalam 1 menit", font=ft, fill=R.rgba(R.ACC[2]))
    # schedule pill
    fp = R.font(R.F_POP, 34); txt = "VIDEO BARU TIAP HARI  •  06.30 & 18.30 WIB"
    pw = fp.getlength(txt) + 90; px, py = tx, cy + 95
    d.rounded_rectangle((px, py, px + pw, py + 72), radius=36, fill=R.rgba(R.GREEN))
    d.text((px + pw / 2, py + 36), txt, font=fp, fill=(255, 255, 255, 255), anchor="mm")
    # decorations outside the safe area (desktop/TV only): stickman readers + icons
    sm = R.stickman("explain", "happy", 0.3, False, 1.05, False, 2)
    R.paste(img, sm, SX0 - 230, cy + 40)
    sm2 = R.stickman("point", "smile", 0.3, False, 1.05, True, 3)
    R.paste(img, sm2, SX1 + 230, cy + 40)
    for name, x0, y0, sz, rot in (("mosque", 300, 290, 230, 0), ("moon", 950, 250, 120, -8), ("scroll", 1650, 260, 130, 8),
                                  ("star", 2290, 290, 110, 0), ("quran", 2380, 1170, 190, 6), ("book", 180, 1180, 150, -6)):
        R.paste(img, R.icon(name, sz, 1.0), x0, y0, rot=rot)
    out = os.path.join(HERE, "banner-youtube-2560x1440.png")
    img.convert("RGB").save(out, optimize=True)
    # preview with the safe area marked (for checking only)
    pv = img.copy(); dp = ImageDraw.Draw(pv)
    dp.rectangle((SX0, SY0, SX1, SY1), outline=(255, 0, 0, 255), width=4)
    pv.convert("RGB").resize((1280, 720), Image.LANCZOS).save(os.path.join(HERE, "banner-preview-safe-area.png"))
    print(out, fs, ft.getlength("Kisah & hikmah Islam dalam 1 menit")+tx, pw+tx, "title right edge", tx + title_w, "safe right", SX1)

if __name__ == "__main__":
    main()
