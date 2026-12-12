import json, re, sys
d = json.load(open(sys.argv[1])); L = 0.6
def syl(w): return max(1, len(re.findall(r'[aiueoAIUEO]+', w)) + (1 if re.search(r'\d', w) else 0))
sents = []
for si, sc in enumerate(d['timeline']):
    for s in sc:
        if 'phr' not in s: continue
        show = s['show']; pill = None
        m = re.search(r'\s*\(((?:HR|QS)\.[^)]*)\)', show)
        if m: pill = m.group(1); show = show[:m.start()]
        toks = show.split(); words = []
        key = False
        for t in toks:
            st = t.startswith('*') or t.startswith('"*'); k = key or st
            if st: key = True
            if t.rstrip('".,?!').endswith('*'): key = False
            words.append((t.replace('*', ''), k))
        segs = s['phr']
        if pill: segs = segs[:-2] if len(segs) >= 3 else segs[:1]   # citation spoken in the last phrase(s); shown as a pill
        chunks = [[]]
        for w in words:
            chunks[-1].append(w)
            if re.search(r'[,.?!]["]?$', w[0]): chunks.append([])
        chunks = [c for c in chunks if c]
        out = []
        ok_map = len(chunks) == len(segs)
        if ok_map:
            cs = [sum(syl(w) for w, _ in ch) for ch in chunks]; ds = [b - a for a, b in segs]
            rates = [d / c for d, c in zip(ds, cs)]; ok_map = max(rates) / max(1e-6, min(rates)) < 2.5
        if ok_map:   # one spoken phrase per comma/period chunk: time words inside their own phrase
            for (a, b), ch in zip(segs, chunks):
                ws = [syl(w) for w, _ in ch]; S = sum(ws); acc = 0
                for (w, k), n in zip(ch, ws): out.append({"w": w, "key": k, "t": round(a + acc / S * (b - a) + L, 3)}); acc += n
        else:
            tot = sum(b - a for a, b in segs); ws = [syl(w) for w, _ in words]; S = sum(ws); acc = 0
            for (w, k), n in zip(words, ws):
                x = acc / S * tot; acc += n
                for a, b in segs:
                    if x <= b - a + 1e-9: t = a + x; break
                    x -= b - a
                out.append({"w": w, "key": k, "t": round(t + L, 3)})
        sents.append({"scene": si, "start": round(s['start'] + L, 3), "end": round(s['end'] + L, 3), "words": out,
                      "pill": pill, "pill_t": round(s['phr'][-2 if len(s['phr']) >= 3 else 1][0] + L, 3) if pill else None})
B = [round(b + L, 3) for b in d['bounds']]
json.dump({"dur": d['duration'], "bounds": B, "sents": sents}, open(sys.argv[2], 'w'), indent=1)
for s in sents: print(s['scene'], s['start'], s['end'], ' '.join(f"{w['w']}{'*' if w['key'] else ''}@{w['t']}" for w in s['words']), s['pill'], s['pill_t'])
print(B)
