import soundfile as sf, numpy as np, json, re
SR=24000
L=[("Angka nol yang kamu tulis tiap hari, ternyata punya cerita panjang.",{"nol","cerita"}),
   ("Ia sampai ke Eropa lewat buku Al-Khawarizmi, ilmuwan Muslim dari Baghdad.",{"Eropa","Al-Khawarizmi","Baghdad"})]
starts=[0.9,None]; GAP=0.45
mix=np.zeros(int(SR*14.2)); sents=[]; t=starts[0]
def syl(w): return max(1,len(re.findall(r'[aiueoAIUEO]+',w)))
for i,(txt,keys) in enumerate(L):
    a,_=sf.read(f'/tmp/hb/vo/s{i}.wav'); env=np.abs(a)>0.02; idx=np.where(env)[0]; s0,s1=idx[0],idx[-1]
    a=a[max(0,s0-int(0.03*SR)):s1+int(0.12*SR)]; off=int(t*SR); mix[off:off+len(a)]+=a
    # pauses inside: 20ms frames of low rms
    fr=int(0.02*SR); r=np.array([np.sqrt((a[j:j+fr]**2).mean()) for j in range(0,len(a)-fr,fr)]); quiet=r<0.012
    runs=[];k=0
    while k<len(quiet):
        if quiet[k]:
            j=k
            while j<len(quiet) and quiet[j]: j+=1
            if (j-k)*0.02>=0.14 and k>5 and j<len(quiet)-3: runs.append((k*0.02,j*0.02))
            k=j
        else: k+=1
    words=txt.split(); chunks=[[]]
    for w in words:
        chunks[-1].append(w)
        if w.endswith(',') : chunks.append([])
    chunks=[c for c in chunks if c]
    dur=len(a)/SR; segs=[]; cur=0.0
    for c in range(len(chunks)):
        end=runs[c][0] if c<len(runs) else dur-0.1
        segs.append((cur,end)); cur=runs[c][1] if c<len(runs) else end
    print(i,'pauses',runs,'chunks',len(chunks))
    W=[]
    for (c0,c1),ch in zip(segs,chunks):
        tot=sum(syl(w) for w in ch); acc=0
        for w in ch:
            W.append({"w":w,"key":w.strip('.,') in keys,"t":round(t+c0+acc/tot*(c1-c0),3)}); acc+=syl(w)
    sents.append({"scene":i,"start":round(t,3),"end":round(t+dur,3),"words":W,"pill":None})
    t=t+dur+GAP
end=t-GAP
B=[0.6,sents[1]["start"]-0.2,sents[1]["start"]-0.1,sents[1]["start"],end+0.7]
dur=B[4]+1.6
mix=mix[:int(dur*SR)]
# soft warm pad (retro): low drone chords, fades in/out
tt=np.arange(len(mix))/SR; pad=sum(np.sin(2*np.pi*f*tt+np.sin(tt*0.7+f)*0.3) for f in [110,164.8,220,277.2])/4
pad*=0.035*np.clip(tt/1.2,0,1)*np.clip((dur-tt)/1.2,0,1)
out=mix+pad
sf.write('mix_raw.wav',out,SR)
json.dump({"dur":round(dur,3),"bounds":[round(x,3) for x in B],"sents":sents},open('www/timeline.json','w'),indent=1)
print(json.dumps(sents,indent=0)[:1500]); print('dur',dur,'B',B)
