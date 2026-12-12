#!/usr/bin/env python3
"""Hand-drawn explainer style (parchment, handwriting, stickman, icons).

Usage: python3 render2.py <spec.json> <out.mp4>
Voice: Gemini TTS when $GEMINI_API_KEY is set (voice = spec "voice" or $GEMINI_VOICE),
otherwise Piper (offline Indonesian voice in ./voice). See README.md for spec format.
"""
import base64, json, math, os, re, subprocess, sys, tempfile, wave, urllib.request
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")
W, H, FPS, SR = 1080, 1920, 30, 24000
VO_START, TAIL = 0.6, 1.4
GAP_SENT, GAP_SCENE = 0.3, 1.1  # 1.1 s between scenes: the last word/sticker finishes its animation before the scene change (user: "animasinya terpotong")
CHAR_SCALE, PROP_SCALE = 1.25, 1.2
THUMB_SEC = 1.0
THUMB_LEAD = 0.6  # user 2026-12-03: thumbnail is shown as the FIRST frames of the video (cover), then the hook starts
OUT_DIR = "."

INK = (44, 30, 22)
BROWN = (92, 58, 33)
CREAM = (253, 248, 236)
PAPER = (238, 226, 198)
GHOST = (150, 140, 125)
ACC = [(192, 83, 47), (200, 147, 47), (46, 140, 154), (60, 130, 90)]
# accent palettes per content pillar / series (YPP plan: vary look so the channel is not "template" content)
PALETTES = {
    "terracotta": [(192, 83, 47), (200, 147, 47), (46, 140, 154), (60, 130, 90)],   # viral + Islam (default)
    "teal":       [(28, 120, 130), (205, 150, 50), (170, 70, 60), (70, 110, 160)],   # kisah tokoh
    "indigo":     [(70, 80, 160), (215, 140, 40), (40, 140, 110), (180, 70, 90)],    # tahukah kamu
    "emerald":    [(30, 125, 85), (190, 120, 40), (150, 60, 120), (50, 120, 170)],   # seri bersambung
}
GREEN = (46, 120, 92)
GOLD = (214, 170, 72)
PINK = (238, 160, 175)
RED = (200, 70, 60)


def font(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), int(size))

F_HAND, F_HANDR, F_POP, F_POPS = "Kalam-Bold.ttf", "Kalam-Regular.ttf", "Poppins-ExtraBold.ttf", "Poppins-SemiBold.ttf"


# ---------------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def ease_out(x): x = clamp(x); return 1 - (1 - x) ** 3
def ease_io(x): x = clamp(x); return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def ease_back(x, s=1.9): x = clamp(x); x -= 1; return 1 + (s + 1) * x ** 3 + s * x ** 2
def prog(t, s, d): return clamp((t - s) / d) if d > 0 else float(t >= s)


# ---------------------------------------------------------------- voice
def clean_say(s):
    return re.sub(r"[*]", "", s)


def list_tts_models(key):
    """TTS-capable models on this key, newest flash first (e.g. gemini-3.8-flash-...-tts)."""
    try:
        r = json.load(urllib.request.urlopen(urllib.request.Request(
            "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", headers={"x-goog-api-key": key} if key else {}), timeout=60))
        names = [m["name"].split("/")[-1] for m in r.get("models", []) if "tts" in m["name"].lower()]
        def rank(n):
            v = re.search(r"gemini-(\d+(?:\.\d+)?)", n)
            return (-(float(v.group(1)) if v else 0), "flash" not in n, "lite" in n, "preview" in n)
        return sorted(names, key=rank)
    except Exception:
        return []


_GEM = {}


def gemini_keys():
    """GEMINI_API_KEY, then GEMINI_API_KEY_2, _3 ... (fallback when a free-tier key runs out of quota)."""
    ks = [os.environ.get("GEMINI_API_KEY", "")] + [os.environ.get(f"GEMINI_API_KEY_{i}", "") for i in range(2, 6)]
    return [k for k in ks if k] or [""]


def gemini_tts(text, voice, style):
    last = None
    for i, key in enumerate(gemini_keys()):
        try:
            out = _gemini_tts_key(text, voice, style, key)
            print(f"  gemini key #{i+1} ok", flush=True)
            return out
        except Exception as e:
            print(f"  gemini key #{i+1} failed: {e}", flush=True)
            last = e
    raise RuntimeError(f"Gemini TTS failed on all keys: {last}")


def _gemini_tts_key(text, voice, style, key):
    if "models" not in _GEM:
        _GEM["models"] = [m for m in [os.environ.get("GEMINI_TTS_MODEL")] if m] + ([] if os.environ.get("GEMINI_TTS_ONLY") else ([m for m in list_tts_models(key) if "lite" not in m][:1] + [m for m in list_tts_models(key) if "lite" in m][:1]))  # lite = quota fallback (own quota; no style prompt is sent)
    models = ([_GEM["ok"]] if "ok" in _GEM else []) + _GEM["models"]
    prompt = (style + "\n\n" + text) if style else text
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseModalities": ["AUDIO"],
                                 "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
    last = None
    for m in models:
        req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent",
                                     data=json.dumps(body).encode(), headers={"Content-Type": "application/json", **({"x-goog-api-key": key} if key else {})})
        try:
            for attempt in range(5):
                try:
                    r = json.load(urllib.request.urlopen(req, timeout=300)); break
                except urllib.error.HTTPError as he:
                    if he.code in (429, 500, 503) and attempt < 4:
                        import time; time.sleep(4 * (attempt + 1)); continue
                    raise
            part = r["candidates"][0]["content"]["parts"][0]["inlineData"]
            raw = base64.b64decode(part["data"])
            if raw[:4] == b"RIFF":  # newer models return a WAV container
                import io
                with wave.open(io.BytesIO(raw)) as wf:
                    rate, ch = wf.getframerate(), wf.getnchannels()
                    a = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768
                    if ch > 1: a = a.reshape(-1, ch).mean(axis=1)
            else:  # raw 16-bit PCM, rate in mimeType
                rate = int((re.search(r"rate=(\d+)", part.get("mimeType", "")) or re.search(r"(\d+)", "24000")).group(1))
                a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768
            _GEM["ok"] = m
            return resample(a, rate, SR), m
        except Exception as e:  # try next model
            last = e
    raise RuntimeError(f"Gemini TTS failed: {last}")


def resample(a, sr_in, sr_out):
    if sr_in == sr_out: return a
    n = int(len(a) * sr_out / sr_in)
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)


def trim(a, thr=0.01):
    idx = np.where(np.abs(a) > thr)[0]
    return a[max(0, idx[0] - 240): idx[-1] + 480] if len(idx) else a


def piper_tts(text, path):
    model = os.environ.get("PIPER_MODEL", os.path.join(HERE, "voice", "id_ID-news_tts-medium.onnx"))
    subprocess.run([sys.executable, "-m", "piper", "-m", model, "-f", path, "--length-scale", "0.92", "--sentence-silence", "0"],
                   input=text.encode(), check=True, capture_output=True)
    with wave.open(path) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        return resample(trim(a), w.getframerate(), SR)


def pauses(a, thr_db=-38, min_len=0.12):
    """Return list of (start,end) seconds of silences."""
    win = int(SR * 0.02)
    n = len(a) // win
    rms = np.sqrt(np.mean(a[:n * win].reshape(n, win) ** 2, axis=1) + 1e-12)
    quiet = 20 * np.log10(rms) < thr_db
    out, s = [], None
    for i, q in enumerate(quiet):
        if q and s is None: s = i
        if not q and s is not None:
            if (i - s) * 0.02 >= min_len: out.append((s * 0.02, i * 0.02))
            s = None
    return out


def align_sentences(a, sents):
    """Split one narration into sentence spans: choose N-1 pauses (DP) so every sentence's speaking rate
    is as close as possible to the average, preferring longer pauses and pauses after punctuation."""
    dur = len(a) / SR
    # threshold relative to this take's loudness: comma pauses in Gemini takes are often only ~20 dB down
    win_ = int(SR * 0.02); n_ = len(a) // win_
    lv = 20 * np.log10(np.sqrt(np.mean(a[:n_ * win_].reshape(n_, win_) ** 2, axis=1)) + 1e-9) if n_ else np.array([-20.0])
    lvl = np.percentile(lv[lv > -60], 90) if (lv > -60).any() else -20
    ps = pauses(a, max(-40, lvl - 20), 0.08)
    lead = next((p1 for p0, p1 in ps if p0 <= 0.01), 0.0)
    tail = next((p0 for p0, p1 in ps if p1 >= dur - 0.03), dur)
    inner = [(p0, p1) for p0, p1 in ps if p0 > lead + 0.05 and p1 < tail - 0.05]
    n = len(sents)
    if n == 1 or len(inner) < n - 1:
        # fallback: proportional split
        lens = [len(clean_say(x)) for x in sents]; T = tail - lead; acc = 0; out = []
        for L in lens:
            st = lead + T * acc / sum(lens); acc += L; out.append((st, lead + T * acc / sum(lens)))
        return out
    chars = [len(clean_say(x)) + 4 for x in sents]
    speech = (tail - lead) - 0.35 * (n - 1)
    rate = speech / sum(chars)
    P = len(inner)
    INF = 1e18
    # dp[k][j] = best cost with sentence k ending at pause j
    def seg_cost(t0, t1, k):
        exp = rate * chars[k]; d = t1 - t0
        return (d - exp) ** 2 / max(exp, 0.3)
    dp = [[INF] * P for _ in range(n - 1)]; bk = [[-1] * P for _ in range(n - 1)]
    for j in range(P):
        dp[0][j] = seg_cost(lead, inner[j][0], 0) - 1.5 * (inner[j][1] - inner[j][0])
    for k in range(1, n - 1):
        for j in range(k, P):
            best, arg = INF, -1
            for q in range(k - 1, j):
                if dp[k - 1][q] >= INF: continue
                c = dp[k - 1][q] + seg_cost(inner[q][1], inner[j][0], k)
                if c < best: best, arg = c, q
            if arg >= 0:
                dp[k][j] = best - 1.5 * (inner[j][1] - inner[j][0]); bk[k][j] = arg
    best, arg = INF, -1
    for j in range(n - 2, P):
        if dp[n - 2][j] >= INF: continue
        c = dp[n - 2][j] + seg_cost(inner[j][1], tail, n - 1)
        if c < best: best, arg = c, j
    idx = [arg]
    for k in range(n - 2, 0, -1):
        idx.append(bk[k][idx[-1]])
    idx.reverse()
    out, st = [], lead
    for j in idx:
        out.append((st, inner[j][0])); st = inner[j][1]
    out.append((st, tail))
    return out


def say_of(s): return s["say"] if isinstance(s, dict) else s
def show_of(s): return s["show"] if isinstance(s, dict) else s


def split_phrases(text):
    """Split at , . ; : ? ! (keeps punctuation on the left phrase)."""
    toks, parts, cur = text.strip().split(), [], []
    for tk in toks:
        cur.append(tk)
        if re.search(r"[,.;:?!]$", tk) and tk.rstrip(".").lower() not in ("qs", "q.s", "hr", "h.r", "no", "saw", "swt", "ra"):
            parts.append(" ".join(cur)); cur = []
    if cur: parts.append(" ".join(cur))
    return parts or [text]


def phrase_spans(seg, say, show):
    """Times (relative to seg start) for each comma-phrase of the on-screen sentence, using the pauses in the audio."""
    ph = split_phrases(clean_say(show))
    if len(ph) == 1:
        return [(0.0, len(seg) / SR)]
    sp = align_sentences(seg, ph)
    return [(max(0.0, a_), b_) for a_, b_ in sp]


def _gemini_voice(spec, flat):
    """ONE request per video (free tier = 10 requests/day/model). Each sentence on its own line."""
    voice = os.environ.get("GEMINI_VOICE") or spec.get("voice", "Bodi")
    style = spec.get("voice_style", "Bacakan naskah berikut dengan gaya pencerita YouTube yang hangat, jelas, tenang dan sedikit bersemangat, dalam bahasa Indonesia. Beri jeda singkat di setiap akhir baris, dan jeda lebih panjang di antara paragraf. Bacakan persis teksnya saja.")
    text, prev = "", 0
    for si, s_ in flat:
        text += ("\n\n" if si != prev else "\n") + clean_say(s_); prev = si
    a, model = gemini_tts(text.strip(), voice, style)
    a = trim(a, 0.006)
    chars = sum(len(clean_say(s_)) for _, s_ in flat)
    if len(a) / SR > chars * 0.13 + 4:
        raise RuntimeError(f"Gemini audio too long ({len(a)/SR:.1f}s for {chars} chars), probably read extra text")
    return a, f"Gemini {model} / {voice}"


def _gemini_scene_voice(spec, flat, shows):
    """One Gemini call PER SCENE (user 2026-12-04: a single long take drifted out of sync).
    NO style prompt: Gemini TTS sometimes reads the style instruction aloud (found 2026-12-04: the evening take
    started with ~15 s of "Bacakan naskah berikut..."). Every take is checked against a Piper reading of the
    same text; a take much longer than that (extra speech) is rejected. Scene starts are exact; inside a scene
    (max 2 sentences) the pause DP splits sentences and comma phrases. Takes are cached (no quota on re-render)."""
    import hashlib
    voice = os.environ.get("GEMINI_VOICE") or spec.get("voice", "Bodi")
    style = spec.get("voice_style", "")
    groups = {}
    for k, ((si, s_), sh) in enumerate(zip(flat, shows)): groups.setdefault(si, []).append((k, s_, sh))
    pieces, spans, phr, t, model = [], [None] * len(flat), [None] * len(flat), 0.0, "?"
    for gi, si in enumerate(sorted(groups)):
        items = groups[si]
        text = "\n".join(clean_say(s_) for _, s_, _ in items)
        h = hashlib.sha1(json.dumps([voice, style, text]).encode()).hexdigest()[:12]
        cache = os.path.join(OUT_DIR, f"voice_scene{si:02d}_{h}.wav")
        if os.path.exists(cache):
            with wave.open(cache) as w:
                seg = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
            model = model if model != "?" else (os.environ.get("GEMINI_TTS_MODEL") or "gemini") + " (cached)"
        else:
            ref = piper_tts(text.replace("\n", " "), os.path.join(tempfile.gettempdir(), f"ref_scene{si}.wav"))
            for attempt in range(2):
                seg, model = gemini_tts(text, voice, style)
                seg = trim(seg, 0.006)
                if len(seg) / SR <= len(ref) / SR * 1.6 + 1.0: break
                print(f"scene {si}: take {len(seg)/SR:.1f}s vs reference {len(ref)/SR:.1f}s (extra speech), retrying", flush=True)
            else:
                raise RuntimeError(f"scene {si}: Gemini kept reading extra text")
            with wave.open(cache, "wb") as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(seg, -1, 1) * 32767).astype(np.int16).tobytes())
        if gi:
            pieces.append(np.zeros(int(GAP_SCENE * SR), np.float32)); t += GAP_SCENE
        sp = [(0.0, len(seg) / SR)] if len(items) == 1 else align_sentences(seg, [clean_say(s_) for _, s_, _ in items])
        for (k, s_, sh), (a0, a1) in zip(items, sp):
            sub = seg[int(a0 * SR):int(a1 * SR)]
            spans[k] = (t + a0, t + a1)
            phr[k] = [(t + a0 + b0, t + a0 + b1) for b0, b1 in phrase_spans(sub, s_, sh)]
        pieces.append(seg); t += len(seg) / SR
    return np.concatenate(pieces), spans, phr, f"Gemini {model} / {voice} (per scene)"


def mfcc_feat(a):
    import librosa
    m = librosa.feature.mfcc(y=a.astype(np.float32), sr=SR, n_mfcc=20, hop_length=480, n_fft=1200)
    m = m[1:]  # drop energy
    m = (m - m.mean(axis=1, keepdims=True)) / (m.std(axis=1, keepdims=True) + 1e-6)
    return m


def dtw_map(ref, hyp):
    """Return f(t_ref) -> t_hyp using DTW on MFCCs (two voices reading the same text)."""
    import librosa
    X, Y = mfcc_feat(ref), mfcc_feat(hyp)
    _, wp = librosa.sequence.dtw(X=X, Y=Y, metric="cosine")
    wp = wp[::-1]
    hop = 480 / SR
    ri, hj = wp[:, 0] * hop, wp[:, 1] * hop
    def f(t):
        k = np.searchsorted(ri, t)
        k0, k1 = max(0, k - 2), min(len(ri), k + 3)
        return float(np.median(hj[k0:k1])) if k1 > k0 else float(hj[-1])
    return f


def align_with_reference(a, flat, shows, work):
    """Sentence + phrase timings for a single long take: synthesize a Piper reference phrase by phrase (known
    boundaries), DTW-map them onto the Gemini take, then snap to real pauses in the take."""
    ref_parts, ref_marks, t = [], [], 0.0
    prev = 0
    for k, ((si, s_), sh) in enumerate(zip(flat, shows)):
        gap = 0 if k == 0 else (0.6 if si != prev else 0.35); prev = si
        ref_parts.append(np.zeros(int(gap * SR), np.float32)); t += gap
        ph_show = split_phrases(clean_say(sh))
        ph_say = split_phrases(clean_say(s_))
        if len(ph_say) != len(ph_show): ph_say = [clean_say(s_)]; ph_show = [clean_say(sh)]
        marks = []
        for q, ph in enumerate(ph_say):
            if q: ref_parts.append(np.zeros(int(0.15 * SR), np.float32)); t += 0.15
            seg = piper_tts(ph, os.path.join(work, f"r{k}_{q}.wav"))
            ref_parts.append(seg); marks.append((t, t + len(seg) / SR)); t += len(seg) / SR
        ref_marks.append(marks)
    ref = np.concatenate(ref_parts)
    f = dtw_map(ref, a)
    ps = pauses(a, -40, 0.08)
    def snap(tt, kind):
        # inside a pause -> its edge (start: where speech resumes, end: where it stopped)
        for p0, p1 in ps:
            if p0 - 0.06 <= tt <= p1 + 0.06:
                return p1 if kind == "start" else p0
        best, bd = tt, 0.45
        for p0, p1 in ps:
            c = p1 if kind == "start" else p0
            if abs(c - tt) < bd: best, bd = c, abs(c - tt)
        return best
    spans, phr = [], []
    for marks in ref_marks:
        m = [(snap(f(x0), "start"), snap(f(x1), "end")) for x0, x1 in marks]
        m = [(x0, max(x1, x0 + 0.15)) for x0, x1 in m]
        spans.append((m[0][0], m[-1][1])); phr.append(m)
    # keep everything monotonic
    for k in range(1, len(spans)):
        if spans[k][0] < spans[k - 1][1]:
            spans[k] = (spans[k - 1][1], max(spans[k][1], spans[k - 1][1] + 0.2))
            phr[k][0] = (spans[k][0], phr[k][0][1])
    return spans, phr


def build_voice(spec, work):
    """Returns (vo_track, list of scenes -> list of (start,end) relative to vo start), engine name."""
    flat = [(si, say_of(s)) for si, sc in enumerate(spec["scenes"]) for s in sc.get("say", [])]
    shows = [show_of(s) for sc in spec["scenes"] for s in sc.get("say", [])]
    if os.environ.get("TTS_ENGINE", "auto") != "piper" and spec.get("tts_mode", "scene") == "scene":
        try:
            a, spans, phr, engine = _gemini_scene_voice(spec, flat, shows)
            per_scene = [[] for _ in spec["scenes"]]
            for (si, s), sh, (st, en), ph in zip(flat, shows, spans, phr):
                per_scene[si].append({"show": sh, "start": st + VO_START, "end": en + VO_START,
                                      "phr": [(p0 + VO_START, p1 + VO_START) for p0, p1 in ph]})
            return a, per_scene, engine
        except Exception as e:
            print("Gemini per-scene TTS failed, falling back to Piper:", str(e)[:300], flush=True)
            os.environ["TTS_ENGINE"] = "piper"
    if os.environ.get("TTS_ENGINE", "auto") != "piper":
        try:
            import hashlib
            key_ = hashlib.sha1(json.dumps([spec.get("voice"), spec.get("voice_style"), [s_ for _, s_ in flat]]).encode()).hexdigest()
            cache = os.path.join(OUT_DIR, "voice_take.wav"); meta = cache + ".json"
            if os.path.exists(cache) and os.path.exists(meta) and json.load(open(meta)).get("key") == key_:
                with wave.open(cache) as w:
                    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
                engine = json.load(open(meta))["engine"] + " (cached take)"
            else:
                a, engine = _gemini_voice(spec, flat)
                with wave.open(cache, "wb") as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())
                json.dump({"key": key_, "engine": engine}, open(meta, "w"))
            spans, phr = align_with_reference(a, flat, shows, work)
            per_scene = [[] for _ in spec["scenes"]]
            for (si, s), sh, (st, en), ph in zip(flat, shows, spans, phr):
                per_scene[si].append({"show": sh, "start": st + VO_START, "end": en + VO_START,
                                      "phr": [(p0 + VO_START, p1 + VO_START) for p0, p1 in ph]})
            return a, per_scene, engine
        except Exception as e:
            print("Gemini TTS unavailable, falling back to Piper:", str(e)[:300], flush=True)
    if True:
        segs = [piper_tts(clean_say(s), os.path.join(work, f"p{k}.wav")) for k, (si, s) in enumerate(flat)]
        engine = "Piper id_ID-news_tts-medium"
    # each sentence is its own clip, so sentence timing is exact; phrases inside come from the clip's pauses
    pieces, spans, phr, t, prev = [], [], [], 0.0, 0
    for k, ((si, s), sh, seg) in enumerate(zip(flat, shows, segs)):
        gap = 0 if k == 0 else (GAP_SCENE if si != prev else GAP_SENT)
        prev = si
        pieces.append(np.zeros(int(gap * SR), np.float32)); t += gap
        pieces.append(seg); spans.append((t, t + len(seg) / SR))
        phr.append([(t + a_, t + b_) for a_, b_ in phrase_spans(seg, s, sh)])
        t += len(seg) / SR
    a = np.concatenate(pieces)
    per_scene = [[] for _ in spec["scenes"]]
    for (si, s), sh, (st, en), ph in zip(flat, shows, spans, phr):
        per_scene[si].append({"show": sh, "start": st + VO_START, "end": en + VO_START,
                              "phr": [(p0 + VO_START, p1 + VO_START) for p0, p1 in ph]})
    return a, per_scene, engine


# ---------------------------------------------------------------- sfx
def sfx_pop(vol=0.07):
    t = np.arange(int(SR * 0.12)) / SR
    f = 500 + 900 * t / 0.12
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35) * vol).astype(np.float32)

def sfx_swish(rng, vol=0.05):
    n = int(SR * 0.35); x = rng.standard_normal(n).astype(np.float32)
    k = np.ones(40) / 40; x = np.convolve(x, k, "same")
    x *= np.sin(np.linspace(0, np.pi, n)) ** 2
    return x / (np.abs(x).max() + 1e-6) * vol

def sfx_chime(vol=0.06):
    t = np.arange(int(SR * 1.2)) / SR
    s = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((880, 1), (1320, .5), (1760, .25)))
    return (s * np.exp(-t * 3.5) * vol).astype(np.float32)


# ---------------------------------------------------------------- background music (generated, royalty-free)
def _ks(freq, dur, seed):
    n = int(SR * dur); N = max(2, int(SR / freq))
    rng = np.random.default_rng(seed)
    buf = rng.uniform(-1, 1, N).astype(np.float32)
    buf = np.convolve(buf, np.ones(3) / 3, "same").astype(np.float32)
    out = np.empty(n, np.float32)
    for i in range(n):
        j = i % N
        v = buf[j]; out[i] = v
        buf[j] = 0.497 * (v + buf[(j + 1) % N])
    env = np.minimum(1, np.arange(n) / (0.004 * SR))
    return out * env


def make_music(dur, seed=0):
    """Soft oud-like plucked arpeggio + warm pad in D minor (i-VI-VII-v), ~76 BPM, with simple reverb."""
    rng = np.random.default_rng(seed)
    n = int(dur * SR) + SR
    mix = np.zeros(n, np.float32)
    bpm = [76, 68, 84, 72, 64, 80][seed % 6]          # tempo and key vary per series (YPP: avoid identical music)
    tr_ = [0, -2, 3, -4, 2, -5][(seed // 2) % 6]
    beat = 60 / bpm; bar = beat * 4
    m2f = lambda m: 440 * 2 ** ((m + tr_ - 69) / 12)
    prog_ = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 48, 52]]  # Dm Bb C Am
    if seed % 2: prog_ = [[50, 53, 57], [48, 52, 55], [46, 50, 53], [45, 49, 52]]  # Dm C Bb A
    t = np.arange(int(bar * SR)) / SR
    plucks = {}
    pattern = [0, 2, 1, 2, 0 + 12, 2, 1, 2]
    k = 0; pos = 0.0
    while pos < dur:
        ch = prog_[k % len(prog_)]
        i0 = int(pos * SR)
        # pad
        env = np.minimum(1, t / 0.8) * np.minimum(1, (bar - t) / 0.8)
        pad = sum(np.sin(2 * np.pi * m2f(m) * t * (1 + dt)) for m in ch for dt in (-0.002, 0.002)) / 6
        bass = np.sin(2 * np.pi * m2f(ch[0] - 12) * t) * 0.5
        seg = (pad * 0.35 + bass * 0.25) * env
        mix[i0:i0 + len(seg)] += seg[: n - i0]
        # arpeggio (8th notes)
        for e, idx in enumerate(pattern):
            if rng.random() < 0.18 and e % 2: continue
            m = ch[idx % 3] + 12 + (12 if idx >= 12 else 0)
            if m not in plucks: plucks[m] = _ks(m2f(m), 1.6, m)
            pl = plucks[m] * (0.55 + 0.25 * rng.random()) * (1.0 if e % 4 == 0 else 0.75)
            j = i0 + int(e * beat / 2 * SR)
            if j < n: mix[j:j + len(pl)] += pl[: n - j]
        pos += bar; k += 1
    # reverb
    ir_n = int(1.8 * SR)
    ir = rng.standard_normal(ir_n).astype(np.float32) * np.exp(-np.arange(ir_n) / (0.45 * SR))
    ir[0] = 0
    L = 1 << int(np.ceil(np.log2(n + ir_n)))
    wet = np.fft.irfft(np.fft.rfft(mix, L) * np.fft.rfft(ir, L), L)[:n].astype(np.float32)
    wet *= np.sqrt(np.mean(mix ** 2)) / (np.sqrt(np.mean(wet ** 2)) + 1e-9)
    out = mix * 0.75 + wet * 0.45
    # lowpass a bit for warmth
    out = np.convolve(out, np.ones(5) / 5, "same").astype(np.float32)
    out = out[: int(dur * SR)]
    fade = int(1.5 * SR); out[:fade] *= np.linspace(0, 1, fade); out[-fade:] *= np.linspace(1, 0, fade)
    return out / (np.sqrt(np.mean(out ** 2)) + 1e-9)  # unit RMS


# ---------------------------------------------------------------- drawing utils
SS = 2  # supersample factor for vector art

def new(w, h): return Image.new("RGBA", (int(w), int(h)), (0, 0, 0, 0))

def down(img): return img.resize((img.width // SS, img.height // SS), Image.LANCZOS)

def paste(base, layer, cx, cy, alpha=1.0, scale=1.0, rot=0.0):
    if alpha <= 0.003 or scale <= 0.01: return
    if rot: layer = layer.rotate(rot, resample=Image.BICUBIC, expand=True)
    if abs(scale - 1) > 0.003:
        layer = layer.resize((max(1, int(layer.width * scale)), max(1, int(layer.height * scale))), Image.BILINEAR)
    if alpha < 0.997:
        layer = layer.copy(); layer.putalpha(layer.getchannel("A").point(lambda v: int(v * alpha)))
    base.alpha_composite(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2)))

def rgba(c, a=255): return tuple(c[:3]) + (a,)

def star_pts(cx, cy, ro, ri, n=8, rot=0):
    return [(cx + (ro if i % 2 == 0 else ri) * math.cos(rot + math.pi * i / n), cy + (ro if i % 2 == 0 else ri) * math.sin(rot + math.pi * i / n)) for i in range(2 * n)]

def wavy(d, x0, x1, y, amp, col, width, frac=1.0):
    pts = []
    xe = x0 + (x1 - x0) * frac
    x = x0
    while x <= xe:
        pts.append((x, y + amp * math.sin((x - x0) / 22.0))); x += 4
    if len(pts) > 1: d.line(pts, fill=col, width=width, joint="curve")


# ---------------------------------------------------------------- icons (drawn at SS, returned downsampled)
def icon(name, size, p=1.0, extra=None):
    s = size * SS
    im = new(s, s); d = ImageDraw.Draw(im)
    o = max(3, int(s * 0.022))  # outline width
    ink = rgba(INK)
    c = s / 2
    if name == "book":
        d.rectangle((s*.08, s*.30, s*.92, s*.78), fill=rgba(GREEN), outline=ink, width=o)
        d.polygon([(s*.12, s*.27), (c, s*.33), (c, s*.74), (s*.12, s*.70)], fill=rgba(CREAM), outline=ink)
        d.polygon([(s*.88, s*.27), (c, s*.33), (c, s*.74), (s*.88, s*.70)], fill=rgba(CREAM), outline=ink)
        d.line((c, s*.33, c, s*.74), fill=ink, width=o)
        for k in range(5):
            y = s*.38 + k*s*.065
            d.line((s*.18, y, s*.44, y + s*.02), fill=rgba(GHOST), width=o//2 + 1)
            d.line((s*.56, y + s*.02, s*.82, y), fill=rgba(GHOST), width=o//2 + 1)
    elif name == "quran":
        d.rounded_rectangle((s*.22, s*.12, s*.78, s*.88), radius=s*.04, fill=rgba(GREEN), outline=ink, width=o)
        d.rectangle((s*.26, s*.16, s*.74, s*.84), outline=rgba(GOLD), width=o)
        d.polygon(star_pts(c, c, s*.15, s*.10), fill=rgba(GOLD), outline=ink)
        d.ellipse((c - s*.05, c - s*.05, c + s*.05, c + s*.05), fill=rgba(GREEN))
    elif name == "brain":
        for (x, y, r) in [(.35, .42, .2), (.55, .36, .2), (.68, .5, .18), (.45, .58, .2), (.3, .55, .15)]:
            d.ellipse((s*(x-r), s*(y-r), s*(x+r), s*(y+r)), fill=rgba(PINK), outline=ink, width=o)
        for (x, y, r) in [(.35, .42, .17), (.55, .36, .17), (.68, .5, .15), (.45, .58, .17), (.3, .55, .12)]:
            d.ellipse((s*(x-r), s*(y-r), s*(x+r), s*(y+r)), fill=rgba(PINK))
        for k in range(6):
            x = s*(.28 + k*.08); d.arc((x, s*.38, x + s*.1, s*.52), 200, 340, fill=rgba((190, 100, 120)), width=o)
        d.rectangle((s*.48, s*.7, s*.58, s*.84), fill=rgba(PINK), outline=ink, width=o)
    elif name == "megaphone":
        d.polygon([(s*.25, s*.42), (s*.65, s*.22), (s*.65, s*.78), (s*.25, s*.58)], fill=rgba(RED), outline=ink)
        d.rectangle((s*.15, s*.42, s*.27, s*.58), fill=rgba(CREAM), outline=ink, width=o)
        for k in range(3):
            r = s*(.12 + k*.08) * (0.8 + 0.2 * p)
            d.arc((s*.7 - r, c - r, s*.7 + r, c + r), -40, 40, fill=ink, width=o)
    elif name == "clipboard":
        d.rounded_rectangle((s*.22, s*.15, s*.78, s*.9), radius=s*.03, fill=rgba((180, 130, 80)), outline=ink, width=o)
        d.rectangle((s*.28, s*.22, s*.72, s*.84), fill=rgba(CREAM))
        d.rounded_rectangle((s*.4, s*.1, s*.6, s*.2), radius=s*.02, fill=rgba(GHOST), outline=ink, width=o)
        for k in range(4): d.line((s*.33, s*(.36 + k*.12), s*.33 + s*.34*clamp(p*4 - k), s*(.36 + k*.12)), fill=rgba(ACC[0]), width=o)
    elif name == "chart":
        d.line((s*.1, s*.85, s*.92, s*.85), fill=ink, width=o)
        hs = extra or [0.35, 0.7, 0.95]
        cols = [GHOST, (150, 200, 150), GREEN, ACC[1]]
        bw = s*.7/len(hs)
        for k, hv in enumerate(hs):
            x = s*.15 + k*bw
            hh = s*.7*hv*ease_out(p*1.3 - k*0.15)
            if hh > 2: d.rectangle((x, s*.85 - hh, x + bw*.7, s*.85), fill=rgba(cols[k % 4]), outline=ink, width=o)
    elif name == "heart":
        d.ellipse((s*.12, s*.2, s*.52, s*.6), fill=rgba(RED), outline=ink, width=o)
        d.ellipse((s*.48, s*.2, s*.88, s*.6), fill=rgba(RED), outline=ink, width=o)
        d.polygon([(s*.14, s*.48), (c, s*.88), (s*.86, s*.48)], fill=rgba(RED))
        d.line([(s*.14, s*.48), (c, s*.88), (s*.86, s*.48)], fill=ink, width=o)
        d.ellipse((s*.15, s*.23, s*.49, s*.57), fill=rgba(RED)); d.ellipse((s*.51, s*.23, s*.85, s*.57), fill=rgba(RED))
    elif name == "bulb":
        if p > 0:
            for k in range(8):
                a = k * math.pi / 4
                d.line((c + math.cos(a)*s*.34, s*.4 + math.sin(a)*s*.34, c + math.cos(a)*s*.45, s*.4 + math.sin(a)*s*.45), fill=rgba(GOLD), width=o)
        d.ellipse((s*.3, s*.18, s*.7, s*.6), fill=rgba((255, 225, 110)), outline=ink, width=o)
        d.rectangle((s*.4, s*.58, s*.6, s*.75), fill=rgba(GHOST), outline=ink, width=o)
    elif name == "mosque":
        d.rectangle((s*.2, s*.5, s*.8, s*.88), fill=rgba(CREAM), outline=ink, width=o)
        d.pieslice((s*.28, s*.25, s*.72, s*.75), 180, 360, fill=rgba(GREEN), outline=ink, width=o)
        for x in (.1, .84):
            d.rectangle((s*x, s*.3, s*(x + .06), s*.88), fill=rgba(CREAM), outline=ink, width=o)
            d.polygon([(s*x, s*.3), (s*(x + .03), s*.2), (s*(x + .06), s*.3)], fill=rgba(GOLD), outline=ink)
        d.pieslice((s*.42, s*.62, s*.58, s*.9), 180, 360, fill=rgba(BROWN)); d.rectangle((s*.42, s*.76, s*.58, s*.88), fill=rgba(BROWN))
        d.line((c, s*.25, c, s*.15), fill=ink, width=o)
        d.ellipse((c - s*.03, s*.1, c + s*.03, s*.16), fill=rgba(GOLD))
    elif name == "kaaba":
        d.polygon([(s*.15, s*.35), (s*.55, s*.25), (s*.85, s*.35), (s*.85, s*.82), (s*.55, s*.9), (s*.15, s*.82)], fill=rgba((30, 28, 26)), outline=ink)
        d.line([(s*.15, s*.45), (s*.55, s*.37), (s*.85, s*.45)], fill=rgba(GOLD), width=o*2)
        d.line((s*.55, s*.25, s*.55, s*.9), fill=rgba((60, 55, 50)), width=o)
    elif name == "moon":
        d.ellipse((s*.15, s*.15, s*.8, s*.8), fill=rgba(GOLD), outline=ink, width=o)
        d.ellipse((s*.32, s*.08, s*.92, s*.68), fill=(0, 0, 0, 0))
        im2 = new(s, s); d2 = ImageDraw.Draw(im2)
        d2.ellipse((s*.15, s*.15, s*.8, s*.8), fill=rgba(GOLD))
        mask = new(s, s); ImageDraw.Draw(mask).ellipse((s*.33, s*.07, s*.93, s*.67), fill=(0, 0, 0, 255))
        im2.putalpha(Image.fromarray(np.minimum(np.array(im2.getchannel("A")), 255 - np.array(mask.getchannel("A")))))
        im = im2; d = ImageDraw.Draw(im)
        d.polygon(star_pts(s*.75, s*.3, s*.09, s*.04, 5, -math.pi/2), fill=rgba(GOLD))
    elif name == "plate":
        d.ellipse((s*.08, s*.45, s*.92, s*.85), fill=rgba(CREAM), outline=ink, width=o)
        d.ellipse((s*.2, s*.52, s*.8, s*.78), outline=rgba(GHOST), width=o)
        d.chord((s*.25, s*.32, s*.75, s*.82), 180, 360, fill=(255, 255, 250, 255), outline=ink, width=o)
        for k in range(14):
            x = s*(.3 + (k*37 % 40)/100); y = s*(.45 + (k*53 % 12)/100)
            d.ellipse((x, y, x + s*.035, y + s*.02), outline=rgba(GHOST), width=1)
        d.ellipse((s*.6, s*.5, s*.78, s*.62), fill=rgba((200, 120, 60)), outline=ink, width=o)
    elif name == "trash":
        d.polygon([(s*.25, s*.3), (s*.75, s*.3), (s*.7, s*.9), (s*.3, s*.9)], fill=rgba(GHOST), outline=ink)
        d.line([(s*.25, s*.3), (s*.75, s*.3), (s*.7, s*.9), (s*.3, s*.9), (s*.25, s*.3)], fill=ink, width=o)
        ang = -25 * clamp(p)
        lid = new(s, s); ImageDraw.Draw(lid).rounded_rectangle((s*.2, s*.2, s*.8, s*.28), radius=s*.02, fill=rgba((120, 115, 105)), outline=ink, width=o)
        im.alpha_composite(lid.rotate(-ang, center=(s*.8, s*.28)))
        for k in range(3): d.line((s*(.38 + k*.12), s*.4, s*(.38 + k*.12), s*.8), fill=ink, width=o)
    elif name == "phone":
        d.rounded_rectangle((s*.28, s*.08, s*.72, s*.92), radius=s*.06, fill=rgba((40, 40, 45)), outline=ink, width=o)
        d.rectangle((s*.31, s*.15, s*.69, s*.82), fill=rgba(CREAM))
        for k in range(3):
            y = s*(.2 + k*.2)
            d.rounded_rectangle((s*.34, y, s*.66, y + s*.15), radius=s*.02, fill=rgba(ACC[k] if k < 3 else GHOST, 120))
        if p > 0.3:
            d.ellipse((s*.6, s*.05, s*.8, s*.25), fill=rgba(RED)); d.text((s*.665, s*.07), "!", font=font(F_POP, s*.13), fill=(255, 255, 255, 255))
    elif name == "coin":
        d.ellipse((s*.15, s*.15, s*.85, s*.85), fill=rgba(GOLD), outline=ink, width=o)
        d.ellipse((s*.25, s*.25, s*.75, s*.75), outline=rgba((170, 120, 40)), width=o)
        f = font(F_POP, s*.3); d.text((c, c), "Rp", font=f, fill=rgba((140, 95, 30)), anchor="mm")
    elif name == "clock":
        d.ellipse((s*.12, s*.12, s*.88, s*.88), fill=rgba(CREAM), outline=ink, width=o*2)
        a = -math.pi/2 + p * 2 * math.pi
        d.line((c, c, c + math.cos(a)*s*.28, c + math.sin(a)*s*.28), fill=ink, width=o)
        d.line((c, c, c + math.cos(a/12)*s*.18, c + math.sin(a/12)*s*.18), fill=ink, width=o*2)
        for k in range(12):
            b = k*math.pi/6; d.ellipse((c + math.cos(b)*s*.32 - 3*SS, c + math.sin(b)*s*.32 - 3*SS, c + math.cos(b)*s*.32 + 3*SS, c + math.sin(b)*s*.32 + 3*SS), fill=ink)
    elif name == "scroll":
        d.rectangle((s*.2, s*.2, s*.8, s*.8), fill=rgba((245, 232, 200)), outline=ink, width=o)
        for y in (.2, .8):
            d.rounded_rectangle((s*.14, s*(y - .05), s*.86, s*(y + .05)), radius=s*.05, fill=rgba((200, 160, 100)), outline=ink, width=o)
        for k in range(4): d.line((s*.28, s*(.35 + k*.1), s*.72, s*(.35 + k*.1)), fill=rgba(GHOST), width=o)
    elif name in ("question", "exclaim"):
        d.ellipse((s*.1, s*.1, s*.9, s*.9), fill=rgba(ACC[1] if name == "question" else RED), outline=ink, width=o)
        d.text((c, c + s*.03), "?" if name == "question" else "!", font=font(F_POP, s*.55), fill=(255, 255, 255, 255), anchor="mm")
    elif name == "chat":
        d.rounded_rectangle((s*.1, s*.15, s*.9, s*.7), radius=s*.12, fill=rgba(CREAM), outline=ink, width=o)
        d.polygon([(s*.25, s*.68), (s*.2, s*.88), (s*.42, s*.68)], fill=rgba(CREAM), outline=ink)
        d.line((s*.27, s*.69, s*.4, s*.69), fill=rgba(CREAM), width=o*2)
        for k in range(3): d.ellipse((s*(.3 + k*.15), s*.38, s*(.36 + k*.15), s*.44), fill=ink)
    elif name == "shield":
        d.polygon([(c, s*.1), (s*.85, s*.25), (s*.78, s*.62), (c, s*.92), (s*.22, s*.62), (s*.15, s*.25)], fill=rgba(GREEN), outline=ink)
        d.line([(c, s*.1), (s*.85, s*.25), (s*.78, s*.62), (c, s*.92), (s*.22, s*.62), (s*.15, s*.25), (c, s*.1)], fill=ink, width=o)
        d.line([(s*.35, s*.5), (s*.47, s*.62), (s*.67, s*.38)], fill=(255, 255, 255, 255), width=o*2)
    elif name == "warning":
        d.polygon([(c, s*.1), (s*.92, s*.86), (s*.08, s*.86)], fill=rgba(GOLD), outline=ink)
        d.line([(c, s*.1), (s*.92, s*.86), (s*.08, s*.86), (c, s*.1)], fill=ink, width=o)
        d.text((c, s*.6), "!", font=font(F_POP, s*.4), fill=ink, anchor="mm")
    elif name == "star":
        d.polygon(star_pts(c, c, s*.45, s*.32), fill=rgba(BROWN), outline=ink)
        d.polygon(star_pts(c, c, s*.38, s*.27), outline=rgba(GOLD), width=o)
    elif name == "rays":
        for k in range(11):
            a = math.pi/2 + (k - 5) * 0.11
            L = s*.9*ease_out(p*1.5 - k*0.03)
            d.line((c, s*.02, c + math.cos(a)*L, s*.02 + math.sin(a)*L), fill=rgba(GOLD, 200), width=o)
    elif name == "school":
        d.rectangle((s*.12, s*.42, s*.88, s*.88), fill=rgba((230, 120, 90)), outline=ink, width=o)
        d.polygon([(s*.06, s*.44), (c, s*.16), (s*.94, s*.44)], fill=rgba(BROWN), outline=ink)
        d.line([(s*.06, s*.44), (c, s*.16), (s*.94, s*.44), (s*.06, s*.44)], fill=ink, width=o)
        d.rectangle((s*.42, s*.66, s*.58, s*.88), fill=rgba(BROWN), outline=ink, width=o)
        for x in (.2, .66):
            d.rectangle((s*x, s*.52, s*(x + .14), s*.64), fill=rgba((200, 230, 240)), outline=ink, width=o)
        d.ellipse((c - s*.06, s*.28, c + s*.06, s*.4), fill=rgba(CREAM), outline=ink, width=o)
        d.line((c, s*.16, c, s*.04), fill=ink, width=o); d.polygon([(c, s*.04), (c + s*.12, s*.07), (c, s*.1)], fill=rgba(RED))
    elif name in ("check", "cross"):
        col = GREEN if name == "check" else RED
        d.ellipse((s*.1, s*.1, s*.9, s*.9), fill=rgba(col), outline=ink, width=o)
        if name == "check": d.line([(s*.3, s*.52), (s*.44, s*.66), (s*.7, s*.36)], fill=(255, 255, 255, 255), width=o*3, joint="curve")
        else:
            d.line((s*.32, s*.32, s*.68, s*.68), fill=(255, 255, 255, 255), width=o*3); d.line((s*.68, s*.32, s*.32, s*.68), fill=(255, 255, 255, 255), width=o*3)
    elif name == "bowl":
        d.chord((s*.12, s*.25, s*.88, s*.75), 180, 360, fill=(255, 255, 250, 255), outline=ink, width=o)
        d.chord((s*.1, s*.3, s*.9, s*.9), 0, 180, fill=rgba(ACC[2]), outline=ink, width=o)
        d.line((s*.1, s*.6, s*.9, s*.6), fill=ink, width=o)
        for k in range(3):
            x = s*(.35 + k*.12); d.arc((x, s*.05, x + s*.08, s*.25), 90, 270, fill=rgba(GHOST), width=o)
    elif name == "share":
        d.ellipse((s*.1, s*.1, s*.9, s*.9), fill=rgba(ACC[2]), outline=ink, width=o)
        pts = [(s*.33, c), (s*.64, s*.32), (s*.64, s*.68)]
        d.line([pts[1], pts[0], pts[2]], fill=(255, 255, 255, 255), width=o*2)
        for (x, y) in pts: d.ellipse((x - s*.08, y - s*.08, x + s*.08, y + s*.08), fill=(255, 255, 255, 255))
    elif name == "hand_heart":
        return icon("heart", size, p)
    elif name == "people":
        for k, x in enumerate((.25, .5, .75)):
            d.ellipse((s*(x - .08), s*.25, s*(x + .08), s*.41), fill=rgba(CREAM), outline=ink, width=o)
            d.pieslice((s*(x - .14), s*.45, s*(x + .14), s*.85), 180, 360, fill=rgba(ACC[k]), outline=ink, width=o)
    elif name == "mic":
        d.rounded_rectangle((s*.38, s*.1, s*.62, s*.55), radius=s*.12, fill=rgba(GHOST), outline=ink, width=o)
        d.arc((s*.28, s*.3, s*.72, s*.68), 0, 180, fill=ink, width=o)
        d.line((c, s*.68, c, s*.85), fill=ink, width=o); d.line((s*.35, s*.85, s*.65, s*.85), fill=ink, width=o)
    elif name in ("cloud_rain", "cloud"):
        cl = (215, 228, 245)
        for (x0, y0, x1, y1) in ((s*.12, s*.30, s*.50, s*.62), (s*.32, s*.14, s*.74, s*.56), (s*.55, s*.30, s*.90, s*.62)):
            d.ellipse((x0, y0, x1, y1), fill=rgba(cl), outline=ink, width=o)
        d.rounded_rectangle((s*.18, s*.42, s*.84, s*.62), radius=s*.1, fill=rgba(cl))
        d.line((s*.22, s*.62, s*.80, s*.62), fill=ink, width=o)
        for k in range(3) if name == "cloud_rain" else []:
            x = s*(.30 + k*.2)
            d.polygon([(x, s*.70), (x - s*.05, s*.82), (x, s*.88), (x + s*.05, s*.82)], fill=rgba((70, 140, 230)), outline=ink)
    elif name == "sprout":
        d.line((c, s*.88, c, s*.42), fill=rgba((60, 140, 80)), width=o*2)
        d.ellipse((c - s*.32, s*.30, c, s*.52), fill=rgba((90, 180, 100)), outline=ink, width=o)
        d.ellipse((c, s*.18, c + s*.34, s*.42), fill=rgba((90, 180, 100)), outline=ink, width=o)
        d.rounded_rectangle((s*.28, s*.80, s*.72, s*.92), radius=s*.04, fill=rgba((150, 100, 60)), outline=ink, width=o)
    else:
        d.ellipse((s*.2, s*.2, s*.8, s*.8), fill=rgba(GOLD), outline=ink, width=o)
    return down(im)


def load_ayah(ref):
    sura, ayah = [int(x) for x in ref.split(":")]
    d = json.load(open(os.path.join(HERE, "assets", "quran", f"{sura}.json")))
    v = d["verses"][ayah - 1]; assert v["id"] == ayah
    return d, v


def ayat_card(pr, w=900, max_h=560):
    """Qur'an verse card: Arabic (Uthmani, from assets/quran = quran-json, Kemenag translation) + Indonesian translation.
    pr: ref "58:11", optional words [a, b] (slice of Arabic words), optional tr (must be an exact substring of the translation)."""
    d, v = load_ayah(pr["ref"])
    ar_words = v["text"].split()
    if pr.get("words"): ar_words = ar_words[pr["words"][0]:pr["words"][1]]
    # quran-json writes open dammatan as U+065E, which AmiriQuran lacks (renders a box) -> U+08F1 (same mark in Amiri)
    ar_words = [w_.replace("\u065e", "\u08f1") for w_ in ar_words]
    tr = pr.get("tr") or v["translation"]
    assert tr.strip(" .\"'") in v["translation"], "tr must be quoted from the official translation"
    label = pr.get("label") or f"QS. {d['transliteration']} : {v['id']}"
    for ar_size in range(64, 34, -2):
        fa = font("AmiriQuran-Regular.ttf", ar_size * SS)
        lines, cur = [], []
        for wd in ar_words:
            test = " ".join(cur + [wd])
            if cur and fa.getlength(test, direction="rtl", language="ar") > (w - 90) * SS:
                lines.append(" ".join(cur)); cur = [wd]
            else: cur.append(wd)
        if cur: lines.append(" ".join(cur))
        ft = font(F_HANDR, max(30, int(ar_size * 0.62)) * SS)
        trl = wrap_words(("\u201C" + tr.strip() + "\u201D").split(), ft, (w - 90) * SS)
        lh_a, lh_t = ar_size * 2.05, max(30, int(ar_size * 0.62)) * 1.35
        h = 90 + len(lines) * lh_a + 42 + len(trl) * lh_t + 40
        if h <= max_h: break
    im = new(w * SS, int(h * SS)); dr = ImageDraw.Draw(im)
    dr.rounded_rectangle((4 * SS, 30 * SS, (w - 4) * SS, (h - 4) * SS), radius=28 * SS, fill=rgba((255, 251, 240)), outline=rgba(GOLD), width=5 * SS)
    dr.rounded_rectangle((16 * SS, 42 * SS, (w - 16) * SS, (h - 16) * SS), radius=20 * SS, outline=rgba(GOLD, 120), width=2 * SS)
    fl = font(F_POP, 30 * SS); lw_ = fl.getlength(label) + 60 * SS
    dr.rounded_rectangle((w * SS / 2 - lw_ / 2, 4 * SS, w * SS / 2 + lw_ / 2, 58 * SS), radius=27 * SS, fill=rgba(GREEN))
    dr.text((w * SS / 2, 31 * SS), label, font=fl, fill=(255, 255, 255, 255), anchor="mm")
    y = 84 * SS
    for ln in lines:
        dr.text((w * SS / 2, y + lh_a * SS / 2), ln, font=fa, fill=rgba(INK), anchor="mm", direction="rtl", language="ar")
        y += lh_a * SS
    y += 28 * SS
    dr.line((w * SS / 2 - 80 * SS, y, w * SS / 2 + 80 * SS, y), fill=rgba(GOLD), width=3 * SS)
    y += 18 * SS
    for ln in trl:
        dr.text((w * SS / 2, y + lh_t * SS / 2), ln, font=ft, fill=rgba(ACC[2]), anchor="mm")
        y += lh_t * SS
    return down(im)


def card(num, label, w=380, h=230, accent=GREEN):
    im = new(w*SS, h*SS); d = ImageDraw.Draw(im)
    d.rounded_rectangle((6*SS, 6*SS, (w - 6)*SS, (h - 6)*SS), radius=26*SS, fill=rgba(CREAM), outline=rgba((190, 140, 70)), width=5*SS)
    if num is not None:
        d.ellipse(((w/2 - 36)*SS, 34*SS, (w/2 + 36)*SS, 106*SS), fill=rgba(accent), outline=rgba(INK), width=3*SS)
        d.text((w/2*SS, 71*SS), str(num), font=font(F_POP, 44*SS), fill=(255, 255, 255, 255), anchor="mm")
    f = font(F_POP, 40*SS)
    lines = wrap_words(label.upper().split(), f, (w - 50)*SS)
    y0 = (165 if num is not None else h/2 - (len(lines) - 1)*24)*SS
    for k, ln in enumerate(lines):
        d.text((w/2*SS, y0 + k*50*SS - (len(lines) - 1)*25*SS*(1 if num is not None else 0)), ln, font=f, fill=rgba(BROWN), anchor="mm")
    return down(im)


def bignum(value_str, label, p):
    digits = re.sub(r"[^\d]", "", value_str)
    shown = value_str
    if digits:
        v = int(int(digits) * ease_out(p * 1.2))
        shown = f"{v:,}".replace(",", ".") if "." in value_str or "," in value_str else str(v)
        if not value_str[0].isdigit(): shown = re.match(r"^\D*", value_str).group(0) + shown
        if not value_str[-1].isdigit(): shown += re.search(r"\D*$", value_str).group(0)
    f = font(F_POP, 120*SS); tw = f.getlength(value_str) + 80*SS
    w, h = int(tw), int(300*SS)
    im = new(w, h); d = ImageDraw.Draw(im)
    d.rounded_rectangle((6*SS, 6*SS, w - 6*SS, 190*SS), radius=30*SS, fill=rgba(CREAM), outline=rgba((190, 140, 70)), width=6*SS)
    d.text((w/2, 98*SS), shown, font=f, fill=rgba(ACC[1]), anchor="mm")
    d.text((w/2, 245*SS), label, font=font(F_POP, 48*SS), fill=rgba(INK), anchor="mm")
    return down(im)


# ---------------------------------------------------------------- stickman
# Stickman: tall hatched capsule body, long thin legs, curved arms with mitten hands, floor shadow.
# Each pose = (left hand, left elbow, right hand, right elbow) as offsets from that side's shoulder, in body units (1u = 1px at scale 1).
# "front": arms drawn over the body (crossed, think).
POSES = {
    "idle":    dict(L=((-30, 150), (-28, 75)), R=((30, 150), (28, 75))),
    "wave":    dict(L=((-30, 150), (-28, 75)), R=((70, -120), (85, -30)), wave="R"),
    "cheer":   dict(L=((-80, -130), (-80, -45)), R=((80, -130), (80, -45))),
    "point":   dict(L=((-30, 150), (-28, 75)), R=((165, -20), (85, -5))),
    "think":   dict(L=((75, 80), (15, 100)), R=((-18, -8), (80, 80)), front=True),
    "hips":    dict(L=((-12, 95), (-80, 50)), R=((12, 95), (80, 50))),
    "thumbs":  dict(L=((-12, 95), (-80, 50)), R=((35, -135), (75, -50)), thumb="R"),
    "crossed": dict(L=((70, 50), (10, 85)), R=((-70, 58), (-10, 92)), front=True),
    "shock":   dict(L=((40, -75), (-75, -20)), R=((-40, -75), (75, -20))),
    "explain": dict(L=((-12, 95), (-80, 50)), R=((150, 30), (70, 75)), palm="R"),
    "shrug":   dict(L=((-110, -30), (-60, 70)), R=((110, -30), (60, 70))),
    "sad":     dict(L=((-15, 155), (-20, 80)), R=((15, 155), (20, 80))),
}
POSES["happy"] = POSES["cheer"]


def _bez(p0, c, p1, n=18, wob=0.0, rng=None):
    pts = []
    for k in range(n + 1):
        u = k / n
        x = (1 - u) ** 2 * p0[0] + 2 * (1 - u) * u * c[0] + u * u * p1[0]
        y = (1 - u) ** 2 * p0[1] + 2 * (1 - u) * u * c[1] + u * u * p1[1]
        if wob and rng is not None and 0 < k < n:
            x += rng.uniform(-wob, wob); y += rng.uniform(-wob, wob)
        pts.append((x, y))
    return pts


def _line(d, pts, col, w):
    d.line(pts, fill=col, width=int(w), joint="curve")
    r = w / 2
    for (x, y) in (pts[0], pts[-1]):
        d.ellipse((x - r, y - r, x + r, y + r), fill=col)


_HATCH = {}

def _hatch(w, h, s):
    key = (int(w), int(h))
    if key in _HATCH: return _HATCH[key]
    rng = np.random.default_rng(42)
    im = new(w, h); d = ImageDraw.Draw(im)
    y = -h * 0.1
    while y < h * 1.1:
        a = rng.uniform(-0.18, 0.05)
        x0, x1 = -10, w + 10
        y0 = y + rng.uniform(-3, 3) * s; y1 = y0 + (x1 - x0) * a
        d.line((x0, y0, x1, y1), fill=rgba((55, 55, 55), int(rng.uniform(150, 235))), width=max(1, int(rng.uniform(1.4, 2.6) * s)))
        y += rng.uniform(3.2, 5.5) * s
    _HATCH[key] = im
    return im


def stickman(pose, face, t, talk=False, scale=1.0, flip=False, seed=0):
    s = SS * scale
    W_, H_ = int(460 * s), int(640 * s)
    im = new(W_, H_); d = ImageDraw.Draw(im)
    ink = rgba(INK); lw = max(2, int(6.5 * s)); olw = max(2, int(5 * s))
    rng = np.random.default_rng(int(seed * 100) + 7)
    cx = W_ / 2
    bob = math.sin(t * 3 + seed) * 3 * s
    floor = H_ - 30 * s
    # shadow
    d.ellipse((cx - 85 * s, floor - 12 * s, cx + 85 * s, floor + 12 * s), fill=(0, 0, 0, 28))
    bw, bh = 66 * s, 160 * s
    hip_y = floor - 175 * s + bob
    bt = hip_y - bh + 12 * s
    # legs (slightly curved)
    for sx in (-1, 1):
        hx = cx + sx * 16 * s; fx = cx + sx * 40 * s
        pts = _bez((hx, hip_y), (hx + sx * 8 * s, (hip_y + floor) / 2), (fx, floor - 12 * s), 12, 0.6 * s, rng)
        _line(d, pts, ink, lw)
        d.ellipse((fx - 26 * s + sx * 12 * s, floor - 24 * s, fx + 26 * s + sx * 12 * s, floor + 2 * s), fill=(255, 255, 255, 255), outline=ink, width=olw)
    P = POSES.get(pose, POSES["idle"])
    sh_y = bt + 34 * s
    shoulders = {"L": (cx - bw / 2 + 6 * s, sh_y), "R": (cx + bw / 2 - 6 * s, sh_y)}

    def arm(side):
        (hx, hy), (ex, ey) = P[side]
        ox, oy = shoulders[side]
        if P.get("wave") == side:
            hx += 22 * math.sin(t * 9); hy += 6 * math.cos(t * 9)
        if pose == "explain" and side == "R":
            hy += 8 * math.sin(t * 4)
        if pose == "cheer":
            hy += 8 * math.sin(t * 8 + (0 if side == "L" else 1.5))
        hand = (ox + hx * s, oy + hy * s); el = (ox + ex * s, oy + ey * s)
        pts = _bez((ox, oy), (2 * el[0] - (ox + hand[0]) / 2, 2 * el[1] - (oy + hand[1]) / 2), hand, 16, 0.5 * s, rng)
        _line(d, pts, ink, lw)
        # mitten hand
        ang = math.atan2(pts[-1][1] - pts[-3][1], pts[-1][0] - pts[-3][0])
        r = 15 * s
        cxh, cyh = hand[0] + math.cos(ang) * r * 0.6, hand[1] + math.sin(ang) * r * 0.6
        d.ellipse((cxh - r, cyh - r * 0.85, cxh + r, cyh + r * 0.85), fill=(255, 255, 255, 255), outline=ink, width=olw)
        if P.get("thumb") == side:
            d.rounded_rectangle((cxh - 4 * s, cyh - 26 * s, cxh + 5 * s, cyh - 6 * s), radius=4 * s, fill=(255, 255, 255, 255), outline=ink, width=olw)

    front = P.get("front", False)
    if not front:
        arm("L"); arm("R")
    # body: hatched capsule
    box = (cx - bw / 2, bt, cx + bw / 2, hip_y + 12 * s)
    mask = new(W_, H_); ImageDraw.Draw(mask).rounded_rectangle(box, radius=bw / 2, fill=(0, 0, 0, 255))
    body = new(W_, H_); ImageDraw.Draw(body).rounded_rectangle(box, radius=bw / 2, fill=(255, 255, 255, 255))
    hatch = _hatch(int(bw), int(box[3] - box[1]), s)
    body.alpha_composite(hatch, (int(box[0]), int(box[1])))
    body.putalpha(Image.fromarray(np.minimum(np.array(body.getchannel("A")), np.array(mask.getchannel("A")))))
    im.alpha_composite(body); d = ImageDraw.Draw(im)
    d.rounded_rectangle(box, radius=bw / 2, outline=ink, width=olw)
    # head
    hr = 56 * s; hc = (cx, bt - hr + 14 * s)
    d.ellipse((hc[0] - hr, hc[1] - hr, hc[0] + hr, hc[1] + hr), fill=(255, 255, 255, 255), outline=ink, width=max(2, int(5.5 * s)))
    blink = (t + seed * 0.7) % 3.3 < 0.12
    for sx in (-1, 1):
        x = hc[0] + sx * 19 * s; y = hc[1] - 8 * s
        if blink:
            d.line((x - 7 * s, y, x + 7 * s, y), fill=ink, width=olw)
        elif face == "shock":
            d.ellipse((x - 7 * s, y - 9 * s, x + 7 * s, y + 9 * s), outline=ink, width=max(2, int(3 * s)))
            d.ellipse((x - 3 * s, y - 3 * s, x + 3 * s, y + 3 * s), fill=ink)
        else:
            d.ellipse((x - 5.5 * s, y - 6.5 * s, x + 5.5 * s, y + 6.5 * s), fill=ink)
    if face in ("sad", "angry"):
        for sx in (-1, 1):
            x = hc[0] + sx * 19 * s
            d.line((x - 10 * s, hc[1] - 24 * s - sx * 4 * s * (1 if face == "sad" else -1), x + 10 * s, hc[1] - 24 * s + sx * 4 * s * (1 if face == "sad" else -1)), fill=ink, width=olw)
    my = hc[1] + 20 * s
    mouth_open = talk and (math.sin(t * 22) > 0)
    if face == "shock":
        d.ellipse((hc[0] - 10 * s, my - 8 * s, hc[0] + 10 * s, my + 16 * s), fill=ink)
    elif face in ("sad", "angry"):
        d.arc((hc[0] - 18 * s, my + 2 * s, hc[0] + 18 * s, my + 24 * s), 205, 335, fill=ink, width=olw)
    elif face == "happy" or mouth_open:
        d.chord((hc[0] - 24 * s, my - 14 * s, hc[0] + 24 * s, my + 20 * s), 0, 180, fill=ink)
        d.chord((hc[0] - 14 * s, my + 2 * s, hc[0] + 14 * s, my + 18 * s), 0, 180, fill=rgba((220, 110, 110)))
    else:
        d.arc((hc[0] - 22 * s, my - 18 * s, hc[0] + 22 * s, my + 12 * s), 30, 150, fill=ink, width=olw)
    if front:
        arm("L"); arm("R")
    im = down(im)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return im


# ---------------------------------------------------------------- text
def wrap_words(words, f, maxw):
    lines, cur = [], []
    for w_ in words:
        test = " ".join(cur + [w_])
        if cur and f.getlength(test) > maxw:
            lines.append(" ".join(cur)); cur = [w_]
        else:
            cur.append(w_)
    if cur: lines.append(" ".join(cur))
    return lines


def parse_marked(s):
    """'Ajarkan *anak-anak* kita' -> [(word, is_key)]"""
    out = []
    for tok in s.split():
        key = tok.startswith("*") or tok.endswith("*") or "*" in tok
        out.append((tok.replace("*", ""), key))
    return out


def layout_scene_text(sents, maxw=920, maxh=520, fname=None, smax=80, smin=36, lh=1.22, align="center"):
    """Return list of placed words: dict(word,key,x,y,font,size,sent_idx,word_idx) with auto-fitting sizes."""
    fname = fname or F_HAND
    for base in range(smax, smin, -2):
        placed, y = [], 0
        for si, s in enumerate(sents):
            size = base if si == 0 else int(base*0.86)
            f = font(fname, size)
            toks = parse_marked(s["show"])
            words = [w for w, _ in toks]
            lines = wrap_words(words, f, maxw)
            wi = 0
            for ln in lines:
                lw_ = f.getlength(ln); x = (W - lw_)/2 if align == "center" else (W - maxw)/2
                for w_ in ln.split(" "):
                    placed.append({"w": w_, "key": toks[wi][1], "x": x, "y": y, "f": f, "size": size, "si": si, "wi": wi})
                    x += f.getlength(w_ + " "); wi += 1
                y += size*lh
            y += size*0.25
        if y <= maxh: return placed, y
    return placed, y


def syllables(w):
    w = w.lower()
    if re.search(r"\d", w): return 2 + len(re.sub(r"\D", "", w))
    return max(1, len(re.findall(r"[aiueo]+", w)))


def word_times(sent):
    """Start time of each on-screen word. Sentence/phrase boundaries come from the audio; inside a phrase
    words are spread by syllable count. A small delay keeps the text from ever running ahead of the voice."""
    toks = parse_marked(sent["show"])
    words = [w for w, _ in toks]
    phr = sent.get("phr") or [(sent["start"], sent["end"])]
    groups = [len(p.split()) for p in split_phrases(sent["show"].replace("*", ""))]
    if sum(groups) != len(words) or len(groups) != len(phr):
        groups, phr = [len(words)], [(sent["start"], sent["end"])]
    out, wi = [], 0
    for n, (p0, p1) in zip(groups, phr):
        ws = words[wi:wi + n]; tot = sum(syllables(w) for w in ws) or 1; acc = 0
        for w in ws:
            out.append(p0 + (p1 - p0) * acc / tot + 0.06); acc += syllables(w)
        wi += n
    return out


# ---------------------------------------------------------------- background + logo
class Assets:
    def __init__(self, spec):
        rng = np.random.default_rng(11)
        small = rng.random((24, 14)).astype(np.float32)
        noise = np.array(Image.fromarray((small*255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32)/255
        fine = np.array(Image.fromarray((rng.random((H//4, W//4))*255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32)/255
        base = np.array(PAPER, np.float32)
        tex = base[None, None, :] * (0.96 + 0.04*noise[..., None] + 0.02*fine[..., None])
        xs = np.linspace(-1, 1, W)[None, :]; ys = np.linspace(-1, 1, H)[:, None]
        vig = 1 - 0.18*np.clip(xs**2*0.9 + ys**2*0.5, 0, 1)
        tex = np.clip(tex*vig[..., None], 0, 255).astype(np.uint8)
        self.bg = Image.fromarray(tex, "RGB").convert("RGBA")
        pat = new(W, H); d = ImageDraw.Draw(pat)
        for yy in range(0, H + 200, 200):
            for xx in range(0, W + 200, 200):
                d.polygon(star_pts(xx, yy, 46, 32, 8, math.pi/8), outline=rgba(BROWN, 16), width=2)
        self.bg.alpha_composite(pat)
        self.dust = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(2, 4.5), rng.uniform(8, 25), rng.uniform(0, 6.3)) for _ in range(40)]
        lp = os.path.join(HERE, "assets", "logo.png")
        self.logo_src = Image.open(lp).convert("RGBA") if os.path.exists(lp) else None
        self.logo = self.make_logo(150)
        self.cache = {}
        self.spec = spec
        self.pc = None
        if spec.get("theme") == "papercut":
            import papercut
            self.pc = papercut.PaperScene(seed=int(spec.get("pc_seed", 3)))
        self.th = None
        import themes
        if spec.get("theme") == "3d": import theme3d  # registers the 3D theme (studio3d/, three.js on CPU)
        if spec.get("theme") in themes.THEMES:
            self.th = themes.make(sys.modules[__name__], spec)
            self.logo = self.make_logo(150)

    def make_logo(self, size):
        if getattr(self, "logo_src", None) is not None:
            im = self.logo_src.copy(); im.thumbnail((size, size), Image.LANCZOS)
            sh = new(im.width + 30, im.height + 30)
            blur = Image.new("RGBA", im.size, (0, 0, 0, 0)); blur.putalpha(im.getchannel("A").point(lambda v: v * 60 // 255))
            sh.alpha_composite(blur, (15, 22)); sh = sh.filter(ImageFilter.GaussianBlur(7)); sh.alpha_composite(im, (15, 15))
            return sh
        s = size*SS; im = new(s, s); d = ImageDraw.Draw(im)
        c = s/2
        d.polygon(star_pts(c, c, s*.48, s*.38, 8, math.pi/8), fill=rgba((110, 70, 38)), outline=rgba(INK))
        d.polygon(star_pts(c, c, s*.42, s*.33, 8, math.pi/8), outline=rgba(GOLD), width=SS*2)
        d.pieslice((c - s*.13, c - s*.2, c + s*.13, c + s*.06), 180, 360, fill=rgba(CREAM))
        d.rectangle((c - s*.13, c - s*.07, c + s*.13, c + s*.12), fill=rgba(CREAM))
        d.ellipse((c - s*.05, c - s*.13, c + s*.03, c - s*.05), fill=rgba((110, 70, 38)))
        d.ellipse((c - s*.03, c - s*.14, c + s*.05, c - s*.06), fill=rgba(CREAM))
        d.polygon([(c - s*.18, c + s*.1), (c, c + s*.06), (c + s*.18, c + s*.1), (c + s*.18, c + s*.18), (c, c + s*.14), (c - s*.18, c + s*.18)], fill=rgba(CREAM), outline=rgba(INK))
        return down(im)

    def get(self, key, fn):
        if key not in self.cache: self.cache[key] = fn()
        return self.cache[key]


# ---------------------------------------------------------------- templates: scene backgrounds, frame, title, chapter cards
def _ol(a=110): return rgba(INK, a)


def scene_bg(kind):
    """Soft illustrated backdrop for a scene. Kept low-contrast and away from the text zone; the floor starts at y=1470."""
    S_ = SS
    im = new(W * S_, H * S_); d = ImageDraw.Draw(im)
    X = lambda v: v * S_
    o = 4 * S_
    floor_col = {"mosque": (170, 60, 55), "street": (150, 145, 140), "desert": (226, 190, 130), "nature": (150, 185, 120),
                 "market": (190, 160, 120)}.get(kind, (205, 180, 140))
    d.rectangle((0, X(1470), X(W), X(H)), fill=rgba(floor_col, 150))
    d.line((0, X(1470), X(W), X(1470)), fill=_ol(90), width=o)
    if kind in ("classroom", "school"):
        d.rectangle((X(130), X(800), X(950), X(1260)), fill=rgba((58, 92, 74), 170), outline=rgba(BROWN, 170), width=o * 3)
        d.text((X(540), X(845)), "بسم الله", font=font("Amiri-Bold.ttf", 54 * S_), fill=(240, 240, 230, 150), anchor="mm")
        for x in (60, 820):
            d.rectangle((X(x), X(1390), X(x + 200), X(1420)), fill=rgba(BROWN, 170), outline=_ol(), width=o)
            d.rectangle((X(x + 15), X(1420), X(x + 30), X(1560)), fill=rgba(BROWN, 170)); d.rectangle((X(x + 170), X(1420), X(x + 185), X(1560)), fill=rgba(BROWN, 170))
        d.ellipse((X(900), X(640), X(1010), X(750)), fill=rgba(CREAM, 170), outline=_ol(), width=o)
        d.line((X(955), X(695), X(955), X(660)), fill=_ol(), width=o); d.line((X(955), X(695), X(980), X(705)), fill=_ol(), width=o)
    elif kind == "mosque":
        for (x0, x1) in ((30, 250), (830, 1050)):
            d.rectangle((X(x0), X(1000), X(x1), X(1470)), fill=rgba((232, 214, 176), 170), outline=_ol(), width=o)
            d.pieslice((X(x0), X(890), X(x1), X(1110)), 180, 360, fill=rgba((232, 214, 176), 170), outline=_ol(), width=o)
            d.rectangle((X(x0 + 40), X(1050), X(x1 - 40), X(1470)), fill=rgba((120, 150, 170), 90))
        for x in (330, 750):
            d.line((X(x), X(640), X(x), X(760)), fill=_ol(), width=o)
            d.polygon([(X(x - 30), X(790)), (X(x), X(760)), (X(x + 30), X(790)), (X(x + 24), X(850)), (X(x - 24), X(850))], fill=rgba(GOLD, 170), outline=_ol())
            d.ellipse((X(x - 10), X(800), X(x + 10), X(830)), fill=(255, 240, 180, 200))
        for k in range(0, W, 120):
            d.line((X(k), X(1470), X(k), X(H)), fill=rgba(GOLD, 90), width=o)
    elif kind == "home":
        d.rectangle((X(40), X(820), X(250), X(1120)), fill=rgba((190, 220, 235), 140), outline=rgba(BROWN, 170), width=o * 2)
        d.line((X(145), X(820), X(145), X(1120)), fill=rgba(BROWN, 170), width=o); d.line((X(40), X(970), X(250), X(970)), fill=rgba(BROWN, 170), width=o)
        d.polygon([(X(30), X(800)), (X(90), X(800)), (X(70), X(1140)), (X(30), X(1140))], fill=rgba(ACC[0], 120))
        d.rectangle((X(850), X(830), X(1020), X(980)), fill=rgba(CREAM, 160), outline=rgba(BROWN, 170), width=o * 2)
        d.polygon(star_pts(X(935), X(905), X(45), X(30)), outline=rgba(GOLD, 170), width=o)
        d.rounded_rectangle((X(780), X(1330), X(1080), X(1480)), radius=X(30), fill=rgba(ACC[2], 120), outline=_ol(), width=o)
        d.ellipse((X(60), X(1350), X(160), X(1470)), fill=rgba((160, 110, 70), 150), outline=_ol(), width=o)
        for k in range(5): d.ellipse((X(70 + k * 12), X(1240 + (k % 2) * 30), X(150 - k * 6), X(1360)), fill=rgba(GREEN, 110))
    elif kind == "market":
        for (x0, x1) in ((0, 270), (810, 1080)):
            for k in range(6):
                d.rectangle((X(x0 + k * (x1 - x0) / 6), X(880), X(x0 + (k + 1) * (x1 - x0) / 6), X(960)), fill=rgba(ACC[0] if k % 2 else CREAM, 160))
            d.line((X(x0), X(960), X(x1), X(960)), fill=_ol(), width=o)
            d.rectangle((X(x0 + 20), X(1300), X(x1 - 20), X(1470)), fill=rgba((170, 120, 70), 150), outline=_ol(), width=o)
            for k in range(4): d.ellipse((X(x0 + 40 + k * 50), X(1260), X(x0 + 85 + k * 50), X(1305)), fill=rgba([ACC[1], RED, GREEN, ACC[1]][k], 170))
            d.line((X(x0 + 25), X(960), X(x0 + 25), X(1300)), fill=_ol(), width=o); d.line((X(x1 - 25), X(960), X(x1 - 25), X(1300)), fill=_ol(), width=o)
    elif kind == "street":
        xs = 0; rng = np.random.default_rng(4)
        while xs < W:
            w_ = rng.integers(110, 190); h_ = rng.integers(260, 560)
            d.rectangle((X(xs), X(1470 - h_), X(xs + w_), X(1470)), fill=rgba((200, 185, 160), 150), outline=_ol(80), width=o)
            for yy in range(1470 - h_ + 30, 1440, 70):
                for xx in range(xs + 20, xs + w_ - 30, 45): d.rectangle((X(xx), X(yy), X(xx + 22), X(yy + 34)), fill=rgba((170, 200, 215), 120))
            xs += w_ + 6
        for k in range(0, W, 160): d.rectangle((X(k + 40), X(1680), X(k + 120), X(1695)), fill=(255, 255, 255, 120))
    elif kind == "desert":
        d.ellipse((X(800), X(640), X(1000), X(840)), fill=rgba((245, 200, 110), 150))
        d.polygon([(0, X(1470)), (X(300), X(1330)), (X(650), X(1470))], fill=rgba((215, 175, 115), 150))
        d.polygon([(X(450), X(1470)), (X(820), X(1300)), (X(W), X(1430)), (X(W), X(1470))], fill=rgba((205, 165, 105), 150))
        d.line((X(110), X(1470), X(130), X(1100)), fill=rgba(BROWN, 170), width=o * 4)
        for a in range(5):
            ang = math.pi + a * 0.55 - 0.2
            d.line((X(130), X(1100), X(130 + 120 * math.cos(ang + 0.6)), X(1100 + 90 * math.sin(ang + 0.6) + 40)), fill=rgba(GREEN, 170), width=o * 3)
    elif kind == "nature":
        d.ellipse((X(820), X(640), X(990), X(810)), fill=rgba((250, 210, 120), 150))
        d.ellipse((X(-300), X(1300), X(600), X(1700)), fill=rgba((150, 190, 120), 150))
        d.ellipse((X(450), X(1330), X(1400), X(1700)), fill=rgba((130, 175, 110), 150))
        for x in (90, 980):
            d.rectangle((X(x - 12), X(1250), X(x + 12), X(1420)), fill=rgba(BROWN, 170))
            d.ellipse((X(x - 90), X(1060), X(x + 90), X(1290)), fill=rgba(GREEN, 150), outline=_ol(80), width=o)
    return down(im)


def frame_overlay():
    im = new(W * SS, H * SS); d = ImageDraw.Draw(im)
    X = lambda v: v * SS
    d.rounded_rectangle((X(22), X(22), X(W - 22), X(H - 22)), radius=X(36), outline=rgba(BROWN), width=X(9))
    d.rounded_rectangle((X(40), X(40), X(W - 40), X(H - 40)), radius=X(26), outline=rgba(GOLD), width=X(3))
    for (x, y) in ((26, H / 2), (W - 26, H / 2)):
        d.polygon(star_pts(X(x), X(y), X(30), X(20), 8, math.pi / 8), fill=rgba(BROWN), outline=rgba(GOLD))
    for (x, y) in ((26, 26), (W - 26, 26), (26, H - 26), (W - 26, H - 26)):
        d.polygon(star_pts(X(x), X(y), X(42), X(28), 8, math.pi / 8), fill=rgba(BROWN), outline=rgba(GOLD))
        d.ellipse((X(x - 8), X(y - 8), X(x + 8), X(y + 8)), fill=rgba(GOLD))
    return down(im)


def title_pill(title, series=""):
    f = font(F_POP, 34 * SS); fs = font(F_POPS, 24 * SS)
    sz = 34
    while f.getlength(title) > 700 * SS and sz > 20:
        sz -= 2; f = font(F_POP, sz * SS)
    w_ = int(max(f.getlength(title), fs.getlength(series) if series else 0) + 80 * SS)
    h_ = int((96 if series else 70) * SS)
    im = new(w_, h_ + 10 * SS); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w_ - 1, h_), radius=24 * SS, fill=rgba(BROWN), outline=rgba(GOLD), width=3 * SS)
    d.text((w_ / 2, (36 if series else 35) * SS), title, font=f, fill=rgba(CREAM), anchor="mm")
    if series:
        d.text((w_ / 2, 74 * SS), series, font=fs, fill=rgba(GOLD), anchor="mm")
    return down(im)


def chapter_card(num, text):
    f1 = font(F_POP, 28 * SS); f2 = font(F_HAND, 44 * SS)
    w_ = int(max(f2.getlength(text), f1.getlength("BAGIAN 00")) + 110 * SS); h_ = 124 * SS
    im = new(w_ + 12 * SS, h_ + 12 * SS); d = ImageDraw.Draw(im)
    d.rounded_rectangle((6 * SS, 8 * SS, w_ + 6 * SS, h_ + 8 * SS), radius=22 * SS, fill=(0, 0, 0, 40))
    d.rounded_rectangle((0, 0, w_, h_), radius=22 * SS, fill=rgba(CREAM), outline=rgba(GOLD), width=4 * SS)
    d.rounded_rectangle((0, 0, 30 * SS, h_), radius=14 * SS, fill=rgba(ACC[0]))
    d.text((56 * SS, 22 * SS), f"BAGIAN {num}", font=f1, fill=rgba(ACC[0]))
    d.text((56 * SS, 56 * SS), text, font=f2, fill=rgba(INK))
    return down(im)


def make_thumb(spec, A):
    """1080x1920 cover. Key content stays inside the 4:5 / 3:4 centre crop (y ~300-1620) used by IG/TikTok grids."""
    th = spec.get("thumb", {})
    if A.pc: return _pc_thumb(spec, A, th)
    if A.th: return A.th.thumb(spec, A)
    img = A.bg.copy()
    gl = _glow(520); paste(img, gl, W / 2, 1180, alpha=0.9)
    d = ImageDraw.Draw(img)
    # border
    paste(img, frame_overlay(), W / 2, H / 2)
    # logo + brand
    lg = A.make_logo(190); paste(img, lg, W / 2, 400)
    d.text((W / 2, 520), spec.get("brand", ""), font=font(F_POP, 38), fill=rgba(BROWN), anchor="mm")
    # headline (handwriting, keywords red with wavy underline), auto-fit
    head = th.get("headline", "")
    toks = parse_marked(head)
    for size in range(132, 60, -4):
        f = font(F_HAND, size)
        lines = wrap_words([w for w, _ in toks], f, 920)
        if len(lines) <= 3: break
    y = 600; wi = 0
    for ln in lines:
        lw_ = f.getlength(ln); x = (W - lw_) / 2
        for wd in ln.split(" "):
            key = toks[wi][1]
            col = ACC[0] if key else INK
            for dx, dy in ((3, 4),):
                d.text((x + dx, y + dy), wd, font=f, fill=(0, 0, 0, 45))
            d.text((x, y), wd, font=f, fill=rgba(col))
            if key: wavy(d, x, x + f.getlength(wd), y + size * 1.2, 5, rgba(ACC[0]), max(4, size // 14))
            x += f.getlength(wd + " "); wi += 1
        y += size * 1.18
    if th.get("sub"):
        fs = font(F_HAND, 50)
        for k, ln in enumerate(wrap_words(th["sub"].split(), fs, 860)):
            d.text((W / 2, y + 70 + k * 62), ln, font=fs, fill=rgba(ACC[2]), anchor="mm")
        y += 70 + 62 * len(wrap_words(th["sub"].split(), fs, 860))
    # stage: character + icon; floor kept near the bottom of the 4:5 safe crop
    floor_y = min(max(y + 470, 1480), 1600)
    if th.get("tag"):
        pl = pill_img(th["tag"], 40); paste(img, pl, min(730, W - 70 - pl.width / 2), floor_y - 380)
    if th.get("icon"):
        ic = icon(th["icon"], int(th.get("icon_size", 340)), 1.0)
        paste(img, ic, 730, floor_y - 170, rot=th.get("icon_rot", -6))
    sm = stickman(th.get("pose", "shock"), th.get("face", "shock"), 0.3, False, 1.0, False, 2)
    paste(img, sm, 270, floor_y - sm.height / 2 + 30)
    return img


def _pc_thumb(spec, A, th):
    """Paper Cutout cover: headline on the torn cream card, big cut-out icon over the night city, tag pill."""
    import papercut
    img = A.pc.frame(0.0)
    d = ImageDraw.Draw(img)
    toks = parse_marked(th.get("headline", ""))
    for size in range(120, 56, -4):
        f = font(F_HAND, size)
        lines = wrap_words([w for w, _ in toks], f, 880)
        if len(lines) * size * 1.18 <= 380: break
    y = 265 + (380 - len(lines) * size * 1.18) / 2; wi = 0
    for ln in lines:
        x = (W - f.getlength(ln)) / 2
        for wd in ln.split(" "):
            key = toks[wi][1]; col = ACC[0] if key else INK
            d.text((x, y), wd, font=f, fill=rgba(col))
            if key: wavy(d, x, x + f.getlength(wd), y + size * 1.2, 5, rgba(ACC[0]), max(4, size // 14))
            x += f.getlength(wd + " "); wi += 1
        y += size * 1.18
    if th.get("sub"):
        d.text((W / 2, 712), th["sub"], font=font(F_HAND, 46), fill=rgba(ACC[2]), anchor="mm")
    if th.get("icon"):
        ic = papercut.shadowed(icon(th["icon"], int(th.get("icon_size", 380)), 1.0))
        paste(img, ic, W / 2, 1110, rot=th.get("icon_rot", -6))
    if th.get("tag"):
        pl = pill_img(th["tag"], 42); paste(img, pl, W / 2, 1390)
    paste(img, A.logo, 105, 118)
    return img


# ---------------------------------------------------------------- frame
CTX = {}


def init_worker(spec, tl, dur, bounds):
    CTX.update(spec=spec, tl=tl, dur=dur, bounds=bounds, A=Assets(spec))
    th_ = CTX["A"].th
    lk = dict(maxw=th_.maxw, maxh=th_.maxh, fname=th_.font, smax=th_.size_max, smin=th_.size_min, lh=th_.lh, align=th_.align) if th_ else {}
    CTX["layouts"] = [layout_scene_text(tl[i], **lk) if spec["scenes"][i].get("type") != "end" else ([], 0) for i in range(len(spec["scenes"]))]
    CTX["wt"] = [[word_times(s) for s in ss] for ss in tl]


def resolve_at(item, sents, wts, scene_start):
    at = item.get("at", 0)
    if isinstance(at, str):
        for si, s in enumerate(sents):
            for wi, (w, _) in enumerate(parse_marked(s["show"])):
                if at.lower() in w.lower():
                    return wts[si][wi] + item.get("delay", 0)
        return scene_start + 0.3
    if at < len(sents):
        return sents[at]["start"] + item.get("delay", 0)
    return scene_start + 0.3


def talking(t, sents):
    return any(s["start"] <= t <= s["end"] for s in sents)


def draw_scene(img, i, t, out):
    A, spec, tl, bounds = CTX["A"], CTX["spec"], CTX["tl"], CTX["bounds"]
    sc = spec["scenes"][i]; sents = tl[i]; wts = CTX["wt"][i]
    st = bounds[i]
    layer = new(W, H)
    if sc.get("type") == "end":
        (A.th.end if A.th else draw_end)(layer, A, sc, t - st, t)
    else:
        # ---- stage: soft spotlight disc that props sit on (keeps every scene composed the same way)
        if sc.get("stage", True) and sc.get("props") and not A.pc and not A.th:
            gl = A.get("glow", lambda: _glow(360))
            q = ease_out(prog(t, st, 0.5)) if i == 0 else 1.0
            paste(layer, gl, 540, sc.get("stage_y", 1050), alpha=q, scale=0.9 + 0.1 * q)
        # ---- props
        for k, pr in enumerate(sc.get("props", [])):
            t0 = resolve_at(pr, sents, wts, st)
            p = prog(t, t0, 0.5)
            if p <= 0: continue
            gone = 0.0
            if "until" in pr:  # fade the prop out when another sentence/word starts
                gone = prog(t, resolve_at({"at": pr["until"]}, sents, wts, st) - 0.25, 0.3)
                if gone >= 1: continue
            kind = pr["icon"]; size = int(pr.get("size", 260) * PROP_SCALE)
            fl = math.sin(t*2 + k)*6 if pr.get("float", True) else 0
            if kind == "card":
                lay = A.get(("card", pr.get("num"), pr["label"]), lambda: card(pr.get("num"), pr["label"], pr.get("w", 380), pr.get("h", 230)))
            elif kind == "bignum":
                q = round(prog(t, t0, 1.6), 2)
                lay = A.get(("bn", pr["value"], q), lambda: bignum(pr["value"], pr.get("label", ""), q))
            elif kind in ("chart", "rays", "clipboard", "megaphone", "clock", "trash"):
                q = round(prog(t, t0, 1.4 if kind != "clock" else 3.0), 2)
                lay = A.get((kind, size, q, str(pr.get("values"))), lambda: icon(kind, size, q, pr.get("values")))
            elif kind == "ayat":
                lay = A.get(("ayat", pr["ref"], str(pr.get("words")), pr.get("tr")), lambda: ayat_card(pr))
            elif kind == "burst":
                lay = A.get(("burst", pr["text"], size), lambda: A.th.burst(pr["text"], size))
            elif kind == "text":
                lay = A.get(("tx", pr["text"], pr.get("color", 0)), lambda: text_img(pr["text"], pr.get("fs", 56), ACC[pr.get("color", 0)]))
            else:
                lay = A.get((kind, size), lambda: icon(kind, size, 1.0))
            sc_ = ease_back(p)
            shake = math.sin(t*30)*4*(1 - prog(t, t0 + 0.4, 0.5)) if pr.get("shake") else 0
            if A.th:
                A.th.prop(layer, lay, pr["x"] + shake, pr["y"] + fl * 0.5, p, gone, pr.get("rot", 0), t, k)
            elif A.pc:  # paper cut-out: drop shadow, slide up with a small swing instead of a pop
                import papercut
                lay = papercut.shadowed(lay, key=id(lay))
                e = ease_out(p)
                paste(layer, lay, pr["x"] + shake, pr["y"] + fl + (1 - e) * 140, alpha=clamp(p*3)*(1 - gone), scale=1 - 0.3*gone,
                      rot=pr.get("rot", 0) + (1 - e) * 14 * (1 if k % 2 else -1) + math.sin(t * 1.3 + k) * 1.5)
            else:
                paste(layer, lay, pr["x"] + shake, pr["y"] + fl, alpha=clamp(p*2)*(1 - gone), scale=sc_*(1 - 0.3*gone), rot=pr.get("rot", 0))
        # ---- characters
        for k, ch in enumerate(sc.get("chars", []) if not A.th or A.th.chars_ok else []):
            t0 = resolve_at(ch, sents, wts, st) if "at" in ch else st
            prev_same = i > 0 and any(c.get("id") == ch.get("id") and ch.get("id") for c in spec["scenes"][i - 1].get("chars", []))
            p = 1.0 if prev_same else prog(t, t0 + 0.05, 0.45)
            if p <= 0: continue
            pose = ch.get("pose", "idle")
            for alt in ch.get("poses", []):  # [{"at": .., "pose": .., "face": ..}]
                if t >= resolve_at(alt, sents, wts, st): pose = alt.get("pose", pose)
            face = ch.get("face", "smile")
            for alt in ch.get("poses", []):
                if t >= resolve_at(alt, sents, wts, st) and "face" in alt: face = alt["face"]
            talk = ch.get("talk", False) and talking(t, sents)
            sk = round(t*30)/30
            csc = ch.get("scale", 1.0) * CHAR_SCALE
            lay = stickman(pose, face, sk, talk, csc, ch.get("flip", False), seed=k*1.7 + i)
            if A.pc:
                import papercut
                lay = papercut.shadowed(lay)
            if A.th: lay = A.th.char(lay)
            paste(layer, lay, ch["x"], ch.get("y", 1600) - lay.height/2 + 30*csc, alpha=clamp(p*2), scale=ease_back(p, 1.2))
        # ---- narration text (top)
        placed, th = CTX["layouts"][i]
        y0 = A.th.text_y if A.th else 250
        if A.th and placed: A.th.panel(layer, y0, th, ease_io(prog(t, wts[0][0] - 0.3, 0.35)) if i == 0 else 1.0)
        d = ImageDraw.Draw(layer)
        for pw in placed:
            tw0 = wts[pw["si"]][pw["wi"]]
            q = prog(t, tw0, 0.22)
            if q <= 0: continue
            si = pw["si"]
            col_key = A.th.key if A.th else ACC[(i + si + pw["wi"]) % 3]
            target = col_key if pw["key"] else (A.th.text_ink if A.th else INK)
            gh = A.th.ghost if A.th else GHOST
            col = tuple(int(gh[c] + (target[c] - gh[c])*ease_out(q)) for c in range(3))
            yy = y0 + pw["y"] + (1 - ease_out(q))*10
            if A.th and pw["key"]:
                A.th.key_deco(d, layer, pw["x"], yy, pw["f"].getlength(pw["w"]), pw["size"], prog(t, tw0 + 0.12, 0.35), col_key)
                d = ImageDraw.Draw(layer)
            d.text((pw["x"], yy), pw["w"], font=pw["f"], fill=rgba(col, int(255*clamp(q*2))))
            if pw["key"] and not A.th:
                ul = prog(t, tw0 + 0.15, 0.35)
                if ul > 0:
                    wl = pw["f"].getlength(pw["w"])
                    wavy(d, pw["x"], pw["x"] + wl, yy + pw["size"]*1.18, 3, rgba(col_key), max(3, pw["size"]//16), ease_out(ul))
    if out < 0.999:
        paste(img, layer, W/2, H/2 + (1 - out)*30, alpha=out, scale=1 - (1 - out)*0.03)
    else:
        img.alpha_composite(layer)


def _glow(r):
    sz = int(r * 2.4); im = new(sz, sz)
    yy, xx = np.mgrid[0:sz, 0:sz]; dd = np.sqrt((xx - sz / 2) ** 2 + (yy - sz / 2) ** 2) / r
    a = np.clip(1.15 - dd, 0, 1) ** 1.6 * 200
    arr = np.zeros((sz, sz, 4), np.uint8); arr[..., 0], arr[..., 1], arr[..., 2] = 252, 244, 222; arr[..., 3] = a.astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


def text_img(text, fs, col):
    f = font(F_HAND, fs); w_ = int(f.getlength(text)) + 20; im = new(w_, int(fs*1.6))
    ImageDraw.Draw(im).text((10, 0), text, font=f, fill=rgba(col)); return im


def draw_end(layer, A, sc, lt, t):
    d = ImageDraw.Draw(layer)
    p = ease_out(prog(lt, 0.1, 0.6))
    r = 400*p
    if r > 2:
        d.ellipse((W/2 - r, 820 - r, W/2 + r, 820 + r), fill=(250, 238, 205, 255 if A.pc else 220))
    for k in range(8):
        a = k*math.pi/4 + lt*0.4
        rr = 300*p
        x, y = W/2 + math.cos(a)*rr, 760 + math.sin(a)*rr
        d.ellipse((x - 10, y - 10, x + 10, y + 10), outline=rgba(GOLD), width=4)
    logo = A.get("biglogo", lambda: A.make_logo(380))
    paste(layer, logo, W/2, 760 + math.sin(t*2)*6, alpha=p, scale=ease_back(prog(lt, 0.2, 0.6)))
    q = ease_out(prog(lt, 0.6, 0.5))
    f = font(F_POP, 72)
    brand = A.spec.get("brand", "Belajar Sejarah Islam")
    d.text((W/2, 1050 + (1 - q)*20), brand, font=f, fill=rgba(BROWN, int(255*q)), anchor="mm")
    d.line((W/2 - 260*q, 1110, W/2 + 260*q, 1110), fill=rgba(GOLD, int(255*q)), width=3)
    q2 = ease_out(prog(lt, 0.9, 0.5))
    d.text((W/2, 1165), sc.get("thanks", "Terima kasih telah menyimak"), font=font(F_HAND, 52), fill=rgba(ACC[2], int(255*q2)), anchor="mm")
    q3 = ease_back(prog(lt, 1.3, 0.5))
    if q3 > 0:
        pl = A.get("endpill", lambda: pill_img(sc.get("cta", "Follow buat kajian tiap pagi"), 44))
        paste(layer, pl, W/2, 1270, alpha=clamp(q3), scale=q3*(1 + 0.03*math.sin(t*6)))
    if not A.pc:
        sm = stickman("wave", "smile", round(t*30)/30, False, 0.85, False, 3)
        paste(layer, sm, W/2, 1560, alpha=q2)


def pill_img(text, fs):
    f = font(F_POP, fs*SS); tw = f.getlength(text)
    im = new(tw + 90*SS, fs*SS*2.2); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=im.height//2, fill=rgba(GREEN))
    d.text((im.width/2, im.height/2), text, font=f, fill=(255, 255, 255, 255), anchor="mm")
    return down(im)


def render_frame(fi):
    t = fi/FPS
    A, spec, dur, bounds = CTX["A"], CTX["spec"], CTX["dur"], CTX["bounds"]
    if spec.get("thumb") and spec.get("thumb_at") == "end" and t >= dur - THUMB_SEC:
        return A.get("thumbrgb", lambda: make_thumb(spec, A).convert("RGB").tobytes())
    if A.th:
        img = A.th.bg(t, bounds, None)
    elif A.pc:
        end_i = len(spec["scenes"]) - 1 if spec["scenes"][-1].get("type") == "end" else None
        img = A.pc.frame(t, card=end_i is None or t < bounds[end_i])
    else:
        img = A.bg.copy()
    d = ImageDraw.Draw(img)
    for (x, y, r, sp, ph) in ([] if A.pc or A.th else A.dust):
        yy = (y - t*sp) % H; a = int(60 + 60*math.sin(t*1.5 + ph))
        d.ellipse((x - r, yy - r, x + r, yy + r), fill=rgba(GOLD, a))
    n = len(spec["scenes"])
    # scene backdrops with a short crossfade
    for i in range(n):
        kind = spec["scenes"][i].get("bg", spec.get("bg"))
        if not kind or spec["scenes"][i].get("type") == "end": continue
        st, en = bounds[i], bounds[i + 1]
        if st - 0.4 <= t < en + 0.4:
            a_ = min(prog(t, st - 0.4, 0.4) if i > 0 else 1.0, 1 - prog(t, en, 0.4) if i < n - 1 else 1.0)
            if a_ > 0:
                bgl = A.get(("bg", kind), lambda: scene_bg(kind))
                paste(img, bgl, W / 2, H / 2, alpha=a_)
    for i in range(n):
        st, en = bounds[i], bounds[i + 1]
        if st <= t < en:
            out = 1 - ease_io(prog(t, en - 0.28, 0.28)) if i < n - 1 else 1.0
            fin = ease_out(prog(t, st, 0.2)) if i > 0 else 1.0
            if spec.get("depth", VISUAL_DEPTH): draw_scene_depth(img, i, t, min(out, fin), st, en)
            else: draw_scene(img, i, t, min(out, fin))
            # chapter lower-third
            ch = spec["scenes"][i].get("chapter")
            if ch:
                num = sum(1 for k in range(i + 1) if spec["scenes"][k].get("chapter"))
                card_ = A.get(("chap", i), lambda: chapter_card(num, ch))
                pin = ease_out(prog(t, st + 0.15, 0.45)); pout = prog(t, st + 3.2, 0.4)
                if pin > 0 and pout < 1:
                    paste(img, card_, 70 + card_.width / 2 - (1 - pin) * 500 - pout * 40, 1700, alpha=pin * (1 - pout))
    if spec.get("frame"):
        paste(img, A.get("frame", frame_overlay), W / 2, H / 2)
    if spec.get("title") and spec["scenes"][-1].get("type") != "end" or (spec.get("title") and t < bounds[n - 1]):
        tp = A.get("title", lambda: title_pill(spec["title"], spec.get("series", "")))
        paste(img, tp, min(W - 70 - tp.width / 2, 200 + 40 + tp.width / 2), 118, alpha=ease_out(prog(t, 0.2, 0.5)))
    if A.th:
        A.th.overlay(img, t, bounds, n, dur)
        if spec.get("depth", VISUAL_DEPTH) and getattr(A.th, "vignette_ok", True): vignette(img)  # clean light themes stay clean
        A.th.logo(img, A)
        return img.convert("RGB").tobytes()
    if A.pc:
        import papercut
        for i in range(1, n):
            q = prog(t, bounds[i] - 0.3, 0.6)
            if 0 < q < 1: papercut.wipe(img, q, i, ACC[0])
    if spec.get("depth", VISUAL_DEPTH): vignette(img)
    paste(img, A.logo, 105 if not spec.get("frame") else 125, 118 if not spec.get("frame") else 132, scale=1.0)
    return img.convert("RGB").tobytes()


def snap_to_onsets(vo, tl):
    """Final guard (user rule: text never ahead of the VO). If a phrase would appear while the voice is still
    silent (or only breathing), move its start to where the narration really begins."""
    hop = SR // 100
    e = np.sqrt(np.convolve(vo ** 2, np.ones(hop * 3) / (hop * 3), mode="same"))[::hop]
    db = 20 * np.log10(e + 1e-6)
    speech = np.percentile(db[db > -60], 90) if (db > -60).any() else -20
    thr = speech - 12
    moved = 0
    for scene in tl:
        for s in scene:
            if not s.get("phr"): continue
            ph = [list(p) for p in s["phr"]]
            for i, (p0, p1) in enumerate(ph):
                k = int((p0 - VO_START) * 100)
                if k < 0 or k >= len(db) or db[k:k + 15].max() >= thr: continue
                j = k
                while j < min(len(db), k + 90) and db[j] < thr: j += 1
                if j >= min(len(db), k + 90): continue
                nt = j / 100 + VO_START - 0.04
                if i + 1 < len(ph) and nt >= ph[i + 1][0] - 0.2: continue
                ph[i][0] = nt; moved += 1
                if i > 0: ph[i - 1][1] = min(ph[i - 1][1], nt)
            s["phr"] = [tuple(p) for p in ph]; s["start"] = ph[0][0]
    if moved: print(f"snap_to_onsets: moved {moved} phrase starts to the real voice onset", flush=True)
    return tl


# ---------------------------------------------------------------- main
def main():
    global OUT_DIR
    spec_path, out = sys.argv[1], sys.argv[2]
    spec = json.load(open(spec_path))
    if spec.get("palette") in PALETTES: ACC[:] = PALETTES[spec["palette"]]
    OUT_DIR = os.path.dirname(os.path.abspath(out))
    work = tempfile.mkdtemp(prefix="islami2_")
    vo, tl, engine = build_voice(spec, work)
    tl = snap_to_onsets(vo, tl)
    vo = polish_vo(vo, work)  # cleaner, denser VO (timing unchanged)
    with wave.open(os.path.join(os.path.dirname(os.path.abspath(out)), "voice.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(vo, -1, 1) * 32767).astype(np.int16).tobytes())
    # loudness: bring speech to ~-17 dBFS RMS, soft-limit peaks
    act = vo[np.abs(vo) > 0.02]
    if len(act):
        vo = vo * (0.14 / (np.sqrt(np.mean(act ** 2)) + 1e-6))
        vo = np.tanh(vo * 1.1) / np.tanh(1.1)
    vo_end = VO_START + len(vo)/SR
    has_end = spec["scenes"][-1].get("type") == "end"
    dur = math.ceil(vo_end + TAIL + (3.0 if has_end else 0))
    if spec.get("thumb") and spec.get("thumb_at") == "end":
        dur += int(THUMB_SEC)
    if spec.get("thumb"):
        make_thumb(spec, Assets(spec)).convert("RGB").save(os.path.join(os.path.dirname(os.path.abspath(out)), "thumbnail.png"))
    frames = dur*FPS
    n = len(spec["scenes"])
    bounds = []
    for i in range(n):
        if i == 0: bounds.append(0.0)
        elif spec["scenes"][i].get("type") == "end": bounds.append(vo_end + 1.0)
        else: bounds.append(tl[i][0]["start"] - 0.3)
    bounds.append(dur + 1)
    for i in range(n):
        if not tl[i]: tl[i] = [{"show": "", "start": bounds[i], "end": bounds[i]}] if spec["scenes"][i].get("type") == "end" else tl[i]
    if spec.get("theme") == "3d":  # render the 3D frames first; the 2D text/props/thumbnail are composited on them
        try:
            import theme3d; theme3d.prerender(sys.modules[__name__], spec, tl, dur, bounds, work, out)
        except Exception as e:  # never miss a slot: fall back to a 2D theme with the 2D stickman
            print("3D pass failed, falling back to 2D theme:", str(e)[:300], flush=True)
            has_burst = any(p.get("icon") == "burst" for sc in spec["scenes"] for p in sc.get("props", []))
            spec["theme"] = spec.get("fallback_theme", "comic" if has_burst else "doodle"); spec["show_chars"] = True
            if spec.get("thumb"):
                make_thumb(spec, Assets(spec)).convert("RGB").save(os.path.join(os.path.dirname(os.path.abspath(out)), "thumbnail.png"))
    # audio mix
    rng = np.random.default_rng(5)
    track = np.zeros(int(dur*SR) + SR, np.float32)
    i0 = int(VO_START*SR); track[i0:i0 + len(vo)] += vo
    def add(sig, at):
        k = int(at*SR)
        if 0 <= k < len(track): track[k:k + len(sig)] += sig[:len(track) - k]
    if spec.get("music", True):
        mus = make_music(dur, seed=int(spec.get("music_seed", sum(map(ord, spec_path)) % 7)))
        env = np.zeros(len(track), np.float32); env[i0:i0 + len(vo)] = np.abs(vo)
        win = int(0.25 * SR); env = np.convolve(env, np.ones(win) / win, "same")
        speaking = np.clip(env / 0.03, 0, 1)
        gain = spec.get("music_level", 0.045) * (1 - 0.55 * speaking)
        track[:len(mus)] += mus * gain[:len(mus)]
    for i in range(1, n): add(sfx_swish(rng), bounds[i] - 0.15)
    pop = sfx_pop()
    for i, sc in enumerate(spec["scenes"]):
        if sc.get("type") == "end": add(sfx_chime(), bounds[i] + 0.2); continue
        wts = [word_times(s) for s in tl[i]]
        for it in sc.get("props", []): add(pop, resolve_at(it, tl[i], wts, bounds[i]))
    track = track[:int(dur*SR)]
    k = int(0.8*SR); track[-k:] *= np.linspace(1, 0, k)
    pk = np.abs(track).max()
    if pk > 0: track *= min(1.0, 0.92/pk) if pk > 0.92 else 0.9/pk if pk < 0.5 else 1.0
    wav = os.path.join(work, "mix.wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(track, -1, 1)*32767).astype(np.int16).tobytes())
    lead = THUMB_LEAD if spec.get("thumb") and spec.get("thumb_at", "start") == "start" else 0.0
    json.dump({"engine": engine, "duration": dur, "frames": frames, "vo_start": VO_START, "thumb_lead": lead,
               "note": "timeline times are before the thumbnail lead; in video.mp4 add thumb_lead", "bounds": bounds[:-1], "timeline": tl}, open(os.path.join(os.path.dirname(os.path.abspath(out)), "timeline.json"), "w"), indent=1)
    print(f"engine={engine} voice_end={vo_end:.2f}s video={dur}s frames={frames}", flush=True)
    if os.environ.get("PREVIEW_AT"):
        init_worker(spec, tl, dur, bounds)
        ims = []
        for tt in [float(x) for x in os.environ["PREVIEW_AT"].split(",")]:
            ims.append(Image.frombytes("RGB", (W, H), render_frame(int(tt * FPS))).resize((360, 640), Image.LANCZOS))
        ims.append(Image.open(os.path.join(OUT_DIR, "thumbnail.png")).convert("RGB").resize((360, 640)))
        sheet = Image.new("RGB", (360 * len(ims), 640), "white")
        for k, im in enumerate(ims): sheet.paste(im, (k * 360, 0))
        sheet.save(os.environ.get("PREVIEW_OUT", "/tmp/preview.png")); print("preview saved"); return
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", *(["-preset", "slow", "-crf", "16", "-tune", "animation"] if spec.get("depth", VISUAL_DEPTH) else ["-preset", "medium", "-crf", "20"]), "-pix_fmt", "yuv420p",
                           "-r", str(FPS), "-frames:v", str(frames), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-t", str(dur),
                           "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    with Pool(os.cpu_count(), initializer=init_worker, initargs=(spec, tl, dur, bounds)) as pool:
        for k, buf in enumerate(pool.imap(render_frame, range(frames), chunksize=6)):
            ff.stdin.write(buf)
            if k % 300 == 0: print(f"frame {k}/{frames}", flush=True)
    ff.stdin.close(); ff.wait()
    if lead:
        prepend_thumb(os.path.join(OUT_DIR, "thumbnail.png"), out, lead, work)
    loudnorm_final(out, work)  # -14 LUFS / -1.5 dBTP, Shorts & TikTok level
    print("done", out)


def prepend_thumb(png, out, lead, work):
    """Put the thumbnail in front of the video (silent), so TikTok / YT Shorts use it as the cover.
    Same codec settings as the main encode, then stream-copy concat (sync inside the video is untouched)."""
    head, body, lst = os.path.join(work, "head.mp4"), os.path.join(work, "body.mp4"), os.path.join(work, "list.txt")
    import shutil; shutil.move(out, body)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-framerate", str(FPS), "-i", png,
                    "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", str(lead),
                    "-vf", f"scale={W}:{H},format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-r", str(FPS),
                    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-shortest", head], check=True)
    open(lst, "w").write(f"file '{head}'\nfile '{body}'\n")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy",
                    "-movflags", "+faststart", out], check=True)


# ================= POLISH (user approved audio 4 Dec; visual depth pending) =================
# VISUAL_DEPTH: 2.5D push-in + paper shadow + bg drift + vignette + crf16. Off until the user OKs it (spec "depth": true forces it on).
import shutil
VISUAL_DEPTH = True  # user approved 2026-12-04
from PIL import ImageFilter
def polish_vo(vo, work):
    """Broadcast-style VO chain: rumble cut, less mud, more presence, gentle de-ess and compression. Timing unchanged."""
    a, b = os.path.join(work, "vo_raw.wav"), os.path.join(work, "vo_pol.wav")
    with wave.open(a, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(vo, -1, 1) * 32767).astype(np.int16).tobytes())
    af = ("highpass=f=85,equalizer=f=250:t=q:w=1.0:g=-2.5,equalizer=f=3200:t=q:w=1.2:g=2.5,"
          "equalizer=f=9000:t=q:w=1.0:g=1.5,deesser=i=0.35,"
          "acompressor=threshold=-22dB:ratio=3:attack=8:release=120:makeup=2")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a, "-af", af, "-ar", str(SR), "-ac", "1", b], check=True)
    with wave.open(b) as w:
        out = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    out = out[:len(vo)]
    return np.pad(out, (0, len(vo) - len(out)))

def loudnorm_final(out, work):
    """Two-pass EBU R128 to -14 LUFS / -1.5 dBTP (Shorts & TikTok playback level); video stream copied untouched."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", out, "-af", "loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True)
    m = json.loads(r.stderr[r.stderr.rfind("{"):r.stderr.rfind("}") + 1])
    af = (f"loudnorm=I=-14:TP=-1.5:LRA=9:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
          f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    tmp = os.path.join(work, "ln.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", out, "-map", "0", "-c:v", "copy", "-af", af, "-c:a", "aac", "-b:a", "192k",
                    "-ar", "48000", "-ac", "2", "-movflags", "+faststart", tmp], check=True)
    shutil.move(tmp, out)
    print(f"loudness {m['input_i']} LUFS -> -14 LUFS", flush=True)

_SH = {}
def draw_scene_depth(img, i, t, out, st, en):
    """2.5D: scene content on its own layer that slowly pushes toward the camera and casts a soft paper shadow
    onto the (slowly drifting) background, so foreground and background move at different speeds."""
    q = clamp((t - st) / max(0.5, en - st))
    # background: very slow drift (moves less than foreground = parallax)
    s_bg = 1.0 + 0.012 * q
    if s_bg > 1.0005:  # float affine (sub-pixel): int-rounded resize/crop made the zoom step = choppy motion
        m = (W - W / s_bg) / 2  # the drift may never exceed the zoom margin, or an empty strip shows at the frame edge
        ox = max(-m, min(m, 6 * math.sin(i * 1.7) / s_bg))
        img.paste(_zoom(img, s_bg, ox, 0.0, Image.BILINEAR), (0, 0))
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_scene(lay, i, t, out)
    s_fg = 1.0 + 0.028 * ease_io(q)
    if s_fg > 1.0005:
        lay = _zoom(lay, s_fg, 0.0, -8 * q / s_fg, Image.BICUBIC)
    al = lay.getchannel("A")
    sh = al.resize((W // 4, H // 4), Image.BILINEAR).filter(ImageFilter.GaussianBlur(3)).resize((W, H), Image.BILINEAR)
    sh = sh.point(lambda v: int(v * 0.20))
    shadow = Image.new("RGBA", (W, H), (40, 28, 15, 0)); shadow.putalpha(sh)
    img.alpha_composite(shadow, (10, 16))
    img.alpha_composite(lay)

def _zoom(im, s, dx, dy, res):
    """Scale about the frame centre by s (float) and shift the source window by (dx, dy) px, sub-pixel exact."""
    c, f = W / 2 - W / (2 * s) + dx, H / 2 - H / (2 * s) + dy
    return im.transform((W, H), Image.AFFINE, (1 / s, 0, c, 0, 1 / s, f), resample=res)


def vignette(img):
    v = _SH.get("vig")
    if v is None:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2)
        a = (np.clip(r - 0.55, 0, 1) ** 1.6 * 150).clip(0, 70).astype(np.uint8)
        v = Image.new("RGBA", (W, H), (30, 20, 10, 0)); v.putalpha(Image.fromarray(a)); _SH["vig"] = v
    img.alpha_composite(v)

if __name__ == "__main__":
    main()
