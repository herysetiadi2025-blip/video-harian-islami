# Upload harian ke YouTube Shorts + TikTok + Facebook Reels (via Buffer)

DUA slot per hari di SEMUA platform (user, 8 Des 2026): 06:30 dan 18:30 WIB. Slot 12:00 DIMATIKAN (task upload siang disabled). [Lama: Tiga slot per hari sejak 7 Des 2026]: **06:30 WIB**, **12:00 WIB** (folder `<tanggal>-siang-*`, run 11:37) dan **18:30 WIB** (folder `<tanggal>-sore-*`). Langsung tayang (bukan draft), keputusan user 3 Des 2026.

## Konstanta
- Buffer org "My organization": `6b116f3e5beb24b7944b5350` (timezone Asia/Jakarta, Free plan: maks 10 post terjadwal)
- YouTube "Belajar Sejarah Islam": `6b1170198541f09ecb2fe0ad`
- TikTok belajar_sejarahislam1: `6b1170568541f09ecb2fe30f`
- Facebook Page "Belajar Sejarah Islam": `6b15139c5ead0a865d2ebb00` (sejak 6 Des 2026, posting sebagai Reels)
- Hosting video: repo publik `herysetiadi2025-blip/video-harian-islami` (branch main, folder `videos/`).
  URL publik = `https://raw.githubusercontent.com/herysetiadi2025-blip/video-harian-islami/main/videos/<slug>.mp4`
  (catbox.moe menolak upload dari cloud; GitHub releases API diblokir, jadi pakai commit biasa.)
- Log: `/mnt/project-files/islami-harian/upload-log.json` (list objek `{slug, slot, youtube_post_id, tiktok_post_id, dueAt}`)

## HOLD
- AKTIF: user 9 Des 2026 13:44 WIB "upload untuk sore tahan dulu saja". JANGAN posting apa pun untuk slot 18:30 tanggal 9 Des (folder 2026-12-09-sore-*), sampai user bilang lanjut di thread. Run sore 9 Des: cukup lapor ke user bahwa sore ditahan.
- (SELESAI: versi 3D disetujui & tayang 06:55) 5 Des 2026 pagi: user menolak video pagi ("kaya foto di tempel vo doang"). JANGAN posting apa pun untuk slot 06:30 tanggal 5 Des, termasuk folder 2026-12-05-hujan-berkah dan semua folder `*-contoh-*`. Hanya upload video 5 Des pagi kalau thread pembuat video menyerahkan versi baru yang sudah disetujui user.
- Selalu abaikan folder yang namanya mengandung `-contoh-`.

## BATAS YOUTUBE (7 Des 2026)
- Buffer Free plan: maks 2 post YouTube per channel per 24 jam (bukan batas YouTube; verifikasi HP tidak ngaruh).
- KEPUTUSAN USER (7 Des, pilih "YouTube 2x, gratis"): run SIANG 12:00 JANGAN buat post YouTube, cukup TikTok + Facebook. YouTube hanya slot 06:30 dan 18:30.

## Langkah tiap run
1. Tentukan slot: run pagi -> dueAt hari ini 06:30:00+07:00 (folder tanpa -siang-/-sore-); run siang -> 12:00:00+07:00 (folder -siang-); run sore -> 18:30:00+07:00 (folder -sore-).
   Hanya upload `video.mp4` (versi yang disetujui). JANGAN upload video-2d-ref.mp4, video-3d*.mp4 atau file lain.
   Jika dueAt sudah lewat dari currentTime Buffer (`get_account`), pakai mode `shareNow`.
2. Cari folder di `/mnt/project-files/islami-harian/videos/` yang punya `video.mp4` + `caption.txt`,
   bernama tanggal hari ini (WIB), dan slug-nya belum ada di upload-log.json. Abaikan folder `-v2`/`-v3` lama dan folder yang sudah di-log.
   Kalau ada lebih dari satu kandidat, ambil yang paling lama dibuat untuk run pagi, paling baru untuk run sore.
   Kalau belum ada video: pakai send_later untuk cek lagi 15 menit kemudian (maks 2x, jangan lewat jam slot +30 menit); kalau tetap tidak ada, jangan posting apa pun, laporkan ke user.
3. Cek caption.txt: harus ada tepat 7 hashtag. Kalau tidak, laporkan, tapi tetap posting isi caption.txt apa adanya (satu sumber caption, dibuat thread video).
4. Attach repo (`add_repo` herysetiadi2025-blip/video-harian-islami, access push), clone `--depth 1`, copy video ke `videos/<slug>.mp4`, commit, `git -c push.negotiate=true push`.
   Cek `curl -sI <raw url>` = 200.
5. Judul YouTube = `spec.json` -> `thumb.headline`, hapus tanda `*`, tambah ` #shorts`, maks 100 karakter.
6. `create_post` YouTube: schedulingType automatic, mode customScheduled, dueAt slot, text = caption.txt,
   assets [{video:{url}}], metadata.youtube {type:"short", title, categoryId:"27", privacy:"public", madeForKids:false}.
7. `create_post` TikTok: sama, metadata.tiktok {isAiGenerated:true}, dan asset video pakai
   `metadata.thumbnailOffset` = 200, supaya cover = thumbnail.png (sejak 4 Des 2026 thumbnail jadi frame pembuka video).
   YouTube: Buffer tidak bisa set thumbnail/cover Shorts, jadi jangan kirim thumbnailUrl untuk YouTube.
7b. `create_post` Facebook: sama (schedulingType automatic, mode customScheduled, dueAt slot, text = caption.txt, assets [{video:{url, metadata:{thumbnailOffset:200}}}]), metadata.facebook {type:"reel"}. Simpan id-nya sebagai facebook_post_id di log.
8. Kalau slug sudah ada di upload-log.json untuk slot ini (sudah dijadwalkan lebih awal), lewati langkah 3-7; cukup cek status post (get_post) setelah jam slot.
9. Tambah entri ke upload-log.json. Laporkan singkat ke user (Bahasa Indonesia santai): judul, jam tayang, sukses/gagal.

## Catatan
- Jangan pernah posting ke Instagram.
- Batas 10 post terjadwal (Free plan): satu run hanya menjadwalkan 2 post, jadi aman.
