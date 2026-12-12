"""Speech-to-text helpers (Gemini text model, not TTS) used to align on-screen text to the narration and to QC it.
The audio is cut at real pauses, so chunk boundaries are exact; the model only says WHICH words are in each chunk."""
import base64, io, json, os, re, time, urllib.request, wave, difflib
import numpy as np

STT_MODELS = [m for m in [os.environ.get("GEMINI_STT_MODEL")] if m] + ["gemini-3.5-flash", "gemini-flash-latest", "gemini-3-flash-preview"]
NUM = {"0": "nol", "1": "satu", "2": "dua", "3": "tiga", "4": "empat", "5": "lima", "6": "enam", "7": "tujuh", "8": "delapan", "9": "sembilan", "10": "sepuluh"}


def norm_words(text):
    out = []
    for w in re.sub(r"[*\"“”'()\[\]]", " ", text.lower()).split():
        w = re.sub(r"[^\w-]", "", w)
        if not w: continue
        if w in NUM: w = NUM[w]
        for p in w.split("-"):  # emak-emak -> emak emak
            if p: out.append({"gak": "nggak", "ga": "nggak", "enggak": "nggak", "insyaallah": "insya"}.get(p, p))
    return out


def syl(w): return max(1, len(re.findall(r"[aiueo]+", w)))


def _wav_b64(a, sr):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())
    return base64.b64encode(buf.getvalue()).decode()


def _keys():
    ks = [os.environ.get("GEMINI_API_KEY", "")] + [os.environ.get(f"GEMINI_API_KEY_{i}", "") for i in range(2, 6)]
    return [k for k in ks if k]


def transcribe_chunks(a, sr, chunks, hint="", batch=6):
    """Transcribe in small batches (big batches made the model drop or shift clips)."""
    out = []
    for i in range(0, len(chunks), batch):
        out += _transcribe_batch(a, sr, chunks[i:i + batch], hint)
    return out


def _transcribe_batch(a, sr, chunks, hint=""):
    """chunks: list of (t0, t1) seconds. Returns list of transcripts (one string per chunk)."""
    parts = [{"text": "Indonesian narration, cut into %d numbered audio clips. For EACH clip write exactly the words spoken in it "
                      "(numbers as words, no punctuation needed). A word cut at a clip edge belongs to the clip where most of it is. "
                      "Transcribe ONLY what you actually hear in that clip; never move words between clips; use an empty string for a clip with no words. "
                      "Return ONLY a JSON list of %d strings, in clip order." % (len(chunks), len(chunks))}]
    for k, (t0, t1) in enumerate(chunks):
        parts.append({"text": f"Clip {k + 1}:"})
        parts.append({"inline_data": {"mime_type": "audio/wav", "data": _wav_b64(a[int(t0 * sr):int(t1 * sr)], sr)}})
    body = {"contents": [{"parts": parts}], "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    last = None
    for key in _keys():
        for m in STT_MODELS:
            for attempt in range(3):
                try:
                    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent",
                                                 data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
                    r = json.load(urllib.request.urlopen(req, timeout=300))
                    out = json.loads(r["candidates"][0]["content"]["parts"][0]["text"])
                    if isinstance(out, list) and len(out) == len(chunks):
                        return [str(x) for x in out]
                    last = f"{m}: got {len(out) if isinstance(out, list) else type(out)} items for {len(chunks)} clips"
                    break
                except urllib.error.HTTPError as he:
                    last = f"{m}: HTTP {he.code}"
                    if he.code in (429, 500, 503) and attempt < 2: time.sleep(5 * (attempt + 1)); continue
                    break
                except Exception as e:
                    last = f"{m}: {e}"; break
    raise RuntimeError(f"transcription failed: {last}")


def speech_chunks(a, sr, min_pause=0.18, thr_rel=-28):
    """Speech regions separated by pauses >= min_pause (threshold relative to the loud speech level)."""
    hop = sr // 100
    n = len(a) // hop
    db = 20 * np.log10(np.sqrt(np.mean(a[:n * hop].reshape(n, hop) ** 2, axis=1)) + 1e-6)
    lvl = np.percentile(db[db > -60], 90) if (db > -60).any() else -20
    loud = db > lvl + thr_rel
    chunks, s, gap = [], None, 0
    for i, v in enumerate(loud):
        if v:
            if s is None: s = i
            gap = 0
        elif s is not None:
            gap += 1
            if gap * 0.01 >= min_pause:
                chunks.append((s / 100, (i - gap + 1) / 100)); s = None; gap = 0
    if s is not None: chunks.append((s / 100, n / 100))
    chunks = [c for c in chunks if c[1] - c[0] >= 0.12]
    return chunks


def word_clock(a, sr, script_words, cache=None):
    """Return a start time (s) for every script word, from pause-cut chunks + transcription, and the match ratio."""
    chunks = speech_chunks(a, sr)
    if cache and os.path.exists(cache):
        c = json.load(open(cache))
        if c.get("chunks") == [list(x) for x in chunks]: tr = c["tr"]
        else: tr = None
    else: tr = None
    if tr is None:
        tr = transcribe_chunks(a, sr, chunks)
        if cache: json.dump({"chunks": [list(x) for x in chunks], "tr": tr}, open(cache, "w"))
    # timeline of transcript words: spread by syllables inside each chunk
    hyp, ht = [], []
    for (t0, t1), txt in zip(chunks, tr):
        ws = norm_words(txt); tot = sum(syl(w) for w in ws) or 1; acc = 0
        for j, w in enumerate(ws):
            hyp.append(w); ht.append((t0 if j == 0 else t0 + (t1 - t0) * acc / tot, j == 0, t1)); acc += syl(w)
    sm = difflib.SequenceMatcher(None, script_words, hyp, autojunk=False)
    times = [None] * len(script_words); exact = [False] * len(script_words)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            times[blk.a + k] = ht[blk.b + k][0]; exact[blk.a + k] = ht[blk.b + k][1]
    matched = sum(t is not None for t in times) / max(1, len(times))
    # interpolate the unmatched words between neighbours
    idx = [i for i, t in enumerate(times) if t is not None]
    if not idx: raise RuntimeError("no words matched")
    for i in range(len(times)):
        if times[i] is None:
            lo = max([j for j in idx if j < i], default=None); hi = min([j for j in idx if j > i], default=None)
            if lo is None: times[i] = times[hi]
            elif hi is None: times[i] = times[lo] + 0.3 * (i - lo)
            else: times[i] = times[lo] + (times[hi] - times[lo]) * (i - lo) / (hi - lo)
    return times, exact, matched, chunks, tr
