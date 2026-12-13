# OpenTA Design System

Status: **fondasi dan komponen final; semua layar (Beranda, Literatur review, Katalog, Dosen, Koleksi, MCP, Akun, Onboarding) masih draf menunggu review** (6 Desember 2026). Ini spesifikasi target; kode saat ini belum mengikutinya (lihat [Gap dengan kode](#gap-dengan-kode)).

Sumber kebenaran visual ada di pen.dev:

| Board | Isi |
| --- | --- |
| `OpenTA DS / 01 Brand kit` | Logo, ikon aplikasi, warna brand, maskot, cara bicara |
| `OpenTA DS / 02 Foundations` | Token warna light/dark, tipografi, jarak, radius, elevasi |
| `OpenTA DS / 03 Components` | Komponen awal dari layar Literatur review lama; digantikan board 05 |
| `OpenTA DS / 05a–05e Komponen (Light / Dark)` | **Direktori komponen dasar untuk implementasi** (komponen gabungan tetap di §3). 05a tombol dan kolom, 05b pilihan dan menu, 05c chip/badge/toggle, 05d overlay, 05e umpan balik dan navigasi. Tiap kartu: contoh hidup + state + aturan |
| `OpenTA DS / 04 Panduan` | Prinsip, lakukan/hindari, jangan pernah dirilis |
| `Literatur review — Daftar proyek (Light / Dark)` | Daftar proyek review + saran dari Beranda (draf) |
| `Literatur review — Daftar proyek kosong (Light / Dark)` | Empty state + tiga langkah (draf) |
| `Literatur review — Proyek baru (Light / Dark)` | Pertanyaan, kriteria (jenis + wajib), sumber, perkiraan (draf) |
| `Literatur review — Ringkasan (Light / Dark)` | Langkah berikutnya, alur seleksi, alasan keluar, paper per tahun (draf) |
| `Literatur review — Saring (Light / Dark)` | Satu paper per layar: kriteria, abstrak bersorot, keputusan (draf) |
| `Literatur review — Matriks ekstraksi (Light / Dark)` | Tabel ekstraksi dengan status sel dan popover bukti (draf) |
| `Literatur review — Sintesis (Light / Dark)` | Tema, peta celah, temuan berbeda, kerangka BAB 2 (draf) |
| `Legacy — …` | Layar lama pola Hire, digantikan; menunggu keputusan hapus |
| `Beranda — Kosong (Light / Dark)` | Composer, tugas awal, contoh pertanyaan (draf) |
| `Beranda — Berisi: laporan jawaban (Light / Dark, halaman penuh)` | Jawaban bersitasi dengan angka kunci, chart, tabel, dosen, dataset, celah riset (draf) |
| `Beranda — Berisi: referensi terbuka (Light / Dark)` | Jawaban + panel referensi setelah chip sitasi diklik (draf) |
| `State — Beranda: interaksi composer (Light / Dark)` | Konteks, mode, sumber, format, @mention, filter, langkah riset, kirim, gagal (draf) |
| `Jelajah katalog — Hasil pencarian (Light / Dark)` | Facet, insight (tren, metode, rangkum), daftar ringkas + pratinjau dengan "Kenapa muncul" dan posisi F1 (draf) |
| `Jelajah katalog — Detail TA (Light / Dark)` | Angka kunci, abstrak bersorot, Metode dan data, Data katalog, kutip, posisi di topik, pembimbing, TA mirip (draf, usulan halaman baru) |
| `Jelajah katalog — Tanpa hasil (Light / Dark)` | Kata kunci dipecah, saran pelonggaran, TA terdekat, kelayakan celah, pembimbing cocok (draf) |
| `Dosen pembimbing — Cari berdasarkan topik (Light / Dark)` | Insight topik, kartu dosen + "Kenapa cocok", bagian per dosen, bandingkan, topik dekat (draf) |
| `Dosen pembimbing — Profil dosen (Light / Dark)` | TA per tahun 2 seri, heatmap topik × tahun, metode/data di TA hoaks, cocok denganmu, rekan, publikasi web (draf) |
| `Koleksi — Isi koleksi / Kosong (Light / Dark)` | Rail koleksi, item dengan angka kunci + catatan, panel isi koleksi + pratinjau pustaka + saran; kosong dengan kerangka koleksi dan paper awal (draf) |
| `Integrasi MCP — Koneksi (Light / Dark)` | Server + kunci, cara pasang per aplikasi, contoh percakapan, tool on/off, pemakaian per aplikasi dan per tool (draf, usulan) |
| `Akun — Profil dan pengaturan (Light / Dark)` | Profil + angka, Studi, Tampilan dan notifikasi, Sesi dan data, kartu "Dari isian Studi" (draf) |
| `Onboarding — 1 Kebutuhan / 2 Studi / 3 Tahap TA (Light / Dark)` | Modal 900px dua kolom: form kiri 540, pratinjau hidup kanan (draf, usulan) |

Token juga tersedia sebagai variabel pen `ota/*` dengan tema `mode: light | dark`. Layar Beranda dibangun langsung dari variabel ini, jadi versi dark cukup salinan dengan `theme: dark`.

**Navigasi utama:** Beranda · Literatur review · Jelajah katalog · Dosen pembimbing · Koleksi. **Integrasi MCP** terpisah di bawah, di atas profil.

---

## 1. Prinsip

1. **Bukti dulu, klaim belakangan.** Setiap "cocok" bisa dibuka sampai kutipan verbatim-nya. Tanpa bukti, jangan tampilkan.
2. **Satu langkah berikutnya.** Satu tombol utama per permukaan. Sisanya sekunder, utilitas, atau teks.
3. **Tenang dan taktil.** Permukaan terangkat dengan ring tipis + drop 1px yang tajam. Kontrol terasa bisa ditekan, bukan berkilau.
4. **Netral untuk struktur.** Hierarki dari ukuran dan tingkat ink, bukan bold atau warna. Warna hue hanya untuk status dan identitas.
5. **Light dan dark kembar.** Ukuran, jarak, radius identik. Yang berbeda hanya token.

---

## 2. Token

### 2.1 Warna

| Token | Light | Dark | Pakai untuk |
| --- | --- | --- | --- |
| `ground` | `#F4F4F5` | `#09090B` | Latar jendela dan sidebar |
| `panel` | `#FFFFFF` | `#121214` | Panel kerja utama (mengambang 8px dari tepi) |
| `raised` | `#FFFFFF` | `#19191C` | Kartu, tabel, popover |
| `control` | `#FFFFFF` | `#222226` | Tombol sekunder di atas panel |
| `control-raised` | `#FFFFFF` | `#2A2A2F` | Kontrol di dalam kartu/tabel (badge netral, checkbox) |
| `control-selected` | `#FFFFFF` | `#323238` | Segmen terpilih di dalam well |
| `well` | `#F1F1F3` | `#222226` | Kolom input, track segmented |
| `nav-active` | `#E8E8EB` | `#1C1C1F` | Latar item sidebar aktif |
| `well-deep` | `#E8E8EB` | `#2C2C32` | Kolom fokus, select terbuka, item menu yang disorot (satu langkah di atas `well`, terlihat juga di atas `raised` dark) |
| `line` | `#E4E4E7` | `#26262B` | Hairline 0.5px (pemisah baris, top bar, tab) |
| `edge` | `#18181B14` | `#3A3A40` | Tepi kontrol: ring 1px (light) / outline 0.5px (dark) |
| `edge-raised` | `#18181B14` | `#48484F` | Tepi kontrol di dalam kartu (dark) |
| `edge-panel` | `#18181B12` | `#2A2A2F` | Tepi panel dan kartu |
| `drop-panel` | `#18181B14` | transparan | Drop panel utama (dark tanpa drop) |
| `logo-edge` | transparan | `#2A2A2F` | Outline tile logo di dark |
| `edge-w` (angka) | `1` | `0.5` | Tebal tepi kontrol/panel, ikut tema |
| `viz-1` | `#257DE0` | `#338CED` | Seri data 1 (biru). Satu seri = selalu warna ini |
| `viz-2` | `#00B894` | `#00A888` | Seri data 2 (aqua) |
| `viz-track` | `#F1F1F3` | `#26262B` | Track bar progres/proporsi |
| `viz-seq-1…4` | `#84B9F3` `#519CED` `#2370CD` `#0F4A96` | `#1757AC` `#2370CD` `#519CED` `#9DC8F7` | Skala urut satu hue (heatmap). Di dark makin terang = makin banyak |
| `viz-seq-ink-1…4` | `#18181B` `#18181B` `#FFFFFF` `#FFFFFF` | `#FFFFFF` `#FFFFFF` `#121214` `#121214` | Teks angka di atas sel `viz-seq-N` yang sama |
| `drop` | `#18181B1F` | `#00000080` | Drop `0 1px 2px` |
| `backdrop` | `#0000004D` | `#000000E6` | Latar redup di belakang modal (30% / 90%) |
| `ink-12` | `#18181B` | `#EDEDEF` | Judul, nilai, label, tombol utama |
| `ink-11` | `#3F3F46` | `#C8C8CE` | Teks isi, deskripsi |
| `ink-10` | `#68686F` | `#9494A0` | Meta, placeholder, ikon toolbar (≥4.5:1 sampai di atas `nav-active`) |
| `ink-9` | `#A1A1AA` | `#6E6E78` | Ikon nav, judul grup. **Bukan** untuk teks wajib baca |
| `primary-bg` / `primary-fg` | `#18181B` / `#FAFAFA` | `#EDEDEF` / `#121214` | Tombol utama |
| `brand` | `#F59E0B` | `#F59E0B` | Logo, titik status "sebagian", bar bukti |
| `brand-ink` | `#B45309` | `#FBBF24` | Link ("Ubah kriteria") dan item nav aktif |
| `success` tint / ink / solid | `#F0FDF4` / `#15803D` / `#22C55E` | `#22C55E14` / `#4ADE80` / `#22C55E` | "Sangat cocok", kriteria terbukti |
| `warning` tint / ink | `#FFFBEB` / `#B45309` | `#F59E0B14` / `#FBBF24` | "Sebagian" |
| `danger` tint / ink / solid | `#FEF2F2` / `#B91C1C` / `#EF4444` | `#EF444414` / `#F87171` / `#EF4444` | Tidak terbukti, error, konfirmasi hapus |

**Warna chart.** Chart punya palet sendiri, terpisah dari amber brand dan warna status. `viz-1` + `viz-2` lolos validator dataviz (CVD ΔE 22 light / 18 dark, beda normal ≥19). `viz-2` di light hanya 2.54:1 terhadap putih, jadi setiap chart dua seri **wajib** punya legenda + label angka langsung, dan tombol "Tabel" untuk tampilan tabel. Seri ke-3 dan seterusnya belum didefinisikan: lipat ke "Lainnya" atau pecah jadi beberapa chart kecil.

**Skala urut.** Kedua ramp `viz-seq` lolos validator dataviz mode `--ordinal` (light di atas putih, dark di atas `#19191C`). Nol bukan langkah ramp: sel 0 digambar `raised` + garis 1px `line` dengan angka `ink-9`, supaya "belum ada" terbaca sebagai keadaan sendiri. Setiap sel menampilkan angkanya; legenda menyebut rentang (1–2, 3–5, 6–9, 10+).

Aturan:
- Teks yang harus dibaca untuk bertindak minimal kontras **4.5:1** terhadap permukaannya.
- Amber dipakai hemat. Struktur UI selalu netral.
- **Catatan terbuka:** amber sekarang berarti brand, link, nav aktif, *dan* status "sebagian". Kalau mulai membingungkan, status "sebagian" bisa pindah ke hue lain. Belum diputuskan.

### 2.2 Tipografi

Satu keluarga: **Inter**. Dua ketebalan: **400** (isi) dan **500** (judul, label, tombol). Tidak ada 600/700. Angka pakai `tabular-nums`.

| Peran | Ukuran / line-height | Berat | Tracking |
| --- | --- | --- | --- |
| Display | 32 / 40 | 500 | −0.6px |
| Judul halaman | 24 / 32 | 500 | −0.4px |
| Judul seksi | 20 / 28 | 500 | 0 |
| Judul kartu, dialog | 16 / 24 | 500 | 0 |
| Judul baris, nav, label tab | 15 / 22 | 500 | −0.1px |
| Isi jawaban (bacaan panjang) | 15 / 26 | 400 | 0 |
| Isi, kontrol, takeaway | 14 / 21 | 400 | 0 |
| Meta (penulis, tahun, kutipan) | 13 / 19 | 400 | 0 |
| Tag, badge kecil | 12 / 16 | 500 | 0 |
| Inisial avatar | 11 | 500 | 0 |

Judul memakai `text-wrap: balance`, isi memakai `text-wrap: pretty`.

### 2.3 Jarak, radius, ukuran

- **Grid 4px.** 4–8 di dalam kontrol, 12–16 antar item, 24–32 antar seksi. Padding halaman 32px.
- **Radius:** 4 checkbox, **6 kontrol**, **8 panel/kartu/tabel/popover**, **12 composer dan gelembung pesan**, full untuk pill, badge, segmented, bar aksi. Sudut bersarang konsentris: dalam = luar − padding.
- **Tinggi:** 36 top bar & tombol halaman, **32 toolbar (compact)**, 26 segmen di dalam track, 22 badge, 16 checkbox.
- **Shell:** sidebar 256px di atas `ground`; panel mengambang dengan inset 8px (atas, kanan, bawah).

### 2.4 Elevasi (tactile)

| Lapisan | Light | Dark |
| --- | --- | --- |
| Panel | putih, ring 1px `edge-panel`, drop `0 1px 2px drop` | `#121214`, outline 0.5px `#2A2A2F`, tanpa drop |
| Kartu / tabel | putih, ring 1px + drop `0 1px 2px` + `0 3px 4px #18181B0A` | `#19191C`, outline 0.5px `edge-panel` `#2A2A2F`, drop hitam |
| Kontrol sekunder | putih, ring 1px `edge`, drop `0 1px 2px` | `#222226`, outline 0.5px `#3A3A40`, drop hitam |
| Overlay (popover, bar aksi) | putih, ring + drop + `0 4px 8px` | `#19191C`/`#2A2A2F`, outline 0.5px + drop hitam |
| Well | `#F1F1F3`, tanpa tepi, tanpa drop | `#222226`, tanpa tepi, tanpa drop |

Tidak ada blur besar. Di dark tidak ada glow, tidak ada tepi atas yang lebih terang, outline maksimal 0.5px dan warnanya sama di semua sisi. Garis struktur 0.5px.

Implementasi CSS (map ke variabel yang sudah ada di `globals.css`):

```css
/* light */
--elev-raised: 0 0 0 1px rgb(24 24 27 / .08), 0 1px 2px 0 rgb(24 24 27 / .12);
--elev-card:   0 0 0 1px rgb(24 24 27 / .07), 0 1px 2px 0 rgb(24 24 27 / .12), 0 3px 4px -2px rgb(24 24 27 / .04);
--elev-menu:   0 0 0 1px rgb(24 24 27 / .08), 0 1px 2px 0 rgb(24 24 27 / .12), 0 4px 8px -4px rgb(24 24 27 / .08);
/* dark */
--elev-raised: 0 0 0 0.5px #3A3A40, 0 1px 2px 0 rgb(0 0 0 / .5);
--elev-card:   0 0 0 0.5px #2A2A2F, 0 1px 2px 0 rgb(0 0 0 / .5);
```

### 2.5 Gerak

- Kurva: `cubic-bezier(.23, 1, .32, 1)` untuk semua yang dipicu pengguna (sudah ada sebagai `--ease-snappy`).
- Hover: warna saja, 150ms, hanya pointer halus. Setiap baris memudar sendiri, tidak ada highlight yang meluncur.
- Tekan: `scale(.97)` 150ms; kartu `.99`.
- Popover: masuk 150ms dari `scale(.97)` + fade, origin di pemicu; keluar 120ms.
- Tidak ada animasi pada aksi keyboard, angka data, atau kemunculan ulang yang sering.
- Selalu ada versi `prefers-reduced-motion` (crossfade 150–200ms).

---

## 3. Komponen

Direktori lengkap ada di board `05a–05e Komponen` (light dan dark). Board itu menjadi acuan bila ada beda dengan tabel di bawah atau dengan board `03 Components`.

| Board | Isi |
| --- | --- |
| 05a Tombol dan kolom | Varian tombol (utama, sekunder, ghost, destruktif, ikon), ukuran 36/32/28/24, state (default, hover, ditekan, fokus, disabled, loading); input dan state-nya, input group (ikon, satuan, tombol menempel, rentang), textarea dengan hitungan, anatomi kolom, ubah di tempat (usulan) |
| 05b Pilihan dan menu | Select, multiselect (chip + checkbox + footer), combobox cari dosen, menu aksi dengan item destruktif, command palette (Ctrl K, tanpa animasi, petunjuk tombol sebagai teks) |
| 05c Chip, badge, toggle | Chip filter, chip konteks dan input tag, badge status, checkbox/radio, switch 34×20 (mati: track `ink-9`, knob `raised`), segmented, tab, indikator langkah, nav samping |
| 05d Overlay | Tooltip, popover, hover card dosen (usulan), modal 620, dialog konfirmasi 460 (isian danger hanya di sini), sheet samping 420 tanpa backdrop, bottom sheet ponsel |
| 05e Umpan balik dan navigasi | Toast, alert (info/warning/danger, tanpa ikon di depan judul), progres, spinner, skeleton, kosong dan gagal memuat, breadcrumb, pagination, avatar inisial, angka |

Aturan bersama: fokus keyboard = ring 2px `ink-10` dengan jarak 2px di semua kontrol; kolom fokus, select terbuka, dan item menu yang disorot memakai isian `well-deep`; tepi badge dan toast status = warna statusnya pada alpha 14%. Board 05 berisi komponen dasar; komponen gabungan (tabel hasil, kartu chart, bar aksi, chip sitasi, popover bukti) tetap mengikuti tabel di bawah dan layarnya.

| Komponen | Resep |
| --- | --- |
| **Tombol utama** | `primary-bg`, teks `primary-fg` 14/500, tinggi 32–36, padding 14, radius 6. **Satu per permukaan.** Contoh: "Tinjau satu per satu". |
| **Tombol sekunder** | Resep kontrol sekunder (2.4), teks `ink-12` 14/500, ikon 16px `ink-10`. Contoh: "Pencarian baru", "Saring", "Percakapan baru". |
| **Tombol ikon** | 32×32 (toolbar) / 36×36 (top bar), resep sekunder. |
| **State** | Hover +1 step fill · Ditekan `scale(.97)` · Fokus ring 2px `ink-10` · Disabled opacity .6 · Loading: label diganti spinner + "Menyimpan…" di tombol yang sama. |
| **Segmented control** | Track `well`, radius full, padding 3. Segmen 26px; terpilih = resep sekunder (`control-selected` di dark), lainnya transparan dengan teks `ink-11`. Dipakai untuk filter jenis/tahun dan toggle Kartu/Tabel. |
| **Kolom pencarian** | `well`, tinggi 36, radius 6, tanpa border. Placeholder `ink-10`. |
| **Badge kecocokan** | Pill 22px, padding 3/10, titik 6px + label 13/500. Fill tint, teks ink hue. Tepi: light = ring 1px dari warna teks 14% + drop 16%; dark = outline 0.5px (warna teks dicampur 34% ke hitam) + drop hitam. Tiga nilai: Sangat cocok (success), Sebagian (warning), Kurang cocok (netral: resep sekunder). |
| **Tag jenis** | "Skripsi" / "Tesis": badge netral full radius, 12/500 `ink-11`. |
| **Checkbox** | 16px, radius 4, resep kontrol. |
| **Nav sidebar** | Baris 36px, radius 10, ikon **Phosphor filled** 20px. Default: ikon `ink-9`, label `ink-11` 15/500. Aktif: latar `nav-active`, ikon `brand`, label `brand-ink`. |
| **Tab** | Label 15/500; aktif `ink-12` dengan garis bawah 2px `ink-12` + pill jumlah `well`; tidak aktif `ink-10`. Garis dasar 0.5px `line`. |
| **Bar bukti** | 8px, radius 4, segmen hijau (semua kriteria terbukti) + amber (sebagian), legenda 14/400 dengan angka 14/500. |
| **Segmen kriteria** | 3 segmen 20×6 radius 3, warna per kriteria (hijau terbukti, amber sebagian, merah tidak) + "2/3" 13/400. |
| **Tabel hasil** | Kartu terangkat, radius 8 (atas). Header 40px, label 13/500 `ink-12`. Baris kaya isi: judul 15/500, sub-baris tag + "Penulis · tahun" 13/400 `ink-10`, takeaway 14/400 `ink-11`, "N kutipan pendukung" 13 `ink-10`. Semua sel sejajar ke baris teks pertama. Pemisah 0.5px. |
| **Popover bukti** | Overlay 440px, radius 8, padding 20. Per kriteria: ikon centang filled + nama 14/500, kutipan verbatim 13/400 `ink-11` dengan garis kiri 2px. Footer: sumber 12/400 `ink-9` + link "Buka PDF" `brand-ink`. |
| **Bar aksi terpilih** | Pill mengambang `ink-12` (light) / `#2A2A2F` (dark), tinggi 40, item 32px. Aksi utama ("Buat tinjauan") = isian terang; lainnya ghost. |
| **Logo di sidebar** | Ikon 30px radius 8 + "OpenTA" 18/500. Di dark tambah outline 0.5px `edge-panel`. |

**Beranda** (sudah ada di layar Beranda, belum dipindah ke board `03 Components`):

| Komponen | Resep |
| --- | --- |
| **Composer** | Kartu `raised` radius **12** (satu-satunya permukaan radius 12), padding 16/16/12/16 (dock: 12/12/12/14), tepi `edge` (`ink-9` saat fokus). Urutan isi: chip konteks → teks 15/400 → footer. Footer kiri: tombol + lalu tool Mode · Sumber · Filter · Format. Kanan: petunjuk 12 `ink-10` + tombol kirim. Di bawah composer terisi: perkiraan "Membaca ±N abstrak · sekitar X" 12 `ink-10`. |
| **Tool composer** | 28px radius 6, resep `control-raised` (ada di dalam permukaan `raised`), ikon 14 `ink-10` + nilai 13/500 `ink-12` + caret `ink-9`. Saat menunya terbuka: isian `well`. Jumlah filter aktif = badge 16px `primary-bg`. |
| **Chip konteks** | 28px radius 6, `well`, ikon 14 (koleksi, @paper, PDF) + label 13/500 + ×. |
| **Menu** | Overlay radius 8, padding 6, tepi `edge`, drop + `0 4px 8px drop-panel`. Item padding 8/10 radius 6: ikon 16 `ink-10`, judul 14, deskripsi 12 `ink-10`, info kanan 12 `ink-10`. Terpilih: `well` + judul 500, tanpa centang. Multi-pilih (Sumber): checkbox 16px. Label grup 12/500 `ink-10`. |
| **Isi menu** | Mode: Cepat (±10 dtk) / Mendalam (±1 mnt). Sumber: Katalog TA Tel-U, Koleksi saya, PDF yang diunggah. Format: Otomatis, Jawaban singkat, Laporan + chart, Tabel perbandingan, Tinjauan pustaka, Daftar sitasi. Tambah (+): Pilih dari koleksi, Sebut paper (@), Unggah PDF (**usulan**: backend belum membaca file), Pakai template (/). |
| **Popover filter** | 380px, padding 16. Jenis karya = chip multi-pilih (terpilih: centang + `ink-12`, tetap resep sekunder; bukan isian hitam), tahun (dua well), program studi (select), pembimbing (cari), "Harus menyebut" (input chip kata kunci), switch PDF. Footer: "±N paper cocok" (dihitung ulang langsung) + Reset ghost + Terapkan utama. |
| **Tombol kirim** | 32×32 radius 6. Kosong: `well` + panah `ink-9`. Siap: `primary-bg`. Menjawab: `primary-bg` + stop. Satu-satunya tombol utama di composer. |
| **Pesan user** | Rata kanan, `well`, radius 12, padding 10/14, 15/400 `ink-12`, lebar maks 440. |
| **Ringkasan proses** | Di atas jawaban: centang `success-ink` + "Riset mendalam selesai" 13/500 · jumlah paper · durasi 13 `ink-10`; kanan "Lihat langkah". |
| **Laporan jawaban** | Kolom 760px. Urutan: judul 24/500 → kartu Ringkasan (isi 15/26 dengan chip sitasi) → kartu Angka kunci (4 sel dipisah hairline: angka 24/500, label 13/500, keterangan 12 `ink-10`) → dua chart berdampingan → chart lebar → prosa per subjudul 16/500 → Tabel perbandingan → Dosen + Dataset berdampingan → Celah riset (3 kartu) → aksi (Simpan ke koleksi, Salin, Jadikan tinjauan pustaka) → Tanya lanjutan. Format "Jawaban singkat" hanya memakai judul, prosa, dan sitasi. |
| **Kartu chart** | Kartu `raised` padding 20. Header: judul 15/500, keterangan 13 `ink-10` (boleh 2 baris), kanan tombol ghost "Tabel". Bar horizontal: label 13 lebar 124, bar 14px ujung data radius 4, angka 13/500 di ujung bar. Kolom bertumpuk: celah 2px antar segmen, total di atas kolom, legenda di atas. Dot plot: titik 10px `viz-1` dengan cincin 2px warna kartu, median = garis 2×20 `ink-12`, nilai median di kanan, sumbu 12 `ink-10`. Tanpa gridline berat; garis dasar 0.5px `line`. |
| **Tabel perbandingan** | Di dalam kartu: header 36px 13/500, baris padding 10, judul 14/500 + "Penulis · jenis" 12 `ink-10`, sel 13. Footer: catatan sumber 12 `ink-10` + "Buka N paper di Literatur review" (sekunder). |
| **Dosen / dataset** | Baris dengan avatar inisial 30px `well`, nama 14/500, KK 12 `ink-10`, bar mini 64px `viz-1` + "N TA". Dataset: label + angka, track 6px `viz-track` berisi `viz-1`. |
| **Kartu celah riset** | Kartu `raised` padding 16: bukti 12/500 `ink-10` ("1 dari 42 paper"), judul 15/500, penjelasan 13 `ink-11`, aksi ghost "Telusuri topik ini". |
| **Chip sitasi** | Di ujung kalimat, 20px radius 4, `well`, 12/500 `ink-11`, "Penulis tahun". Terpilih (panel terbuka): `control-selected` + tepi `edge-raised` + teks `ink-12`. Tidak hitam, tidak amber. |
| **Langkah riset** | Kartu progres: judul + waktu berjalan, bar 4px `ink-12` di atas `viz-track`, 6 langkah (ikon 16: selesai `success-ink`, berjalan spinner `ink-12` + label 500, menunggu `ink-9`), angka nyata 13 `ink-10`. |
| **Jawaban gagal** | Blok `danger-tint` radius 8 di tempat jawaban: judul 14/500 `danger-ink`, penjelasan 13 `ink-11`, "Coba lagi" melanjutkan dari langkah terakhir. Bukan toast. |
| **Panel referensi** | 440px di kanan, hairline kiri. Header 64px "Referensi" + jumlah + saring + tutup. Segmented "Dikutip / Semua" + urutan. Baris: nomor 22px, judul 15/500, penulis · tahun · jenis + pembimbing 13 `ink-10`, tag atribut (pill 22px), kutipan 13 `ink-11` garis kiri 2px, aksi PDF / Salin sitasi / Simpan. Baris terpilih `well` (kontrol di dalamnya `control-raised`). Footer: jumlah + Ekspor sitasi + Simpan semua. |
| **Tugas awal** | Grid 3×2 kartu `raised` padding 14: ikon 17 di kotak 32 `well`, judul 15/500, deskripsi 13 `ink-10` (satu baris). Memilih tugas mengisi Format. |
| **Contoh pertanyaan** | Baris 44px: ikon panah belok `ink-9`, teks 15 `ink-11`, mode yang disarankan 12 `ink-10` di kanan. |

### Literatur review (draf)

Literatur review adalah ruang kerja per proyek, bukan halaman pencarian. Satu proyek = satu pertanyaan riset. Tab: **Ringkasan · Saring · Matriks · Sintesis · Tulis** (tab dengan antrian menampilkan jumlah di pill `well`). Tidak ada stepper bernomor.

| Komponen | Resep |
| --- | --- |
| **Header proyek** | Top bar 56px: breadcrumb "Literatur review / nama proyek", "Tersimpan · waktu", Bagikan (ghost), Ekspor (sekunder). Di bawahnya pertanyaan 20/500, meta 13 `ink-10` + "Ubah kriteria" `brand-ink`, lalu tab 15/500 dengan garis bawah 2px `ink-12` untuk yang aktif. |
| **Kriteria** | Nomor 20px `well`, teks, jenis (Topik · Metode · Bebas · Tahun · Jenis) dan sifat. Topik/Metode/Bebas bisa **wajib** (dicek di abstrak dengan kutipan). Tahun/Jenis = filter otomatis dari data katalog. |
| **Proyek baru** | Kolom 680: pertanyaan di well 76px, baris asal "Dari Beranda · N paper relevan". Editor kriteria di kartu: input well, select jenis 96px (`control-raised`), switch Wajib, hapus ghost. Samping 300px: Sumber paper (checkbox) dan Perkiraan hasil. Footer: Batal ghost, perkiraan 13 `ink-10`, "Buat proyek" utama. |
| **Daftar proyek** | Kolom 900. Kartu saran dari Beranda (sekunder "Jadikan proyek" + tutup). Tabel: nama 15/500 + pertanyaan 13 `ink-10`, tahap "Sedang di Sintesis" + 4 segmen 4px (Saring, Matriks, Sintesis, Tulis) (selesai `ink-10`, aktif `viz-1`, sisa `viz-track`), jumlah masuk + yang menunggu, waktu. Kosong: ikon 22 `ink-9`, dua baris, "Proyek baru" utama, tiga kartu langkah `well`. |
| **Ringkasan** | Kartu langkah berikutnya (satu-satunya tombol utama). **Alur seleksi**: kotak angka 20/500 + label, sambungan garis 1px `edge`, hanya tahap yang benar-benar dihasilkan sistem: ditemukan → masuk / ragu / belum disaring / keluar → diekstrak / sedang diisi. Jumlah wajib konsisten (masuk + keluar + ragu + belum = ditemukan). Alasan keluar = bar satu seri `viz-1` di track `viz-track`, angka di kanan. Paper per tahun = kolom `viz-1` dengan angka di atasnya. Kanan 360: kriteria, tiga angka, aktivitas. |
| **Saring** | Antrian 340px kiri: progres (bar masuk `success` / ragu `brand` / keluar `ink-9`), segmented Belum / Ragu / Masuk / Keluar dengan jumlah, baris paper + "Saran …". Detail: judul 22/500, kartu kriteria dengan saran ("Saran: ragu · 2 dari 3 kriteria wajib terbukti, 1 sebagian"; saran harus cocok dengan badge di bawahnya) dan badge status per kriteria. Abstrak 15/26 dengan sorotan tint status + nomor kriteria (lingkaran 15px), catatan kenapa sebagian. "Mirip dengan keputusanmu sebelumnya". Bar keputusan bawah: catatan opsional (well), **Masuk · Ragu · Keluar** sebagai tiga sekunder setara dengan titik status, petunjuk tombol keyboard dalam satu baris teks (bukan chip huruf di tombol). |
| **Matriks ekstraksi** | Toolbar: hitungan per status (titik + angka), cari (well), filter "Perlu dicek", "Tambah kolom", CSV ghost. Tabel kartu, header 44px, baris 68px, kolom paper 330 (judul 14/500 + "Penulis · tahun · jenis"). Status sel: terverifikasi (teks polos), **perlu dicek** (titik `brand`), **sedang diisi** (spinner `ink-9` + "Mengisi…"), **tidak disebut di abstrak** (13 `ink-9`). Sel terpilih: ring 1.5px `brand` + `warning-tint`. Popover bukti 400px: status, nilai 15/500, kutipan di well, catatan cara angka didapat, "Ubah isi" ghost + "Tandai benar" sekunder. |
| **Sintesis** | Tema: jumlah paper 20/500, judul 15/500, ringkasan 14, chip sitasi + "+N". Peta celah: metode × sumber data di ramp `viz-seq`, sel 52px gap 3, angka di setiap sel, toggle Peta / Tabel, catatan celah terbesar. Temuan yang berbeda: pertanyaan, dua sisi dengan garis kiri 2px `edge`, kemungkinan sebab. Kerangka BAB 2: subbab + jumlah paper, "Mulai tulis BAB 2" utama. |

Belum didesain di putaran ini: editor BAB 2 (tab **Tulis**), pilihan alasan saat menekan Keluar, menambah paper ke proyek yang sudah jalan, ekspor sitasi, unggah PDF (usulan, dukungan backend belum dicek).

### Katalog, dosen, koleksi, MCP, akun, onboarding (draf)

Pola bersama: setiap layar punya **strip insight** (kartu `raised` kecil dengan angka 18/500 + chart mini satu seri `viz-1`, bar terakhir/tertinggi `viz-1`, sisanya `viz-seq-2`), **alasan** ("Kenapa muncul", "Kenapa cocok", "Cocok denganmu": centang 12 + teks 12 `ink-11`), **angka kunci** sebagai chip `well` 12px (F1, ukuran data), dan **tautan silang** ke proyek, koleksi, dosen.

| Komponen | Resep |
| --- | --- |
| **Hasil katalog** | Facet 232 kiri (checkbox + jumlah, histogram tahun), daftar tengah (baris ringkas: badge jenis, meta, judul 15, chip angka, "Cocok: …", "Di proyek"; baris terpilih `nav-active`), pratinjau 400 kanan (angka kunci, Kenapa muncul, abstrak, dot plot posisi F1 di track `viz-track`, titik ini `viz-1` dengan ring `raised`). Satu tombol utama di pratinjau: "Baca online". |
| **Detail TA** | Kolom kiri: badge, judul 26/500, aksi, kartu Angka kunci, abstrak dengan sorotan `warning` tint, dua kartu tabel label/nilai (Metode dan data *dari abstrak*, Data katalog). Kanan 340: status proyek, Kutip (segmented APA/IEEE/BibTeX), Posisi di topik, Pembimbing, TA mirip. |
| **Tanpa hasil** | Judul celah 20/500, kartu "Kata kunci dipecah" (bar per kata, baris "Keduanya 0"), Coba longgarkan (baris + jumlah), TA terdekat. Kanan 360: kelayakan celah (3 angka + chart per tahun), pembimbing cocok, "Mulai proyek dari celah ini" utama + "Kabari kalau ada TA baru". |
| **Cari dosen** | Strip 3 kartu (TA per tahun, metode, cocok dengan proyekmu), kartu dosen (avatar inisial, jumlah topik 18/500 + sparkline, tag, TA terbaru, Kenapa cocok, Bandingkan + Profil), dosen sisa dilipat jadi satu baris. Kanan: bagian per dosen, tabel Bandingkan, topik dekat. |
| **Profil dosen** | Angka 4 kolom, TA per tahun 2 seri (`viz-1` semua, `viz-2` topik ini), heatmap topik × tahun (sel 22, angka di sel, `viz-track` untuk 0, legenda), tiga kartu pola (metode, data, cocok denganmu), tabel TA bimbingan, rekan, publikasi web. |
| **Koleksi** | Rail 228, isi dengan bulk bar sendiri di atas daftar, item (badge, meta, judul, chip angka, catatan di `well`, label koleksi). Panel 316: Isi koleksi (3 angka, tahun, jenis bertumpuk 2 seri + legenda, metode, pembimbing), pratinjau daftar pustaka, "Mirip, belum disimpan". Kosong: tiga kartu kerangka koleksi + paper awal dari minat onboarding. |
| **Integrasi MCP** | Server + alamat mono + kunci per aplikasi, tab cara pasang, contoh percakapan (bubble user `well`, baris "Memakai OpenTA · tool", kartu hasil, jawaban yang jujur soal batas perbandingan). Kanan: tool dengan switch (tulis mati bawaan), pemakaian bertumpuk per aplikasi + legenda, bar per tool. |
| **Akun** | Nav kiri 216 + kartu "Dari isian Studi" (apa yang berubah karena isian). Profil: avatar, nama, email, 3 angka. Baris 48px label 160 + kontrol. Switch 34×20: hidup `ink-12`, mati track `ink-9` + knob `raised`. Save bar bawah: status + Batalkan + Simpan. |
| **Onboarding** | Modal 900 radius 12 di atas `backdrop`: form 540 kiri (logo, indikator 3 batang tanpa "langkah N dari 3", judul 20/500, isi, footer Lewati/Kembali + Lanjut), pratinjau kanan `ground` dengan hairline kiri yang berubah sesuai isian (kartu Beranda, statistik prodi, pratinjau Beranda akhir). |

Usulan yang butuh backend: facet berjumlah, halaman detail TA, field profil (fakultas, prodi, angkatan, tahap, minat), onboarding, server MCP dan kuncinya, notifikasi, angka kunci dari abstrak.

Alasan keluar dinilai manusia dari abstrak (mis. "Bukan penelitian empiris"). Alasan yang bisa dicek dari data katalog (tahun, jenis) adalah filter, jadi tidak pernah muncul sebagai alasan keluar.

**Usulan** (belum pernah didesain di layar, perlu review sebelum dipakai):
- **Error kolom:** ring 1px `danger-ink` + pesan 12/16 di bawahnya; validasi saat blur dan submit.
- **Toast:** satu sekaligus, bawah tengah, pill bertint status. Tidak untuk aksi salin.
- **Kosong / gagal muat:** panel `ground` polos, ikon 18px, dua baris (apa yang kosong, apa yang bisa dilakukan); gagal muat menambah satu tombol sekunder "Coba lagi".
- **Modal:** 620px (460px konfirmasi), Batal kiri, konfirmasi kanan; di ponsel jadi bottom sheet.

---

## 4. Brand

- **Logo:** burung hantu datar (mata putih besar, jambul dan paruh amber) di tile `#18181B` bersudut ±27% dari lebar (radius 8 di 30px), ditambah wordmark "OpenTA" Inter 500.
  - File provisional (raster): `public/brand/owl-logo-provisional.png`.
  - Eksplorasi: `docs/brand/owl-explorations.jpeg` (yang dipilih: nomor 1).
  - **Perlu dibuat ulang sebagai SVG** sebelum dipakai untuk favicon/app icon.
- **Ukuran minimum:** 20px. Ruang kosong minimal ¼ lebar ikon. Jangan diwarnai ulang, diputar, diberi gradasi, atau ditaruh di foto ramai.
- **Maskot:** datar, maksimal 3 warna (ink, putih, amber), bentuk besar, terbaca di 24px. Ekspresi boleh berganti (penasaran, mengedip, senang) untuk loading dan empty state.
- **Cara bicara:**
  - Bahasa Indonesia santai tapi sopan, menyapa dengan "kamu".
  - Sentence case di semua label.
  - Sebut hasilnya, bukan teknologinya: "30 cocok dengan semua kriteria".
  - Tanpa tanda seru, tanpa em dash di UI, "…" bukan tiga titik.

---

## 5. Lakukan / hindari

Aturan ini lahir dari desain yang ditolak. Perlakukan sebagai keras.

**Lakukan**
- Inter, dua ketebalan, teks dasar 14–15px.
- Ikon **Phosphor**: filled satu warna di sidebar, regular di toolbar dan konten.
- Fitur agent tampil sebagai aksi biasa: "Tanya agent", "Tambah kolom".
- Baris hasil kaya isi; referensi kepadatan: Consensus, SciSpace, halaman Hire ADACareer.
- Cek di zoom 4–8× di kedua tema, data terburuk, semua state.

**Hindari**
- Font serif.
- Ikon sparkles/tongkat sihir atau label "AI" untuk menandai fitur.
- Ornamen: pola piksel, glow, gradasi, stiker miring, blok warna dekoratif.
- Label mikro mono huruf kapital, ID buatan, chip shortcut keyboard.
- Ikon multiwarna atau terlalu detail.
- Maskot berilustrasi penuh detail.
- Library ikon **Lucide**.

**Jangan pernah dirilis**
- Lebih dari satu tombol utama di satu permukaan; tombol abu terisi di light mode; warna brand di tombol (kecuali konfirmasi hapus merah).
- Bayangan blur besar; glow atau tepi atas terang di dark mode; garis struktur > 0.5px.
- Hierarki dari bold atau warna; teks wajib baca < 4.5:1.
- Data palsu atau label salah saat loading; layout yang lompat saat data datang.
- `transition: all`, `ease-in`, animasi dari `scale(0)`, animasi tanpa versi reduced-motion.
- Toast untuk salin; target sentuh < 44pt di ponsel; kolom < 16px di layar sentuh.

---

## 6. Penyimpangan yang disengaja

Sistem ini mengikuti skill `tactile-design`, dengan tiga pengecualian:

| Skill bilang | OpenTA | Alasan |
| --- | --- | --- |
| Teks dasar 13px | 14–15px | Kepadatan pembaca riset seperti Consensus; baris berisi kalimat temuan. |
| Nav aktif netral | Amber (`brand` + `brand-ink`) | Pilihan brand, referensi Ambees. |
| Tombol desktop 36px | Toolbar 32px (compact) | Toolbar padat dengan filter + aksi dalam satu baris. |

---

## Gap dengan kode

Spesifikasi ini **belum diterapkan**. Kondisi kode per 6 Desember 2026:

| Area | Sekarang | Target |
| --- | --- | --- |
| Tema | Dipaksa dark (`<html className="dark">` di `layout.tsx`) | Light default + dark, ikut preferensi sistem |
| `--primary` | Amber `oklch(0.67 0.16 58)` | `ink-12` (hitam/terang); amber pindah ke `--brand` |
| Font | Geist Sans / Mono / Pixel | Inter (400/500); mono hanya untuk kode/ID |
| Ikon | `lucide-react` | Phosphor (React) |
| Elevasi | `--elev-*` light dan `.dark` sudah ada; outline dark pakai alpha putih (`oklch(1 0 0 / .1–.14)`) | Samakan dengan 2.4: outline dark solid (`#3A3A40`, `#2A2A2F`) |
| Radius | `--radius: 0.375rem` (6px) | Tetap 6 untuk kontrol; tambah 8 untuk permukaan |
| Logo | Belum dicek | Burung hantu (setelah versi SVG) |

Urutan migrasi yang disarankan:
1. Token warna + tema light/dark.
2. Font.
3. Ikon.
4. Komponen shared (`src/components/ui/*`).
5. Halaman Beranda dan ruang kerja Literatur review.
