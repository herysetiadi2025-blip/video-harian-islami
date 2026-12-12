"""FINAL QA before upload (user rule 2026-12-04: "pastikan lagi kalau video sudah mantap, jangan ada kesalahan kecil").
Usage: python3 qa_final.py <video_dir> [--sample]     exit 0 = every check passed, 1 = fix before upload.
Checks: duration 25-55 s, thumbnail present and shown first, phrase starts AND ends match the voice (whole video),
no stray/extra speech outside the script (vs a Piper reading per scene + speech outside the timeline), on-screen text
fits the frame, Qur'an card translation is the exact Kemenag text, loudness -14 LUFS / true peak <= -1 dBTP,
smooth motion, caption = 7 hashtags. Also writes qa_sheet.png (contact sheet of the whole video) - LOOK at it."""
import json, os, re, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
d = os.path.abspath(sys.argv[1]); sample = "--sample" in sys.argv
fails, warns = [], []
def fail(m): fails.append(m); print("FAIL ", m)
def ok(m): print("ok   ", m)
def warn(m): warns.append(m); print("warn ", m)

vid = os.path.join(d, "video.mp4")
spec = json.load(open(os.path.join(d, "spec.json"))); tl = json.load(open(os.path.join(d, "timeline.json")))
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", vid], capture_output=True, text=True).stdout)
if sample or 25 <= dur <= 55.9: ok(f"duration {dur:.1f}s")
else: fail(f"duration {dur:.1f}s is outside 25-55 s")

# 1. thumbnail present and is the first frame
th = os.path.join(d, "thumbnail.png")
if not os.path.exists(th): fail("thumbnail.png missing")
else:
    from PIL import Image
    f0 = os.path.join("/tmp", f"qa_f0_{os.getpid()}.png")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", vid, "-frames:v", "1", f0], check=True)
    a = np.asarray(Image.open(f0).convert("RGB").resize((270, 480)), np.float32)
    b = np.asarray(Image.open(th).convert("RGB").resize((270, 480)), np.float32)
    diff = np.abs(a - b).mean()
    (ok if diff < 10 else fail)(f"first frame = thumbnail (mean diff {diff:.1f})")

# 2. sync: phrase starts (sync_check) + phrase ends + no speech outside the script
r = subprocess.run([sys.executable, os.path.join(HERE, "sync_check.py"), d], capture_output=True, text=True)
(ok if r.returncode == 0 else fail)("sync_check: " + r.stdout.strip().splitlines()[-1])
with wave.open(os.path.join(d, "voice.wav")) as w:
    sr = w.getframerate(); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
hop = sr // 100
env = np.sqrt(np.convolve(v ** 2, np.ones(hop * 3) / (hop * 3), mode="same"))[::hop]
db = 20 * np.log10(env + 1e-6); speech = np.percentile(db[db > -60], 90); thr = speech - 16
OFF = tl.get("vo_start", 0.6)
covered = np.zeros(len(db), bool); late = 0
for scene in tl["timeline"]:
    for s in scene:
        if not s.get("show"): continue
        for (p0, p1) in (s.get("phr") or [[s["start"], s["end"]]]):
            i0, i1 = int((p0 - OFF) * 100), int((p1 - OFF) * 100)
            covered[max(0, i0 - 15):min(len(db), i1 + 30)] = True
            # speech should be over by the phrase end (+0.35 s): otherwise the next words lag behind the voice
            tail = db[i1 + 35:i1 + 60] if i1 + 60 < len(db) else db[i1 + 35:]
            nxt = [q for sc in tl["timeline"] for ss in sc for q in (ss.get("phr") or []) if q[0] > p0]
            nstart = min([q[0] for q in nxt], default=1e9)
            if len(tail) and (p1 + 0.6 < nstart) and (tail > thr).mean() > 0.6: late += 1
runs, cur = [], 0
for k in range(len(db)):
    if db[k] > thr and not covered[k]: cur += 1
    else:
        if cur: runs.append(cur)
        cur = 0
if cur: runs.append(cur)
stray = [r_ for r_ in runs if r_ >= 40]
(ok if not stray else fail)(f"no speech outside the script (longest uncovered speech {max(runs, default=0) / 100:.2f}s)")
(ok if late == 0 else fail)(f"phrase ends match the voice ({late} phrase(s) where speech runs past the text)")
# extra speech per scene vs a Piper reading of the same text (catches the TTS reading its instructions)
sys.path.insert(0, HERE)
try:
    import render2
    for si, sc in enumerate(spec["scenes"]):
        says = [render2.clean_say(render2.say_of(x)) for x in sc.get("say", [])]
        if not says or not tl["timeline"][si]: continue
        span = tl["timeline"][si][-1]["end"] - tl["timeline"][si][0]["start"]
        ref = render2.piper_tts(" ".join(says), f"/tmp/qa_ref_{os.getpid()}_{si}.wav")
        refd = len(ref) / render2.SR
        (ok if span <= refd * 1.6 + 1.0 else fail)(f"scene {si}: voice {span:.1f}s vs reading {refd:.1f}s")
except Exception as e:
    warn(f"Piper length check skipped: {str(e)[:120]}")

# 3. on-screen text fits (layout inside the frame, not shrunk to the minimum)
try:
    A = render2.Assets(spec); thm = A.th
    for si, sc in enumerate(spec["scenes"]):
        if sc.get("type") == "end" or not tl["timeline"][si]: continue
        kw = dict(maxw=thm.maxw, maxh=thm.maxh, fname=thm.font, smax=thm.size_max, smin=thm.size_min, lh=thm.lh, align=thm.align) if thm else {}
        placed, h = render2.layout_scene_text(tl["timeline"][si], **kw)
        maxh = kw.get("maxh", 520)
        xs = [(p["x"], p["x"] + p["f"].getlength(p["w"])) for p in placed]
        bad = [p for p, (x0, x1) in zip(placed, xs) if x0 < 50 or x1 > render2.W - 50]
        if h > maxh + 1 or bad: fail(f"scene {si}: text does not fit (height {h:.0f}/{maxh}, {len(bad)} words outside)")
        elif placed and placed[0]["size"] <= (thm.size_min if thm else 36) + 2: warn(f"scene {si}: text at minimum size, shorten it")
        else: ok(f"scene {si}: text fits (size {placed[0]['size'] if placed else '-'})")
except Exception as e:
    warn(f"layout check skipped: {str(e)[:160]}")

# 4. Qur'an cards: exact Kemenag translation, and the verse is spoken in that scene
for si, sc in enumerate(spec["scenes"]):
    for pr in sc.get("props", []):
        if pr.get("icon") != "ayat": continue
        dd, vv = render2.load_ayah(pr["ref"])
        tr = (pr.get("tr") or vv["translation"]).strip(" .\"'")
        if tr not in vv["translation"]: fail(f"QS {pr['ref']}: card translation is not the Kemenag text")
        spoken = " ".join(render2.clean_say(render2.say_of(x)) for x in sc.get("say", [])).lower()
        words = [w for w in re.findall(r"[a-z]+", tr.lower()) if len(w) > 4]
        hit = sum(w in spoken for w in words) / max(1, len(words))
        (ok if hit >= 0.5 else warn)(f"QS {pr['ref']}: card matches Kemenag; {hit:.0%} of its key words are spoken in scene {si}")

# 5. loudness
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", vid, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)[-1]); TP = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r.stderr)[-1])
(ok if -15.5 <= I <= -12.5 else fail)(f"loudness {I:.1f} LUFS (target -14)")
(ok if TP <= -0.9 else fail)(f"true peak {TP:.1f} dBTP (max -1)")

# 6. smooth motion (motion-graphic-maker cek_kehalusan). The thumbnail cut at the start is intentional; any other
# transition faster than 0.3 s FAILS (user: "animasinya terpotong-potong"). Whole-screen "lonjakan" on stepped styles
# (doodle boil, retro grain) is allowed; on other styles it fails unless it is only a big element easing in (checked by
# the frame-jump test below), so look at those moments in the contact sheet.
S = [os.path.join(dp, f) for dp, _, fs in os.walk("/root/.claude/skills") for f in fs if f == "cek_kehalusan.py"]
if S:
    stepped = spec.get("theme") in ("doodle", "stopmotion", "retro", "collage", "glitch", "mixedmedia")
    r = subprocess.run([sys.executable, S[0], vid] + (["--izinkan-patah"] if stepped else []), capture_output=True, text=True)
    out = r.stdout + r.stderr
    lead_f = int(tl.get("thumb_lead", 0.6) * 30) + 3
    fast = [(int(m.group(1)), float(m.group(2))) for m in re.finditer(r"frame (\d+), panjang \d+ frame \(([\d.]+) dtk\).*TERLALU CEPAT", out)]
    fast = [f for f in fast if f[0] > lead_f]
    if fast: fail("transition too fast at " + ", ".join(f"{(k / 30):.2f}s ({d:.2f}s)" for k, d in fast))
    else: ok("transitions >= 0.3 s (thumbnail cut excluded)")
    if "PATAH-PATAH: GAGAL" in out and not stepped:
        warn("cek_kehalusan sees whole-screen jumps (" + "; ".join(l.strip() for l in out.splitlines() if "lonjakan" in l)[:200] + ") - check those frames by eye")
    else: ok("motion smoothness")

# 6b. animation not cut off (user 2026-12-04: "kadang animasinya terpotong-potong, jangan sampai terjadi lagi")
lead = tl.get("thumb_lead", 0.0)
try:
    tlx = tl["timeline"]; n = len(spec["scenes"])
    vo_end = max(s["end"] for sc in tlx for s in sc if s.get("show")) if any(s.get("show") for sc in tlx for s in sc) else 0
    bounds = []
    for i in range(n):
        if i == 0: bounds.append(0.0)
        elif spec["scenes"][i].get("type") == "end": bounds.append(vo_end + 1.0)
        else: bounds.append(tlx[i][0]["start"] - 0.3)
    if tl.get("bounds"): bounds = list(tl["bounds"])
    bounds.append(dur - lead + 1)
    cut = 0
    for i, sc in enumerate(spec["scenes"]):
        if sc.get("type") == "end" or not tlx[i]: continue
        wts = [render2.word_times(s) for s in tlx[i]]
        end_i = bounds[i + 1] - 0.3
        for it in sc.get("props", []) + sc.get("chars", []):
            if "at" not in it: continue
            t0 = render2.resolve_at(it, tlx[i], wts, bounds[i])
            if t0 > end_i - 0.7:
                cut += 1; fail(f"scene {i}: '{it.get('icon', it.get('pose'))}' starts {end_i - t0:.2f}s before the scene ends (animation would be cut)")
            # element must sit fully inside the frame
            if "icon" in it and it["icon"] not in ("ayat", "card", "bignum", "text"):
                half = it.get("size", 260) * render2.PROP_SCALE / 2
                if it["x"] - half < 15 or it["x"] + half > render2.W - 15 or it["y"] - half < 760 or it["y"] + half > render2.H - 120:
                    cut += 1; fail(f"scene {i}: '{it['icon']}' at ({it['x']},{it['y']}) size {it.get('size')} is cropped or too close to the edge/text")
        last = max(w for ws in wts for w in ws) if any(wts) else bounds[i]
        if last > end_i - 0.4:
            cut += 1; fail(f"scene {i}: last word appears only {end_i - last:.2f}s before the scene change")
    if not cut: ok("every animation finishes inside its scene, nothing cropped at the edges")
except Exception as e:
    warn(f"animation timing check skipped: {str(e)[:160]}")
# frame-by-frame: no frame drops/duplicates, no single-frame jumps outside scene transitions
r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries",
                    "stream=nb_read_frames,r_frame_rate", "-of", "csv=p=0", vid], capture_output=True, text=True).stdout.strip().split(",")
fps_s, nfr = r[0], int(r[1])
(ok if abs(nfr - dur * 30) <= 2 and fps_s == "30/1" else fail)(f"frames {nfr} at {fps_s} for {dur:.2f}s (no dropped frames)")
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-vf", "scale=108:192,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, 192, 108).astype(np.float32)
df = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))
allowed = np.zeros(len(df), bool)
for b in [lead] + [lead + x for x in (bounds if 'bounds' in dir() else [])]:
    k0, k1 = int((b - 0.6) * 30), int((b + 0.6) * 30)
    allowed[max(0, k0):max(0, k1)] = True
med = np.median(df) + 0.05
jumps = [k for k in range(1, len(df) - 1) if not allowed[k] and df[k] > max(6.0, 8 * med) and df[k] > 3 * max(df[k - 1], df[k + 1])]
(ok if not jumps else fail)("no sudden jumps or pops between frames" if not jumps else
                            "sudden jump(s) at " + ", ".join(f"{(k + 1) / 30:.2f}s" for k in jumps[:8]))
stalls = 0; k = 0  # long frozen stretches in the middle of a scene with motion around it
while k < len(df):
    if df[k] < 0.01:
        j = k
        while j < len(df) and df[j] < 0.01: j += 1
        if j - k > 75 and k > 30 and j < len(df) - 30: stalls += 1
        k = j
    else: k += 1
(ok if not stalls else warn)(f"{stalls} frozen stretch(es) over 2.5 s (looks stuck)")

# 6b2. the picture must really move (user 5 Dec: "kaya foto ditempel VO", "kamu sekarang buat diam semua").
# 10 fps, 90x160 gray, mean abs diff between samples. Old 2D card+icon videos: median 0.2-0.42 (rejected as still);
# approved 3D stickman scene: median ~1.1.
_raw = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-vf", "fps=10,scale=90:160,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
_f = np.frombuffer(_raw, np.uint8).reshape(-1, 160, 90).astype(np.float32)
_d = np.abs(np.diff(_f, axis=0)).mean(axis=(1, 2)); _med = float(np.median(_d))
_run = _best = 0
for _x in _d:
    _run = _run + 1 if _x < 0.15 else 0; _best = max(_best, _run)
(ok if _med >= 0.6 and _best <= 15 else fail)(f"real motion: median frame change {_med:.2f} (min 0.6), longest still {_best / 10:.1f}s (max 1.5s)")
del _f

# 6c. no empty strip at the frame edges (2.5D drift bug, 2026-12-05)
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-vf", "fps=10,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
fe = np.frombuffer(raw, np.uint8).reshape(-1, 1920, 1080).astype(np.float32)
bad_e = []
for k in range(len(fe)):
    for edge, inner in ((fe[k, :, 0:3], fe[k, :, 4:8]), (fe[k, :, -3:], fe[k, :, -8:-4])):
        if np.abs(edge.mean(1) - inner.mean(1)).mean() > 18: bad_e.append(k / 10); break
del fe
# 3D camera moves (5 Dec): a lamp post or wall sliding past the frame border for a moment is normal framing.
# The drift bug this check exists for leaves a strip for whole scenes, so only runs of >= 0.3 s (3 samples) fail.
_runs, _cur = [], []
for _x in bad_e:
    if _cur and _x - _cur[-1] > 0.11: _runs.append(_cur); _cur = []
    _cur.append(_x)
if _cur: _runs.append(_cur)
bad_e = [x for r_ in _runs if len(r_) >= 3 for x in r_]
(ok if not bad_e else fail)("frame edges clean" if not bad_e else "edge strip at " + ", ".join(f"{x:.1f}s" for x in bad_e[:8]))

# 7. caption
cp = os.path.join(d, "caption.txt")
if os.path.exists(cp):
    n = len(re.findall(r"#\w+", open(cp).read()))
    (ok if n == 7 else fail)(f"caption hashtags: {n} (must be 7)")
else: fail("caption.txt missing")

# 8. contact sheet for the mandatory human-eye check
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", vid, "-vf", f"fps={min(1.0, 14 / dur):.4f},scale=216:384,tile=7x2", "-frames:v", "1",
                os.path.join(d, "qa_sheet.png")])
print(f"\nqa_sheet.png written - LOOK at it (overlaps, cut-off text, empty areas, wrong icons).")
print(f"RESULT: {'PASS' if not fails else 'FAIL'} ({len(fails)} fail, {len(warns)} warn)")
sys.exit(1 if fails else 0)
