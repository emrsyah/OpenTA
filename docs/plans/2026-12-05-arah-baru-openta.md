# Arah Baru OpenTA: Northstar, MCP, Cloudflare, dan Enrichment Paper

> Draft 5 Desember 2026. Dokumen ini untuk diskusi dan belum final. Bagian "Pertanyaan terbuka" di akhir perlu dijawab sebelum Fase 3.

## 1. Northstar

**OpenTA membantu mahasiswa Tel-U menemukan dan memakai referensi TA yang relevan, dengan cepat dan dengan sitasi yang benar.**

Prinsipnya *helper*, bukan *platform*. Setiap fitur harus menjawab satu pertanyaan nyata yang muncul saat orang mengerjakan TA. Kalau tidak, fitur itu tidak dibuat.

Ini pertanyaan yang ingin dijawab OpenTA lebih baik daripada Google Scholar atau OPAC perpustakaan:

1. "Topik X sudah pernah diteliti di Tel-U belum? Siapa saja, metodenya apa?"
2. "Kasih aku 5–10 referensi TA yang paling dekat dengan ideku, plus ringkasan bedanya."
3. "Dosen siapa yang cocok jadi pembimbing untuk topik ini?"
4. "Bikinkan tabel perbandingan (metode, dataset, hasil) dari paper-paper ini buat BAB 2."
5. "Kasih sitasinya dalam format yang benar."

### Metrik utama

**Useful answer rate**: persentase sesi yang berakhir dengan user menyimpan paper, menyalin sitasi, atau membuka detail paper.

Metrik pendukung:
- Persentase jawaban dengan citation audit bersih (`citation_audit.is_clean`)
- Jumlah pemanggilan tool MCP per minggu dari klien eksternal
- Retensi mingguan user yang login

### Posisi dibanding Consensus / SciSpace

| | Consensus / SciSpace | OpenTA |
|---|---|---|
| Korpus | Jutaan paper global | Katalog Tel-U: TA, skripsi, tesis, disertasi, jurnal |
| Keunggulan | Skala dan full-text | **Lokal**: dosen pembimbing, prodi, topik yang pernah dikerjakan di kampus |
| Fitur yang diadopsi | Jawaban dengan sitasi, tabel ekstraksi kolom (SciSpace), filter terstruktur | Sama, tapi atributnya sudah diekstrak sebelumnya (lihat §4), jadi cepat dan murah |
| Tidak diadopsi | Consensus Meter (butuh pertanyaan ya/tidak berbasis klaim), chat dengan PDF full-text | Belum ada akses dan hak atas full-text |

### Ruang lingkup

**Dikerjakan:**
- Pencarian dengan jawaban bersitasi (sudah ada)
- **Tabel perbandingan paper** dengan kolom metode, dataset, objek, dan hasil, diekspor ke CSV atau Markdown
- **Cek topik**: "sudah pernah diteliti?" beserta tren per tahun dan metode yang umum dipakai
- Rekomendasi pembimbing berbasis atribut, bukan hanya kecocokan embedding
- Ekspor sitasi (APA/IEEE, BibTeX) dari paper atau koleksi
- **Server MCP**, supaya semua fitur di atas bisa dipakai dari ChatGPT, Claude, dan klien lain

**Dikeluarkan dari roadmap (minimal untuk sekarang):**
- Deep research agent otonom, simulasi eksperimen, multi-agent
- Citation network, karena data referensi antar-paper belum tersedia
- Chat dengan PDF

Rapikan `docs/ROADMAP.md` dan bagian "Planned Features" di README supaya sesuai dengan daftar ini.

---

## 2. Integrasi MCP

### Tujuan

Mahasiswa yang sudah memakai ChatGPT atau Claude bisa menambahkan OpenTA sebagai connector, lalu bertanya "cari TA Tel-U tentang deteksi hoaks pakai IndoBERT" langsung dari sana.

### Arsitektur

- MCP dijalankan sebagai **route di dalam app Next.js yang sama**: `src/app/api/mcp/route.ts`. Alasannya: satu deploy, kode dipakai bersama, dan tidak perlu Worker terpisah. Pisahkan ke Worker sendiri hanya kalau nanti memang perlu.
- Pakai `@modelcontextprotocol/server` (SDK v2) dengan `createMcpHandler`. Handler ini stateless (satu server baru per request), jadi tidak butuh Redis atau session store dan cocok untuk Workers.
- **Refactor dulu:** pindahkan logika dari `src/lib/ai/tools.ts` dan `src/lib/ai/retriever.ts` ke lapisan layanan, misalnya `src/lib/research/`. Agent chat di web dan server MCP sama-sama memanggil lapisan ini, sehingga tidak ada dua implementasi yang bisa saling menyimpang.

```
src/lib/research/        ← logika inti (search, detail, similar, stats, cite)
  ├─ used by src/lib/ai/tools.ts      (agent di web)
  └─ used by src/app/api/mcp/route.ts (MCP untuk klien eksternal)
```

### Tool MCP v1 (read-only, data publik)

| Tool | Input | Output |
|---|---|---|
| `search_papers` | `query`, `filters?` (tipe, tahun, prodi, topik canon, metode), `limit` | Daftar paper ringkas: id, judul, penulis, tahun, atribut utama, URL OpenTA |
| `get_paper` | `id` | Metadata lengkap, abstrak, atribut hasil enrichment |
| `find_similar` | `id`, `limit` | Paper serupa (embedding ditambah overlap atribut) |
| `topic_overview` | `topic` atau `query` | Jumlah TA, tren per tahun, metode/dataset terbanyak, dosen yang sering membimbing |
| `find_supervisors` | `topic` | Dosen beserta jumlah bimbingan relevan dan contoh judulnya |
| `cite` | `ids[]`, `style` (apa/ieee/bibtex) | String sitasi |

Aturan output:
- Setiap paper menyertakan `url` ke halaman OpenTA, supaya ada atribusi dan trafik kembali ke situs.
- Output dibuat ringkas: abstrak dipotong di `search_papers`, versi lengkap hanya lewat `get_paper`. Ini menghemat konteks LLM klien.
- Deskripsi tool ditulis dalam bahasa Inggris dan menyebut bahwa korpusnya katalog Telkom University, supaya model klien tahu kapan harus memakai tool ini.
- **Perlu dicek ulang saat implementasi:** kompatibilitas dengan connector ChatGPT. Mode deep research ChatGPT dulu mensyaratkan tool bernama `search` dan `fetch`. Kalau aturan itu masih berlaku, tambahkan dua alias tersebut.

### Auth: bertahap

1. **v1, tanpa login.** Tool read-only atas data katalog dilindungi rate limit per IP (Cloudflare Rate Limiting binding), karena setiap query memanggil Voyage dan ada biaya. *Syarat:* data katalog memang boleh diakses publik lewat API (lihat Pertanyaan terbuka).
2. **v2, OAuth.** Pakai plugin `@better-auth/mcp`, yang membuat app better-auth yang sudah ada menjadi authorization server OAuth 2.1 untuk klien MCP. Route dibungkus `requireMcpAuth`. Tool yang ditambahkan di v2: `list_saved_papers`, `save_paper`, `list_collections`, dan `export_collection`. Halaman login dan consent perlu dibuat.

### Definition of done v1

- [ ] Bisa ditambahkan sebagai custom connector di Claude dan ChatGPT, lalu keenam tool bisa dipanggil
- [ ] Rate limit aktif dan memberi respons error yang jelas
- [ ] Logging per tool (nama tool, latency, jumlah hasil) untuk mengukur pemakaian
- [ ] Halaman `/mcp` di situs berisi cara menambahkan connector, URL, dan contoh prompt

---

## 3. Migrasi Deploy ke Cloudflare

### Target

- **App:** Next.js 16 di Cloudflare Workers lewat `@opennextjs/cloudflare`. Adapter ini memakai runtime Node.js; runtime Edge tidak didukung.
- **DB:** tetap di Supabase Postgres + pgvector, diakses lewat **Hyperdrive** (connection pooling di sisi Cloudflare).
- **Plan:** kemungkinan besar butuh **Workers Paid**. Batas ukuran Worker 3 MiB gzip di plan free dan 10 MiB di plan paid, sementara app ini membawa streamdown, mermaid, dan lainnya. Ukuran pastinya dicek dengan `wrangler deploy --dry-run`.

### Yang harus diubah di kode

| Lokasi | Masalah | Perubahan |
|---|---|---|
| `src/db/index.ts` | Pool `postgres(...)` dibuat di level modul dengan `max: 10` dan membaca `DATABASE_URL` saat import | Buat client per request dari `env.HYPERDRIVE.connectionString` lewat `getCloudflareContext()`, dengan pool kecil. Hyperdrive yang menangani pooling. |
| `src/lib/ai/session-memory.ts` | `ioredis` memakai koneksi TCP Redis dan Redis bersifat opsional | **Hapus Redis**, cukup pakai Postgres. Riwayat chat sudah dikirim dari client dan disimpan di tabel `messages`. Kalau nanti perlu cache, pakai Workers KV. |
| `src/app/opengraph-image.tsx` | `export const runtime = "edge"` | Hapus baris itu (OpenNext hanya menjalankan runtime Node) |
| `src/app/layout.tsx` | `@vercel/analytics` | Ganti dengan Cloudflare Web Analytics (script beacon) atau hapus |
| `render.yaml`, `bun`/`package-lock.json` | Konfigurasi deploy lama dan lockfile yang tidak sinkron | Hapus `render.yaml`, pilih **satu** package manager, dan regenerasi lockfile |
| `src/lib/env.ts` | Validasi env | Tambahkan binding (`HYPERDRIVE`, `RATE_LIMITER`, KV bila dipakai) dan tipe `CloudflareEnv` hasil `wrangler types` |
| `export const maxDuration = 300` | Ini konfigurasi khusus Vercel | Tidak berpengaruh di Workers. Uji bahwa stream agent yang panjang (lebih dari 60 detik) tetap jalan; sebagian besar waktunya menunggu I/O ke LLM, bukan CPU. |

### Langkah

1. Tambahkan `@opennextjs/cloudflare` dan `wrangler`, buat `wrangler.jsonc` dan `open-next.config.ts`, lalu tambahkan script `preview` dan `deploy`
2. Buat Hyperdrive yang mengarah ke Supabase (pakai connection string langsung, bukan pooler transaction mode), lalu refactor `src/db/index.ts`
3. Hapus Redis dan runtime edge, ganti analytics
4. Siapkan secrets di Cloudflare (`OPENROUTER_API_KEY`, `VOYAGE_API_KEY`, `EXA_API_KEY`, `BETTER_AUTH_SECRET`, `GOOGLE_*`)
5. Perbarui `BETTER_AUTH_URL` dan redirect URI Google OAuth ke domain baru
6. Deploy preview, lalu uji: login, chat streaming, browse, cari-dosen, saved papers, OG image
7. Pindahkan domain. Biarkan Vercel tetap hidup sekitar seminggu sebagai fallback, lalu matikan.

---

## 4. Enrichment Paper: Lebih dari Embedding

### Masalah sekarang

Retrieval hanya mengandalkan cosine similarity embedding atas judul dan abstrak, ditambah fallback ILIKE yang mencocokkan seluruh string query. Akibatnya:
- Tidak bisa memfilter atau mengelompokkan berdasarkan topik, metode, atau dataset
- Pertanyaan seperti "berapa TA tentang X per tahun?" tidak bisa dijawab
- Konteks yang dikirim ke LLM berupa abstrak mentah, jadi boros dan sulit dibandingkan
- Tabel perbandingan harus dibuat ulang oleh LLM setiap kali

### Solusi: ekstraksi atribut terstruktur, dikerjakan sekali di depan

Setiap paper (prioritas tipe TA, skripsi, tesis, dan disertasi) diproses sekali oleh LLM. Hasilnya atribut terstruktur yang **dibatasi ke canon** (taksonomi yang kita punya), bukan teks bebas.

#### Atribut yang diusulkan

| Atribut | Tipe | Catatan |
|---|---|---|
| `canon_topic_ids` | FK ke `canon_topics`, 1–3 | **Wajib dipilih dari canon.** Model tidak boleh mengarang topik. |
| `research_type` | enum | eksperimen, pengembangan sistem/R&D, studi kasus, survei/kuantitatif, kualitatif, SLR |
| `problem` | text pendek | 1 kalimat: masalah yang diselesaikan |
| `methods` | text[] dinormalisasi | Contoh: "IndoBERT", "CNN", "AHP", "SERVQUAL". Ada tabel alias supaya "Naive Bayes" dan "NB" menjadi satu. |
| `dataset_or_object` | text | Dataset, atau objek/lokus penelitian (perusahaan, wilayah) |
| `metrics_results` | text pendek | Contoh: "akurasi 92%" (hanya bila tertulis di abstrak) |
| `keywords_norm` | text[] | Kata kunci yang dinormalisasi |
| `language` | enum | id / en |
| `confidence` | float | Skor dari model, dipakai untuk menandai hasil yang perlu dicek |

Pembimbing sudah ada di kolom `editor`; pakai `parseEditorField` yang sudah tersedia dan simpan sebagai relasi yang rapi.

#### Skema DB (tambahan)

```
canon_topics        (id, parent_id, name_id, name_en, description, path)
paper_attributes    (catalog_id PK/FK, research_type, problem, methods text[],
                     dataset_or_object, metrics_results, keywords_norm text[],
                     language, confidence, model, prompt_version, enriched_at)
paper_topics        (catalog_id, canon_topic_id, rank)          -- many-to-many
method_aliases      (alias, canonical)                          -- normalisasi metode
paper_supervisors   (catalog_id, lecturer_name_norm)            -- dari kolom editor
```

Tambahkan juga kolom `tsvector` (konfigurasi `indonesian`) di `catalog` untuk full-text search.

#### Pipeline

1. **Pilih batch**: paper yang belum diproses atau yang `prompt_version` < versi terbaru
2. **Ekstraksi**: LLM dengan output terstruktur (JSON schema/Zod). `canon_topic_ids` berupa enum dari daftar canon. Pakai model murah, dan Batch API kalau provider menyediakannya.
3. **Validasi dan normalisasi**: tolak ID canon yang tidak valid, petakan metode lewat `method_aliases`, tandai `confidence` rendah untuk dicek manual
4. **Simpan**, lalu perbarui embedding bila teks sumbernya berubah
5. **Eval**: buat *gold set* sekitar 100 paper yang dilabeli manual, lalu ukur akurasi topik dan metode setiap kali prompt atau model diganti. Prompt baru tidak dipakai sebelum lolos eval.

Pipeline ini dijalankan sebagai **skrip batch** (`scripts/enrich.ts`) dari lokal atau CI, bukan bagian dari request web. Kalau nanti perlu otomatis untuk paper baru, pindahkan ke Cloudflare Workflows atau Cron Trigger.

Biaya: `jumlah paper × (token prompt + abstrak + output) × harga model`. Hitung setelah jumlah paper per tipe diketahui; jalankan dulu pada 200 paper untuk mengukur biaya per paper.

#### Pemakaian hasil enrichment

| Fitur | Cara |
|---|---|
| **Hybrid search** | Gabungkan skor pgvector dan full-text (`tsvector`) dengan RRF, lalu terapkan filter atribut. Ini juga menggantikan fallback ILIKE yang lemah. |
| **Filter dan facet di `/browse`** | Topik canon, metode, tipe riset, tahun, pembimbing |
| **Tabel perbandingan** | Langsung dari `paper_attributes` tanpa panggilan LLM. LLM hanya menulis paragraf sintesis di atasnya. |
| **Cek topik / `topic_overview`** | Query agregasi: jumlah per tahun, metode terbanyak, pembimbing terbanyak |
| **Rekomendasi pembimbing** | Agregasi `paper_topics × paper_supervisors`, lebih dapat diandalkan daripada embedding saja |
| **Konteks RAG** | Kirim "kartu paper" terstruktur ke agent, bukan abstrak 500 karakter. Lebih hemat token dan lebih mudah dibandingkan. |
| **MCP** | Semua tool di §2 memakai data ini |

---

## 5. Halaman Hasil Riset (pola ADACareer Hire)

Acuan UI: halaman "Hasil pencarian kandidat" di ADACareer Hire. Polanya dipakai ulang, tapi yang dicari paper, bukan kandidat. Halaman ini menjadi **pusat produk**. Ketiga mode di bawah bermuara ke halaman ini.

### Tiga mode, satu tempat hasil

| Mode | Masuk dari | Hasilnya |
|---|---|---|
| **Agent riset** (chat fleksibel, sudah ada) | Pertanyaan bebas di chat | Jawaban bersitasi. Paper yang dipakai bisa dibuka sebagai *result set* di halaman hasil ("Lihat 12 paper dalam tabel"). |
| **Paper search** | Kalimat bebas di kotak pencarian, misalnya "deteksi hoaks bahasa Indonesia pakai deep learning, 2020 ke atas" | Halaman hasil: tabel dengan kriteria, kolom atribut, filter |
| **Literature review** | Tombol "Tinjau satu per satu" dari halaman hasil, atau koleksi yang sudah ada | Status screening per paper (masuk/keluar beserta alasannya), tabel sintesis, draf BAB 2, dan ekspor sitasi |

### Pemetaan elemen dari Hire ke OpenTA

| Di Hire | Di OpenTA | Sumber data |
|---|---|---|
| Judul = query bahasa natural | Sama | Input user |
| "30 kandidat cocok · 3 kriteria wajib · Ubah kriteria" | "42 paper cocok · 3 kriteria wajib · Ubah kriteria". Query dipecah LLM menjadi kriteria yang bisa diedit, contoh: *topik deteksi hoaks*, *metode deep learning*, *tahun ≥ 2020* | LLM sekali per query, menghasilkan `criteria[]` |
| Bar "Semua terbukti 23 / belum ada di CV 7 · bukti dari CV" | "Semua kriteria terbukti di abstrak 30 / sebagian 12 · bukti dari abstrak" | Hasil cek kriteria per paper |
| Tab Hasil / Wawasan | **Hasil** / **Wawasan**. Wawasan berisi tren per tahun, metode dan dataset terbanyak, pembimbing terbanyak, dan celah topik | Agregasi `paper_attributes` (§4) |
| Chip cepat (Bandung 6, 2–4 tahun 15) | Facet otomatis dari hasil, misalnya: Skripsi 28, Tesis 9, Informatika 20, 2023–2025 18, IndoBERT 7 | Atribut terstruktur |
| Saring | Filter lengkap: tipe, tahun, prodi, topik canon, metode, tipe riset, pembimbing | Atribut terstruktur |
| **Tambah kolom AI** | User menulis kolom sendiri, misalnya "Dataset yang dipakai" atau "Keterbatasan penelitian". AI mengisinya per paper beserta kutipan bukti dari abstrak (gaya SciSpace) | LLM per (paper, kolom), di-cache |
| Unduh | CSV, Markdown (tabel BAB 2), BibTeX, APA/IEEE | |
| Kartu / Tabel | Sama | |
| **Tinjau satu per satu** | Mode screening literature review: satu paper per layar dengan abstrak, bukti tiap kriteria, dan tombol Masuk/Keluar/Ragu (shortcut keyboard) | Tersimpan di koleksi |
| Kolom: Kandidat (nama, badge level, jabatan) | **Paper**: judul, badge tipe (Skripsi/Tesis/Jurnal), penulis · prodi | `catalog` |
| Kecocokan (Sangat cocok / Kurang cocok) | Sama, dengan nilai skor gabungan dari retrieval dan kriteria | Hybrid search + cek kriteria |
| Kriteria wajib di CV (bar 3/3) | **Kriteria terpenuhi** (bar 3/3). Hover menampilkan kutipan bukti untuk tiap kriteria | Cek kriteria |
| Sumber (ikon LinkedIn) | Ikon repositori Tel-U / tautan PDF | `catalog` |
| Lokasi, Pengalaman, Pendidikan | **Tahun**, **Metode**, **Dataset/objek**, **Pembimbing**, **Hasil** | `paper_attributes` |

### Komponen teknis baru

1. **Pemecah query menjadi kriteria.** LLM menerima query dan mengembalikan `{ criteria: [{ id, label, kind: "topic"|"method"|"year"|"type"|"free", hard: boolean, filter? }] }`. Kriteria yang bisa diubah menjadi filter SQL (tahun, tipe, prodi, topik canon) langsung dipakai sebagai filter. Sisanya dicek oleh LLM.
2. **Cek kriteria per paper.** Untuk 50 kandidat teratas hasil hybrid search, satu panggilan LLM per paper (atau batch 10 paper per panggilan) menghasilkan `{ criterion_id, met: "yes"|"partial"|"no", evidence_quote }`. Kutipan **wajib** diambil verbatim dari abstrak; kalau tidak ditemukan di abstrak, statusnya otomatis `no`. Pola ini sama dengan citation audit yang sudah ada. Hasilnya di-stream ke tabel supaya baris terisi bertahap.
3. **Kolom AI.** Tabel `ai_columns (id, result_set_id, prompt)` dan `ai_cells (column_id, catalog_id, value, evidence_quote, status)`. Cache dengan kunci `hash(prompt) + catalog_id` supaya kolom yang sama tidak dihitung ulang.
4. **Result set.** Tabel `result_sets (id, user_id?, query, criteria jsonb, created_at)` dan `result_set_items (result_set_id, catalog_id, score, criteria_results jsonb, screening_status, screening_note)`. URL bisa dibagikan: `/riset/[id]`. Literature review cukup memakai result set yang disimpan, atau dihubungkan ke `collections` yang sudah ada.
5. **Biaya.** Cek kriteria untuk 50 paper dengan model murah per pencarian. Batasi untuk user tanpa login, misalnya hanya 20 paper teratas yang dicek dan sisanya diurutkan berdasarkan skor retrieval saja.

### Prasyarat

Kolom Metode, Dataset, Pembimbing, facet, dan tab Wawasan bergantung pada enrichment di §4. Kriteria dan kolom AI bisa jalan tanpa enrichment karena langsung membaca abstrak, tapi akan lebih lambat dan lebih mahal.

---

## 6. Urutan Kerja

| Fase | Isi | Kenapa urutan ini |
|---|---|---|
| **0. Beres-beres** | Perbarui README (masih menyebut DSPy/LangChain), satukan lockfile, hapus duplikasi `/api/chat` dan `/api/chat/ai`, perbaiki filter `author` yang belum benar-benar memfilter, tampilkan error stream ke user | Fondasi yang bersih sebelum pindah platform |
| **1. Cloudflare** | §3 | MCP dan semua yang berikutnya langsung berjalan di platform akhir |
| **2. Refactor dan MCP v1** | Lapisan `src/lib/research/`, lalu tool `search_papers`, `get_paper`, `find_similar`, `cite` | Cepat dipakai orang dan sudah memberi data pemakaian |
| **3. Canon dan enrichment** | Skema, pipeline, gold set, hybrid search | Fondasi untuk fitur yang paling berguna |
| **4a. Halaman hasil v1** | §5 tanpa enrichment: pemecah kriteria, cek kriteria dengan bukti, tabel/kartu, result set, unduh. Bisa dikerjakan paralel dengan Fase 3. | Inti produk, langsung terasa bedanya dengan pencarian biasa |
| **4b. Halaman hasil v2** | Kolom atribut dari enrichment, facet chip, tab Wawasan, Tambah kolom AI, "Lihat dalam tabel" dari chat agent | Butuh hasil Fase 3 |
| **4c. Literature review** | Tinjau satu per satu (screening), tabel sintesis, draf BAB 2, ekspor | Dibangun di atas result set |
| **5. MCP v2 (OAuth)** | `@better-auth/mcp`, tool saved papers dan koleksi | Hanya jika v1 terbukti dipakai |

---

## 7. Pertanyaan Terbuka

1. **Canon itu bentuknya apa?** Taksonomi bidang per prodi, daftar topik dari perpustakaan, atau buatan sendiri? Formatnya apa (CSV, sheet, JSON), dan berapa level kedalamannya?
2. **Hak data.** Apakah katalog Tel-U boleh diakses publik lewat API/MCP tanpa login? Kalau ragu, MCP v1 langsung pakai OAuth (Fase 5 dimajukan).
3. **Cakupan abstrak.** Berapa persen paper TA yang punya `abstract` dan tidak hanya `subject`? Kalau rendah, kualitas enrichment terbatas dan perlu sumber teks lain.
4. **Budget.** Kisaran budget bulanan untuk Workers Paid, Voyage, dan LLM enrichment satu kali ditambah inferensi chat?
5. **Supabase tetap dipakai?** Asumsi dokumen ini: ya (pgvector dan auth tables), diakses lewat Hyperdrive.
