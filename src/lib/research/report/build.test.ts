import { describe, expect, test } from "bun:test";
import {
  type BuildInput,
  buildReport,
  countMentions,
  formatMetric,
  normaliseMethod,
  type PaperAttributesRow,
  toFraction,
} from "./build";
import { reportSchema } from "./schema";

describe("normaliseMethod", () => {
  test("merges spelled-out names and their abbreviations", () => {
    expect(normaliseMethod("Convolutional Neural Network (CNN)")).toEqual({
      key: "cnn",
      label: "CNN",
    });
    expect(normaliseMethod("CNN")?.key).toBe("cnn");
    expect(normaliseMethod("Support Vector Machine")?.label).toBe("SVM");
    expect(normaliseMethod("Support Vector Machine (SVM)")?.label).toBe("SVM");
    expect(normaliseMethod("Bi-LSTM")?.label).toBe("BiLSTM");
    expect(normaliseMethod("Naïve Bayes")?.label).toBe("Naive Bayes");
  });

  test("keeps unknown names, prefers an unknown abbreviation", () => {
    expect(normaliseMethod("Design Thinking")).toEqual({
      key: "design thinking",
      label: "Design Thinking",
    });
    expect(normaliseMethod("Cyclic Voltammetry (CV)")?.label).toBe("CV");
    expect(normaliseMethod("   ")).toBeNull();
  });
});

describe("toFraction", () => {
  test("puts percentages and fractions on one scale", () => {
    expect(toFraction({ value: 56, display: "56%" })).toBe(0.56);
    expect(toFraction({ value: 0.89, display: "0.89" })).toBe(0.89);
    expect(toFraction({ value: 92.48, display: "92.48" })).toBeCloseTo(0.9248);
    expect(toFraction({ value: 9849, display: "9849" })).toBeNull();
    expect(toFraction({ value: -1, display: "-1" })).toBeNull();
  });

  test("formats in Indonesian", () => {
    expect(formatMetric(0.9125, "percent")).toBe("91,3%");
    expect(formatMetric(0.91, "fraction")).toBe("0,91");
  });
});

function attr(
  methods: string[],
  figures: Array<{
    value: number;
    display: string;
    label?: string;
    quote?: string;
  }> = [],
  extra: Partial<PaperAttributesRow> = {},
): PaperAttributesRow {
  return {
    researchType: "eksperimen",
    problem: "Deteksi hoaks berita",
    methods,
    dataSource: "Tweet berbahasa Indonesia",
    findings: null,
    keywords: ["hoaks"],
    keyFigures: figures.map((f) => ({
      metric: "akurasi",
      label: f.label ?? "akurasi",
      value: f.value,
      display: f.display,
      context: null,
      quote: f.quote ?? `Akurasi mencapai ${f.display}.`,
    })),
    ...extra,
  };
}

function input(rows: Array<[number, number, PaperAttributesRow]>): BuildInput {
  return {
    depth: "mendalam",
    format: "otomatis",
    queries: ["hoax detection"],
    found: 120,
    screened: true,
    papers: rows.map(([id, year]) => ({
      id,
      title: `Paper ${id}`,
      authors: ["Rizky Aditya Pratama"],
      year,
      kind: "Skripsi",
      abstract: null,
      accessLink: null,
    })),
    attributes: new Map(rows.map(([id, , a]) => [id, a])),
    supervisors: [
      { catalogId: 1, name: "Yuliant Sibaroni", total: 114 },
      { catalogId: 2, name: "Yuliant Sibaroni", total: 114 },
      { catalogId: 3, name: "Ade Romadhony", total: 38 },
    ],
  };
}

describe("buildReport", () => {
  const report = buildReport(
    input([
      [1, 2020, attr(["IndoBERT"], [{ value: 91, display: "91%" }])],
      [
        2,
        2021,
        attr(
          ["IndoBERT", "SVM"],
          [
            { value: 0.88, display: "0.88", label: "akurasi IndoBERT" },
            { value: 0.8, display: "0.80", label: "akurasi SVM" },
          ],
        ),
      ],
      [
        3,
        2022,
        attr(["Support Vector Machine (SVM)"], [{ value: 79, display: "79%" }]),
      ],
      [4, 2023, attr(["IndoBERT"], [{ value: 95, display: "95%" }])],
      [5, 2023, attr(["Naive Bayes", "SVM"], [{ value: 70, display: "70%" }])],
    ]),
  );

  test("matches the stored schema", () => {
    expect(reportSchema.safeParse(report).success).toBe(true);
  });

  test("numbers papers in order and counts methods once per paper", () => {
    expect(report.papers.map((p) => p.n)).toEqual([1, 2, 3, 4, 5]);
    expect(report.methods?.items).toEqual([
      { label: "IndoBERT", count: 3 },
      { label: "SVM", count: 3 },
    ]);
  });

  test("attributes a figure only to the method it names, or the only method", () => {
    const rows = Object.fromEntries(
      (report.metric?.rows ?? []).map((r) => [r.method, r.values]),
    );
    expect(rows.IndoBERT).toEqual([0.88, 0.91, 0.95]);
    // Paper 5 names two methods and its figure names neither: not attributed.
    expect(rows.SVM).toEqual([0.79, 0.8]);
    expect(report.metric?.papers).toBe(5);
  });

  test("key figures come from the data", () => {
    expect(report.figures.map((f) => f.value)).toEqual(["5", "3", "91%", "2"]);
    expect(report.figures[2].label).toBe("Akurasi median IndoBERT");
    expect(report.figures[3].label).toBe("dibimbing Yuliant Sibaroni");
  });

  test("trend splits each year by the leading method", () => {
    expect(report.trend?.years).toEqual([
      { year: 2020, a: 1, b: 0 },
      { year: 2021, a: 1, b: 0 },
      { year: 2022, a: 0, b: 1 },
      { year: 2023, a: 1, b: 1 },
    ]);
  });

  test("the table keeps each paper's best figure, formatted like the charts, with its quote", () => {
    expect(report.table?.rows[1].metric).toEqual({
      display: "88%",
      quote: "Akurasi mencapai 0.88.",
    });
  });

  test("drops blocks without enough data instead of faking them", () => {
    const thin = buildReport(input([[1, 2020, attr([])]]));
    expect(thin.methods).toBeNull();
    expect(thin.trend).toBeNull();
    expect(thin.metric).toBeNull();
    expect(thin.figures).toHaveLength(1);
  });
});

describe("countMentions", () => {
  test("matches whole words across title and attributes", () => {
    const papers = [
      { id: 1, title: "Deteksi hoaks multimodal" },
      { id: 2, title: "Klasifikasi teks" },
    ];
    const attributes = new Map([
      [1, attr(["IndoBERT", "ViT"])],
      [2, attr(["SVM"], [], { keywords: ["bahasa jawa"] })],
    ]);
    expect(countMentions(["multimodal"], papers, attributes)).toBe(1);
    expect(countMentions(["Bahasa Jawa", "sunda"], papers, attributes)).toBe(1);
    expect(countMentions(["vit"], papers, attributes)).toBe(1);
    expect(countMentions(["bert"], papers, attributes)).toBe(0);
  });
});
