# OpenTA: TODO implementasi (desain ke kode)

Dibuat 6 Desember 2026, dari handoff desain pen.dev. Sumber kebenaran: `DESIGN.md`, board pen `05a–05e`, `docs/plans/2026-12-05-arah-baru-openta.md`.
Kerjakan satu per satu, dari atas ke bawah. Belum ada commit; branch dari `main` saat user minta commit.

## 1. Fondasi UI

- [x] 1.1 Token warna + tema light/dark di `globals.css` (`--ota-*` mentah, utilitas `bg-ground`, `text-ink-10`, `bg-well`, `text-brand-ink`, `bg-viz-1`, …). Variabel shadcn lama jadi alias ke token baru (`--primary` = `primary-bg` ink-12, `--muted` = `well`, `--accent` = `well-deep`, `--destructive` = `danger-ink`, `--chart-*` = `viz-*`)
- [x] 1.2 Elevasi (`--elev-*`) sesuai §2.4, dibangun dari `--ota-edge-w` + `--ota-edge*`; tambah `shadow-panel`
- [x] 1.3 Radius: `rounded-sm` 4, `rounded-md` 6 (kontrol), `rounded-lg` 8 (permukaan), `rounded-xl` 12 (composer/gelembung); 2xl–4xl dikunci ke 12
- [x] 1.4 Tema: `ThemeProvider` (next-themes, `defaultTheme="system"`), `className="dark"` paksa dihapus, `lang="id"`
- [x] 1.5 Font Inter 400/500 via `next/font`, paket `geist` dihapus; skala tipe: `text-display/page/section/card-title/row/read/body/meta/tag`
- [x] 1.6 Ikon: `@phosphor-icons/react` terpasang, `lucide-react` dihapus. Semua ikon lewat `src/components/icons.tsx` (default **bold** sesuai board 05; `weight="fill"` untuk sidebar, `weight="regular"` untuk ikon konten di layar). Sparkles/Brain/Bot diganti ikon netral. Belum dicek visual di browser
  - Catatan: `biome check --write` sempat memformat ±40 file di luar tugas ini (api, db, lib/ai, ui). tsc lolos; revert otomatis diblokir, menunggu keputusan user
- [x] 1.7 Komponen dasar `src/components/ui/*` sesuai board 05a–05e (tombol, input, select, menu, command, chip/badge, checkbox, switch 34×20, segmented, tab, tooltip, popover, dialog, sheet, toast, alert, skeleton, spinner, avatar). Direktori visual di `/dev/ui` (dev saja), dicek di dua tema.
  - Catatan: `cn()` sekarang kenal skala teks kustom (sebelumnya `text-body` menghapus warna teks). Sisa lint a11y bawaan shadcn (`role="group"`, label tanpa kontrol di showcase) diputuskan di 2.2.
- [x] 1.8 Shell: sidebar 256 di `ground`, panel mengambang inset 8px, nav baru (Beranda · Literatur review · Jelajah katalog · Dosen pembimbing · Koleksi; Integrasi MCP di bawah), peta rute lama ke IA baru
  - `src/components/shell/*` (AppShell, AppSidebar, TopBar, ShellProvider), nav di `src/lib/nav.ts`.
  - Rute: `/browse`→`/jelajah`, `/cari-dosen`→`/dosen`, `/saved`→`/koleksi` (redirect permanen di `next.config.ts`).
  - Literatur review dan Integrasi MCP `ready: false` (tersembunyi) sampai fiturnya ada; nyalakan di `nav.ts`.
  - Sidebar disembunyikan di desktop (tersimpan di localStorage); di bawah 768px jadi drawer kiri. Baris nav 44px di layar sentuh.
  - Halaman lama memakai `LegacyTopBar` (lewat `layout.tsx` per segmen / langsung di halaman); ganti dengan top bar asli saat fiturnya dibangun.
  - Avatar user di sidebar memakai `well` (board 05e), bukan amber seperti di layar Beranda: amber hanya aksen.
  - Pilihan tema ada di menu user; user yang belum masuk mengikuti tema sistem.
  - Belum dicek: tampilan saat sudah masuk (lokal tidak ada `DATABASE_URL`).
- [x] 1.9 Logo burung hantu (provisional PNG sampai ada SVG): dipakai di sidebar. Favicon masih set lama.

## 2. Guardrail desain untuk agent (AX)

- [x] 2.1 Pilih stack: Biome saja (dinaikkan ke 2.6.10, dipin). Aturan desain ditulis sebagai plugin GritQL di `biome-plugins/*.grit`; tidak perlu oxlint/Ultracite.
- [x] 2.2 Aturan (error): `no-bold-weight`, `no-serif-mono`, `no-transition-all`, `no-gradient`, `no-raw-colour`, `no-default-shadow`; `noRestrictedImports` untuk `lucide-react`, `@phosphor-icons/*` langsung, `geist`. Warning: `no-legacy-tokens`. Palet bawaan Tailwind dimatikan (`--color-*: initial`).
  - Gerbang: `bun run verify` = `tsc` + `biome check --changed` (file yang berubah vs `main`), harus exit 0.
  - 21 file lama dibersihkan lewat codemod mekanis + perbaikan tangan; bug urutan hook di `message-research-panel.tsx` ikut diperbaiki.
  - Utang: ±348 warning di seluruh repo (kebanyakan token lama); `biome-ignore` untuk `useExhaustiveDependencies` di chat-provider, use-streaming-chat, jelajah: tinjau ulang saat fitur itu dibangun ulang. `shimmer.tsx` masih memakai shimmer gradien di teks (lolos lint).
- [x] 2.3 `AGENTS.md` (+ `CLAUDE.md` berisi `@AGENTS.md`): verify, ringkasan `DESIGN.md`, struktur app, tabel aturan lint.

## 3. Rancangan data dan AI (usulkan dulu, tunggu OK user)

- [x] 3.1 Dokumen usulan → `docs/plans/2026-12-06-data-ai-architecture.md` (6 keputusan di §9 menunggu user). Isi: skema proyek/kriteria/keputusan saring/sel ekstraksi/koleksi/statistik dosen, ekstraksi angka kunci dari abstrak, retrieval (Voyage + pgvector vs sekarang), langkah agent mode Mendalam, tool + kunci server MCP, profil onboarding
- [x] 3.2 Review bersama user: 6 keputusan dicatat di §9 dokumen usulan
- [x] 3.3 Audit data (`scripts/audit-catalog.ts`, read-only di DB produksi): hasil di §1 dokumen usulan
- [x] 3.4 Index pencarian di produksi: HNSW halfvec (91 MB; versi penuh 273 MB membuat DB >500 MB, diganti) + GIN full-text berbobot. DB 373 MB.
- [x] 3.5 Lapisan `src/lib/research/` (langkah B): `search()` hybrid (RRF vektor + kata kunci, filter di kedua lengan, facet atas kandidat), `catalog-meta` (jenis karya, prodi dari `publisher`), stoplist Indonesia. Agent chat sudah memakai `search()` (jalur lama jadi cadangan). Uji: `bun scripts/try-search.ts`.
  - Kunci Voyage diganti user; mode hybrid jalan.
- [x] 3.6 Kolom `catalog.search_tsv` tersimpan + trigger + GIN (`scripts/add-search-tsv.ts`), index ekspresi lama dihapus. Peringkat kata kunci kembali memakai abstrak. DB 428 MB.
- [x] 3.7 Fungsi `catalog_semantic_search()` (PL/pgSQL, `scripts/add-semantic-search-fn.ts`): pencarian jadi satu statement tanpa transaksi (DB di ap-southeast-2, tiap round trip mahal). Filter selektif (<5.000 baris) memakai scan eksak, sisanya HNSW + iterative scan.
- [x] 3.8 Pembimbing (langkah D): tabel `lecturers` (1.496 dosen, centroid embedding) + `paper_supervisors` (36.124 tautan), `scripts/build-lecturers.ts`. Bug lama di `lecturer-utils` ikut diperbaiki: regex gelar memotong nama ("Muhammad" → "Muhad", "Meta Kallista" → "A Kallista"); halaman Dosen yang live juga terkena. DB 444 MB.
  - Ukuran dari laptop dev: ±2,5–3 dtk per pencarian (Voyage ±1,5 dtk + DB ±1 dtk). Di produksi tergantung region server: sebaiknya dekat Sydney.
  - `total` dengan query = jumlah kandidat gabungan (maks ±200), bukan "semua yang menyebut kata".
- [x] 3.9 Topik (langkah C): `canon_topics` dari taksonomi OpenAlex (4.516 topik, snapshot CC0 di `data/openalex/`) + `paper_topics` (3 topik terdekat per skripsi, `scripts/classify-topics.ts`). 22.840 skripsi tertag, 2.338 topik terpakai, rata-rata skor top-1 0,504. Skripsi dengan abstrak sampah (<200 karakter) ditag dari judul + subjek. DB 471 MB (490 MB per 2026-12-13, batas 500 MB).
- [x] 3.10 Atribut skripsi (pengayaan): tabel `paper_attributes` (jenis riset, masalah, metode, data, temuan, angka kunci terverifikasi). Pilot 6 model: Haiku paling akurat (0 angka dibuang, jenis riset benar), solar-mini termurah ($0,54/21k) tapi temuan bertele-tele dan salah jenis.
  - Backfill lewat sub-agent Haiku di Claude Code (langganan user, bukan API): `bun scripts/enrich-batch.ts export|import|status`. Impor menolak record yang tak lolos skema zod; angka yang kutipannya tak ada di abstrak dibuang.
  - Gelombang 1: 1.000/21.087 selesai, 0 ditolak, 3 angka dibuang. ±1,1 jt token per 1.000 skripsi.
  - Selesai 12 Des: 21.087/21.087 skripsi (11 gelombang). Ditolak lalu diulang: 5 record yang teksnya cocok dengan skripsi lain. Gelombang 7–11 membuang 55 angka kunci (kebanyakan `display` beda spasi atau tanda desimal dari abstrak).
  - Mengulang sebagian: `bun scripts/enrich-batch.ts export`, beri file `in-*` ke sub-agent, lalu `import --only <suffix,…>` per agen setelah agen itu selesai. Prompt agen: `scripts/enrich-agent-prompt.md` (tanpa sub-agen, tanpa skrip pemeriksa).
  - Pengaman impor: skema zod, cek kutipan angka, tolak record yang teksnya cocok dengan skripsi lain di batch yang sama (baris lama ikut dihapus agar diulang), alias `kuantitatif`, daftar kepanjangan dipotong, metrik tak dikenal → `lainnya`.
  - 47% abstrak tidak menyebut hasil (gaya proposal), jadi `findings` null. UI harus menampilkannya sebagai "abstrak tidak menyebut hasil", bukan data hilang.
  - Skripsi baru nanti: jalur API (solar-mini via OpenRouter, ±$0,03/bulan) dengan validasi yang sama.
  - Catatan data: sebagian judul dan abstrak tidak cocok (mis. id 193161), dan ada abstrak kembar di id berbeda.

## 4. Fitur (UI + backend), berurutan

- [ ] 4.1 Beranda
  - [x] Kosong: composer (Mode · Filter · Format + kirim), tugas awal 3×2, contoh pertanyaan; `TopBar` asli di `/` dan `/[id]`.
    - Pilihan composer ada di `src/lib/research/answer-options.ts` dan benar-benar dipakai agent: Mode = anggaran langkah dan jumlah paper per pencarian, Format = instruksi tambahan di system prompt, Filter = `SearchFilters` yang dipaksakan di setiap `search_papers` (pilihan user menang atas filter dari model).
    - Popover filter: jenis karya, tahun, program studi, pembimbing, "Harus menyebut", hanya yang bisa dibuka online. Jumlah paper cocok dihitung langsung lewat `/api/research/filter` (GET = daftar prodi, POST = jumlah).
    - Disembunyikan dulu (belum ada backend): tombol + (koleksi, @paper, PDF, template), menu Sumber, tombol Panduan dan lonceng di top bar.
    - "Cari dosen pembimbing" membuka `/dosen`. Tugas lain mengisi Format/Mode dan awal kalimat.
  - [x] Berisi: laporan jawaban (`src/lib/research/report/*`, `src/components/beranda/report/*`)
    - Jalur laporan (Mendalam, atau Format "Laporan + chart"): rencana (1–3 kueri) → semua pencarian paralel, digabung per peringkat → penyaringan oleh model (≤120 kandidat, ≤60 lolos; gagal = hasil teratas, ditandai) → blok dihitung SQL dari `paper_attributes` + `paper_supervisors` → prosa ditulis dari FACTS + PAPERS, celah riset paralel (jumlahnya dihitung ulang dari data, celah yang sudah umum dibuang). Model tidak pernah menulis angka di chart. Cepat (atau tindak lanjut yang dirutekan "chat") tetap memakai agent tool.
    - Blok: angka kunci, metode (bar), tren per tahun (kolom bertumpuk), metrik per metode (dot plot), tabel perbandingan (kutipan angka di popover), dosen pembimbing, jenis penelitian (pengganti kartu dataset: `data_source` berupa kalimat bebas), celah riset, tanya lanjutan. Setiap chart punya tombol "Tabel". Format menentukan blok yang tampil (`reportBlocksFor`).
    - Laporan disimpan di `messages.report` (jsonb, kolom baru, `scripts/add-message-report.ts`) dan divalidasi `parseReport()` saat dibaca. Halaman `/[id]` membaca riwayat di server (tanpa fetch klien), `?q` dihapus dari URL setelah dikirim, percakapan dibuat di awal permintaan.
    - Diperbaiki sekalian: nomor sitasi jalur Cepat (dulu mulai dari 1 di tiap pencarian), route percakapan tanpa cek pemilik (GET/DELETE/messages), `req.signal` diteruskan ke model dan pencarian, riwayat untuk model diurutkan, Redis yang mati tidak dicoba ulang di setiap panggilan, abstrak hanya diambil untuk halaman hasil (Cepat: token pertama 12,9 → 8,4 dtk; Mendalam: total 41 → ±16 dtk).
    - Uji tanpa browser: `bun scripts/try-report.ts`, `bun scripts/try-agent.ts cepat|mendalam`; pratinjau visual tanpa login: `/dev/report?q=…` (dev saja).
    - Model default `deepseek/deepseek-v4.1-flash` (±$0,0024 per laporan, 30% lebih murah dari Haiku 5.5; token pertama Mendalam ±20 dtk vs ±12 dtk). `google/gemini-2.5-flash` sudah tidak tersedia di OpenRouter (404). Dicoba dan ditolak: Qwen 3.5 Flash (butuh kata "json" di prompt), GPT-5 nano (reasoning tidak bisa dimatikan), DeepSeek v4 Flash 0731 (kadang memilih jawaban biasa untuk pertanyaan laporan). `.env` lokal masih menyebut model lama dan perlu diganti.
    - Dicek di browser (login, ego-browser, 2026-12-12): Mendalam end to end (18 dtk), reload tanpa kirim ulang, pertanyaan lanjutan, dua tema, lebar ponsel, kartu sitasi saat hover.
    - Diperbaiki dari pengecekan itu: pertanyaan pertama "Dihentikan" di dev (Strict Mode membatalkan fetch), kirim saat sesi belum siap hilang ("Memeriksa akun…" macet), Ringkasan yang menceritakan proses alih-alih menjawab, prosa yang membahas tata letak halaman, sitasi mentah "[2][4]" di jawaban yang ditulis dari jawaban sebelumnya (sekarang memakai paper jawaban itu; nomor tanpa paper tidak ditampilkan), angka tabel "86.38%" → "86,4%", "pakai svm", mode composer hilang setelah reload, agent Cepat tidak melihat data pembimbing.
    - Belum: Bagikan, Ekspor, Simpan ke koleksi, "Buka di Literatur review" (belum ada backend). Di ponsel, pilihan composer dock memakan 3 baris; rapatkan nanti.
  - [x] Panel referensi: baris "Referensi · N paper" di bawah jawaban; panel kanan 440px (≥1280px) atau sheet; Dikutip/Semua, urut kecocokan/terbaru, salin sitasi APA, ekspor .txt. Detail per paper (pembimbing, metode, metrik, data) disimpan di laporan; laporan lama tanpa detail tetap tampil.
    - Belum: simpan ke koleksi (menunggu backend koleksi)
  - [x] Jawaban tersusun dinamis (`report/compose.ts`): AI memilih blok per pertanyaan dari katalog (teks, angka kunci, metode, tren, metrik, tabel dengan kolom pilihan, kartu paper, kutipan, pembimbing, jenis penelitian, celah). Satu `streamText` + `Output.object` yang dialirkan; tiap blok diselesaikan di server dari `analyse()` sehingga angka grafik/tabel tidak pernah ditulis AI. Teks hanya boleh memakai angka yang ada di data: jika tidak, ditulis ulang sekali, lalu kalimatnya dipotong. Disimpan sebagai `report.layout` + `headline`; laporan lama tetap memakai tata letak tetap. BAB 2 dan Sitasi tetap memakai penulis biasa.
    - Diukur: blok pertama ±1 dtk setelah mulai menyusun, seluruh tata letak 4–5 dtk (DeepSeek v4.1 Flash)
    - Celah riset diberi batas 25 dtk (pernah macet 5 menit dan menahan jawaban)
    - [x] Cepat juga memakai blok: semua pertanyaan lewat pipeline yang sama (Cepat: 2 kueri, saring 60, maks. 30 paper, maks. 5 blok; Mendalam: maks. 9 blok). Agen alat hanya untuk giliran yang oleh perencana dianggap obrolan (sapaan, menulis ulang jawaban), tetap teks biasa. Diukur: Cepat ±20–25 dtk, sebagian besar pencarian katalog.
    - [x] Perencana: pertanyaan yang diulang, dan pertanyaan baru tentang topik sebelumnya ("topik ini"), sekarang jadi laporan; topik diambil dari percakapan. Menulis ulang jawaban dan sapaan tetap obrolan. Diuji: `bun scripts/try-agent.ts cepat "…" --repeat`.
  - [x] Perbaikan: `get_paper_details` di jalur cepat selalu gagal (`id = ANY(list)`); sekarang `inArray`
  - [x] Langkah riset saat menjawab, jawaban gagal + "Coba lagi"
  - [ ] Latensi pencarian: tiap `search()` ±2–6 dtk, terikat pada perjalanan bolak-balik ke Supabase, bukan kueri (EXPLAIN: 100 ms). Kandidat: region DB/server yang sama, atau RPC satu fungsi.
- [x] 4.2 Literatur review (Ringkasan, Saring, Matriks, Sintesis; Tulis belum didesain)
  - [x] Proyek = satu pertanyaan. Kriteria diusulkan model lalu dirapikan kode (tanpa awalan "Topik:", satu kriteria topik, tahun hanya bila pertanyaan menyebutnya). Hingga 80 kandidat dari semua query (RRF), salinan cetak digabung.
  - [x] Saring: batch 6, tiga jalur paralel saat ruang kerja terbuka; met + kutipan per kriteria, kutipan dicek ada di abstrak; saran dari aturan, bukan model. Masuk/Ragu/Keluar (M, R, K).
  - [x] Matriks: kolom preset dari `paper_attributes` (paper yang belum diperkaya diperkaya saat masuk, disimpan); kolom tambahan diisi model dengan kutipan, cache per instruksi × paper; popover bukti, "Ubah isi", "Tandai benar"; CSV.
  - [x] Sintesis: satu panggilan atas kartu matriks; tema, temuan berbeda, kerangka BAB 2, kelompok metode dan sumber data; nomor paper dicek; peta celah dihitung kode. Berversi (`review_syntheses`), dibuat ulang hanya bila diminta.
  - [x] Tabel aditif: `review_projects`, `review_criteria`, `review_papers`, `criterion_checks`, `extraction_columns`, `extraction_cells`, `review_syntheses` (`scripts/add-review-tables.ts`).
  - [ ] Tulis (BAB 2): menunggu desain. Pilihan alasan saat Keluar, menambah paper ke proyek yang berjalan: belum.
- [x] 4.3 Jelajah katalog: `/jelajah` (state di URL, facet jenis/tahun/prodi/pembimbing, baris ringkas dengan "Kenapa muncul" dari sinyal nyata, pratinjau 400px, strip insight), `/jelajah/[id]` (angka kunci dengan sorotan di abstrak, Kutip APA/IEEE/BibTeX, Posisi di topik, TA mirip), dan Tanpa hasil (celah kata kunci dengan hitungan nyata, opsi melonggarkan filter). Tanpa LLM; semuanya SQL.
  - [x] Filter lanjutan: urutan (`urut=terbaru|terlama`, diurutkan di peringkat SQL sehingga halaman dan abstrak ikut), "Bisa dibuka online" (`online=1`), cari di daftar prodi/pembimbing, nama pembimbing bebas, preset tahun, dialog "Semua filter" dengan draf.
  - [ ] Sisa: hitungan facet jenis/tahun masih memakai filternya sendiri; `report/build.ts` ikut ke bundle klien.
- [x] 4.4 Dosen pembimbing: `/dosen` (cari per topik/topik kanon/prodi, alasan "Kenapa cocok" berangka, Bandingkan 2–3 dosen) dan `/dosen/[name]` (angka, TA per tahun, peta topik × tahun, pola metode, "Cocok denganmu" dari proyek literatur review). Rute `/api/lecturers/*` lama dihapus. Cache `unstable_cache`.
  - [x] Filter dosen: dialog "Filter dosen" (prodi, aktif 2/5 tahun, 10/30/100+ TA, urutan), chip yang bisa dihapus, kosong karena filter punya "Hapus filter". Peringkat dihitung sebelum filter.
  - [ ] Sisa: label topik masih bahasa Inggris (`name_id` kosong); mode topik mengagregasi semua kandidat.
- [x] 4.5 Koleksi: `/koleksi` (rail koleksi, cari, urut, aksi massal, catatan, panel isi koleksi + daftar pustaka APA/BibTeX/CSV + "Mirip, belum disimpan"), satu kontrol "Simpan ke koleksi" dipakai di panel referensi Beranda dan kartu katalog. UI dan API lama `saved-papers`/`collections` dihapus. Indeks unik parsial `saved_papers` tanpa koleksi.
  - [ ] Sisa: dua penghapusan bersamaan bisa melepas paper; rank ganda saat menambah ke proyek review bersamaan (jarang).
- [x] 4.6 Integrasi MCP: kunci per aplikasi (`mcp_keys`, hanya hash + prefiks disimpan, maks 10 aktif), endpoint `/api/mcp` (Streamable HTTP, stateless, batas 60/menit per kunci, 2000/hari per mahasiswa), 4 alat baca-saja (`search_theses`, `get_thesis`, `find_supervisors`, `topic_stats`), pemakaian per hari (`mcp_usage`), halaman `/integrasi-mcp` dengan panduan Claude Code/Desktop/Cursor.
  - [ ] Sisa: batas per IP untuk kunci palsu; cek URL produksi (`NEXT_PUBLIC_APP_URL`).
- [x] 4.7 Akun & onboarding: tabel `user_profiles` (fakultas, prodi dari daftar katalog, angkatan, tahap TA, maks 5 minat), `/api/profile`, onboarding 3 langkah dengan pratinjau langsung (sekali, bisa dilewati), contoh pertanyaan Beranda mengikuti minat, profil satu baris di langkah menulis jawaban (bukan di pencarian), halaman `/akun` (Profil, Studi, Tampilan, Sesi).
  - [ ] Sisa: filter prodi bawaan di pencarian (belum diminta DESIGN.md); `trustedOrigins` hanya :3000.
- [x] 4.8 Biaya dan kuota AI
  - [x] Model dipatok di kode (`DEFAULT_MODEL` di `src/lib/ai/model.ts`), bukan `AGENT_MODEL` (dihapus dari env). OpenRouter diarahkan ke DeepInfra dulu supaya cache prompt DeepSeek kena (±10× lebih murah untuk prefiks yang diulang).
  - [x] Biaya per permintaan: middleware AI SDK mencatat token, token cache, dan `cost` OpenRouter ke `ai_usage` (per mahasiswa × aksi × hari WIB). Tabel aditif `ai_usage`, `ai_ip_usage` (`scripts/add-ai-usage-tables.ts`, sudah dijalankan di produksi).
  - [x] Kuota per hari (reset 00.00 WIB): 10 pertanyaan (4/menit), 3 susun kriteria, 100 paper disaring, 200 sel matriks, 3 sintesis. Batas jaringan = 20× per IP (aman untuk NAT kampus). Anggaran aplikasi `AI_DAILY_BUDGET_USD` (bawaan $2): di 90% susun kriteria dan sintesis ditunda, di 100% semua AI berhenti. MCP tidak memakai LLM, jadi tidak ikut kuota ini (tetap 2000/hari).
  - [x] UI: meter pertanyaan di sidebar, bagian "Kuota AI" di Akun, catatan sisa di composer (bila ≤3), Susun kriteria, Saring, Sintesis; penolakan 429 tampil sebagai pesan kuota (warning), bukan galat.
  - [ ] Sisa: halaman admin biaya harian (sekarang lewat SQL `ai_usage`).

## Catatan

- Switch di popover filter Beranda harus 34×20 (resep direktori), bukan 36×20 seperti di pen.
- Tab Tulis (editor BAB 2) belum didesain.
- Komponen gabungan tanpa kartu direktori (tabel hasil, kartu chart, bar aksi, chip sitasi, popover bukti) hanya ada di `DESIGN.md` §3.
