import sys, json, wave, re, os, numpy as np
sys.path.insert(0, '/mnt/project-files/islami-harian'); import render2 as r
SR = r.SR
scenes = [
 {"text": "Masjid pertama yang dibangun Rasulullah, ternyata *bukan* Masjid *Nabawi.*"},
 {"text": "Namanya *Masjid* *Quba.* Dibangun saat beliau *hijrah,* sebelum sampai di Madinah."},
 {"text": "Dan siapa yang shalat di sana, pahalanya seperti *umrah.*", "pill": "HR. Tirmidzi no. 324"},
]
DUR, START, GAP = 15.0, 0.35, 0.45
def load(p):
    with wave.open(p) as w: return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
vos = [load(f'/tmp/q3/vo{i}.wav') for i in range(3)]
t = START; track = np.zeros(int(DUR * SR), np.float32); vo_full = np.zeros_like(track)
for i, (sc, v) in enumerate(zip(scenes, vos)):
    sc["start"] = round(t, 3); sc["end"] = round(t + len(v) / SR, 3)
    # pauses inside the take (>=110 ms below threshold)
    env = np.convolve(np.abs(v), np.ones(int(0.02 * SR)) / int(0.02 * SR), "same")
    quiet = env < 0.012; pauses = []; k = 0
    while k < len(quiet):
        if quiet[k]:
            j = k
            while j < len(quiet) and quiet[j]: j += 1
            if (j - k) / SR >= 0.11 and k > 0 and j < len(quiet): pauses.append(((k + j) / 2 / SR, k / SR, j / SR))
            k = j
        else: k += 1
    words = sc["text"].split()
    # phrases end at , . ?
    phrases, cur = [], []
    for w in words:
        cur.append(w)
        if re.search(r"[,.?!]\*?$", w): phrases.append(cur); cur = []
    if cur: phrases.append(cur)
    syl = [sum(r.syllables(re.sub(r"[^\w]", "", w)) for w in p) for p in phrases]
    L = len(v) / SR; tot = sum(syl); bounds = [0.0]; acc = 0
    for n in syl[:-1]:
        acc += n; exp = L * acc / tot
        cand = [p for p in pauses if abs(p[0] - exp) < 0.9 and p[0] > bounds[-1]]
        bounds.append(min(cand, key=lambda p: abs(p[0] - exp))[2] if cand else exp)
    bounds.append(L)
    wt = []
    for p, a, b in zip(phrases, bounds[:-1], bounds[1:]):
        ss = [r.syllables(re.sub(r"[^\w]", "", w)) for w in p]; c = 0
        span = b - a
        for w, s_ in zip(p, ss):
            wt.append({"w": w.replace("*", ""), "key": w.startswith("*"), "t": round(t + a + span * c / sum(ss), 3)}); c += s_
    sc["words"] = wt
    k0 = int(t * SR); vo_full[k0:k0 + len(v)] += v
    t = sc["end"] + GAP
vo_full = r.polish_vo(vo_full, '/tmp/q3')
act = vo_full[np.abs(vo_full) > 0.02]; vo_full *= 0.14 / (np.sqrt(np.mean(act ** 2)) + 1e-6); vo_full = np.tanh(vo_full * 1.1) / np.tanh(1.1)
track += vo_full
mus = r.make_music(DUR, seed=3)[:len(track)]
env = np.convolve(np.abs(vo_full), np.ones(int(0.25 * SR)) / int(0.25 * SR), "same")
track[:len(mus)] += mus * 0.05 * (1 - 0.55 * np.clip(env / 0.03, 0, 1))[:len(mus)]
rng = np.random.default_rng(5)
def add(sig, at):
    k = int(at * SR); track[k:k + len(sig)] += sig[:len(track) - k]
for sc in scenes[1:]: add(r.sfx_swish(rng), sc["start"] - 0.35)
add(r.sfx_pop(), scenes[2]["end"] - 0.6)
k = int(0.8 * SR); track[-k:] *= np.linspace(1, 0, k)
track *= 0.9 / np.abs(track).max()
with wave.open('/tmp/q3/mix.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(track, -1, 1) * 32767).astype(np.int16).tobytes())
json.dump({"dur": DUR, "scenes": scenes}, open('/tmp/q3/www/timeline.json', 'w'), indent=1)
for sc in scenes: print(sc["start"], sc["end"], [(w["w"], w["t"]) for w in sc["words"]])
