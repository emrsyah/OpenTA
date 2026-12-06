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
- [ ] 1.7 Komponen dasar `src/components/ui/*` sesuai board 05a–05e (tombol, input, select, menu, command, chip/badge, checkbox, switch 34×20, segmented, tab, tooltip, popover, dialog, sheet, toast, alert, skeleton, spinner, avatar)
- [ ] 1.8 Shell: sidebar 256 di `ground`, panel mengambang inset 8px, nav baru (Beranda · Literatur review · Jelajah katalog · Dosen pembimbing · Koleksi; Integrasi MCP di bawah), peta rute lama ke IA baru
- [ ] 1.9 Logo burung hantu (provisional PNG sampai ada SVG)

## 2. Guardrail desain untuk agent (AX)

- [ ] 2.1 Cek docs (Context7) Ultracite, oxlint, Biome, Tailwind v4; pilih satu stack (Biome sudah terpasang)
- [ ] 2.2 Aturan: larang `lucide-react`, warna hex/arbitrary di className, `font-serif`, `transition-all`, `font-semibold/bold`, utilitas warna Tailwind di luar token
- [ ] 2.3 `AGENTS.md` / `CLAUDE.md` singkat yang menunjuk ke `DESIGN.md` + aturan lint

## 3. Rancangan data dan AI (usulkan dulu, tunggu OK user)

- [ ] 3.1 Dokumen usulan: skema proyek/kriteria/keputusan saring/sel ekstraksi/koleksi/statistik dosen, ekstraksi angka kunci dari abstrak, retrieval (Voyage + pgvector vs sekarang), langkah agent mode Mendalam, tool + kunci server MCP, profil onboarding
- [ ] 3.2 Review bersama user

## 4. Fitur (UI + backend), berurutan

- [ ] 4.1 Beranda
- [ ] 4.2 Literatur review
- [ ] 4.3 Jelajah katalog
- [ ] 4.4 Dosen pembimbing
- [ ] 4.5 Koleksi
- [ ] 4.6 Integrasi MCP
- [ ] 4.7 Akun & onboarding

## Catatan

- Switch di popover filter Beranda harus 34×20 (resep direktori), bukan 36×20 seperti di pen.
- Tab Tulis (editor BAB 2) belum didesain.
- Komponen gabungan tanpa kartu direktori (tabel hasil, kartu chart, bar aksi, chip sitasi, popover bukti) hanya ada di `DESIGN.md` §3.
