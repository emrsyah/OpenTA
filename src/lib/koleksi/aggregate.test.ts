import { describe, expect, test } from "bun:test";
import {
  cleanTitle,
  figureChips,
  filterPapers,
  methodLabels,
  sortPapers,
  summarize,
} from "./aggregate";
import type { KoleksiPaper } from "./types";

let seq = 0;
function paper(over: Partial<KoleksiPaper> = {}): KoleksiPaper {
  seq++;
  return {
    catalogId: seq,
    title: `Paper ${seq}`,
    authors: ["Ani Lestari"],
    year: 2022,
    kind: "Skripsi",
    program: null,
    accessLink: null,
    note: null,
    savedAt: `2026-12-${String(seq).padStart(2, "0")}T00:00:00+00:00`,
    collectionIds: [],
    methods: [],
    figures: [],
    supervisors: [],
    ...over,
  };
}

describe("cleanTitle", () => {
  test("drops the catalog's format suffix", () => {
    expect(cleanTitle("ANALISIS X - Dalam bentuk buku karya ilmiah")).toBe(
      "ANALISIS X",
    );
    expect(cleanTitle("ANALISIS Y (Studi 2019-2023) - Dalam bentu")).toBe(
      "ANALISIS Y (Studi 2019-2023)",
    );
    expect(cleanTitle("Sistem A - B")).toBe("Sistem A - B");
    expect(cleanTitle("Belajar - dalam rangka uji")).toBe(
      "Belajar - dalam rangka uji",
    );
  });
});

describe("filter and sort", () => {
  const a = paper({
    title: "Deteksi hoaks",
    collectionIds: [1],
    note: "Bab 2",
  });
  const b = paper({ title: "Prediksi harga", year: 2019, methods: ["LSTM"] });
  test("by collection and words (accent-insensitive)", () => {
    expect(filterPapers([a, b], 1, "")).toEqual([a]);
    expect(filterPapers([a, b], null, "bab")).toEqual([a]);
    expect(filterPapers([a, b], null, "lstm 2019")).toEqual([b]);
    expect(filterPapers([a, b], null, "déteksi")).toEqual([a]);
  });
  test("sorts", () => {
    expect(sortPapers([a, b], "saved")[0]).toBe(b);
    expect(sortPapers([b, a], "newest")[0]).toBe(a);
    expect(sortPapers([b, a], "title")[0]).toBe(a);
  });
});

describe("figureChips and methodLabels", () => {
  test("named metrics only, deduplicated, capped", () => {
    expect(
      figureChips([
        { metric: "F1", display: "0,89", context: null },
        { metric: "lainnya", display: "12", context: null },
        { metric: "F1", display: "0,89", context: null },
        { metric: "ukuran_data", display: "12.000", context: "tweet" },
        { metric: "akurasi", display: "92%", context: null },
        { metric: "R2", display: "0,7", context: null },
      ]),
    ).toEqual(["F1 0,89", "Data 12.000", "Akurasi 92%"]);
  });
  test("method spellings collapse", () => {
    expect(
      methodLabels(["Support Vector Machine (SVM)", "SVM", "LSTM"]),
    ).toEqual(["SVM", "LSTM"]);
  });
});

describe("summarize", () => {
  test("counts, kinds split, older papers left out of the chart", () => {
    const s = summarize([
      paper({ year: 2010, kind: "Tesis", supervisors: ["Dosen A"] }),
      paper({
        year: 2020,
        methods: ["SVM", "Support Vector Machine (SVM)"],
        supervisors: ["Dosen A", "Dosen B"],
      }),
      paper({ year: 2022, methods: ["SVM"] }),
      paper({ year: null, kind: "Tesis" }),
      paper({
        year: 2022,
        figures: [{ metric: "F1", display: "0,8", context: null }],
      }),
    ]);
    expect(s.count).toBe(5);
    expect(s.years).toEqual({ from: 2010, to: 2022 });
    expect(s.supervisorCount).toBe(2);
    expect(s.supervisors[0]).toEqual({ label: "Dosen A", count: 2 });
    expect(s.methods).toEqual([{ label: "SVM", count: 2 }]);
    expect(s.withFigures).toBe(1);
    const t = s.trend;
    expect(t?.seriesA).toBe("Skripsi");
    expect(t?.seriesB).toBe("Lainnya");
    expect(t?.years.map((y) => y.year)).toEqual([
      2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022,
    ]);
    expect(t?.years.at(-1)).toEqual({ year: 2022, a: 2, b: 0 });
    expect(t?.older).toBe(1);
    expect(t?.undated).toBe(1);
  });
  test("one kind = one series; empty = no trend", () => {
    expect(summarize([paper()]).trend?.seriesB).toBe("");
    expect(summarize([]).trend).toBeNull();
    expect(summarize([]).years).toBeNull();
  });
});
