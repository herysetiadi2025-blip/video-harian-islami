"""theme "3d": real 3D background + 3D signature stickman (three.js, rendered headless on CPU via studio3d/),
with all text / icons / ayat cards / thumbnail / end card / audio still done by render2.py on top.

Spec keys (besides the usual render2 ones):
  "theme": "3d"
  "set":   masjid | gurun | pasar | kota | rumah | malam | perpustakaan     (default masjid; scenes may override "set")
  scene "shot": front | low | high | side_r | side_l | wide                 (optional; auto-rotated otherwise)
  scene "chars": same as 2D (x, y, pose, face, poses[{at,pose,face}], flip, id, talk, scale). Extra 3D-only poses: dua, joy.
Characters keep their screen x (props stay on the right, stickman on the left, as in README).
"""
import json, os, subprocess, shutil, sys, tempfile, time
import numpy as np
from PIL import Image, ImageDraw
import themes
from themes import Theme, W, H, rgba, eo, clamp, soft_shadow, paste

HERE = os.path.dirname(os.path.abspath(__file__))
STUDIO = os.path.join(HERE, "studio3d")
SETS = ["masjid", "gurun", "pasar", "kota", "rumah", "malam", "perpustakaan"]
CHAR_SHOTS = ["front", "side_r", "low", "side_l", "front", "side_r"]
EMPTY_SHOTS = ["wide", "high"]
FPS = 30


class Studio3D(Theme):
    name = "3d"
    font = "Kalam-Bold.ttf"; size_max = 78; size_min = 46; maxw = 880; maxh = 470; text_y = 270; lh = 1.24
    INK = (42, 31, 22); TERRA = (200, 85, 61); TEAL = (42, 140, 154); GOLD = (209, 154, 42); GREEN = (47, 125, 91); CREAM = (252, 247, 236)
    text_ink = INK; ghost = (205, 195, 180); key = TERRA
    palette = dict(ACC=[(200, 85, 61), (42, 140, 154), (209, 154, 42)], INK=(42, 31, 22))
    chars_ok = False          # the stickman lives in the 3D frame
    end_disc = (252, 247, 236); end_title = (42, 31, 22); end_sub = (95, 80, 65); pill = GREEN
    thumb_ink = INK; thumb_key = TERRA; thumb_sub = (95, 80, 65)

    def __init__(self, R, spec):
        super().__init__(R, spec)
        self.chars_ok = False  # never draw the 2D stickman on top of the 3D one, even with show_chars

    def bg(self, t, bounds, end_t):
        d = os.environ.get("THEME3D_FRAMES")
        if not d:  # before the 3D pass (first thumbnail call): plain warm gradient
            return self.get("fallback", lambda: Image.fromarray(np.dstack([np.linspace(c0, c1, H)[:, None].repeat(W, 1) for c0, c1 in
                    zip((246, 214, 170), (227, 189, 132))] + [np.full((H, W), 255)]).astype(np.uint8), "RGBA")).copy()
        fi = min(int(round(t * FPS)), int(os.environ.get("THEME3D_N", "1")) - 1)
        a = Image.open(os.path.join(d, f"f_{fi:05d}.jpg")).convert("RGB")
        b = os.path.join(d, f"f_{fi:05d}b.jpg")
        if os.path.exists(b): a = Image.blend(a, Image.open(b).convert("RGB"), 0.5)  # motion blur in camera moves
        return a.convert("RGBA")

    def _card(self, h):
        im = Image.new("RGBA", (W - 110, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, W - 111, h - 1), 34, fill=rgba(self.CREAM, 246))
        d.rounded_rectangle((12, 12, W - 123, h - 13), 26, outline=(74, 49, 33, 46), width=3)
        return soft_shadow(im, off=(0, 12), blur=20, alpha=80, col=(60, 35, 10))

    def panel(self, layer, y0, th, q):
        top, bot = int(y0 - 52), int(y0 + th + 40)
        paste(self.R, layer, self.get(("card", bot - top), lambda: self._card(bot - top)), W / 2, (top + bot) / 2, alpha=q)

    def key_deco(self, d, layer, x, y, wl, size, u, col):
        if u <= 0: return
        import math
        pts = [(x + k, y + size * 1.2 + math.sin(k / 14) * 3.5) for k in range(0, int(wl * eo(u)) + 1, 4)]
        if len(pts) > 1: d.line(pts, fill=rgba(col), width=max(4, size // 15), joint="curve")

    def overlay(self, img, t, bounds, n, dur):
        if self.label:
            d = ImageDraw.Draw(img); f = self.font_("Poppins-SemiBold.ttf", 30); tw = f.getlength(self.label)
            d.rounded_rectangle((W - 70 - tw - 50, 92, W - 70, 146), 27, fill=rgba(self.CREAM, 238))
            d.text((W - 70 - (tw + 50) / 2, 119), self.label, font=f, fill=rgba(self.INK), anchor="mm")

    def prop(self, layer, lay, x, y, p, gone, rot, t, k):
        if lay.width > 3 * lay.height:  # text props (hadith source etc.) get a cream pill so they read on any 3D set
            def backed():
                im = Image.new("RGBA", (lay.width + 60, lay.height + 30), (0, 0, 0, 0))
                ImageDraw.Draw(im).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=im.height // 2, fill=rgba(self.CREAM, 240))
                im.alpha_composite(lay, (30, 15)); return im
            lay = self.get(("tp", id(lay)), backed)
        super().prop(layer, lay, x, y, p, gone, rot, t, k)

    def thumb_head_backdrop(self, img, box):
        extra = 120 if self.spec.get("thumb", {}).get("sub") else 0   # the sub-line sits inside the card
        card = self._card(int(box[3] - box[1] + extra))
        img.alpha_composite(card, (int(W / 2 - card.width / 2), int((box[1] + box[3] + extra) / 2 - card.height / 2)))
    def thumb_base(self):  # a frame where the first stickman has popped in and holds his pose
        return self.bg(float(os.environ.get("THEME3D_THUMB_T", "1.2")), None, None)
    def thumb_extra(self, img, th): pass   # the 3D stickman is already in the frame
    thumb_sub_dy = 95

    def end(self, layer, A, sc, lt, t):
        q = eo(clamp(lt / 0.4))
        card = self.get("endcard", lambda: self._card(1180))
        paste(self.R, layer, card, W / 2, 1010, alpha=q * 0.97)
        super().end(layer, A, sc, lt, t)


Studio3D.burst = themes.Comic.burst   # "burst" props (comic-style shout bubble) work in 3D too
themes.THEMES["3d"] = Studio3D


def build_job(R, spec, tl, dur, bounds):
    """Turn spec + voice timeline into the job the 3D engine plays (scene times, set, shot, stickman pose tracks)."""
    R.init_worker(spec, tl, dur, bounds)
    wts = R.CTX["wt"]
    base_set = spec.get("set", "masjid")
    scenes, ci, ei = [], 0, 0
    for i, sc in enumerate(spec["scenes"]):
        st, en = bounds[i], min(bounds[i + 1], dur)
        sents = tl[i]
        chars = []
        for k, ch in enumerate(sc.get("chars", [])):
            t_in = R.resolve_at(ch, sents, wts[i], st) if "at" in ch else st
            pose, face = ch.get("pose", "idle"), ch.get("face", "smile")
            track = [[t_in, pose, face]]
            for alt in ch.get("poses", []):
                pose, face = alt.get("pose", pose), alt.get("face", face)
                track.append([R.resolve_at(alt, sents, wts[i], st), pose, face])
            track.sort(key=lambda x: x[0])
            talk = [[s["start"], s["end"]] for s in sents if s.get("show")] if ch.get("talk") else []
            chars.append(dict(id=ch.get("id"), x=ch.get("x", 290), y=ch.get("y", 1640), flip=ch.get("flip", False),
                              scale=ch.get("scale", 1.0), t_in=t_in, poses=track, talk=talk, yaw=ch.get("yaw", 0)))
        typ = sc.get("type")
        if sc.get("shot"): shot = sc["shot"]
        elif typ == "end": shot = "wide"
        elif chars: shot = CHAR_SHOTS[ci % len(CHAR_SHOTS)]; ci += 1
        else: shot = EMPTY_SHOTS[ei % len(EMPTY_SHOTS)]; ei += 1
        scenes.append(dict(set=sc.get("set", base_set), shot=shot, start=round(st, 3), end=round(en, 3), type=typ, chars=chars))
    return {"fps": FPS, "dur": dur, "scenes": scenes}


def prerender(R, spec, tl, dur, bounds, work, out):
    job = build_job(R, spec, tl, dur, bounds)
    jp = os.path.join(work, "job3d.json"); json.dump(job, open(jp, "w"), indent=1)
    env = dict(os.environ)
    try: env["NODE_PATH"] = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip()
    except Exception: pass
    import hashlib  # frame cache: re-renders of the same job (e.g. after a text fix) skip the 3D pass
    h = hashlib.sha1(json.dumps(job, sort_keys=True).encode() + b"".join(open(os.path.join(STUDIO, f), "rb").read()
                     for f in sorted(os.listdir(STUDIO)) if f.endswith(".js"))).hexdigest()[:16]
    fd = os.path.join(tempfile.gettempdir(), "theme3d_cache", h); os.makedirs(fd, exist_ok=True)
    n = int(round(dur * FPS)); t0 = time.time()
    if not os.path.exists(os.path.join(fd, "done")):
        subprocess.run(["node", os.path.join(STUDIO, "render3d.js"), jp, fd], check=True, env=env)
        open(os.path.join(fd, "done"), "w").write("ok")
    else: print("3d pass: cached frames", fd, flush=True)
    missing = [i for i in range(n) if not os.path.exists(os.path.join(fd, f"f_{i:05d}.jpg"))]
    if missing: raise RuntimeError(f"3D pass missed {len(missing)} frames")
    os.environ["THEME3D_FRAMES"] = fd; os.environ["THEME3D_N"] = str(n)
    print(f"3d pass: {n} frames in {time.time() - t0:.0f}s", flush=True)
    if spec.get("thumb"):  # redo the cover now that the 3D frames exist
        R.make_thumb(spec, R.Assets(spec)).convert("RGB").save(os.path.join(os.path.dirname(os.path.abspath(out)), "thumbnail.png"))
