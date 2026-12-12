# Video Islami Harian — pipeline

One vertical short (1080x1920, 30 fps, H.264+AAC, 25-55 s since 2026-12-04; was 50-90 s) per day: viral Indonesian topic tied to Qur'an/hadith.

## Setup (fresh container)
```bash
pip install piper-tts pillow numpy
# voice model already in ./voice/ ; if missing:
#   curl -L -o m.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-id_ID-news_tts-medium.tar.bz2
#   tar xjf m.tar.bz2 && cp vits-piper-id_ID-news_tts-medium/id_ID-news_tts-medium.onnx* voice/
```
edge-tts, gTTS and huggingface are blocked in the cloud container; GitHub, PyPI and raw.githubusercontent.com work.

## Style (since 2026-12-02): render2.py, hand-drawn explainer
User's reference: parchment paper, handwriting text revealed word by word at top with colored underlined keywords,
stickman characters, simple icons, logo top-left, end card "Belajar Sejarah Islam / Terima kasih telah menyimak".
Template example: `videos/2026-12-02-mubazir-v3/spec.json` (latest, approved direction). Use `render2.py` (render.py is the old dark style).

Spec: scenes[] each with `say` (strings, or {"say": TTS text, "show": on-screen text}); mark keywords with *word*.
`props`: icon in book, quran, brain, megaphone, clipboard, chart(values), heart, bulb, mosque, kaaba, moon, plate, trash,
phone, coin, clock, scroll, question, exclaim, chat, shield, warning, star, rays, people, mic, school, check, cross, bowl, share, plus
chart takes "values" as fractions 0-1 (e.g. [0.3, 0.6, 0.95]);
card(num,label,w,h), bignum(value,label: counts up), text(text,fs,color). Fields x,y (keep y >= 850, text owns the top),
size, at (sentence index or a word to sync to), delay, shake, float, until (sentence index/word: fade the prop out then).
`chars`: stickman {id,x,scale,pose,face,flip,talk,at,poses:[{at,pose,face}]}; poses idle wave cheer point think hips thumbs crossed shock explain shrug sad;
faces smile happy shock sad angry. Same id in consecutive scenes = no re-pop. Last scene {"type":"end"}.

NEATNESS RULES (user feedback 2026-12-02: "kurang rapih"):
- Max 2 sentences per scene (split long ones into more scenes). Keep each sentence short.
- One main prop centred on the stage (x 540-600, y ~1030, size 250-330), at most 2 small accents (size 120-190).
- At least one prop with "at": 0 so the stage is never empty while the narrator talks.
- One character per scene, at x ~230 (or ~860 flipped); props stay clear of it. Pick icons that match the sentence.
- Logo = assets/logo.png (user's emblem), top-left, automatic. Background music is generated automatically (soft, ducked
  under the voice); set "music": false in spec to disable.

THUMBNAIL (user request 2026-12-02): every spec gets a "thumb" block, e.g.
  "thumb": {"headline": "Kebiasaan sepele ini bikin kamu jadi *saudara* *setan?*", "sub": "short teaser line",
            "icon": "plate", "pose": "shock", "face": "shock", "tag": "QS. Al-Isra' : 27"}
  Headline = the hook as a curiosity question, 6-10 words, 1-2 keywords marked. render2.py writes thumbnail.png next to
  the video and (user 2026-12-03) puts it as the FIRST 0.6 s of the MP4 (silent), so TikTok / YT Shorts use it as the
  cover; the hook starts right after. timeline.json times exclude this lead ("thumb_lead"); sync_check.py accounts for it.
  ("thumb_at": "end" restores the old last-second placement.)
  Post thumbnail.png together with the video. Look at it before posting (no overlaps).

USER STANDING RULES (2026-12-03, from the user, apply to every video):
1. The VO sets the duration. 2. On-screen text and VO must be in sync; neither may run ahead.
3. Stickman is the main character in EVERY video (user 2026-12-04: "Stick man + ..."), combined with the pillar's visual theme (see STYLE PER PILLAR). 4. Make it engaging.
5. Whenever a Qur'an verse is spoken, show it on screen: use the "ayat" prop
   {"icon": "ayat", "ref": "58:11", "words": [17, 26], "tr": "<exact substring of the Kemenag translation>", "label": "QS. Al-Mujadilah : 11",
    "x": 540, "y": 1080, "at": 0, "float": false}  (scene: "stage": false, no chars). Arabic + translation come from assets/quran
   (quran-json, CC BY-SA 4.0); "words" slices the Arabic by word index (print them first and pick the slice matching the
   translation part you quote). The VO should read the translation of that slice.
VOICE (since 2026-12-04): render2.py makes ONE Gemini call PER SCENE with NO style prompt (Gemini read the style
prompt aloud at the start of the 4 Dec evening take -> user saw text/VO wrong). Each take is compared with a Piper
reading of the same text and retried once if much longer. ~7 calls per video, 2 keys x 10/day = enough for 2 videos;
scene takes are cached as voice_scene*.wav, so re-renders cost nothing. ALWAYS look at the first 15 s before posting.
OLD NOTE - SYNC: Gemini free tier = 10 requests/day per model, so render2.py makes ONE Gemini call per video, then aligns sentences and
comma-phrases by DTW against a Piper reference + snapping to pauses; words inside a phrase follow syllable counts with a
small lag. Keep sentences short and use commas so phrases are short. Don't re-render with Gemini more than ~3x a day.
render2.py also runs snap_to_onsets(): a phrase that would appear during silence/breath is moved to the real
voice onset. sync_check.py is the final gate.
Gemini *lite* TTS read the style prompt aloud once; with per-scene calls and NO style prompt it is OK as a quota fallback only (see THEMES note).

HOOK RULE: first scene must create curiosity in under 3 s (a surprising claim, a question, or a "ternyata..." twist)
and only reveal the answer later. Example: "Ada satu kebiasaan yang kelihatannya sepele. Tapi Al-Qur'an menyebut pelakunya saudara setan."

Voice: Gemini TTS voice "Bodi" (user's choice, AI Studio, gemini-3.8-flash TTS family). render2.py auto-tries Gemini
(GEMINI_API_KEY env var or network secret) and falls back to Piper; timeline.json records which engine was used. Tell the user if it fell back.

## YPP FAST TRACK (user 2026-12-04, plan: "Sistem Monetisasi Channel Belajar Sejarah Islam" doc, section "Jalur cepat YPP")
Goal: YouTube Partner Program before 31 Jan 2027. Biggest risk = YouTube rejecting the channel as "templated / mass-produced
AI content" (judged per channel). So every video must look and sound DIFFERENT from the last few, while keeping the
standing rules (stickman, sync, Qur'an text on screen, thumbnail first, 2 uploads/day max - never more).

Content pillars (rotate; write the pillar in spec "pillar"):
| slot | days | pillar | palette | music_seed |
| pagi 06:30 | every day | Viral + sudut Islam | terracotta | 0 or 1 |
| sore 18:30 | Mon, Thu | Kisah tokoh (sahabat, ulama, tokoh sejarah) | teal | 2 or 3 | voice Iapetus
| sore 18:30 | Tue, Fri | Tahukah kamu (fakta sejarah/peradaban Islam) | indigo | 4 or 5 |
| sore 18:30 | Wed, Sat, Sun | Seri bersambung (one part per slot, see series.json) | emerald | same seed for the whole series | voice Orus
Set "palette" and "music_seed" in spec.json accordingly (render2.py PALETTES). With a "theme" the theme palette wins; palette is then ignored.

SCRIPTS (user added skill 2026-12-04): write every script with the scroll-stop-story-engine skill's 4-stage loop
(Big Question hook -> short stakes -> quick twist -> re-hook/payoff -> CTA that connects back to the hook). Don't ask the
skill's intake questions on scheduled runs; use the pillar/topic. Visual style: see STYLE ROTATION (user 2026-12-04: "gunakan aja semuanya 22 gaya, yang terpenting ciri khas kita stick man"):
Rotate through ALL motion-graphic-maker styles; STICKMAN is the signature main character in every video.
Every spec sets "theme", "show_chars": true, "label" (top-right chip, e.g. HIKMAH PAGI / SERI ANDALUSIA / KISAH TOKOH /
TAHUKAH KAMU?) and has a stickman in every content scene (chars x ~280-300, y 1640; props on the right x ~740-760,
y 1100-1200, size 300-400; ayat-card scenes centre the card at x 540 and may skip the stickman). The thumbnail gets the
stickman automatically. Pick the theme that fits the topic; NEVER reuse a theme used in the last 3 videos
(check "theme" in the last 3 specs in videos/). Ready themes (themes.py, all previewed 2026-12-04):
| theme | catalog style | fits |
| corporate | 6 Corporate | viral issues, social topics, clean explainer (sample videos/2026-12-05-contoh-corporate-pamer) |
| infographic | 4 Infographic/Data | numbers, dates, facts, comparisons (bignum/chart/card props) |
| comic | 18 Comic/Pop Art | surprising facts, battles, series (user-approved sample videos/2026-12-05-contoh-stickman-comic-andalusia) |
| doodle | 17 Doodle | personal stories, tokoh, gentle lessons (sample videos/2026-12-05-contoh-doodle-rufaidah) |
| parallax | 15 Parallax 2.5D | cities, journeys, history places (Andalusia/Baghdad) |
| papercut | 14 Paper Cutout | old stories, night city, series |
| minimalist | 1 Minimalist | one strong reflection/hikmah, calm |
| swiss | 3 Swiss/Editorial | analysis, "3 alasan", lists |
| flat | 5 Flat Design | daily-life tips, kids/family, light topics |
| memphis | 10 Memphis/Geometric | fun facts, youth trends |
| retro | 13 Retro/Vintage | history from centuries ago, old manuscripts |
| cinematic | 11 Cinematic | dramatic history, death/akhirah, big moments |
| (no theme) | 7 2D Character | the original parchment stickman look |
| 3d | ON HOLD (user 2026-12-05 04:36: test videos looked broken; do not use until the user approves again) | any topic; pick a "set" that fits (see 3D STUDIO). Samples eksperimen/3d/ |
Not built yet (batch 2, add one at a time with a Piper preview before use): 2 Kinetic Typography, 8 Typography
Collage, 9 UI/UX, 12 Cyberpunk, 16 Stop Motion, 19 Liquid, 20 Glitch, 21 Mixed Media, 22 Isometric.
Paper Cutout ("papercut", papercut.py) is one of the rotating themes (sample videos/2026-12-04-contoh-papercut).

Variety checklist (look at the last 3 specs in videos/ before writing a new one):
- HOOK FORMAT: rotate between (a) question, (b) shocking number with a "bignum" prop, (c) "ternyata..." twist,
  (d) quiz with two options ("A atau B? Jawabannya di akhir"), (e) dulu vs sekarang. Never reuse the previous video's format.
  First line big and short; the hook must be on screen in the first 2 s.
- LENGTH: 25-55 s (user rule since 2026-12-04), vary it: ~55-120 spoken words, 3-5 content scenes plus end card.
- THEME: different from the last 3 videos (see STYLE ROTATION). Stickman always present.
- One story, one message per video. Different stickman poses/icons from the previous video.
- RESEARCH SHOWN: ayat card for every verse, hadith source as a text prop, and for stories name the source (e.g.
  Sirah Ibnu Hisyam, Tarikh ath-Thabari) on screen + in caption.txt. Add one "pelajaran" sentence in the channel's own
  voice (an opinion/lesson, not a quote).
- ENDING: vary the CTA (comment question / "bagian 2 jam 18.30, subscribe biar nggak ketinggalan" / "komen tokoh yang
  mau dibahas"). Prefer a LOOP ending: last line leads back into the first line so the video replays.
- SERIES: series.json keeps {title, parts, next_part, outline}. Each part ends with the teaser for the next part.
- BIG MOMENTS: Isra Mi'raj (early Jan 2027) and Ramadan (~8 Feb 2027): start themed series 2 weeks before.

## 3D DAILY (user 5 Dec 06:54 WIB: "Ya, 3D mulai sore ini") — the DEFAULT for every daily video now
User rejected 2D card+icon videos as "foto ditempel VO" and approved the 3D look of the Masjid Quba sample
("rapih sekali") and the 3D hujan-berkah video. Template = videos/2026-12-05-hujan-berkah/src3d/
(index.html = head.js + man.js + tail.js glued under the 11-line HTML header; run.js renders with Playwright,
SwiftShader, ~0.45 s/frame => 45 s video ~10 min). This is NOT the old theme "3d"/studio3d (still on hold).
Per video:
1. Write the script + spec.json as usual and render the normal 2D pipeline ONCE (render2.py) only to get the
   Gemini voice, the -14 LUFS mix and timeline.json (phrase times). Keep that as video-2d-ref.mp4 (never upload it).
2. Build www/: copy src3d files + studio3d/three.module.js + three.core.js + fonts (Kalam-Bold, Poppins-SemiBold,
   Poppins-ExtraBold, AmiriQuran-Regular) + assets/logo.png. Make www/timeline.json {dur, bounds(+0.6), sents[{scene,
   start,end,words[{w,key,t}],pill}]} from timeline.json the way hujan-berkah did (words spread over each phrase by
   syllables, video time = timeline time + 0.6 thumb lead).
3. Make a NEW set that fits the topic (setting, props, weather/light, things that change on key words) in head.js;
   keep the stickman (man.js) and the overlay/text-card code (tail.js). Every scene must have the stickman visible and
   real motion: camera moves, pose changes on key words, walking/gestures, environment animation. Ayat => Arabic card.
4. Stills first (node run.js stills t1,t2,...), look at them; check frame EDGES (no object sliver at the edge for
   >0.2 s: scan stills every 0.4 s with the qa edge metric) and that cards never cover the stickman's face.
5. node run.js video <frames> out.mp4, mux the audio from the 2D render, first frame -> thumbnail.png.
6. qa_final.py must PASS, incl. the new "real motion" check (median frame change >= 0.6). Look at a 2/3-fps contact
   sheet and 6-fps strips around every scene change.
7. APPROVAL BEFORE UPLOAD (user's choice): save the result as video-3d.mp4 (NOT video.mp4, so the uploader can't take
   it yet), post it to the user, and only after the user approves rename video-3d.mp4 -> video.mp4 and tell the
   coordinator it is ready.


### CHARACTERS (user 5 Dec 20:09 WIB, approved 20:24 WIB: "udah bagus") — REPLACE THE STICKMAN in every 3D video
Sheet: assets/characters/character_sheet.png. Code: assets/characters/chars.js (makeChar('rahman'|'hasan'), EXPR
netral/senang/kaget/serius/berpikir/terharu, POSE diam/ceramah/menunjuk/berdoa/salam/bercerita/membaca/meneliti)
and charman.js (drop-in for man.js: same globals man/hips/torso/headG/eyes/legs/AR/AL/P, so existing manAt/applyPose
code works unchanged; face expression is picked from the stickman pose each frame).
RULE: dakwah / hikmah / nasihat / doa topics (all morning Hikmah Pagi) => Ustadz Rahman (white peci with gold zigzag,
green sorban, black beard, white gamis, tasbih). Islamic HISTORY (seri, kisah tokoh, sejarah tahukah kamu) =>
Pak Hasan Tarikh (maroon tarbush, round glasses + gold chain, white moustache, tweed coat, scrolls).
index.html = header + head.js + chars.js + `const CHAR_KIND = 'rahman';` (or 'hasan') + charman.js + scene code, and
add `charT = T;` at the start of window.renderAt. Characters are ~3.4 units tall (taller than the stickman): frame the
camera so the hat is never cut by the text card. Approved samples: videos/2026-12-05-contoh-karakter/.
Wherever this README says "stickman" for 3D videos, read "the character".
VOICES (user 5 Dec: "VO cuman 2 saja"; replaces the per-pillar voices): Ustadz Rahman = Gemini "Bodi";
Pak Hasan = Gemini "Charon" (user approved 5 Dec 21:15 WIB: "Gass aja, yang penting animasi terlihat smooth";
sample videos/2026-12-05-contoh-karakter/fresh-retro-nol/contoh-pak-hasan-angka-nol-charon.mp4) + assets/characters/voice_sepuh.py on every scene wav (clean: 0.95 speed,
-1 semitone, formants kept). User REJECTED Algenib and any tremor/rasp effect ("serak2"). Run voice_sepuh.py BEFORE
building the timeline (it changes durations). Tested on gemini-3.1-flash-tts-preview. Still blend with a catalog style (below).

### TRANSITIONS (user 6 Dec 14:20 WIB: "buat semua video minimal 4 transisi ya.. ingat pastikan semuanya harus sesuai mulai dari frame, VO dan lain2")
- EVERY video (morning, midday, evening) has AT LEAST 4 transitions, so at least 5 different 3D locations or sets. Use at least 3 DIFFERENT transition kinds per video, never the same one back to back.
- Kinds that are proven: whip-pan slide with paper speed streaks (character walks along); paper iris close/open with the logo at the closed point; crane up to the sky, cut at the top, slower descent; plus any new one (wipe, push-in through an object, page turn, zoom through a window...).
- Place each transition in a VO pause between sentences, starting about 0.05 to 0.3 s after the sentence ends. A transition may overlap the first 0.3 to 0.7 s of the next sentence, but never cover a key word.
- Each transition is at least 1.0 s long, using smootherstep easing. For an iris, use radius = R * sqrt(progress) so the screen area changes evenly. qa_final fails any transition shorter than 0.3 s, so slow it down rather than fight the check.
- Props parented to a per-set group use LOCAL x (no SETX offset), or they render off screen.
- Check every set and every transition in stills before the full render: framing (character in the lower half, hat never under the text card), props visible, nothing important behind the card. After the render, make a frame strip of each transition and look at it.
- Approved template (6 Dec): videos/2026-12-06-contoh-siang-senyum/src3d/ (Papercut, 4 sets, 3 transitions; add a 5th set for the 4-transition rule).

### AUTO-UPLOAD AFTER 30 MIN (user 6 Dec 22:16 WIB: "kalau tidak ada confirm dari saya selama 30 menit kamu gass upload aja")
- After posting video-3d.mp4 for approval, schedule a self check-in 30 minutes later (send_later). At that check-in: if the user has not replied (no approval, no change request, no "jangan upload"), rename video-3d.mp4 -> video.mp4 and tell the coordinator the folder is ready, as if approved. If the user asked for changes or said to hold, do NOT upload.
- Only a video whose qa_final.py printed RESULT: PASS may be auto-uploaded. Never auto-upload a sample (contoh) folder.
- Post for approval at least 30 min before the upload task runs (uploads at 06:07, 11:37, 18:07 WIB), so post by 05:30, 11:00 and 17:30 WIB. The video runs start at 03:40, 09:40 and 15:40 WIB.

### BACKGROUNDS + QA ARE NEVER CUT (user 6 Dec 23:49 WIB: "Latar dan QA pastikan harus di jalankan dengan baik, supaya hasilnya rapih dan enak di tonton")
- Characters are reused, but every video gets NEW per-topic 3D sets. Each set must be full and tidy: sky/backdrop no wider than the set spacing (no z-fight moire), floor, mid layer, foreground props, light and fog that fit the mood, and something moving.
- Before the full render, look at a still of every set and every transition. Check that nothing is cut at the frame edge, nothing important sits under the text card or ayat card, the character is in the lower half, and no empty or dull areas are left.
- After the render: qa_final PASS, plus look at the contact sheet and 6-fps strips of every transition and the end card. Fix anything untidy even if QA passed. Never auto-release a video you would not be happy to watch yourself.

### 3D x STYLE ROTATION (user 5 Dec 17:46 WIB: "kombinasikan antara 3D dan gaya lainnya", "pertahankan yang sudah bagus": the style is an ADDITION on top of the approved 3D Infographic quality — same studio-grade polish, motion, sync and frame-by-frame QA, never a reset)
Every daily video = 3D (three.js, Ustadz Rahman or Pak Hasan as main character, see CHARACTERS) BLENDED with one motion-graphic-maker style (22-style
catalog), the way the approved Cordoba video blended 3D + Infographic (src: videos/2026-12-05-sore-cordoba-andalusia-1/
src3d-infographic/ = bright studio stage, 3D data props, label sprites, running counter, props react on key words).
Pick the style that fits the topic and never repeat a style from the last 3 videos (write it in spec.json "style3d").
How a style maps onto 3D (examples): Infographic = charts/counters/map pins; Comic = toon/outline materials, halftone
sky, burst/onomatopoeia sprites, speed lines; Cinematic = dark set, rim light, slow dolly, letterbox, dust; Retro =
sepia grade, film grain overlay, old-paper props; Papercut = flat layered card meshes with drop shadows; Doodle =
sketch-line textures, wobbly outlines; Minimalist = one colour, one prop, lots of space; Isometric = orthographic
camera, diorama blocks; Kinetic Typography = 3D extruded words flying in on key words; Cyberpunk/Glitch = neon,
emissive grids, RGB-split overlay; Liquid = blobby morphing shapes; UI/UX = floating phone/app panels; Stop Motion =
stepped 12 fps prop motion (stickman stays smooth); Collage/Mixed Media = photo-like cut-out planes + 3D.
Keep: VO-driven timing, text card + key-word highlight, Arabic ayat card, real motion everywhere, QA PASS, and
video-3d.mp4 -> user approval -> video.mp4. Reusing an existing VO for remakes saves TTS quota.


### DAILY IMPROVEMENT (user 5 Dec 19:21 WIB: "tingkatkan skill editingmu setiap harinya")
Each daily video must add at least ONE concrete editing upgrade over the previous one (e.g. better camera move,
new transition between scenes, SFX on key moments, richer lighting/particles, smarter key-word animation, nicer
thumbnail), without dropping anything that already works (see "pertahankan yang sudah bagus"). Write it as one line
in IMPROVEMENTS.md (date, video, what improved) and mention it in the approval message.

## 3D STUDIO (theme "3d", built 2026-12-04, user: "3D lebih asik", "Suka bangetttt")
- Real 3D background + 3D signature stickman rendered by three.js in headless Chromium on CPU (studio3d/: lib.js,
  stickman.js, sets.js, engine.js, render3d.js; theme3d.py hooks into render2.py). All text, ayat cards, props, thumbnail,
  end card and audio are still render2's, composited on top, so the sync rules and QA (sync_check.py) are unchanged.
- Spec: "theme": "3d", "set": masjid | gurun | pasar | kota | rumah | malam | perpustakaan (a scene may override "set";
  same set = smooth camera move between scenes, different set = cut). Optional scene "shot": front | low | high |
  side_r | side_l | wide (auto-rotated otherwise; scenes without chars get wide/high).
  Set guide: masjid = ibadah/masjid/sirah in Madinah; gurun = hijrah, perang, perjalanan; pasar = harga, ekonomi, viral
  daily life; kota = Andalusia/Baghdad/peradaban; rumah = keluarga, akhlak, kebiasaan; malam = renungan, Ramadan,
  akhirat; perpustakaan = ilmu, ulama, tokoh, Bayt al-Hikmah.
- chars work like 2D (x ~280-330 left, y 1640, pose/face/poses/flip/id/talk). 3D poses: idle wave cheer happy point think
  hips thumbs crossed shock explain shrug sad + dua, joy. Faces: smile happy shock sad angry neutral. Props stay on the right
  (x ~740-800); "burst" props work; long text props get a cream pill automatically.
- Cost: 3D pass ~0.25 s/frame (72 s video: 3D 8.5 min + composite 3 min). Frames cached in /tmp/theme3d_cache/<hash>, so a
  re-render with the same scenes/timing skips the 3D pass. Needs node + global playwright (present in the cloud image).
- If the 3D pass fails, render2 falls back to spec "fallback_theme" (default doodle, or comic when the spec has "burst" props) with the 2D stickman, so the slot is not missed.
- QA for 3D videos: sync_check.py must pass; look at a contact sheet (ffmpeg fps=1/4 tile) for cut-off stickmen, text over
  busy backgrounds, and a thumbnail that shows the stickman.

## AUDIO POLISH (user approved 2026-12-04) — built into render2.py, nothing to do per video
- polish_vo(): VO chain (high-pass, less mud, presence, de-ess, compressor), timing unchanged.
- loudnorm_final(): two-pass loudnorm to -14 LUFS / -1.5 dBTP on the final MP4 (incl. thumbnail lead), video copied.
  Old videos were ~-18.5 LUFS (quieter than the feed). Do NOT remove or re-normalize audio elsewhere.
- VISUAL_DEPTH (2.5D push-in + paper shadow + bg drift + vignette + crf16) is ON (user approved 2026-12-04);
  spec "depth": false turns it off for one video if needed. Works with all themes. Experimental copy: eksperimen/render3.py.

## Daily steps
THREE videos per day (user 2026-12-06, was two): morning run 04:40 WIB (ready before 06:00, live 06:30, Hikmah Pagi,
viral, Ustadz Rahman); MIDDAY run 10:40 WIB (folder videos/<date>-siang-<slug>, ready before 11:30, live 12:00,
pillar "Amalan Harian": one practical daily deed/doa, 25-35 s, Ustadz Rahman, Bodi); evening run 16:40 WIB (folder
videos/<date>-sore-<slug>, ready before 18:00, live 18:30). Different topics. Max 3 uploads/day.
Gemini keys: render2.py tries GEMINI_API_KEY, then GEMINI_API_KEY_2 (Default environment); lite model is the automatic
quota fallback, Piper the last resort (say so in the post if Piper was used).
1. Topic: morning = WebSearch Indonesian viral news of the last 1-2 days tied cleanly to Islamic teaching (fallback:
   sejarah Islam); evening = pillar of the weekday (table above). Avoid partisan politics, naming/blaming real victims
   or suspects, sectarian or disputed fiqh, graphic crime. Do not reuse a topic from videos/.
2. Dalil you are certain of (surah:ayat with the ayat card; hadith with collection + number). Never invent wording;
   quote the Kemenag translation exactly (ayat card "tr" must be a substring of it).
3. Script with the scroll-stop-story-engine loop; write videos/<dir>/spec.json (theme + show_chars + label + stickman,
   see STYLE ROTATION; format reference: videos/2026-12-05-contoh-*/spec.json). Voice text for TTS: numbers as words,
   no abbreviations; use {"say","show"} to show digits on screen.
4. Preview with Piper in a scratch copy (PREVIEW_AT, see THEMES) and LOOK: no overlap, no long empty prop zone, readable.
5. `cd videos/<dir> && python3 ../../render2.py spec.json video.mp4`. Duration 25-55 s; adjust the script if not.
6. FINAL QA (user rule 2026-12-04: "pastikan video sudah mantap, jangan ada kesalahan kecil"): run
   `python3 ../../qa_final.py .` - it MUST print RESULT: PASS (sync of every phrase start+end over the whole video,
   no stray/extra speech, text fits, Qur'an card = exact Kemenag text and spoken, -14 LUFS / peak <= -1 dBTP,
   duration 25-55 s, thumbnail first, smooth motion, 7 hashtags) AND no cut-off animation (user 2026-12-04: "kadang
   animasinya terpotong-potong"): every prop/char/sticker starts >= 0.7 s before its scene ends, last word >= 0.4 s
   before the scene change, props fully inside the frame, no dropped frames, no single-frame jumps, transitions >= 0.3 s.
   Fix causes in the spec (move "at" earlier, smaller/inner x,y) rather than ignoring them. Then LOOK at qa_sheet.png and frames of the first
   15 s. Any FAIL or anything odd on screen = fix and re-render; never post a video that failed.
7. caption.txt = short motivational caption + one short source line + exactly 7 hashtags. Post video + thumbnail +
   caption in the thread (say "QA lolos") and tell the coordinator the folder is ready for upload (Buffer, YouTube + TikTok).

Comic: use 1-2 "burst" stickers per video on the key word, never on top of the stickman. Keep scenes to max 2-3 short
sentences. Before the real render, ALWAYS run a Piper preview (below) and look at it: no overlaps, no empty prop zone
for more than ~2 s (use "until" with a word, not a sentence index), text readable; after rendering look at a
contact sheet of the whole video (ffmpeg fps=1/2.5, tile) - the user rejected messy samples ("berantakan").
THEMES (themes.py): spec "theme" = one of the names in the STYLE ROTATION table, plus "label" (top-right chip).
Comic supports prop {"icon": "burst", "text": "BUKAN\nRAJA!"}. Chars are hidden unless the theme allows them (doodle) or spec "show_chars": true (always set it now).
Preview without spending quota: TTS_ENGINE=piper PREVIEW_AT=1,5,9 PREVIEW_OUT=/tmp/p.png python3 render2.py spec.json video.mp4 (in a scratch copy).
TTS quota is per model: GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts GEMINI_TTS_ONLY=1 (Bodi) or gemini-3.1-flash-tts-preview (Orus/Iapetus) when 3.8-flash is used up.
