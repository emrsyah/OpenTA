"use client";

import { useCallback, useEffect, useState } from "react";
import { Answer } from "@/components/beranda/report/answer";
import { Button } from "@/components/ui/button";
import type { Turn } from "@/hooks/use-research-thread";
import {
  analyse,
  type BuildInput,
  buildReport,
  type PaperAttributesRow,
} from "@/lib/research/report/build";
import { packDataset } from "@/lib/research/report/genui/dataset";
import type { Report, ResearchStep } from "@/lib/research/report/schema";

// A made-up paper set; numbers are the fixture's own, as are the names.
const PAPERS: Array<[number, string[], number | null, string]> = [
  [
    2019,
    ["Naive Bayes", "TF-IDF"],
    78,
    "Klasifikasi berita hoaks dengan Naive Bayes",
  ],
  [
    2020,
    ["Support Vector Machine (SVM)"],
    82,
    "Deteksi hoaks Twitter memakai SVM",
  ],
  [2020, ["CNN", "Word2Vec"], 86, "CNN dan Word2Vec untuk berita palsu"],
  [2021, ["LSTM"], 84, "LSTM untuk deteksi hoaks berbahasa Indonesia"],
  [
    2021,
    ["Convolutional Neural Network (CNN)"],
    88,
    "Deteksi hoaks gambar dengan CNN",
  ],
  [2022, ["IndoBERT"], 93, "Fine-tuning IndoBERT untuk hoaks kesehatan"],
  [2022, ["SVM", "TF-IDF"], 80, "Perbandingan kernel SVM untuk hoaks"],
  [2022, ["BiLSTM"], 89, "BiLSTM dengan attention untuk klaim palsu"],
  [2023, ["IndoBERT", "CNN"], 95, "IndoBERT dan CNN untuk hoaks multimodal"],
  [2023, ["IndoBERT"], 91, "Deteksi hoaks politik dengan IndoBERT"],
  [2023, ["Random Forest"], 79, "Random Forest untuk akun penyebar hoaks"],
  [2024, ["IndoBERT"], 94, "IndoBERT ringan untuk aplikasi seluler"],
  [2024, ["CNN"], null, "Rancang bangun sistem pelaporan hoaks"],
  [2024, ["LSTM", "Word2Vec"], 87, "LSTM dan Word2Vec untuk komentar YouTube"],
];

function attrs(
  methods: string[],
  acc: number | null,
  title: string,
): PaperAttributesRow {
  return {
    researchType: acc === null ? "pengembangan_sistem" : "eksperimen",
    problem: title,
    methods,
    dataSource: "Kumpulan berita dan unggahan media sosial berbahasa Indonesia",
    findings:
      acc === null
        ? "Sistem pelaporan diterima baik oleh pengguna uji."
        : `${methods[0]} mencapai akurasi ${acc}% pada data uji.`,
    keyFigures:
      acc === null
        ? []
        : [
            {
              metric: "akurasi",
              label: "akurasi",
              value: acc,
              display: `${acc}%`,
              context: null,
              quote: `Model ${methods[0]} mencapai akurasi ${acc}%.`,
            },
          ],
    keywords: ["hoaks"],
  };
}

const INPUT: BuildInput = {
  depth: "mendalam",
  format: "otomatis",
  queries: ["hoax detection indonesian", "fake news classification"],
  found: 142,
  screened: true,
  papers: PAPERS.map(([year, , , title], i) => ({
    id: 1000 + i,
    title,
    authors: [["Rizky Pratama", "Nadia Putri", "Bima Santoso"][i % 3]],
    year,
    kind: "Skripsi",
    abstract: null,
    accessLink: null,
  })),
  attributes: new Map(
    PAPERS.map(([, m, acc, title], i) => [1000 + i, attrs(m, acc, title)]),
  ),
  supervisors: PAPERS.map((_, i) => ({
    catalogId: 1000 + i,
    name: ["Dosen Contoh A", "Dosen Contoh B", "Dosen Contoh C"][
      i % 4 === 3 ? 2 : i % 2
    ],
    total: [80, 52, 31][i % 4 === 3 ? 2 : i % 2],
  })),
};

const PROGRAM = `root = Page("IndoBERT memberi akurasi tertinggi, tapi CNN paling sering dipakai", [answer, figures, row, metric, why, table, papers, row2, gaps, cnnx])
answer = Text("Dari 14 paper relevan, CNN dan IndoBERT paling sering dipakai untuk deteksi hoaks [3][5][6]. IndoBERT melaporkan akurasi tertinggi, sampai 95% [9], sedangkan metode klasik seperti Naive Bayes dan SVM berada di kisaran 78% sampai 82% [1][2].")
figures = Figures(["relevan", "metode:IndoBERT", "akurasi:IndoBERT", "terbaru"])
row = Row([methods, trend])
methods = Methods(6, "Kenapa IndoBERT lebih akurat daripada SVM?")
trend = Trend("IndoBERT")
metric = Metric("akurasi")
why = Text("Akurasi IndoBERT diukur di data yang berbeda-beda [6][10], jadi angka ini belum bisa dibandingkan langsung. Untuk TA kamu, uji IndoBERT dan satu metode klasik di dataset yang sama.", "Apa artinya untuk TA kamu")
table = Table("Paper dengan akurasi tertinggi", [9, 12, 6, 10, 8, 5], ["methods", "data", "metric", "year"], "Dataset apa yang dipakai paper IndoBERT?")
papers = Papers("Mulai baca dari sini", [9, 6, 2])
row2 = Row([supervisors, types])
supervisors = Supervisors()
types = ResearchTypes()
gaps = Gaps()
cnnx = Methods(3)
`;

const STEPS: ResearchStep[] = [
  {
    id: "plan",
    label: "Memahami pertanyaan",
    status: "done",
    detail: "2 kueri pencarian",
  },
  {
    id: "search",
    label: "Mencari di katalog",
    status: "done",
    detail: "142 paper ditemukan",
  },
  {
    id: "screen",
    label: "Menyaring yang relevan",
    status: "done",
    detail: "14 lolos",
  },
  {
    id: "build",
    label: "Membaca atribut dan menghitung",
    status: "done",
    detail: "4 chart dan tabel",
  },
  { id: "write", label: "Menyusun jawaban", status: "active", detail: null },
];

function baseReport(): Report {
  analyse(INPUT);
  return {
    ...buildReport(INPUT),
    program: "",
    headline: null,
    dataset: packDataset(INPUT),
  };
}

const GAPS: Report["gaps"] = [
  {
    title: "Hoaks dalam bahasa daerah",
    description: "Belum ada paper yang memakai data berbahasa Jawa atau Sunda.",
    count: 0,
    query: "Bagaimana deteksi hoaks untuk bahasa daerah?",
  },
  {
    title: "Hoaks berbentuk video",
    description: "Hampir semua paper memakai teks atau gambar, belum video.",
    count: 1,
    query: "Apakah ada riset deteksi hoaks video?",
  },
  {
    title: "Model ringan di perangkat",
    description: "Sedikit paper menguji model di perangkat seluler.",
    count: 1,
    query: "Bagaimana membuat model deteksi hoaks yang ringan?",
  },
];

export function GenuiReplay() {
  const [turn, setTurn] = useState<Turn | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const play = useCallback(() => {
    const report = baseReport();
    const startedAt = Date.now();
    setTurn({
      id: "genui",
      question:
        "Metode apa yang paling bagus untuk deteksi hoaks berbahasa Indonesia?",
      filters: {},
      status: "streaming",
      text: "",
      sources: [],
      report,
      steps: STEPS,
      error: null,
      durationMs: null,
      startedAt,
      ui: { raw: "", patches: [] },
    });
    let i = 0;
    const timer = setInterval(() => {
      i = Math.min(PROGRAM.length, i + 24);
      const raw = PROGRAM.slice(0, i);
      // The server drops the repeated Methods block once its statement closes.
      const patches = raw.includes("cnnx = Methods(3)\n")
        ? ["cnnx = null"]
        : [];
      setTurn((t) => (t ? { ...t, ui: { raw, patches } } : t));
      if (i >= PROGRAM.length) {
        clearInterval(timer);
        setTimeout(() => {
          setTurn((t) =>
            t?.report
              ? {
                  ...t,
                  status: "done",
                  ui: undefined,
                  text: "# IndoBERT memberi akurasi tertinggi",
                  durationMs: Date.now() - startedAt + 14000,
                  steps: STEPS.map((s) => ({ ...s, status: "done" as const })),
                  report: {
                    ...t.report,
                    program: `${PROGRAM}cnnx = null\n`,
                    gaps: GAPS,
                    followUps: [
                      "Dataset apa yang paling sering dipakai?",
                      "Siapa dosen yang cocok untuk topik ini?",
                    ],
                  },
                }
              : t,
          );
        }, 400);
      }
    }, 40);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => play(), [play]);

  return (
    <div className="mx-auto flex w-full max-w-190 flex-col gap-6 px-5 pt-4 pb-16 md:px-0">
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={play}>
          Putar ulang
        </Button>
        <p
          className="min-w-0 flex-1 truncate text-meta text-ink-10"
          data-testid="ask-log"
        >
          {log.at(-1) ??
            "Klik chart, tabel atau pertanyaan lanjutan untuk mencoba."}
        </p>
      </div>
      {turn && (
        <>
          <div className="max-w-117 self-end rounded-xl bg-well px-3.5 py-2.5 text-read text-ink-12">
            {turn.question}
          </div>
          <Answer
            turn={turn}
            isLast
            onRetry={() => {}}
            onAsk={(q) => setLog((l) => [...l, `Tanya: ${q}`])}
            onFill={(q) => setLog((l) => [...l, `Isi: ${q}`])}
            onOpenReferences={() => setLog((l) => [...l, "Buka referensi"])}
          />
        </>
      )}
    </div>
  );
}
