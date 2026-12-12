import sys, json, wave, numpy as np
sys.path.insert(0, '/mnt/project-files/islami-harian'); import render2 as r
lines = ["Masjid pertama yang dibangun Rasulullah, ternyata bukan Masjid Nabawi.",
         "Namanya Masjid Quba. Dibangun saat beliau hijrah, sebelum sampai di Madinah.",
         "Dan siapa yang shalat di sana, pahalanya seperti umrah."]
for i, t in enumerate(lines):
    seg, m = r.gemini_tts(t, "Bodi", "")
    seg = r.trim(seg, 0.006)
    print(i, m, round(len(seg)/r.SR, 2))
    with wave.open(f'/tmp/q3/vo{i}.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(r.SR); w.writeframes((np.clip(seg,-1,1)*32767).astype(np.int16).tobytes())
