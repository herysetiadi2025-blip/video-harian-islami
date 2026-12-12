# Editing upgrades log (one line per video)
- 2026-12-05 hujan-berkah: 2D -> 3D scene (rain, growing field, rainbow, walking stickman)
- 2026-12-05 cordoba-1: 3D x Infographic studio (map pins, lamp comparison, book chart with running counter, crumbling chart), key-word camera zoom punch
- 2026-12-05 contoh-karakter: stickman replaced by 3D Ustadz Rahman (dakwah) and Pak Hasan Tarikh (sejarah) from the user's character sheet, with 6 expressions, blinking, hat tassel and tasbih sway (assets/characters/).
- 2026-12-06 sepuluh-detik: 3D x Comic. New: comic impact bursts with fading speed lines on key words, ink-outlined text card with hard offset shadow, halftone print corners; card fade now ends before the next card (no early fade-out on the last key word).

## 2026-12-06 contoh-siang-senyum (sample, Amalan Harian 25 s)
- Upgrade: 4 locations in one short video with THREE different transitions, each placed in the VO pause between sentences: (1) whip-pan slide with paper speed streaks (character walks along), (2) paper iris close/open with the logo at the closed point, (3) crane up into the sky and down into the next set.
- Props keyed to VO words: wallet opens on "dompet" with a paper moth, GRATIS tag drops and swings on "gratis", smiling sun rises on "senyummu", three smile badges pop on "tiga".
- Lesson: props parented to a per-set group must use LOCAL x (no SETX offset) or they render off screen. Keep background props (sun, hearts) behind the characters' heads and below the text card.
- Template: videos/2026-12-06-contoh-siang-senyum/src3d/.

## 2026-12-06 sore-andalusia-2-perpecahan (Seri Andalusia 2, 3D x Cinematic)
- Upgrade: first daily video under the 4-transition rule. 5 sets (candle-lit study, Cordoba throne hall with striped horseshoe arches, dusk valley of kingdoms, two brother castles, moonlit courtyard) and 4 different transitions: whip-pan, crane up with a dip to dark at the top, cinema letterbox close/open, dark iris with a gold rim.
- Cinematic look: warm key + cool rim light, fog per set, dust motes, static warm vignette, dark ayat card with gold border (Arabic + exact Kemenag text) while the camera pulls back so Pak Hasan stays clear of it.
- Props keyed to VO: map splits into 21 pieces on "dua puluh", crown topples on "dibubarkan", 21 castles pop on "Muluk ath-Thawaif", arrows fly and the ground cracks on "serang / saudara", a far castle with a foreign flag lights up on "minta tolong".
- Lessons: per-set sky planes must be no wider than the set spacing (14), or neighbouring skies z-fight into a moire. Never pan the camera away from the character at the end; turn the character instead.

## 2026-12-07 candaan-lisan (Hikmah Pagi, 3D x Kinetic Typography)
- Upgrade: real 3D kinetic typography. Words are built from letter cubes (glyph on the front face) that fly, bounce and tumble on VO key words: HAHA bounces then falls over when MAAF drops in, BAIK rises glowing, DIAM slides in, SENYUM vs SAKIT on a balance scale that tips toward SAKIT.
- New transition: type-zoom. "JAGA LISAN" flies at the camera until its letters fill the screen, then the next set shows through. It is used with whip-pan, crane-dip and iris, so the video has 4 different transitions across 5 sets (TV studio, evening alley, masjid courtyard, cozy room, park).
- Text card now allows 4 lines at 66 px instead of shrinking to 54 px for long hadith sentences, so it stays readable.
- Lesson: keep word props inside x -1.9..0.3 (local) so they fit between the left frame edge and the character.

## 2026-12-07 siang-doa-keluar-rumah (Amalan Harian, 3D x Flat Design)
- Upgrade: Arabic DOA card. This is not a Qur'an verse: the doa (Arabic + Indonesian meaning) is shown in a flat teal card while the VO recites it, and the camera pulls back so the ustadz stays visible below it.
- The character moves through the story: he walks out with the whip-pan, then takes a real step forward on "melangkah" while footprints appear.
- Flat-design icon props (compass, basket, shield) pop on petunjuk / dicukupi / dilindungi.
- Transitions: whip-pan, flat iris, crane-dip and letterbox, across 5 sets (hallway, terrace, street, town square, park path).

## 2026-12-07 sore-al-jazari (Kisah Tokoh, 3D x Retro)
- New style Retro/Vintage in 3D: CSS sepia grade on the WebGL canvas only (text stays in colour), 12-fps film grain + rare scratches, sepia vignette.
- New reusable props: gear() (meshing gears with ratios), texPlane()+paper() canvas textures (scroll, plaque, book pages), elephant clock, noria wheel, automata.
- Lesson: thumbnail time (T_THUMB) must not fall inside a transition; set QA copy must include voice.wav (sync_check crashes without it).

## 2026-12-08 bahasa-tanda-kebesaran (Hikmah Pagi, 3D x UI/UX)
- New style UI/UX in 3D: panel() = rounded slab + canvas face (face must sit at z>=0.03, in front of the bevel, or it is hidden), bubble() chat bubbles, live view counter redrawn on a CanvasTexture, notification slide-ins.
- End card now fades in over 0.9 s with smootherstep (0.5 s eo failed the transition-speed check on a bright set).
- Lesson: when the last phrase ("..., ya.") runs into the previous one, insert ~0.3 s silence in the scene wav and re-run render2 (sync_check).
- Emoji render (Noto Color Emoji present); no CJK font, so use Latin labels for Japanese/Chinese.

## 2026-12-08 sore-kopi-sufi-yaman (Tahukah Kamu, 3D x Comic)
- New Comic kit: MeshToonMaterial with a 4-step gradient map, inverted-hull black outlines (outline()), halftone backdrops, burst() sprites that pop on key words (IBADAH?!, ABAD 15, YAMAN, MELEK!, TAHAJUD), comic eye that snaps open on "terjaga", map pins + dashed route.
- mktl.py now checks that comma chunks really match the spoken phrases (syllable-rate ratio < 2.5) before timing words per phrase; otherwise falls back to proportional timing. Fixes words bunching up when the phrase detector splits differently.
- Data fix: assets/quran/73.json verse 2 translation had a stray footnote marker ("kecuali875)"), removed.
- Keep bursts below the text card (world y <= ~3.6 at z -1.2); anything above sits under the card.

## 2026-12-09 kuliner-halal-thayyib (Hikmah Pagi, telat)
- 3D x Infografis (peta pin + counter, grafik batang, clipboard, lencana, globe). 4 transisi: whip, crane+dip, letterbox, iris.
- Pelajaran: garis grid backdrop yang lewat tepat di tepi frame saat kamera bergeser memicu FAIL "edge strip"; grid() sekarang punya offset ox per set.
