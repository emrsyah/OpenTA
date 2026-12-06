/**
 * Smoke test for src/lib/research/search.ts against the real catalog (read-only).
 *   bun scripts/try-search.ts "deteksi hoaks bahasa indonesia deep learning"
 */
import { programOf } from "../src/lib/research/catalog-meta";
import { search } from "../src/lib/research/search";

const queries = process.argv.slice(2);
if (queries.length === 0) {
  queries.push(
    "deteksi hoaks berita bahasa Indonesia dengan deep learning",
    "analisis kepuasan pelanggan e-commerce SERVQUAL",
    "perancangan interior ruang publik ramah anak",
  );
}

for (const q of queries) {
  const t = Date.now();
  const r = await search({ query: q, limit: 5, withFacets: true });
  console.log(
    `\n# ${q}\n  mode=${r.mode} total=${r.total} ${Date.now() - t}ms`,
  );
  for (const c of r.items) {
    console.log(
      `  ${c.score.toFixed(4)} [${c.matchedBy.join("+")}] ${c.year} ${c.kind} · ${c.title.slice(0, 90)}`,
    );
  }
  console.log(
    "  kinds:",
    r.facets?.kinds.map((b) => `${b.label} ${b.count}`).join(", "),
  );
  console.log(
    "  programs:",
    r.facets?.programs
      .slice(0, 4)
      .map((b) => `${b.label} ${b.count}`)
      .join(", "),
  );
}

const filtered = await search({
  query: "sistem rekomendasi",
  filters: { kinds: ["tesis"], yearFrom: 2024 },
  limit: 3,
});
console.log(
  `\n# filtered tesis ≥2024: total=${filtered.total}`,
  filtered.items.map((c) => `${c.year} ${c.kind}`),
);

const listing = await search({ filters: { kinds: ["skripsi"] }, limit: 1 });
console.log(
  `# filter only, skripsi: total=${listing.total} mode=${listing.mode}`,
);

for (const p of [
  "Universitas Telkom, S1 Teknik Informatika - Kampus Purwokerto",
  "Universitas Telkom, S1 Manajemen (Manajemen Bisnis Telekomunikasi & Informatika)",
  "Universitas Telkom, D3 Rekayasa Perangkat Lunak Aplikasi",
  "Institut Teknologi Telkom Jakarta",
]) {
  console.log("program:", JSON.stringify(programOf(p)));
}
process.exit(0);
