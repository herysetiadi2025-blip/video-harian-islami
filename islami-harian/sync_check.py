"""QC: every on-screen phrase must start exactly when its narration starts (silence just before, speech just after).
Usage: python3 sync_check.py <video_dir>   -> exit 1 if any phrase is off."""
import json, sys, wave, numpy as np
d = sys.argv[1]
tl = json.load(open(f"{d}/timeline.json"))
with wave.open(f"{d}/voice.wav") as w:
    sr = w.getframerate(); ch = w.getnchannels()
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    if ch > 1: a = a.reshape(-1, ch).mean(axis=1)
hop = int(sr * 0.01)
env = np.sqrt(np.convolve(a**2, np.ones(hop*3)/(hop*3), mode="same"))[::hop]
db = 20*np.log10(env + 1e-6); speech = np.percentile(db[db > -60], 90) if (db > -60).any() else -20
OFF = tl.get("vo_start", 0.6)  # voice.wav starts at 0, the video VO starts at VO_START
def win(t0, t1): t0 -= OFF; t1 -= OFF; return db[max(0, int(t0*100)):max(1, int(t1*100))]
bad = 0; n = 0
for scene in tl["timeline"]:
    for s in scene:
        if not s.get("show"): continue
        for i, (p0, p1) in enumerate(s.get("phr") or [[s["start"], s["end"]]]):
            n += 1
            # a pause (dip) right at the text start, then narration begins within 0.2 s of the text
            i0 = int((p0 - OFF - 0.15) * 100); i1 = int((p0 - OFF + 0.05) * 100)
            seg = db[max(0, i0):max(1, i1)]
            if not len(seg): seg = db[:1]
            k = int(np.argmin(seg)) + max(0, i0); dip = db[k] if i0 >= 0 else -99.0  # before the file = silence
            post_w = win(p0, p0 + 0.35); post = post_w.max() if len(post_w) else -99
            on = k
            while on < len(db) - 1 and db[on] < dip + 12 and db[on] < speech - 14: on += 1
            lag = on / 100 + OFF - p0
            pre = dip
            ok = dip <= speech - 22 and dip <= post - 10 and post > speech - 14 and -0.15 <= lag <= 0.12  # text never ahead (>0.12 s) nor late (>0.15 s)
            if not ok:
                bad += 1
                print(f"OFF  {p0:6.2f}s dip {pre:5.1f} dB post {post:5.1f} dB speech starts {lag:+.2f}s | {s['show'][:60]} (phrase {i+1})")
import os
if not os.path.exists(f"{d}/thumbnail.png"):
    bad += 1; print("MISSING thumbnail.png")
print(f"{n-bad}/{n} phrases start on the narration (speech level {speech:.0f} dB)")
sys.exit(1 if bad else 0)
