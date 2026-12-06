# Usulan arsitektur data dan AI

> Draf 6 Desember 2026, untuk direview user (TODO 3.2). Belum ada kode backend yang ditulis.
> Melanjutkan `2026-12-05-arah-baru-openta.md`. Bagian yang masih berlaku dirujuk, tidak diulang.
> Yang berubah dari dokumen itu: desain baru memakai **proyek Literatur review** (bukan `result_sets`), mode **Mendalam** dengan laporan + chart, **kunci MCP per aplikasi**, dan **profil onboarding**.

## 0. Prinsip

1. **Angka datang dari SQL, bukan dari LLM.** Chart, jumlah, facet, "1 dari 42 paper", alur seleksi: semuanya query agregasi. LLM hanya menulis kalimat di atas angka itu.
2. **Setiap klaim dari abstrak punya kutipan verbatim**, dan server memeriksa kutipan itu memang ada di abstrak. Kalau tidak ada, statusnya jadi "tidak disebut di abstrak", tidak ditebak. Polanya sama dengan `citation-audit.ts`.
3. **Diekstrak sekali, dipakai di mana-mana.** Atribut paper dihitung di pipeline batch, bukan per request.
4. **Satu lapisan layanan.** `src/lib/research/` dipakai oleh web, agent, dan MCP (arah-baru §2).
5. **Jumlah tidak disimpan.** Hitungan (masuk + keluar + ragu + belum = ditemukan) selalu diturunkan dari baris, jadi tidak bisa tidak konsisten.

## 1. Langkah pertama: audit data (wajib sebelum yang lain)

Banyak keputusan di bawah bergantung pada isi tabel `catalog`, yang belum bisa dilihat karena lokal tidak punya `DATABASE_URL`. Skrip `scripts/audit-catalog.ts` (read-only) melaporkan:

- jumlah per `catalog_type`, dan per tipe: % punya `abstract` (bukan cuma `subject`), % punya `embedding`, panjang abstrak median
- % baris `editor` yang berhasil di-parse `parseEditorField`, dan jumlah dosen unik setelah normalisasi
- apakah program studi bisa diturunkan dari kolom yang ada (`subject`, `classification_number`, `catalog_number`, `publisher`)
- index yang sudah ada di kolom `embedding` (HNSW/IVFFlat atau belum ada)

Hasilnya menentukan cakupan enrichment, biaya, dan apakah filter prodi bisa dibuat.

## 2. Retrieval: hybrid search

**Sekarang:** cosine pgvector (Voyage `voyage-4-lite`, 1024 dim) atas judul + abstrak, lalu fallback `ILIKE` dengan seluruh query sebagai satu string. Fallback ini hampir selalu kosong untuk kalimat panjang.

**Usulan:**

| Lapisan | Isi |
| --- | --- |
| Full-text | Kolom generated `search_tsv` = `to_tsvector('indonesian', title ‖ abstract ‖ subject)` dengan bobot A/B/C + index GIN. Menggantikan `ILIKE`. |
| Vektor | Tetap Voyage + pgvector (tidak ada alasan pindah). Pastikan ada index HNSW `vector_cosine_ops`. |
| Gabungan | RRF (reciprocal rank fusion) dua daftar top-100 di satu query SQL, lalu filter terstruktur (jenis, tahun, prodi, pembimbing, "harus menyebut"). |
| Rerank (opsional) | Voyage rerank untuk top-50 di mode Mendalam dan Literatur review. Model dan harga dicek saat implementasi. Cepat tidak memakai rerank. |
| Facet | Query `GROUP BY` atas himpunan hasil yang sama: jumlah per jenis, tahun (histogram), prodi, pembimbing, metode. Dipakai Jelajah dan popover filter ("±N paper cocok"). |

`searchPapers()` dipindah ke `src/lib/research/search.ts` dengan satu signature untuk semua pemakai:
`search({ query, filters, limit, rerank? }) → { items: PaperCard[], total, facets? }`.

`PaperCard` = data katalog + atribut enrichment (§3) yang dipotong. Ini yang dikirim ke LLM, bukan abstrak mentah, supaya hemat token.

## 3. Enrichment paper + angka kunci

Mengikuti arah-baru §4 (pipeline batch `scripts/enrich.ts`, output terstruktur Zod, `prompt_version`, gold set ±100 paper, eval sebelum prompt baru dipakai), dengan perubahan berikut.

### 3.1 Tabel `paper_attributes` (1 baris per paper)

| Kolom | Tipe | Catatan |
| --- | --- | --- |
| `catalog_id` | PK/FK | |
| `research_type` | enum | eksperimen, pengembangan sistem, studi kasus, survei/kuantitatif, kualitatif, SLR |
| `problem` | text | 1 kalimat |
| `methods` | text[] | dinormalisasi lewat `method_aliases` |
| `data_source` | text | dataset atau objek/lokus. Dipakai sumbu "sumber data" di peta celah |
| `findings` | text | 1 kalimat takeaway (kolom "takeaway" di tabel hasil) |
| `key_figures` | jsonb | lihat 3.2 |
| `keywords_norm` | text[] | |
| `language` | enum id/en | |
| `confidence` | real | rendah → tidak tampil sebagai fakta, masuk antrian cek |
| `model`, `prompt_version`, `enriched_at` | | |

**Topik canon ditunda.** Belum ada sumber canon (pertanyaan terbuka arah-baru §7.1). v1 cukup dengan `methods`, `data_source`, `keywords_norm`, dan klaster embedding untuk "topik dekat". Tabel `canon_topics`/`paper_topics` ditambahkan begitu sumbernya jelas, tanpa mengubah tabel lain.

### 3.2 Angka kunci dari abstrak

```ts
key_figures: Array<{
  metric: string;      // "F1", "akurasi", "MAPE", "ukuran data"
  value: number;       // 0.89
  display: string;     // "0,89" / "92%" persis seperti di abstrak
  context?: string;    // "pada 12.000 tweet"
  quote: string;       // kalimat verbatim dari abstrak
}>
```

Validasi server, satu per angka: `quote` harus substring abstrak (setelah normalisasi spasi), dan `display` harus muncul di dalam `quote`. Angka yang gagal dibuang, tidak diperbaiki. `metric` dinormalisasi ke daftar pendek (F1, akurasi, presisi, recall, MAPE, RMSE, R², ukuran data, responden) supaya dot plot "posisi F1 di topik" membandingkan hal yang sama.

Dipakai di: chip angka (Jelajah, Koleksi, Detail TA), kartu Angka kunci (laporan Mendalam), dot plot, kolom bawaan di Matriks.

### 3.3 Dosen

```
lecturers          (id, name_norm unique, display_name, centroid vector(1024), updated_at)
paper_supervisors  (catalog_id, lecturer_id, position smallint)   -- dari kolom editor
lecturer_stats     materialized view: per dosen × tahun jumlah TA, metode teratas,
                   data teratas (join paper_attributes); di-refresh setelah enrich
```

- `centroid` = rata-rata embedding TA bimbingannya. Dipakai untuk "cocok dengan topik/proyekmu" (cosine dengan query, pertanyaan proyek, atau minat profil), lalu digabung dengan jumlah TA relevan. Rekomendasi tidak hanya dari embedding.
- **Kelompok keahlian (KK)** dan publikasi tidak ada di data katalog. Jangan ditampilkan sampai ada sumbernya. Publikasi web bisa tetap lewat Exa seperti sekarang, dengan label sumber yang jelas.

## 4. Literatur review

Satu proyek = satu pertanyaan riset. Tabel baru (semua `user_id` dari better-auth, `on delete cascade`):

```
review_projects    (id, user_id, title, question, origin jsonb {kind: beranda|koleksi|celah|kosong, ref},
                    created_at, updated_at)
review_criteria    (id, project_id, position, label, kind topic|method|free|year|type,
                    required bool, filter jsonb)          -- year/type = filter SQL, tidak dicek LLM
review_papers      (project_id, catalog_id, added_via search|koleksi|manual, retrieval_score,
                    decision pending|include|maybe|exclude, exclude_reason text, note text,
                    suggestion include|maybe|exclude, decided_at)     PK (project_id, catalog_id)
criterion_checks   (project_id, catalog_id, criterion_id, met yes|partial|no, quote, note,
                    model, prompt_version, checked_at)
extraction_columns (id, project_id, position, label, instruction, value_kind text|number|list,
                    preset key nullable)                  -- preset = isi dari paper_attributes
extraction_cells   (column_id, catalog_id, value text, value_num real, quote,
                    status filling|needs_check|verified|not_in_abstract,
                    edited_by_user bool, cache_key, updated_at)
review_syntheses   (project_id, version, themes jsonb, conflicts jsonb, outline jsonb, created_at)
review_events      (id, project_id, kind, payload jsonb, at)    -- "Aktivitas", "Tersimpan · waktu"
```

Alur:

1. **Buat proyek.** LLM memecah pertanyaan jadi kriteria awal (bisa diedit). Kriteria jenis/tahun langsung jadi filter. Hybrid search + rerank → kandidat masuk `review_papers` sebagai `pending`.
2. **Saring.** Untuk setiap kandidat, satu panggilan model murah (batch ±10 paper per panggilan) mengisi `criterion_checks` dengan kutipan tervalidasi. `suggestion` diturunkan dengan **aturan**, bukan LLM: semua wajib terbukti → masuk; ada wajib yang `no` → keluar; sisanya → ragu. Jadi teks "2 dari 3 kriteria wajib terbukti" selalu cocok dengan badge. Keputusan akhir tetap di tangan user. "Mirip dengan keputusanmu sebelumnya" = tetangga embedding terdekat di antara paper yang sudah diputuskan, tanpa LLM.
3. **Matriks.** Kolom preset (Metode, Data, Angka kunci, Temuan) dibaca dari `paper_attributes`: instan, gratis, status `verified` bila confidence tinggi. Kolom buatan user diisi LLM per (paper, kolom) dan di-stream ke sel (`filling` → `needs_check`). `cache_key = hash(instruction, catalog_id, prompt_version)`, jadi kolom sama di proyek lain tidak dihitung ulang. "Tandai benar" → `verified`; "Ubah isi" → `edited_by_user`.
4. **Sintesis.** Peta celah = `COUNT` paper `include` per (metode × sumber data) dari matriks: SQL. Tema dan "temuan yang berbeda" = satu panggilan LLM atas kartu paper yang masuk, setiap tema wajib menyebut `catalog_id` pendukungnya (dicek ada di proyek). Disimpan berversi; dihitung ulang hanya bila user minta setelah daftar masuk berubah.
5. **Tulis (BAB 2).** Belum didesain. Kerangka dari `review_syntheses.outline`; editornya diputuskan nanti.

`saved_papers`/`collections` tetap. Menambahkan paper dari koleksi ke proyek cukup menyalin `catalog_id` ke `review_papers` (`added_via = koleksi`).

## 5. Beranda: mode Cepat dan Mendalam

| | Cepat (±10 dtk) | Mendalam (±1 mnt) |
| --- | --- | --- |
| Bentuk | Agent sekarang (`streamText` + tool), dirapikan | **Pipeline tetap 6 langkah**, bukan agent bebas |
| Retrieval | hybrid top-10, tanpa rerank | hybrid per sub-query → ±50 unik → rerank top-30 |
| Keluaran | Jawaban singkat + chip sitasi | Laporan terstruktur (blok JSON) |

Langkah Mendalam, sama dengan kartu "Langkah riset" (angka di tiap langkah nyata dari hasil langkah itu):

1. Pahami pertanyaan → kriteria + 2–4 sub-query (LLM, output terstruktur)
2. Cari di katalog → "Menemukan 128 kandidat" (SQL)
3. Saring relevansi → rerank + cek kriteria cepat top-30 (model murah)
4. Baca atribut → `paper_attributes`; paper yang belum di-enrich diisi saat itu juga
5. Hitung statistik → agregasi SQL: tahun, metode, data, dosen, sebaran angka kunci, matriks celah
6. Tulis laporan → LLM menulis ringkasan, prosa, dan narasi celah **dengan data langkah 5 sebagai input**, lalu citation audit

Laporan disimpan sebagai blok bertipe (`summary`, `key_figures`, `chart` {spec + rows dari SQL}, `comparison_table`, `lecturers`, `datasets`, `gaps`, `prose`), dirender komponen sesuai DESIGN.md §3. LLM tidak pernah menghasilkan angka chart. Format "Jawaban singkat" hanya memakai `summary` + `prose`.

Ketahanan: `research_runs (id, conversation_id, mode, status, current_step, input jsonb, error)` dan `research_steps (run_id, step, status, output jsonb, started_at, finished_at)`. "Coba lagi" melanjutkan dari langkah terakhir yang gagal, tidak mengulang dari awal. Tabel `messages` menyimpan `run_id` dan blok laporan (kolom `blocks jsonb`).

Model: tetap OpenRouter, dua slot env: `MODEL_FAST` (ekstraksi, cek kriteria, Cepat) dan `MODEL_WRITER` (laporan Mendalam, sintesis). Nilai default diputuskan setelah uji biaya.

Sumber "Koleksi saya" = filter `catalog_id IN (koleksi user)` di langkah 2. "PDF yang diunggah" **tidak** di v1 (tidak ada parsing file dan hak penyimpanan); menu itu tetap ditandai usulan.

## 6. Integrasi MCP

Mengikuti arah-baru §2 (route `src/app/api/mcp/route.ts`, SDK MCP stateless, enam tool read-only), dengan satu perubahan: **auth v1 = kunci per aplikasi**, karena desain menampilkan kunci per aplikasi, switch per tool, dan pemakaian per aplikasi. Ini juga menghapus ketergantungan pada jawaban "apakah katalog boleh publik tanpa login".

```
mcp_keys      (id, user_id, app_label, key_prefix, key_hash, created_at, last_used_at, revoked_at)
mcp_tool_prefs(user_id, tool, enabled)        -- tool tulis mati secara bawaan
mcp_calls     (id, key_id, tool, latency_ms, result_count, ok, at)   -- untuk chart pemakaian
```

- Kunci hanya ditampilkan sekali saat dibuat; yang disimpan hash-nya. Cek dulu apakah plugin API key better-auth cukup sebelum menulis sendiri (Context7 saat implementasi).
- Rate limit per kunci.
- Tool tulis (`save_paper`, `list_collections`, `add_to_project`) baru setelah v1 terbukti dipakai. OAuth (`@better-auth/mcp`) tetap rencana v2.

## 7. Profil dan onboarding

```
user_profiles (user_id PK, faculty, study_program, cohort_year smallint,
               stage enum belum_ada_topik|cari_topik|proposal|penelitian|menulis,
               interests text[], interests_embedding vector(1024),
               onboarded_at, skipped_at)
```

Dipakai untuk: filter prodi bawaan di Beranda dan Jelajah, contoh pertanyaan dan tugas awal sesuai tahap, "Cocok denganmu" (cosine `interests_embedding` dengan paper atau `centroid` dosen), paper awal di Koleksi kosong, kartu "Dari isian Studi" di Akun. Semua field boleh kosong; tanpa profil, layar memakai default umum (bukan data palsu).

Daftar fakultas/prodi butuh sumber kanonik (pertanyaan 3 di bawah).

## 8. Urutan kerja yang diusulkan

| # | Isi | Membuka |
| --- | --- | --- |
| A | Audit data (§1) | semua keputusan cakupan |
| B | `src/lib/research/` + hybrid search + facet (§2) | Beranda Cepat, Jelajah |
| C | Enrichment v1 di 200 paper → ukur biaya + gold set → sisa korpus (§3) | angka kunci, Matriks preset, dosen, Mendalam |
| D | Tabel dosen + `lecturer_stats` (§3.3) | Dosen pembimbing |
| E | Fitur sesuai TODO §4, masing-masing membawa tabelnya sendiri: Beranda (runs/steps, §5) → Literatur review (§4) → Jelajah → Dosen → Koleksi → MCP (§6) → Akun & onboarding (§7) | |

Migrasi Cloudflare (arah-baru §3) tidak memblokir urutan ini. Kode baru menghindari state level modul supaya pindahnya tetap mudah.

## 9. Perlu keputusan user

1. **Akses DB.** Boleh saya dapat `DATABASE_URL` (cukup read-only / branch dev) untuk audit dan pengembangan lokal? Tanpa itu, langkah A–D tidak bisa diverifikasi.
2. **Canon topik.** Setuju v1 tanpa canon (metode + data + kata kunci + klaster), dan canon ditambah nanti?
3. **Prodi.** Ada daftar resmi fakultas/prodi, dan apakah prodi tiap TA bisa diketahui dari data (hasil audit akan menjawab sebagian)?
4. **MCP.** Setuju v1 langsung pakai kunci per aplikasi (butuh login), bukan anonim + rate limit IP?
5. **Budget model.** Kisaran biaya bulanan untuk LLM (enrichment satu kali + Mendalam per pemakaian) dan Voyage. Ini menentukan model default dan batas Mendalam untuk user tanpa login.
6. **Unggah PDF.** Setuju dikeluarkan dari v1?
