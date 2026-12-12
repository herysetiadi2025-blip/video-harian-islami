#!/usr/bin/env python3
"""Render a vertical (1080x1920, 30fps) Islamic short video from a spec.json.

Usage: python3 render.py <spec.json> <out.mp4>
Needs: piper-tts, pillow, numpy, ffmpeg, Piper voice at $PIPER_MODEL
(default: <this dir>/voice/id_ID-news_tts-medium.onnx). See README.md.
"""
import json, math, os, subprocess, sys, wave, tempfile
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")
W, H, FPS = 1080, 1920, 30
SR = 22050
VO_START = 1.0
GAP_SENT, GAP_SCENE = 0.32, 0.65
TAIL = 1.6

GOLD = (232, 184, 74)
CREAM = (250, 244, 228)
DARK = (6, 32, 24)
RED = (214, 69, 65)


def font(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), size)


# ---------------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))

def ease_out(x):
    x = clamp(x); return 1 - (1 - x) ** 3

def ease_in_out(x):
    x = clamp(x); return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2

def ease_back(x, s=1.7):
    x = clamp(x); x -= 1; return 1 + (s + 1) * x ** 3 + s * x ** 2

def prog(t, start, dur):
    return clamp((t - start) / dur)


# ---------------------------------------------------------------- audio
def tts(text, path, model):
    subprocess.run([sys.executable, "-m", "piper", "-m", model, "-f", path,
                    "--length-scale", "0.92", "--sentence-silence", "0"],
                   input=text.encode(), check=True, capture_output=True)
    with wave.open(path) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        sr = w.getframerate()
    assert sr == SR, sr
    # trim leading/trailing silence
    idx = np.where(np.abs(a) > 0.01)[0]
    if len(idx):
        a = a[max(0, idx[0] - 200): idx[-1] + 400]
    return a


def whoosh(rng, dur=0.45, vol=0.10):
    n = int(SR * dur)
    noise = rng.standard_normal(n).astype(np.float32)
    out = np.zeros(n, np.float32); y = 0.0
    for i in range(n):  # one-pole lowpass with sweeping cutoff
        k = 0.02 + 0.25 * math.sin(math.pi * i / n)
        y += k * (noise[i] - y); out[i] = y
    env = np.sin(np.linspace(0, math.pi, n)) ** 2
    return out * env * vol / (np.abs(out).max() + 1e-6)


def boom(dur=1.2, vol=0.22):
    t = np.arange(int(SR * dur)) / SR
    f = 70 * np.exp(-t * 2.5) + 38
    return (np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2) * vol).astype(np.float32)


def build_audio(spec, workdir, model):
    """Synthesize each sentence; return timeline + mixed track (float32 @ SR)."""
    rng = np.random.default_rng(7)
    t = VO_START
    timeline = []
    clips = []
    for si, sc in enumerate(spec["scenes"]):
        if si > 0:
            t += GAP_SCENE - GAP_SENT
        sents = []
        for vi, text in enumerate(sc["voice"]):
            a = tts(text, os.path.join(workdir, f"s{si}_{vi}.wav"), model)
            d = len(a) / SR
            sents.append({"text": sc.get("caption", sc["voice"])[vi] if "caption" in sc else text,
                          "start": t, "end": t + d})
            clips.append((t, a))
            t += d + GAP_SENT
        timeline.append(sents)
    last_end = timeline[-1][-1]["end"]
    dur = math.ceil(last_end + TAIL)
    track = np.zeros(int(dur * SR) + SR, np.float32)
    for st, a in clips:
        i = int(st * SR); track[i:i + len(a)] += a
    # SFX: boom at open, whoosh on each scene change
    b = boom(); track[:len(b)] += b
    for si in range(1, len(timeline)):
        st = timeline[si][0]["start"] - 0.55
        wv = whoosh(rng); i = int(st * SR); track[i:i + len(wv)] += wv
    track = track[: int(dur * SR)]
    # fade out last 0.6s
    n = int(0.6 * SR); track[-n:] *= np.linspace(1, 0, n)
    peak = np.abs(track).max()
    if peak > 0.95:
        track *= 0.95 / peak
    return timeline, dur, track


# ---------------------------------------------------------------- drawing helpers
def wrap(text, fnt, maxw):
    words, lines, cur = text.split(), [], ""
    for w_ in words:
        test = (cur + " " + w_).strip()
        if fnt.getlength(test) <= maxw or not cur:
            cur = test
        else:
            lines.append(cur); cur = w_
    if cur:
        lines.append(cur)
    return lines


def fit_font(name, text, maxw, start, minsize=40):
    s = start
    while s > minsize and font(name, s).getlength(text) > maxw:
        s -= 4
    return font(name, s)


def paste_layer(base, layer, cx, cy, alpha=1.0, scale=1.0):
    if alpha <= 0.002:
        return
    if abs(scale - 1) > 0.002:
        layer = layer.resize((max(1, int(layer.width * scale)), max(1, int(layer.height * scale))), Image.LANCZOS)
    if alpha < 0.999:
        a = layer.getchannel("A").point(lambda v: int(v * alpha))
        layer = layer.copy(); layer.putalpha(a)
    base.alpha_composite(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2)))


def text_layer(text, fnt, fill, shadow=True, words_fill=None):
    """RGBA image of one line of text; words_fill maps word index -> color."""
    bbox = fnt.getbbox(text)
    pad = 30
    w_ = int(fnt.getlength(text)) + pad * 2
    h_ = bbox[3] + pad * 2
    img = Image.new("RGBA", (w_, h_), (0, 0, 0, 0))
    if shadow:
        sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((pad, pad + 6), text, font=fnt, fill=(0, 0, 0, 150))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
    d = ImageDraw.Draw(img)
    if words_fill:
        x = pad
        for i, wd in enumerate(text.split(" ")):
            d.text((x, pad), wd, font=fnt, fill=words_fill.get(i, fill))
            x += fnt.getlength(wd + " ")
    else:
        d.text((pad, pad), text, font=fnt, fill=fill)
    return img


def star_points(cx, cy, r_out, r_in, n=8, rot=0.0):
    pts = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in
        a = rot + math.pi * i / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


# ---------------------------------------------------------------- static assets
class Assets:
    def __init__(self):
        g = np.linspace(0, 1, H)[:, None]
        top, bot = np.array([12, 66, 50]), np.array([4, 22, 17])
        grad = (top * (1 - g) + bot * g)
        xs = np.linspace(-1, 1, W)[None, :]; ys = np.linspace(-1, 1, H)[:, None]
        vig = 1 - 0.45 * np.clip(xs ** 2 * 0.8 + ys ** 2 * 0.6, 0, 1)
        arr = np.repeat(grad[:, None, :], W, axis=1) * vig[:, :, None]
        self.bg = Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")
        # tiled 8-point star lattice
        tile = 180
        pw, ph = W + tile * 3, H + tile * 3
        pat = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
        d = ImageDraw.Draw(pat)
        for yy in range(0, ph + tile, tile):
            for xx in range(0, pw + tile, tile):
                d.polygon(star_points(xx, yy, 62, 34, 8, math.pi / 8), outline=GOLD + (34,), width=2)
                d.ellipse((xx + tile / 2 - 6, yy + tile / 2 - 6, xx + tile / 2 + 6, yy + tile / 2 + 6), outline=GOLD + (26,), width=2)
        self.pattern, self.tile = pat, tile
        rng = np.random.default_rng(3)
        self.particles = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(2, 5), rng.uniform(15, 45), rng.uniform(0, 6.28)) for _ in range(45)]
        self.cache = {}

    def get(self, key, fn):
        if key not in self.cache:
            self.cache[key] = fn()
        return self.cache[key]


# ---------------------------------------------------------------- scene renderers
F_X = "Poppins-ExtraBold.ttf"; F_S = "Poppins-SemiBold.ttf"; F_M = "Poppins-Medium.ttf"


def pill(text, fnt, bg, fg, padx=34, pady=16):
    tw = int(fnt.getlength(text)); bb = fnt.getbbox(text)
    w_, h_ = tw + padx * 2, bb[3] - bb[1] + pady * 2
    img = Image.new("RGBA", (w_ + 20, h_ + 20), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((10, 10, 10 + w_, 10 + h_), radius=h_ // 2, fill=bg)
    d.text((10 + padx, 10 + pady - bb[1]), text, font=fnt, fill=fg)
    return img


def scene_hook(img, A, sc, lt, sents, out):
    tag = A.get(("tag", sc["tag"]), lambda: pill(sc["tag"], font(F_S, 38), RED + (255,), (255, 255, 255, 255)))
    p = ease_back(prog(lt, 0.15, 0.5))
    paste_layer(img, tag, W / 2, 560, alpha=clamp(p) * out, scale=0.6 + 0.4 * p)
    y = 760
    for i, word in enumerate(sc["title"]):
        fnt = A.get(("hf", word), lambda: fit_font(F_X, word, 900, 190))
        lay = A.get(("ht", word, i), lambda: text_layer(word, fnt, GOLD if i == len(sc["title"]) - 1 else CREAM))
        q = ease_out(prog(lt, 0.35 + i * 0.18, 0.55))
        zoom = 1 + 0.03 * clamp(lt / 6)
        paste_layer(img, lay, W / 2, y + (1 - q) * 90, alpha=q * out, scale=zoom)
        y += lay.height - 40
    # gold divider
    q = ease_in_out(prog(lt, 0.9, 0.6))
    d = ImageDraw.Draw(img)
    if q > 0:
        half = 160 * q
        d.rounded_rectangle((W / 2 - half, y + 10, W / 2 + half, y + 18), radius=4, fill=GOLD + (int(255 * out),))
    fnt = font(F_M, 46)
    for j, line in enumerate(wrap(sc["sub"], fnt, 820)):
        lay = A.get(("hs", line), lambda: text_layer(line, fnt, CREAM))
        q = ease_out(prog(lt, 1.1 + j * 0.1, 0.5))
        paste_layer(img, lay, W / 2, y + 90 + j * 64 + (1 - q) * 30, alpha=q * out * 0.92)


def scene_quote(img, A, sc, lt, sents, out, t):
    lab = A.get(("lab", sc["label"]), lambda: pill(sc["label"], font(F_S, 40), GOLD + (255,), DARK + (255,)))
    p = ease_back(prog(lt, 0.1, 0.5))
    paste_layer(img, lab, W / 2, 470, alpha=clamp(p) * out, scale=0.7 + 0.3 * p)
    # big decorative quote mark
    qm = A.get("qm", lambda: text_layer("“", font("PlayfairDisplay-Italic.ttf", 360), GOLD + (70,), shadow=False))
    q = ease_out(prog(lt, 0.2, 0.8))
    paste_layer(img, qm, 170, 610 - 20 * q, alpha=q * out)
    y0 = 720
    if sc.get("kicker"):
        fk = font(F_M, 44)
        for j, line in enumerate(wrap(sc["kicker"], fk, 840)):
            lay = A.get(("kk", line), lambda: text_layer(line, fk, CREAM))
            q = ease_out(prog(lt, 0.4 + j * .1, 0.5))
            paste_layer(img, lay, W / 2, y0 + j * 60 + (1 - q) * 25, alpha=q * out * 0.85)
        y0 += 150
    # quote revealed when its sentence (last one) starts
    qstart = (sents[0]["start"] + 0.3) if not sc.get("kicker") else (sents[-1]["start"] - 0.15)
    fnt = font(F_S, 74)
    lines = A.get(("ql", sc["quote"]), lambda: wrap(sc["quote"], fnt, 860))
    hl = set(w_.lower() for w_ in sc.get("hl", []))
    for j, line in enumerate(lines):
        def mk(line=line):
            wf = {i: GOLD for i, w_ in enumerate(line.split(" ")) if w_.lower() in hl}
            return text_layer(line, fnt, CREAM, words_fill=wf)
        lay = A.get(("qt", line), mk)
        q = ease_out(prog(t, qstart + j * 0.16, 0.55))
        paste_layer(img, lay, W / 2, y0 + 60 + j * 100 + (1 - q) * 50, alpha=q * out)
    # gold bar under quote
    q = ease_in_out(prog(t, qstart + 0.4, 0.7))
    if q > 0:
        yb = y0 + 60 + len(lines) * 100 + 10
        ImageDraw.Draw(img).rounded_rectangle((W / 2 - 120 * q, yb, W / 2 + 120 * q, yb + 8), radius=4, fill=GOLD + (int(255 * out),))


def scene_list(img, A, sc, lt, sents, out, t):
    ft = fit_font(F_X, sc["title"], 880, 64)
    lay = A.get(("lt", sc["title"]), lambda: text_layer(sc["title"], ft, GOLD))
    q = ease_out(prog(lt, 0.1, 0.5))
    paste_layer(img, lay, W / 2, 470 + (1 - q) * 40, alpha=q * out)
    fi = font(F_S, 52)
    for i, item in enumerate(sc["items"]):
        st = sents[i + 1]["start"] - 0.1 if i + 1 < len(sents) else 0.5 + i
        q = ease_back(prog(t, st, 0.5), 1.2)
        if q <= 0:
            continue
        def mk(i=i, item=item):
            lines = wrap(item, fi, 680)
            hh = max(150, 70 * len(lines) + 70)
            card = Image.new("RGBA", (880, hh + 20), (0, 0, 0, 0))
            d = ImageDraw.Draw(card)
            d.rounded_rectangle((0, 0, 870, hh), radius=36, fill=(255, 255, 255, 26), outline=GOLD + (120,), width=3)
            d.ellipse((34, hh / 2 - 46, 126, hh / 2 + 46), fill=GOLD + (255,))
            n = str(i + 1); fn = font(F_X, 54); bb = fn.getbbox(n)
            d.text((80 - (bb[2] - bb[0]) / 2 - bb[0], hh / 2 - (bb[3] + bb[1]) / 2), n, font=fn, fill=DARK + (255,))
            ty = hh / 2 - 70 * len(lines) / 2
            for k, ln in enumerate(lines):
                d.text((160, ty + k * 70 - 4), ln, font=fi, fill=CREAM + (255,))
            return card
        card = A.get(("card", item), mk)
        paste_layer(img, card, W / 2 - (1 - clamp(q)) * 200 + 5, 640 + i * 200 + card.height / 2 - 75, alpha=clamp(q) * out)


def scene_cta(img, A, sc, lt, sents, out, t):
    y = 700
    for i, word in enumerate(sc["title"]):
        fnt = A.get(("cf", word), lambda: fit_font(F_X, word, 880, 130))
        lay = A.get(("ct", word, i), lambda: text_layer(word, fnt, GOLD if i == len(sc["title"]) - 1 else CREAM))
        q = ease_out(prog(lt, 0.2 + i * 0.2, 0.6))
        paste_layer(img, lay, W / 2, y + (1 - q) * 70, alpha=q * out)
        y += lay.height - 30
    bst = sents[-1]["start"] - 0.1
    q = ease_back(prog(t, bst, 0.5))
    if q > 0:
        btn = A.get(("btn", sc["button"]), lambda: pill(sc["button"], font(F_X, 44), GOLD + (255,), DARK + (255,), 48, 26))
        pulse = 1 + 0.04 * math.sin((t - bst) * 2 * math.pi * 1.2) * clamp(q)
        paste_layer(img, btn, W / 2, y + 120, alpha=clamp(q) * out, scale=(0.6 + 0.4 * q) * pulse)


# ---------------------------------------------------------------- captions
def caption_chunks(sent, fnt, maxw):
    words = sent["text"].split()
    lines = wrap(sent["text"], fnt, maxw)
    chunks, i = [], 0
    for k in range(0, len(lines), 2):
        grp = lines[k:k + 2]
        n = sum(len(l.split()) for l in grp)
        chunks.append((grp, i, i + n)); i += n
    total = sum(len(w_) + 1 for w_ in words)
    # word timing proportional to characters (estimate)
    times, acc = [], 0
    d = sent["end"] - sent["start"]
    for w_ in words:
        times.append(sent["start"] + d * acc / total); acc += len(w_) + 1
    times.append(sent["end"])
    return chunks, times


def draw_caption(img, A, all_sents, t, dur):
    fnt = font(F_S, 50)
    cur = None
    for s in all_sents:
        if s["start"] - 0.05 <= t < s["end"] + GAP_SENT - 0.02:
            cur = s; break
    if not cur:
        return
    chunks, times = A.get(("cc", cur["text"], cur["start"]), lambda: caption_chunks(cur, fnt, 820))
    wi = sum(1 for x in times[:-1] if x <= t) - 1
    wi = max(0, min(wi, len(times) - 2))
    for grp, a, b in chunks:
        if a <= wi < b or (b == len(times) - 1 and wi >= b - 1):
            break
    y = 1450 - (len(grp) - 1) * 34
    q = ease_out(prog(t, times[a] - 0.05, 0.18))
    box_h = len(grp) * 68 + 36
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((W / 2 - 470, y - 52, W / 2 + 470, y - 52 + box_h), radius=28, fill=(0, 0, 0, int(110 * q)))
    idx = a
    for k, line in enumerate(grp):
        ws = line.split(" ")
        wf = {}
        for j in range(len(ws)):
            g = idx + j
            wf[j] = GOLD if g == wi else (CREAM if g < wi else (225, 225, 215))
        lay = text_layer(line, fnt, CREAM, shadow=False, words_fill=wf)
        paste_layer(img, lay, W / 2, y + k * 68 + (1 - q) * 12, alpha=q)
        idx += len(ws)


# ---------------------------------------------------------------- frame
CTX = {}

def init_worker(spec, timeline, dur):
    CTX["spec"], CTX["tl"], CTX["dur"] = spec, timeline, dur
    CTX["A"] = Assets()
    scenes = spec["scenes"]
    bounds = []
    for i in range(len(scenes)):
        st = 0 if i == 0 else timeline[i][0]["start"] - 0.5
        bounds.append(st)
    bounds.append(dur + 1)
    CTX["bounds"] = bounds
    CTX["all"] = [s for ss in timeline for s in ss]


def render_frame(fi):
    t = fi / FPS
    A, spec, tl, dur, bounds = CTX["A"], CTX["spec"], CTX["tl"], CTX["dur"], CTX["bounds"]
    img = A.bg.copy()
    # drifting pattern
    off = (t * 14) % A.tile
    img.alpha_composite(A.pattern.crop((int(off), int(off * 0.6), int(off) + W, int(off * 0.6) + H)))
    # rotating rosette
    ro = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ro)
    for k, r in enumerate((520, 420, 320)):
        d.polygon(star_points(W / 2, 900, r, r * 0.72, 8, t * 0.08 * (1 if k % 2 == 0 else -1)), outline=GOLD + (30,), width=3)
    for (x, y, rr, sp, ph) in A.particles:
        yy = (y - t * sp) % H; tw = 0.5 + 0.5 * math.sin(t * 2 + ph)
        d.ellipse((x - rr, yy - rr, x + rr, yy + rr), fill=GOLD + (int(40 + 90 * tw),))
    img.alpha_composite(ro)
    # header
    hdr = A.get("hdr", lambda: text_layer(spec.get("brand", "KAJIAN HARIAN"), font(F_S, 30), GOLD, shadow=False))
    dt = A.get("dt", lambda: text_layer(spec.get("date", ""), font(F_M, 28), CREAM + (190,), shadow=False))
    img.alpha_composite(hdr, (90 - 30, 150 - 30)); img.alpha_composite(dt, (90 - 30, 192 - 30))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((90, 116, 990, 122), radius=3, fill=(255, 255, 255, 40))
    d.rounded_rectangle((90, 116, 90 + 900 * clamp(t / dur), 122), radius=3, fill=GOLD + (255,))
    # scene
    for i, sc in enumerate(spec["scenes"]):
        st, en = bounds[i], bounds[i + 1]
        if not (st - 0.01 <= t < en + 0.0):
            continue
        lt = t - st
        out = 1 - ease_in_out(prog(t, en - 0.35, 0.35)) if i < len(spec["scenes"]) - 1 else 1 - ease_in_out(prog(t, dur - 0.5, 0.5))
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ty = sc["type"]
        if ty == "hook": scene_hook(layer, A, sc, lt, tl[i], 1)
        elif ty == "quote": scene_quote(layer, A, sc, lt, tl[i], 1, t)
        elif ty == "list": scene_list(layer, A, sc, lt, tl[i], 1, t)
        elif ty == "cta": scene_cta(layer, A, sc, lt, tl[i], 1, t)
        # exit: slide up + fade
        if out < 0.999:
            paste_layer(img, layer, W / 2, H / 2 - (1 - out) * 110, alpha=out)
        else:
            img.alpha_composite(layer)
    # gold wipe sweep at scene changes
    for i in range(1, len(spec["scenes"])):
        p = prog(t, bounds[i] - 0.3, 0.6)
        if 0 < p < 1:
            x = -300 + (W + 600) * ease_in_out(p)
            sw = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(sw).polygon([(x - 60, 0), (x + 40, 0), (x - 160, H), (x - 260, H)], fill=GOLD + (55,))
            img.alpha_composite(sw.filter(ImageFilter.GaussianBlur(18)))
    draw_caption(img, A, CTX["all"], t, dur)
    return img.convert("RGB").tobytes()


# ---------------------------------------------------------------- main
def main():
    spec_path, out = sys.argv[1], sys.argv[2]
    spec = json.load(open(spec_path))
    model = os.environ.get("PIPER_MODEL", os.path.join(HERE, "voice", "id_ID-news_tts-medium.onnx"))
    work = tempfile.mkdtemp(prefix="islami_")
    timeline, dur, track = build_audio(spec, work, model)
    frames = dur * FPS
    wav = os.path.join(work, "mix.wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((track * 32767).astype(np.int16).tobytes())
    json.dump({"duration": dur, "frames": frames, "timeline": timeline}, open(os.path.join(os.path.dirname(out) or ".", "timeline.json"), "w"), indent=1)
    print(f"voice end={timeline[-1][-1]['end']:.2f}s  video={dur}s  frames={frames}", flush=True)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-i", wav, "-map", "0:v", "-map", "1:a",
                           "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", str(FPS), "-frames:v", str(frames),
                           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-t", str(dur), "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    with Pool(os.cpu_count(), initializer=init_worker, initargs=(spec, timeline, dur)) as pool:
        for k, buf in enumerate(pool.imap(render_frame, range(frames), chunksize=8)):
            ff.stdin.write(buf)
            if k % 300 == 0:
                print(f"frame {k}/{frames}", flush=True)
    ff.stdin.close(); ff.wait()
    print("done", out)


if __name__ == "__main__":
    main()
