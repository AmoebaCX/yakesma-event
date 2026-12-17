# Flow Produksi Video — iPhone → DaVinci Resolve → Google Drive (dengan Claude sebagai Agent)

Berlaku untuk tim video Yakesma. Ada dua jenis produk: **IKL** (iklan pendek, 15–60 detik) dan **AFM** (after movie, 1–3 menit, ditambah **TSR**/teaser pendek). Tanda **[V]** berarti fitur atau menu itu perlu dicek dulu di model iPhone atau versi Resolve yang tim pakai.

---

## 1. Ringkasan Satu Layar

**Alat**
- **iPhone**: kamera (Kamera bawaan atau aplikasi gratis Blackmagic Camera).
- **MacBook + DaVinci Resolve**: ingest, edit, color, audio, render.
- **Claude**: agent di MacBook lewat Claude Code atau Claude desktop. Claude bekerja dengan shell, ffmpeg/ffprobe, whisper, rclone, dan konektor Google Drive/Docs/Sheets/Calendar/Gmail bila diizinkan.
- **Google Drive**: Shared Drive `Yakesma_Video`, dipakai untuk review, final, dan arsip.

**Peran**

| Peran | Pemilik | Keluaran utama |
|---|---|---|
| Kru/iPhone | Videografer, PIC lapangan | Footage + audio sesuai shot list, log offload |
| Editor/MacBook-DaVinci | Editor | Backup terverifikasi, timeline, draft dan file final per rasio, `.drp` |
| Claude | Agent di MacBook | Dokumen, rename, laporan teknis, transkrip/SRT, skrip Resolve, QC otomatis, upload, log, draf pesan |
| Approver | **Satu** PIC yang disebut namanya di brief (ditambah sponsor bila kontrak mewajibkan) | Persetujuan tertulis di setiap gate |

**Alur 9 langkah**
1. **Brief**: PIC + Claude. Gate: **G-Brief**.
2. **Pra-produksi**: naskah (IKL), shot list, call sheet, izin/release. Gate: **G-Naskah** (khusus IKL), lalu **G-Izin & Jadwal**.
3. **Rekam di iPhone** dengan setelan standar 4K 25p HEVC SDR.
4. **Offload, rename, backup, verifikasi**. Gate: **G-Footage Aman**. Setelah lolos, iPhone boleh dikosongkan.
5. **Persiapan edit**: laporan ffprobe, transkrip, skrip setup Resolve.
6. **Edit di DaVinci**: rough cut, lalu draft review. Gate: **G-Review 1**.
7. **Fine cut**: teks, color, audio, subtitle, reframe untuk rasio lain.
8. **QC dan approval tertulis**. Gate: **G-Final**. Setelah itu render final dan master.
9. **Serah terima ke Drive**: link, log, handoff ke sosmed, arsip. Gate: **G-Arsip**. Setelah lolos, SSD/Mac boleh dikosongkan.

---

## 2. Diagram Alur Umum

```mermaid
flowchart TD
  subgraph LP["Approver / PIC"]
    P1["Permintaan video masuk"]
    GB{"G-Brief disetujui?"}
    GN{"G-Naskah disetujui? IKL saja"}
    GI{"G-Izin dan Jadwal lengkap?"}
    GR{"G-Review 1 disetujui?"}
    GF{"G-Final: QC lulus dan approval tertulis?"}
  end
  subgraph LC["Claude - agent di MacBook"]
    C1["Draf brief, naskah, shot list, call sheet, form izin"]
    C2["Rename dry-run, rename_map, laporan ffprobe"]
    C3["Transkrip whisper, SRT, skrip setup Resolve"]
    C4["QC otomatis ffprobe dan ebur128"]
    C5["Upload rclone, rclone check, link, log Sheet, draf handoff"]
  end
  subgraph LK["Kru / iPhone"]
    K1["Setel iPhone, rekam sesuai shot list"]
    K2["Offload ke folder CAM terpisah"]
    K3["Kosongkan iPhone dan Recently Deleted"]
  end
  subgraph LE["Editor / MacBook - DaVinci"]
    E1["Salin ke perangkat backup kedua"]
    GA{"G-Footage Aman: 2 salinan cocok?"}
    E2["Impor, rough cut, render draft review"]
    E3["Fine cut: teks, color, audio, subtitle, reframe"]
    E4["Render final multi-rasio dan master"]
    GZ{"G-Arsip: Drive dan arsip fisik terverifikasi?"}
    E5["Kosongkan SSD atau Mac setelah konfirmasi manusia"]
  end

  P1 --> C1 --> GB
  GB -->|Tidak| C1
  GB -->|Ya| GN
  GN -->|Tidak| C1
  GN -->|Ya| GI
  GI -->|Tidak| C1
  GI -->|Ya| K1
  K1 --> K2 --> C2 --> E1 --> GA
  GA -->|Tidak| E1
  GA -->|Ya| K3
  GA -->|Ya| C3
  C3 --> E2 --> GR
  GR -->|Revisi| E2
  GR -->|Ya| E3 --> GF
  GF -->|Revisi| E3
  GF -->|Ya| E4 --> C4 --> C5 --> GZ
  GZ -->|Tidak| C5
  GZ -->|Ya| E5
```

---

## 3. Peran & Batas Kemampuan Claude

| Area | Claude BISA | Claude TIDAK BISA / batasan |
|---|---|---|
| Pra-produksi | Brief, naskah/VO, variasi hook, shot list, call sheet, rundown kamera, form release (Docs/Sheets), event Calendar, draf email | Menentukan keputusan kreatif final |
| Lapangan | Opsional: update status shot list dan cek cuaca, **hanya bila** perangkat lapangan punya akses Claude/konektor | Mengoperasikan kamera iPhone atau menilai momen di lokasi |
| File di Mac | Membuat folder standar, rename (dry-run dulu + `rename_map.csv`), cek ruang (`du`), daftar file yang aman dihapus | Menghapus, memindah massal, memformat, atau mengosongkan Drive tanpa dry-run dan konfirmasi manusia. Claude **tidak pernah** menimpa isi `01_Footage_RAW` |
| Teknis | Laporan ffprobe (fps, resolusi, rotasi, HDR, VFR, durasi), `rclone check`, loudness (ebur128), thumbnail ffmpeg, salinan CFR bila diperlukan | — |
| Transkrip | whisper lokal untuk menghasilkan teks dan SRT, usulan kutipan bertimecode | Menjamin ejaan nama dan jabatan. Bagian ini wajib dicek manusia |
| DaVinci | Skrip Python/Lua: membuat project/setting, impor ke bin, membuat timeline kosong atau dari klip, marker, memuat preset render, mengisi Render Queue (lihat §9 catatan scripting) | Memotong, grading, mixing, reframe. GUI hanya bisa disentuh lewat *computer-use*, yang opsional, lambat, dan harus diawasi |
| Drive | Konektor: buat folder, atur berbagi, ambil link, isi Sheet. Upload video lewat Drive for desktop atau rclone | Upload file video besar lewat konektor |
| Komunikasi | Draf Gmail/WA dan undangan Calendar | Mengirim atau membagikan keluar tanpa persetujuan manusia |

**Aturan pengaman Claude**
- Setiap operasi yang merusak (`rm`, `mv` massal, format, kosongkan Drive) wajib dry-run dulu, lalu dikonfirmasi manusia.
- Claude hanya membuat daftar file yang aman dihapus. Penghapusan dilakukan manusia.
- Izin konektor diberikan seminimal mungkin. Token dan konfigurasi rclone tidak dibagikan.

---

## 4. Standar Bersama

### 4.1 Setup Sekali di MacBook — checklist "Mac siap produksi" (Pemilik: Editor + Claude)
- [ ] Homebrew, `ffmpeg`/`ffprobe`, `rclone` (remote `gdrive:` mengarah ke Shared Drive `Yakesma_Video`), Python 3 (untuk skrip Resolve).
- [ ] whisper.cpp dengan model **large-v3** (Bahasa Indonesia, akselerasi Metal).
- [ ] Google Drive for desktop dalam mode **Stream**.
- [ ] Terminal diberi izin akses disk ke `/Volumes` (System Settings > Privacy & Security) [V].
- [ ] FileVault aktif. SSD diformat **APFS (Encrypted)** dengan nama volume tetap **`YKS_SSD`**, dan backup bernama **`YKS_BACKUP`**. Nama tetap mencegah media offline di Resolve.
- [ ] Resolve: cache dan proxy diarahkan ke SSD. Preferences > Project Save and Load: **Live Save** dan **Project Backups** aktif.
- [ ] Project preset `YKS_25p_SDR` dan semua preset render (§4.6) tersimpan.
- [ ] PNG overlay safe zone tersimpan di `03_Aset/Font_Template/`.

### 4.2 Struktur Folder (identik di Mac/SSD dan Shared Drive)
Aturannya satu folder per event/program. IKL, TSR, dan AFM dari event yang sama masuk ke folder yang sama. Iklan non-event memakai tanggal tayang.

```
Yakesma_Video/2026/20261220_FRN26/
  00_Admin/           brief, naskah, shot list, call sheet, rundown, izin & release, log offload
  01_Footage_RAW/CAM-A_iPhone15Pro/  CAM-B_iPhone13/ ...
  02_Audio/           lapangan, VO
  03_Aset/            Logo/  Musik_Berlisensi/ (+Lisensi)  Font_Template/  Grafis/
  04_Project/         DRP/  Transkrip_SRT/  Laporan/  Proxy/   (Proxy & cache TIDAK diupload)
  05_Review/          draft vNN (DRAFT + timecode burn-in)
  06_Final/           9x16/  4x5/  16x9/  Master/  Subtitle_Caption_Thumbnail/
  07_Arsip/           Superseded/  checksum & log rclone, rename_map.csv, README_ARSIP
```
Root Mac: `/Volumes/YKS_SSD/Yakesma_Video/`. Root Drive: Shared Drive `Yakesma_Video`.

### 4.3 Konvensi Penamaan
Aturan umum: tanpa spasi, `_` sebagai pemisah antarbagian, `-` di dalam satu bagian. Tanggal yang dipakai adalah tanggal acara. Versi selalu 2 digit dan versi lama tidak pernah ditimpa.

| Objek | Pola | Contoh |
|---|---|---|
| Kode event | 3 huruf + 2 digit tahun | `FRN26` |
| Kode jenis | `IKL` / `TSR` / `AFM` | — |
| Folder event | `YYYYMMDD_KODE` | `20261220_FRN26` |
| Footage | `YYYYMMDD_KODE_CAM-X_####.mov` | `20261220_FRN26_CAM-A_0001.mov` |
| Audio | `YYYYMMDD_KODE_AUD-SUMBER_##.wav` | `20261220_FRN26_AUD-LAV1_01.wav` |
| Project Resolve | `YYYYMMDD_KODE_JENIS` | `20261220_FRN26_AFM` |
| Timeline | `JENIS_RASIO_vNN` | `AFM_16x9_v03`, `TSR_9x16_v01` |
| Output | `YYYYMMDD_KODE_JENIS_Deskripsi_RASIO[_DURs]_vNN[_DRAFT\|_FINAL].mp4` | `20261220_FRN26_IKL_Pendaftaran_9x16_30s_v03_FINAL.mp4`, `20261220_FRN26_AFM_Recap_16x9_UHD_v04_FINAL.mp4` |

**Aturan setelah FINAL**: bila ada koreksi setelah approval, versi dinaikkan (mis. `v05_FINAL`) dan FINAL lama dipindah ke `07_Arsip/Superseded/`. Di `06_Final` hanya boleh ada **satu** file `_FINAL` per rasio per jenis.

### 4.4 Setelan iPhone (satu tabel untuk semua kamera)

| Setelan | Standar | Catatan |
|---|---|---|
| Record Video | **4K 25 fps** | Aktifkan dulu **Show PAL Formats** (Settings > Camera > Record Video) agar opsi 25 fps muncul [V]. Opsi 24 dan 30 fps tidak dipakai, karena listrik 50 Hz membuat lampu berisiko flicker |
| Formats | **High Efficiency (HEVC)**, satu-satunya standar | Most Compatible (H.264) tidak bisa merekam 4K60, slo-mo 240, HDR, maupun ProRes. HEVC sudah didekode hardware di Mac Apple Silicon |
| HDR Video | **OFF (wajib)** | Klip HDR yang lolos ditangani lewat jalur darurat di §4.6 |
| Lock Camera | ON | Mencegah lensa berpindah otomatis saat merekam |
| Lock White Balance | ON [V] | — |
| Shutter (Blackmagic Camera) | **1/50** untuk 25 fps, **1/100** untuk 50 fps | ISO serendah mungkin, WB manual (±5600K siang, 3200–4000K dalam ruang), fokus dan eksposur dikunci |
| Slow-mo | **50 fps via Blackmagic Camera**, diputar 50% di timeline 25 | Kamera bawaan umumnya hanya 60 fps [V]. Bila terpaksa 60 fps: kecepatan 41,7%, shutter 1/100. Klip Slo-mo bawaan (120/240) sampai di Mac sebagai klip berkecepatan normal, jadi editor harus memperlambatnya sendiri. 4K120 ada di Record Video iPhone 16 Pro [V] |
| ProRes / Apple Log | Hanya bila ada rencana color dan SSD | ProRes tersedia sejak iPhone 13 Pro (13 Pro 128 GB dibatasi 1080p30). Apple Log baru ada di 15 Pro ke atas. ProRes 4K60 wajib direkam ke SSD USB-C dengan kabel minimal USB 3. Jangan dicampur dengan HEVC dalam satu event tanpa CST |
| Action mode / Enhanced Stabilization | OFF | Frame di-crop dan resolusi bisa turun. Boleh dipakai hanya untuk shot lari atau gerakan liar |
| Jam | Date & Time "Set Automatically" ON di semua iPhone | Diperlukan agar urutan rename antar-kamera benar |

**Ukuran file (patokan; cek estimasi di Settings > Camera > Record Video di iPhone masing-masing)**

| Format | Perkiraan |
|---|---|
| HEVC 4K24 | ±135 MB/menit |
| HEVC 4K30 | ±170 MB/menit (4K25 berada di antara 4K24 dan 4K30) |
| HEVC 4K60 | ±400 MB/menit |
| ProRes 422 HQ 4K30 | ±6 GB/menit |

**iCloud Photos di iPhone produksi**
- Pakai **Download and Keep Originals**, atau matikan iCloud Photos selama produksi. Bila "Optimize Storage" aktif, file asli bisa hanya ada di iCloud dan tidak bisa diambil Image Capture.
- Menghapus dari iPhone dengan iCloud Photos aktif ikut menghapus dari iCloud.
- Ruang baru benar-benar kosong setelah album **Recently Deleted** dikosongkan. Kosongkan hanya setelah G-Footage Aman.

**Persiapan perangkat**
- Ruang kosong ≥ 50 GB untuk HEVC (ProRes direkam ke SSD), baterai 100%, power bank + kabel USB-C, lensa bersih, tripod/gimbal.
- Gunakan **Focus/Jangan Ganggu**. Mode Pesawat aman untuk receiver mic USB-C, tetapi memutus mic Bluetooth dan AirDrop. Nyalakan lagi Wi-Fi/Bluetooth bila perlu.
- **Kebiasaan rekam**: ekor 3 detik di awal dan akhir setiap shot. Shot dokumentasi minimal 8 detik dan stabil. Room tone **30 detik per lokasi**. Bila audio direkam terpisah, tepuk tangan sebagai penanda sinkron.

### 4.5 Ingest & Backup
**Jalur transfer**
- **Utama**: kabel USB-C + Image Capture. Sebelumnya set iPhone: Settings > Photos > Transfer to Mac or PC = **Keep Originals**.
- **AirDrop** untuk sedikit file: Options > **All Photos Data**.
- **Photos**: hindari sebagai jalur utama. Bila terpaksa, pakai Export Unmodified Original.

**Urutan baku (wajib)**
1. Offload ke `01_Footage_RAW/CAM-X_.../`. Setiap iPhone punya folder sendiri, karena dua iPhone sama-sama punya `IMG_0001`.
2. Claude menjalankan rename dry-run, menyimpan `rename_map.csv`, lalu rename dijalankan setelah disetujui. Urutan memakai tag `com.apple.quicktime.creationdate` (waktu lokal), **bukan** `creation_time` (UTC, bisa bergeser tanggal untuk rekaman 00.00–07.00 WIB).
3. Salin ke perangkat backup kedua.
4. Verifikasi. Salinan pertama di SSD menjadi referensi. Yang dicocokkan dengan iPhone adalah **jumlah klip dan total durasi/ukuran**. Antar-salinan diverifikasi dengan `rclone check`.
5. Baru impor ke Resolve. Rename setelah impor akan membuat media offline.

**Gate backup dua tahap**
- **G-Footage Aman**: iPhone boleh dikosongkan setelah ada 2 salinan di 2 perangkat fisik berbeda (SSD kerja + SSD/HDD backup, atau SSD + Mac internal), jumlah klip cocok, dan `rclone check` lulus.
- **G-Arsip**: SSD/Mac boleh dikosongkan setelah salinan Drive dan arsip fisik lolos `rclone check`.
- Semua penghapusan dikonfirmasi manusia.

**Laporan teknis (Claude)**
- CSV disimpan di `04_Project/Laporan/`. Isinya: durasi, resolusi, rotasi, codec, fps, HDR/SDR, ada audio atau tidak, ukuran.
- Peringatan dimunculkan untuk:
  - fps campuran;
  - klip HDR (`arib-std-b67`/HLG) atau Log;
  - klip berdurasi 0 atau rusak;
  - klip < 2 detik;
  - VFR **hanya bila selisih r_frame_rate vs avg_frame_rate > 0,5%**. Salinan CFR dibuat hanya bila sinkron audio benar-benar bermasalah di Resolve, dan disimpan sebagai file terpisah. Blackmagic Camera sudah menghasilkan CFR.

**Cek ruang di tiga titik**
- iPhone: ≥ 50 GB kosong.
- SSD/Mac: ±2,5× volume RAW (RAW + backup + proxy + cache).
- Kuota Drive dicek sebelum upload.

**Proxy**
- Default: Resolve > Media Pool > klik kanan > **Generate Proxy Media**.
- ffmpeg hanya cadangan: 1080p, nama file sama persis dengan aslinya, perhatikan rotasi dan tag warna.

### 4.6 Template Proyek & Preset Render DaVinci
**Project preset `YKS_25p_SDR`**
- 25 fps. fps timeline tidak bisa diubah setelah ada klip.
- DaVinci YRGB, timeline dan output Rec.709 Gamma 2.4.
- Mismatched resolution: *Scale full frame with crop*.
- Audio 48 kHz.

**Timeline per rasio** (buat dengan "Use Project Settings" dimatikan pada timeline tersebut)

| Rasio | Resolusi timeline | Dipakai untuk |
|---|---|---|
| 9:16 | 1080×1920 | IKL utama, TSR, Reels/TikTok/Story/Shorts |
| 4:5 | 1080×1350 | Feed IG/FB. Grid profil IG kini menampilkan potongan 3:4 [V] |
| 1:1 | 1080×1080 | Opsional |
| 16:9 | 1920×1080 atau 3840×2160 | AFM utama, YouTube, layar venue |

Untuk rasio lain, timeline diduplikasi lalu setiap klip di-reframe manual (Inspector > Zoom/Position). Smart Reframe hanya ada di Studio.

**Preset render** (semua preset: AAC 320 kbps 48 kHz, target −14 LUFS integrated, −1 dBTP)

| Preset | Resolusi | Codec | Bitrate | Kegunaan |
|---|---|---|---|---|
| `YKS_9x16_1080_H264` | 1080×1920 | H.264 MP4 | 16 Mbps | Reels, TikTok, Story, Shorts |
| `YKS_4x5_1080_H264` | 1080×1350 | H.264 MP4 | 12 Mbps | Feed (juga untuk 1:1 opsional) |
| `YKS_16x9_1080_H264` | 1920×1080 | H.264 MP4 | 20 Mbps | YouTube, WA, presentasi |
| `YKS_16x9_UHD_H265` | 3840×2160 | H.265 MP4 | 40 Mbps | YouTube 4K, layar besar |
| `YKS_Master_ProRes422HQ` | resolusi timeline | ProRes 422 HQ MOV | — | Master arsip, final saja. Bila ruang terbatas, pakai H.265 kualitas tinggi |
| `YKS_Review_1080_H264` | sisi pendek 1080 | H.264 MP4 | 8 Mbps | Draft review + "DRAFT" + timecode burn-in (Workspace > Data Burn-In). Pakai 1080p agar ejaan bisa dicek |

**Bin & track**
- Bin: `01_Footage/CAM-A…`, `02_Audio`, `03_Musik`, `03_Grafis`, `99_Timeline`.
- Track video: V1 utama, V2 B-roll, V3 grafis. Subtitle di track subtitle.
- Track audio: A1 dialog/VO, A2 ambience, A3 musik.
- Warna marker: Biru = momen kunci, Hijau = take bagus, Merah = masalah teknis, Kuning = revisi.

**Color**
- Koreksi dasar dengan scopes (waveform/parade), satu node Balance + satu node Look per kelompok klip.
- Untuk menyamakan antar-kamera: **Shot Match** ke klip referensi, lalu simpan still.
- Jalur darurat bila ada klip HDR/Log:
  - (1) klip HLG: input Rec.2100 HLG, CST/tone mapping ke Rec.709;
  - (2) Apple Log: input Apple Log atau LUT Apple Log ke Rec.709 [V];
  - (3) jangan campur tanpa konversi.
- Gamma shift di Mac: hasil Rec.709 Gamma 2.4 bisa tampak pucat di QuickTime/Safari/preview Drive. Cek di HP. Bila perlu, pakai tag output "Rec.709-A" atau aktifkan "Use Mac display color profiles for viewers" [V].
- Video NR (Temporal/Spatial) hanya ada di **Studio**. Di versi gratis, atasi noise dengan menambah cahaya dan menurunkan ISO.

**Audio**
- Loudness meter Fairlight, ducking musik di bawah VO.
- NR audio Fairlight umumnya tersedia di versi gratis [V]. Voice Isolation hanya di Studio.
- Normalize Audio di Deliver ada di versi baru [V].

**Subtitle**
- 9:16: maksimal 2 baris × 32 karakter. 16:9: maksimal 2 baris × 42 karakter. 1–6 detik per baris.
- Burn-in untuk sosial, `.srt` terpisah untuk YouTube.
- Create Subtitles from Audio hanya di Studio.

**Safe zone 9:16 (perkiraan, cek template platform terbaru)**: atas 250 px, bawah 420 px (TikTok butuh lebih), kanan 140 px, kiri 60 px.

**Simpan project**: File > Export Project (`.drp`) ke `04_Project/DRP/` **di setiap gate**.

### 4.7 Gate Bernama (dipakai IKL dan AFM)

| Gate | Pemberi | Syarat lulus | Keluaran |
|---|---|---|---|
| G-Brief | Approver | Tujuan, pesan kunci, CTA, rasio, durasi, deadline, nama approver | Brief disetujui |
| G-Naskah | Approver | Naskah, hook, CTA, teks layar **dikunci**. IKL saja; untuk iklan kecil boleh digabung dengan shot list | Naskah final |
| G-Izin & Jadwal | Approver | Release, persetujuan wali, daftar larangan rekam, call sheet terkonfirmasi | Izin di `00_Admin` |
| G-Footage Aman | Editor (+ laporan Claude) | 2 salinan, jumlah klip cocok, `rclone check` lulus | Log Ingest; iPhone boleh dikosongkan |
| G-Review 1 | Approver | Struktur dan urutan disetujui, feedback satu pesan | Daftar revisi |
| G-Final | Approver (+ sponsor bila wajib) | QC master lulus dan approval tertulis "Approved [nama timeline/versi]" | File FINAL |
| G-Arsip | Editor (+ Claude) | Drive dan arsip fisik lolos `rclone check` | SSD/Mac boleh dikosongkan |

### 4.8 Izin, Data Pribadi, dan Lisensi
Semua butir di bawah adalah syarat wajib **G-Izin & Jadwal**:
- Release form talent/narasumber.
- Persetujuan wali untuk anak dan penerima manfaat.
- Pengumuman atau banner "acara didokumentasikan".
- Daftar orang/area yang tidak boleh direkam.

Dasarnya UU PDP No. 27/2022: wajah yang dapat dikenali termasuk data pribadi. Form disimpan di `00_Admin`, ikut diarsip, dan masa berlakunya dicatat. Saat QC, wajah yang tidak berizin diblur.

**Musik**
- Hanya musik berlisensi. Pastikan paket lisensinya mencakup iklan berbayar, dan daftarkan channel/akun agar tidak terkena klaim Content ID.
- Musik library IG/TikTok hanya bisa ditambahkan di aplikasi, dan akun bisnis/iklan berbayar dibatasi ke Meta Sound Collection / TikTok Commercial Music Library.
- Bukti lisensi disimpan di `03_Aset/Musik_Berlisensi/`.

**Aset lain**: font, logo mitra/sponsor, dan footage/foto pihak ketiga harus berlisensi. Mitra menyetujui logo dan urutan tampilnya **sebelum fine cut**.

### 4.9 Revisi & Approval
- Maksimal **2 putaran**: 1 di rough cut (G-Review 1) dan 1 di fine/final (G-Final).
- Feedback dikonsolidasikan dalam **satu pesan per putaran dari satu approver**, ditulis di tab Feedback dengan timecode.
- Revisi ke-3 atau perubahan di luar brief dicatat sebagai **Change Request**. PIC menyetujui tenggat baru, dan versi tetap naik.
- Bila tidak ada feedback dalam 24 jam (teaser: 2 jam), Editor mengingatkan sekali, lalu eskalasi ke atasan PIC. **Diam tidak dianggap approval untuk publikasi.**

### 4.10 Keamanan Data
- Shared Drive dengan anggota terbatas.
- `01`–`04` dan `00_Admin` tidak pernah dibagikan keluar.
- "Anyone with link" hanya untuk file final yang aman publik, per file, dan disetujui PIC. Footage berisi anak tidak pernah lewat link publik.
- Kru yang memakai iPhone pribadi wajib menghapus footage dan mengosongkan Recently Deleted setelah G-Footage Aman.
- Mematikan download untuk viewer **bukan** pengaman, karena tidak mencegah rekam layar.

### 4.11 QC Master (dipakai di G-Final)
**Dicek otomatis oleh Claude (ffprobe/ebur128)**
- [ ] Resolusi, rasio, fps, dan durasi sesuai preset dan brief (±0,5 detik).
- [ ] Codec H.264/H.265/ProRes sesuai preset; audio AAC 48 kHz stereo.
- [ ] Loudness −14 LUFS (±1), True peak ≤ −1 dBTP.
- [ ] Tidak ada frame hitam di awal/akhir dan tidak ada bagian hening yang tidak disengaja.
- [ ] Nama file sesuai konvensi, `_FINAL`, versi 2 digit.

**Dicek manusia (Editor + Approver)**
- Konten & Izin
  - [ ] Pesan sesuai brief.
  - [ ] Tidak ada wajah tanpa izin; aturan anak dan penerima manfaat dipatuhi.
  - [ ] Tidak ada data pribadi di layar.
- Teks
  - [ ] Ejaan (PUEBI), nama, jabatan, tanggal, dan link benar.
  - [ ] Subtitle sinkron dan tidak menutupi wajah.
- Brand
  - [ ] Logo Yakesma terbaru, proporsi benar.
  - [ ] Logo mitra sesuai persetujuan.
  - [ ] Font dan warna sesuai brand.
- Audio
  - [ ] VO/kutipan jelas di atas musik, tanpa clipping atau pop.
  - [ ] Musik berakhir rapi; lisensi tersimpan.
- Teknis visual
  - [ ] Tidak ada flash frame atau stutter di speed ramp.
  - [ ] Warna tidak pucat akibat gamma shift atau HDR.
  - [ ] Tidak ada sisa DRAFT atau timecode.
- Pemutaran
  - [ ] Diputar dari file yang **diunduh**, di iPhone **dan** Android, dengan dan tanpa suara.
- Serah terima
  - [ ] File di `06_Final` bisa diputar.
  - [ ] Link per file, caption, dan SRT lengkap.
  - [ ] Approval tertulis tercatat di Sheet.

---

## 5. Flow A — Video Iklan Pendek (IKL)

| Tahap | Pemilik | Aktivitas | Peran Claude | Keluaran | Gate/Waktu |
|---|---|---|---|---|---|
| 1. Brief | Approver + Claude | Tujuan, audiens, satu pesan kunci, CTA, platform/rasio, durasi, deadline tayang, aset wajib, larangan | Merapikan permintaan mentah ke template brief, menyusun pertanyaan klarifikasi, membuat folder dan baris Sheet | Brief (Docs), kode, folder | **G-Brief** · H1 |
| 2. Konsep & naskah | Editor/kreatif + Claude | 2–3 konsep; naskah per detik (Hook 0–3 detik, Isi, CTA); harus bisa dipahami tanpa suara | Opsi konsep, 5–10 hook, naskah 15/30/60 detik dalam tabel, draf caption | Naskah dan teks layar final | **G-Naskah** (teks dikunci) · H1 |
| 3. Shot list, izin, jadwal | Kru + Editor + Claude | Shot list (hook/CTA ditandai wajib), release form, izin lokasi, cek alat | Shot list (Sheets), call sheet, release form, event Calendar (draf undangan) | Shot list, call sheet, form | **G-Izin & Jadwal** · H2 |
| 4. Syuting | Kru/iPhone | Setelan §4.4. Orientasi: **vertikal 9:16** bila output utama sosial; horizontal 4K bila 16:9 juga dibutuhkan (subjek di tengah agar bisa di-crop). **Hook dan CTA direkam dalam dua orientasi.** Minimal 2 take untuk shot wajib, ambil clean plate untuk teks | Opsional: update status shot list | Footage, release yang sudah ditandatangani | PIC lapangan mengecek shot wajib sebelum wrap · H3 |
| 5. Ingest & backup | Editor + Claude | Urutan baku §4.5 | Rename dry-run, laporan ffprobe, `rclone check`, cek ruang | Footage aman, laporan CSV | **G-Footage Aman** · H3 |
| 6. Persiapan edit | Claude + Editor | Project `YYYYMMDD_KODE_IKL`, timeline `IKL_9x16_v01` | Skrip setup Resolve (bin, impor, marker Hook/Isi/CTA), transkrip VO/testimoni, daftar select | Project siap edit | Internal · H3–H4 |
| 7. Rough cut | Editor | Susun sesuai naskah, hook dikunci di 3 detik pertama, render `YKS_Review_1080_H264` ke `05_Review` | Upload draft, link Commenter, draf email review dengan tenggat 24 jam | `..._v01_DRAFT.mp4` | **G-Review 1** · H4 |
| 8. Fine cut | Editor | Teks/end card di safe zone, color, audio, subtitle burn-in; reframe 4:5/16:9 dan cut-down 15 detik | Mengonsolidasikan feedback ke tab Feedback, rapikan SRT, cek ejaan teks layar | Timeline per rasio | H5 |
| 9. QC & final | Editor + Approver + Claude | QC master + khusus IKL; approval tertulis | QC otomatis, laporan lulus/gagal | Approval "Approved IKL_9x16_v03" | **G-Final** · H5–H6 |
| 10. Render & serah terima | Editor + Claude | Render preset final + master ke `06_Final` | Upload rclone, verifikasi, link per file, caption/hashtag/alt text, thumbnail, draf handoff | Paket handoff (§7) | Penerima mengonfirmasi bisa diputar · H6 |
| 11. Arsip | Editor + Claude | `.drp` + Export Project Archive (.dra) [V]; selects + master ke Drive | README_ARSIP, `rclone check`, daftar file aman dihapus | Arsip 2 lokasi | **G-Arsip** · H6+ |

```mermaid
flowchart TD
  A1["Brief"] --> GB{"G-Brief"}
  GB --> A2["Konsep dan naskah, teks layar dikunci"] --> GN{"G-Naskah"}
  GN --> A3["Shot list, call sheet, release form"] --> GI{"G-Izin dan Jadwal"}
  GI --> A4["Syuting iPhone, hook dan CTA dua orientasi"]
  A4 --> A5["Offload, rename, backup, verifikasi"] --> GA{"G-Footage Aman"}
  GA --> A6["Rough cut 9x16 dan draft review"] --> GR{"G-Review 1"}
  GR -->|Revisi| A6
  GR -->|Ya| A7["Fine cut dan reframe 4x5, 16x9, cut-down 15 detik"] --> GF{"G-Final"}
  GF -->|Revisi| A7
  GF -->|Ya| A8["Render final, upload Drive, handoff sosmed"] --> GZ{"G-Arsip"}
```

**Ringkasan hari (iklan 30 detik)**

| Hari | Tahap | Gate |
|---|---|---|
| H1 | Brief, konsep, naskah | G-Brief, G-Naskah |
| H2 | Shot list, izin, persiapan | G-Izin & Jadwal |
| H3 | Syuting, ingest | G-Footage Aman |
| H4 | Rough cut, review 1 | G-Review 1 |
| H5 | Fine cut, QC | — |
| H6 | Final, render, serah terima, arsip | G-Final, G-Arsip |

Versi kilat (satu lokasi, materi sederhana) bisa selesai dalam 2–3 hari bila gate dijawab di hari yang sama.

**Checklist QC khusus IKL** (tambahan untuk QC master §4.11)
- [ ] Hook kuat di 0–3 detik, tanpa intro logo yang lambat.
- [ ] CTA jelas, terbaca ≥ 2–3 detik, info benar (tanggal/link/kontak).
- [ ] Teks berada di safe zone 9:16. Posisi teks di versi 4:5/16:9 sudah disesuaikan.
- [ ] Musik berlisensi untuk iklan berbayar bila akan di-boost.

---

## 6. Flow B — After Movie Acara (AFM + TSR)

| Tahap | Pemilik | Aktivitas | Peran Claude | Keluaran | Gate/Waktu |
|---|---|---|---|---|---|
| 1. Pra-acara | Approver + Kru + Editor + Claude | Brief (tujuan, nada, durasi), must-have shot per segmen rundown, izin dokumentasi, pembagian **CAM A** (wide/panggung di tripod, sambutan utuh), **CAM B** (roaming: detail, reaksi, B-roll), **CAM C** (testimoni, backstage, sponsor) | Brief, shot list per segmen, call sheet, form izin, pertanyaan testimoni, folder | Brief, shot list, izin | **G-Brief** + **G-Izin & Jadwal** · H-7 s.d. H-2 |
| 2. Cek alat | Kru | Setelan iPhone **diseragamkan** (§4.4), jam otomatis, ruang ≥ 50 GB, power bank, mic, SSD offload | Checklist alat, hitung kebutuhan ruang | Checklist bertanda | H-1 |
| 3. Hari H | Kru/iPhone | Rekam sesuai shot list (tabel di bawah). Slate lisan atau teks di awal klip penting | Opsional: menandai must-have yang belum terekam | Footage | Sepanjang acara |
| 4. Offload berkala | Editor/kru yang ditunjuk + Claude | Setiap jeda besar atau saat penyimpanan > 70%, ikuti urutan baku §4.5 | Rename, cek jumlah klip/durasi, `rclone check`, status "AMAN DIKOSONGKAN/BELUM", isi tab Ingest/Offload | Log offload | **G-Footage Aman** per offload · Hari H |
| 5. Ingest & persiapan | Claude + Editor | Laporan teknis, pemetaan klip ke segmen rundown, seleksi | ffprobe, label segmen dari jam rekam, transkrip sambutan/testimoni (5–10 kutipan bertimecode), skrip Resolve (bin per CAM/segmen, marker) | Project `YYYYMMDD_KODE_AFM` siap edit | Internal · Malam H |
| 6. Teaser | Editor + Approver | Timeline `TSR_9x16_v01`, 15–30 detik: hook, 3–4 shot terbaik, teks "After movie segera tayang" | Teks layar, caption, draf pesan review (tenggat 2 jam) | `..._TSR_..._FINAL` | **G-Final teaser** (review maksimal 2 jam) · H+1 |
| 7. Edit utama | Editor + Claude | Paper edit, musik berlisensi, beat marker, rough cut `AFM_16x9_v01`, kemudian color matching antar-iPhone (Shot Match + scopes) dan Fairlight | Paper edit, lower third (nama/jabatan dicek), daftar sponsor dan logo | Draft review | H+1 s.d. H+2 |
| 8. Review | Approver + Claude | Draft `YKS_Review_1080_H264` ke `05_Review` (Commenter) | Konsolidasi feedback ke tab Feedback (wajib/opsional/di luar brief) | Daftar revisi | **G-Review 1** · H+2 sore |
| 9. Final | Editor + Approver (+ sponsor) | Revisi, QC master + khusus AFM, approval tertulis | QC otomatis | Approval "Approved AFM_16x9_v03" | **G-Final** · H+3 |
| 10. Serah terima | Editor + Claude | Render 16:9 UHD + 1080, 9:16, master; upload | Upload, link per file, caption + tag sponsor, thumbnail, isi tab Distribusi, draf email ke panitia/sponsor | Paket handoff | H+3 |
| 11. Arsip RAW | Editor + Claude | **RAW AFM wajib diunggah** secara bertahap dari jaringan kantor, bukan Wi-Fi venue (batas ±750 GB/hari/akun) | `rclone copy` + `rclone check`, indeks arsip (Sheets), README_ARSIP, daftar file aman dihapus | Arsip 2 lokasi | **G-Arsip** · H+1 s.d. H+7 |

```mermaid
flowchart TD
  B1["H-7 s.d. H-2: brief, shot list per segmen, izin"] --> GB{"G-Brief lalu G-Izin dan Jadwal"}
  GB --> B2["H-1: cek alat, setelan iPhone diseragamkan"]
  B2 --> B3["Hari H: rekam CAM A, CAM B, CAM C"]
  B3 --> B4["Offload berkala tiap jeda"] --> GA{"G-Footage Aman per offload"}
  GA -->|Acara berlanjut| B3
  GA -->|Acara selesai| B5["Malam H: rename, laporan, transkrip, bin dan marker"]
  B5 --> T1["H+1: edit teaser 9x16"] --> GT{"G-Final teaser, review maksimal 2 jam"}
  GT -->|Revisi| T1
  GT -->|Ya| T2["Teaser ke Drive dan handoff"]
  B5 --> B6["H+1 s.d. H+2: edit utama, color matching, audio"] --> GR{"G-Review 1 - H+2"}
  GR -->|Revisi| B6
  GR -->|Ya| B7["H+3: revisi akhir dan QC"] --> GF{"G-Final - H+3"}
  GF -->|Revisi| B7
  GF -->|Ya| B8["Render, upload, link, Log Distribusi"]
  B8 --> B9["H+1 s.d. H+7: upload RAW bertahap"] --> GZ{"G-Arsip - H+7"}
```

**Shot list hari H per segmen** (template, sesuaikan dengan rundown)

| Segmen | Kamera | Establishing | Detail | Reaksi | Wajib lainnya |
|---|---|---|---|---|---|
| Persiapan/kedatangan | B | Eksterior venue, signage, high angle | Dekor, name tag, banner sponsor | Panitia bersiap, registrasi | Timelapse ruangan terisi |
| Pembukaan | A + B | Wide panggung + audiens | MC, layar LED | Tepuk tangan | Room tone dan ambient 30 detik |
| Sambutan | A (utuh) + B | Wide | Close-up pembicara | Audiens menyimak | Audio sambutan direkam utuh |
| Momen inti | A + B (2 sudut) | Wide + medium | Tangan, plakat, simbolis | Ekspresi haru/senang | Wide, medium, close untuk setiap momen |
| Sponsor | C | Booth, logo di panggung | Logo tajam, tidak blur | Pengunjung di booth | Nama sponsor disebut di slate |
| Testimoni | C | Medium shot, latar rapi | — | — | 3–6 orang, 20–40 detik per orang, mic, form release |
| Penutupan | A + B | Foto bersama (wide) | Salam/pelukan | Tawa, lambaian | Shot penutup: venue kosong/lampu padam |

**Timeline H-7 s.d. H+3 (+ arsip H+7)**

| Waktu | Kegiatan | Gate | Pemberi |
|---|---|---|---|
| H-7 s.d. H-3 | Brief, must-have shot, pembagian CAM, form izin | G-Brief | Approver |
| H-2 | Izin, call sheet, daftar larangan rekam final | G-Izin & Jadwal | Approver |
| H-1 | Cek alat, seragamkan setelan, kosongkan iPhone | — | Kru |
| H | Rekam + offload berkala | G-Footage Aman | Editor (+ Claude) |
| Malam H | Ingest, laporan, transkrip, bin/marker | Internal | Editor |
| H+1 | Teaser: edit, review 2 jam, serah terima; mulai upload RAW | G-Final teaser | Approver |
| H+1 s.d. H+2 | Edit utama, color, audio, draft | G-Review 1 (H+2) | Approver |
| H+3 | Revisi, QC, final, serah terima | G-Final | Approver (+ sponsor) |
| H+4 s.d. H+7 | Upload RAW selesai, verifikasi, indeks arsip | G-Arsip | Editor (+ Claude) |

**Checklist QC khusus AFM** (tambahan untuk QC master §4.11)
- [ ] Semua must-have shot ada (sambutan, momen inti, foto bersama, sponsor).
- [ ] Logo sponsor lengkap sesuai kontrak (urutan, ukuran, durasi), warna benar, tidak terdistorsi.
- [ ] Audio sinkron sepanjang video (cek awal, tengah, akhir), terutama untuk klip VFR atau audio terpisah.
- [ ] Warna antar-kamera konsisten.
- [ ] Bila diputar di acara: diuji di layar venue.

---

## 7. Serah Terima ke Google Drive & Log Produksi

| Langkah | Pemilik | Cara | Keluaran |
|---|---|---|---|
| 1. Folder Drive | Claude (konektor) | Buat struktur §4.2 di Shared Drive | Folder event |
| 2. Upload | Editor/Claude | **Drive for desktop (Stream)**: salin ke folder sinkron, tunggu status upload selesai (tidak perlu "Available offline"). **Atau rclone** (lihat Lampiran). Konektor tidak dipakai untuk video besar | File di Drive |
| 3. Verifikasi | Claude | `rclone check` lokal vs Drive, log ke `07_Arsip` | Status terverifikasi |
| 4. Berbagi | Claude (dengan konfirmasi Editor/PIC) | `05_Review`: email spesifik, peran **Commenter**. `06_Final`: email spesifik, peran **Viewer**. "Anyone with link" hanya per file final, dengan persetujuan PIC. Folder lain internal | Link per file |
| 5. Log | Claude (konektor Sheets) | Isi tab Produksi/Distribusi | Baris log |
| 6. Handoff | Claude (draf), manusia (kirim) | Paket: **link file** (bukan hanya folder), caption, hashtag, alt text, SRT, cover/thumbnail, jadwal tayang, pemilik posting | Penerima mengonfirmasi file bisa diputar |

Preview Drive memutar resolusi yang diturunkan dan butuh waktu proses. QC kualitas selalu dilakukan dari file yang diunduh.

**Yang tidak diupload**: cache, render cache, Optimized Media, Proxy.

**Retensi RAW**
- **AFM**: RAW wajib diunggah.
- **IKL**: wajib selects + master; RAW penuh diunggah bila kuota cukup.
- PIC menetapkan masa simpan (mis. 12 bulan, setelah itu hanya selects disimpan).

**Google Sheet "Log Produksi Video Yakesma"**: satu file, empat tab. Laporan ffprobe lengkap tetap berupa CSV di `04_Project/Laporan`; Sheet hanya memuat ringkasannya.

| Tab | Kolom |
|---|---|
| Produksi | ID \| Tgl Event \| Kode \| Jenis (IKL/TSR/AFM) \| Judul/Deskripsi \| Rasio \| Versi \| Durasi \| Status (Brief/Pra-produksi/Shooting/Editing/Review/Revisi/Approved/Published/Arsip) \| Editor \| Approver \| Link File \| G-Footage Aman (Y/N) \| Izin/Release Lengkap (Y/N) \| Lisensi Musik \| Change Request \| Bukti Approval (teks + tgl) \| Tgl Upload \| Tgl Approved \| G-Arsip (Y/N) \| Masa Simpan RAW \| Platform & Tgl Tayang (diisi setelah tayang) |
| Feedback | Versi \| Timecode \| Masalah \| Saran \| Wajib/Opsional \| Pemberi \| Status |
| Distribusi | Tgl \| File \| Versi \| Link File \| Penerima \| Peran Akses \| Pemilik Posting \| Jadwal Tayang \| Konfirmasi Bisa Diputar \| Platform & Tgl Tayang |
| Ingest/Offload | Tgl/Jam \| Kamera \| Operator \| Jumlah Klip iPhone \| Jumlah Klip Salinan 1 \| Total Durasi \| Total Ukuran \| Lokasi Salinan 2 \| rclone check (Lulus/Gagal) \| iPhone Boleh Dikosongkan (Y/N) \| Dikosongkan Oleh \| Catatan |

---

## 8. Bank Prompt Claude per Tahap (siap salin)

1. **Brief**: "Rapikan permintaan berikut menjadi brief video [IKL/AFM] untuk event [nama], tanggal [YYYYMMDD], kode [KODE]: tujuan, audiens, satu pesan kunci, CTA, platform & rasio, durasi, deadline tayang, aset wajib, larangan, approver tunggal. Tandai info yang kurang dan buat daftar pertanyaan klarifikasi. Simpan sebagai Google Doc di 00_Admin. [tempel permintaan]"
2. **Naskah (IKL)**: "Dari brief ini, buat 3 konsep dan 8 variasi hook, lalu naskah 15/30/60 detik dalam tabel Detik | Visual | Teks layar | VO. Hook 0–3 detik, CTA 5 detik terakhir, harus dipahami tanpa suara, gaya bahasa Yakesma."
3. **Shot list & call sheet**: "Buat shot list Google Sheets (No | Segmen/Adegan | Jenis shot | Lensa | Gerakan | FPS | Orientasi | Kamera | Audio | Prioritas | Status) dari [naskah/rundown]. Tandai shot wajib. Lalu buat call sheet (jam, lokasi, kontak, pembagian CAM) dan draf undangan Calendar. Jangan kirim undangan sebelum saya setujui."
4. **Izin**: "Siapkan release form talent/narasumber, form persetujuan wali, teks pengumuman 'acara didokumentasikan', dan template daftar orang/area yang tidak boleh direkam, dengan rujukan UU PDP No. 27/2022. Simpan di 00_Admin."
5. **Folder & ruang**: "Buat struktur folder standar Yakesma untuk 20261220_FRN26 di /Volumes/YKS_SSD/Yakesma_Video/2026/ dan di Shared Drive Yakesma_Video/2026/. Laporkan ruang kosong di YKS_SSD dan YKS_BACKUP, dan perkiraan kebutuhan untuk [jumlah] menit 4K25 HEVC × 2,5."
6. **Offload & rename**: "Untuk 01_Footage_RAW/CAM-A_iPhone15Pro: buat rencana rename ke pola 20261220_FRN26_CAM-A_#### berdasarkan tag com.apple.quicktime.creationdate. DRY-RUN saja: tampilkan rename_map.csv dan simpan di 07_Arsip. Jangan ubah apa pun sebelum saya setujui."
7. **Verifikasi backup**: "Bandingkan CAM-A di YKS_SSD dengan YKS_BACKUP pakai rclone check, laporkan jumlah klip, total durasi, dan total ukuran. Bandingkan juga dengan angka di iPhone: [jumlah klip]. Beri status AMAN DIKOSONGKAN / BELUM dan isi tab Ingest/Offload."
8. **Laporan teknis**: "Jalankan ffprobe ke semua video di 01_Footage_RAW. Buat CSV di 04_Project/Laporan berisi durasi, resolusi, rotasi, codec, fps, HDR/SDR, audio, ukuran. Tandai fps campuran, HDR/Log, durasi 0 atau < 2 detik, dan VFR dengan selisih > 0,5%. Ringkas temuan untuk saya."
9. **Transkrip**: "Ekstrak audio WAV dari klip testimoni/sambutan berikut, transkripsi dengan whisper.cpp large-v3 bahasa Indonesia. Pakai glosarium ini sebagai prompt awal: [nama mitra, pejabat, istilah]. Hasilkan .txt dan .srt (9:16 maks 2×32 karakter / 16:9 maks 2×42), tandai bagian yang tidak yakin, dan usulkan 5–10 kutipan terkuat bertimecode."
10. **Skrip Resolve**: "Tulis skrip Python DaVinci Resolve: buat project 20261220_FRN26_AFM dari preset YKS_25p_SDR, bin per CAM dan per segmen, impor 01_Footage_RAW dan 02_Audio, buat timeline kosong AFM_16x9_v01 (1920×1080, 25p), tambah marker biru di timecode berikut: [..]. Saya pakai Resolve [gratis/Studio]; jelaskan cara menjalankannya dan apa yang harus dibuat manual."
11. **Paper edit (AFM)**: "Dari laporan klip berlabel segmen dan daftar kutipan, susun paper edit after movie 2 menit (Pembuka, Membangun, Puncak, Penutup) dan teaser 20 detik: urutan, klip kandidat, kutipan, durasi."
12. **Feedback**: "Gabungkan feedback dari [WA/email/komentar Drive] untuk versi [vNN] ke tab Feedback (Versi | Timecode | Masalah | Saran | Wajib/Opsional | Pemberi | Status). Hapus duplikat, tandai yang bertentangan atau di luar brief sebagai kandidat Change Request."
13. **Cek teks**: "Periksa semua teks layar, lower third, dan SRT berikut terhadap PUEBI dan daftar nama/jabatan resmi di brief. Beri daftar koreksi."
14. **QC otomatis**: "QC semua file di 06_Final: ffprobe (resolusi, rasio, fps, durasi, codec, audio 48 kHz) dan ffmpeg ebur128 (Integrated LUFS, True peak), deteksi frame hitam di awal/akhir, cek nama file sesuai konvensi. Buat laporan lulus/gagal per file di 04_Project/Laporan."
15. **Serah terima**: "Upload 06_Final event FRN26 dengan rclone, verifikasi dengan rclone check, ambil link per file, bagikan ke [email] sebagai Viewer (minta konfirmasi saya dulu), isi tab Produksi & Distribusi, dan siapkan draf handoff berisi link, caption, hashtag, alt text, SRT, thumbnail, jadwal tayang, pemilik posting. Jangan kirim sebelum saya setujui."
16. **Arsip & hapus**: "Verifikasi folder event di YKS_SSD vs Shared Drive dan arsip fisik dengan rclone check. Buat README_ARSIP (ringkasan, kredit, lisensi musik & masa berlaku, masa berlaku izin, lokasi arsip, masa simpan RAW). Lalu buat DAFTAR file yang aman dihapus dari SSD/Mac. Jangan hapus apa pun."

---

## 9. Catatan Teknis & Hal yang Perlu Diverifikasi

**Catatan scripting DaVinci Resolve**
- Scripting **eksternal** penuh (dari Terminal/Claude Code) butuh **DaVinci Resolve Studio**. Di versi gratis, skrip dijalankan dari dalam Resolve (Workspace > Console, atau menu Workspace > Scripts).
- Butuh Python 3 terpasang. Folder skrip di Mac: `~/Library/Application Support/Blackmagic Design/DaVinci Resolve/Fusion/Scripts/Utility` [V].
- Yang realistis lewat API: membuat project/setting, impor ke bin, membuat timeline kosong atau dari klip, marker, memuat preset render, mengisi Render Queue.
- API tidak bisa memotong, grading, atau reframe, dan tidak andal untuk mengimpor `.srt` ke track subtitle [V]. Render Queue "semua rasio" hanya mengantrekan timeline yang sudah di-reframe manual.

**Fitur khusus Studio**: video NR (Temporal/Spatial), Voice Isolation, Smart Reframe, Create Subtitles from Audio. Resolve gratis membatasi output maksimal UHD 60p.

**Istilah menu yang benar**
- Data burn-in: Workspace > Data Burn-In.
- Media Management berisi Copy/Move/Transcode. "Consolidate" adalah istilah Premiere.
- Arsip project + media: Project Manager > klik kanan > Export Project Archive (.dra) [V].

**Google Drive**
- Shared Drive selalu dalam mode streaming. Mirror hanya berlaku untuk My Drive dan menggandakan pemakaian disk.
- Batas upload ±750 GB/hari/akun. Kuota organisasi terbatas.
- Reviewer butuh peran Commenter untuk berkomentar.

**Loudness**: −14 LUFS / −1 dBTP adalah target internal. Instagram/TikTok tidak menerbitkan angka resmi.

**Daftar [V] yang dicek di perangkat tim**
- Show PAL Formats & 25 fps
- Lock White Balance
- 50 fps di kamera bawaan
- 4K120 di Record Video (16 Pro)
- resolusi Action mode
- izin disk Terminal
- path folder skrip Resolve
- impor SRT via API
- Normalize Audio di Deliver
- NR Fairlight di versi gratis
- input Apple Log
- tag Rec.709-A / Mac display color profiles
- Export Project Archive
- grid 3:4 Instagram
- safe zone terbaru setiap platform

### Lampiran 1 — Tiga Perintah Inti
```bash
# 1) Laporan teknis per klip (JSON ke 04_Project/Laporan; Claude merangkum ke CSV)
find 01_Footage_RAW -iname '*.mov' -print0 | while IFS= read -r -d '' f; do
  ffprobe -v error -select_streams v:0 \
    -show_entries stream=codec_name,width,height,r_frame_rate,avg_frame_rate,color_transfer:stream_side_data=rotation:format=duration,size:format_tags=com.apple.quicktime.creationdate \
    -of json "$f" > "04_Project/Laporan/$(basename "$f").json"
done

# 2) Salin dan verifikasi (lokal->lokal atau lokal->Drive; log ke 07_Arsip)
rclone copy "/Volumes/YKS_SSD/Yakesma_Video/2026/20261220_FRN26/06_Final" \
  "gdrive:Yakesma_Video/2026/20261220_FRN26/06_Final" -P
rclone check "/Volumes/YKS_SSD/Yakesma_Video/2026/20261220_FRN26/06_Final" \
  "gdrive:Yakesma_Video/2026/20261220_FRN26/06_Final" \
  --log-file "/Volumes/YKS_SSD/Yakesma_Video/2026/20261220_FRN26/07_Arsip/rclone_check_06_Final.log"

# 3) Loudness (baca nilai I dan True peak di bagian Summary)
ffmpeg -nostats -i FILE.mp4 -af ebur128=peak=true -f null -
```

### Lampiran 2 — Template Kreatif
- **Naskah IKL 30 detik**: 0–3 detik HOOK (visual terkuat + teks besar/pertanyaan), 3–25 detik ISI (maksimal 3 poin: manfaat, bukti, info event), 25–30 detik CTA (satu ajakan, logo, handle/link). Teks layar maksimal ±6 kata per kartu dan tampil ≥ 1,5–2 detik. VO ±2–2,5 kata/detik. Idealnya 12–20 shot.
- **Struktur AFM 2 menit**:
  - Pembuka 0:00–0:15: establishing + satu kutipan kuat, judul.
  - Membangun 0:15–0:50: kedatangan, pembukaan, potongan sambutan, cut setiap 2–4 beat.
  - Puncak 0:50–1:30: momen inti, reaksi, sponsor, testimoni, cut 1–2 beat.
  - Penutup 1:30–2:00: foto bersama, kutipan penutup, logo wall sponsor, CTA/event berikutnya, logo Yakesma.
- **Teaser 15–30 detik**: hook 0–3 detik, 3–4 shot terbaik di beat, satu teks kunci, logo + "After movie segera tayang".
- **Pertanyaan testimoni**: "Satu kata untuk acara hari ini?", "Apa yang paling berkesan?", "Apa harapan Anda setelah acara ini?". Minta narasumber mengulang pertanyaan dalam jawabannya.
- **Beat marker**: tekan **M** saat musik diputar di Resolve, atau Claude mendeteksi beat secara lokal lalu menambahkannya sebagai marker lewat skrip (lihat catatan scripting).
