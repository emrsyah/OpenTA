/**
 * Words dropped from the keyword arm of search. Postgres' `indonesian` text search
 * config has no stopword list, so "dengan" or "pada" alone matched half the catalog
 * (25k rows for one query), which made ranking slow and noisy.
 *
 * Function words plus thesis-title filler ("analisis", "pengaruh", "perancangan").
 * The semantic arm still sees the full query.
 */
const WORDS = `
  yang dan di ke dari untuk pada dalam dengan terhadap sebagai oleh atau serta
  ini itu tersebut adalah akan bagi antara secara melalui tentang hingga sampai
  apa siapa bagaimana mengapa kenapa apakah berapa mana
  ada sudah belum pernah bisa dapat tidak juga lebih paling sangat
  saya aku kami kita mau ingin tolong cari carikan kasih berikan tunjukkan
  pakai memakai menggunakan menggunakannya penggunaan berbasis
  studi kasus analisis pengaruh perancangan implementasi penerapan
  pengembangan rancang bangun evaluasi peran hubungan faktor
  penelitian skripsi tesis tugas akhir ta topik judul paper jurnal referensi
  di tel telkom universitas university
  the of and in on for to with a an by using based study analysis
`;

export const STOPWORDS = new Set(WORDS.split(/\s+/).filter(Boolean));

/** Keep the meaningful words of a natural-language query. */
export function keywordTerms(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}-]+/u)
    .map((w) => w.replace(/^-+|-+$/g, ""))
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}
