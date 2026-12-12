# Panduan: publish aplikasi "Upload Harian" + audit YouTube API

## Bagian 0: nyalakan GitHub Pages (sekali saja, 1 menit)
1. Buka https://github.com/herysetiadi2025-blip/video-harian-islami/settings/pages
2. Source: **Deploy from a branch**. Branch: **main**, folder **/docs**. Klik **Save**.
3. Tunggu ±2 menit, lalu cek 3 link ini bisa dibuka:
   - Home: https://herysetiadi2025-blip.github.io/video-harian-islami/
   - Privacy: https://herysetiadi2025-blip.github.io/video-harian-islami/privacy.html
   - Terms: https://herysetiadi2025-blip.github.io/video-harian-islami/terms.html

## Bagian 1: isi Branding + publish aplikasi (biar token nggak mati tiap 7 hari)
Google Cloud, project **upload-belajar-sejarah-islam**, menu **Google Auth Platform**, lalu:
(Link langsung: Branding https://console.cloud.google.com/auth/branding , Audience https://console.cloud.google.com/auth/audience . Pastikan nama project di kiri atas adalah upload-belajar-sejarah-islam.)
1. **Branding**
   - Application home page: link Home di atas
   - Privacy policy link: link Privacy
   - Terms of service link: link Terms
   - Authorized domains: `herysetiadi2025-blip.github.io`
   - Save.
2. **Audience**: klik **Publish app**, lalu Confirm. Status jadi **In production**.
   - Kalau muncul tulisan "needs verification", itu wajar karena izin upload YouTube termasuk izin sensitif. Aplikasi tetap jalan (cuma muncul layar "Google hasn't verified this app" saat login, klik Continue).
3. Setelah publish, refresh token yang lama masih dipakai. Kalau nanti upload error "invalid_grant", ambil refresh token baru lewat OAuth Playground (langkah sama seperti kemarin), lalu ganti `YT_REFRESH_TOKEN`.

## Bagian 2: form audit YouTube API (biar upload API bisa PUBLIC)
Form: https://support.google.com/youtube/contact/yt_api_form
Pilih jenis permintaan **"I would like to request an audit / quota extension"** (atau "API compliance audit"). Jawaban yang bisa dipakai:

| Pertanyaan | Jawaban |
|---|---|
| Nama organisasi / developer | Belajar Sejarah Islam |
| Email kontak | email akun Google channel |
| Google Cloud project number | lihat di console.cloud.google.com, kartu "Project info" di Dashboard (angka, bukan nama) |
| Nama API client | Upload Harian |
| Website / link API client | https://herysetiadi2025-blip.github.io/video-harian-islami/ |
| Privacy policy | https://herysetiadi2025-blip.github.io/video-harian-islami/privacy.html |
| Terms of service | https://herysetiadi2025-blip.github.io/video-harian-islami/terms.html |
| Siapa yang memakai | Hanya pemilik channel (internal tool, 1 user, tidak publik) |
| API yang dipakai | YouTube Data API v3, `videos.insert` saja |
| Scope OAuth | `https://www.googleapis.com/auth/youtube.upload` |
| Channel YouTube | https://www.youtube.com/channel/UCsw0JeAO0EjcPruO7BuCmRg |
| Perkiraan pemakaian | Maks 3 upload/hari (±4.800 unit kuota/hari, masih di bawah kuota default 10.000) |
| Data user yang disimpan | Tidak ada, kecuali refresh token pemilik channel (disimpan terenkripsi) |

Deskripsi singkat (salin ke kolom "describe your use case" dalam bahasa Inggris):
> Upload Harian is an internal tool used only by the owner of the YouTube channel "Belajar Sejarah Islam" to upload the channel's own daily short educational videos (Islamic history and teachings). It calls only videos.insert with the youtube.upload scope, on the owner's own channel, up to 3 times a day. It has no other users, does not read or store any YouTube or Google user data other than the owner's own OAuth refresh token, and does not display YouTube data to anyone. We request a compliance audit so our uploads are no longer restricted to private.

Kalau form minta screenshot / video: rekam layar Google Cloud (project + API enabled) dan YouTube Studio yang menunjukkan video tes "TES API (private)". Aku bisa bantu siapkan.

Proses audit biasanya beberapa hari sampai beberapa minggu. Selama menunggu, YouTube tetap lewat Buffer jam 06:30 dan 18:30.
