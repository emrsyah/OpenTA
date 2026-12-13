import { describe, expect, test } from "bun:test";
import { lecturerKey } from "@/lib/lecturer-utils";
import {
  countByYear,
  mergeMethodCounts,
  researchTypeCounts,
  seqLevel,
  topicYearHeatmap,
  topMethods,
  yearSpan,
} from "./aggregate";
import { formatLecturerName, isLecturerName, lecturerHref } from "./names";
import {
  type RankRow,
  rankByActivity,
  rankLecturers,
  whyFits,
  whyListed,
} from "./rank";

describe("lecturer names", () => {
  test("degree fragments parsed as people are not lecturers", () => {
    for (const junk of [
      "S.st",
      "M. T",
      "B.sc",
      "M.phil",
      "S.t.m.sc",
      "#name?",
      "Csca",
      "M.mt.pmp",
    ]) {
      expect(isLecturerName(junk)).toBe(false);
    }
  });

  test("real names survive, including short and initialled ones", () => {
    for (const name of [
      "M. Yusuf",
      "Fernando Septony S",
      "Edwar",
      "Ema",
      "Z. K. Abdurahman Baizal",
      "Danang Junaedi - Marastika Wicaksono Aji Bawono",
    ]) {
      expect(isLecturerName(name)).toBe(true);
    }
  });

  test("display form removes leftover degrees and fixes spacing and case", () => {
    expect(formatLecturerName("M.irfan Maulana")).toBe("M. Irfan Maulana");
    expect(formatLecturerName("Faishal Mufied Al-anshary")).toBe(
      "Faishal Mufied Al-Anshary",
    );
    expect(formatLecturerName("Indra Novianto Adibayu Pamungkas S.s")).toBe(
      "Indra Novianto Adibayu Pamungkas",
    );
    expect(formatLecturerName("Eko Fajar Cahyadi.s.t")).toBe(
      "Eko Fajar Cahyadi",
    );
    expect(formatLecturerName("Nadia Media Rizka. S.t.. M. Eng")).toBe(
      "Nadia Media Rizka",
    );
    expect(formatLecturerName("Dr.mohammad Yanuar Hariyawan")).toBe(
      "Mohammad Yanuar Hariyawan",
    );
  });

  test("display form keeps initials, apostrophes and a lone trailing initial", () => {
    expect(formatLecturerName("Ardian Y. W")).toBe("Ardian Y. W");
    expect(formatLecturerName("Riska Yanu Fa'rifah")).toBe(
      "Riska Yanu Fa'rifah",
    );
    expect(formatLecturerName("Fernando Septony S")).toBe("Fernando Septony S");
    expect(formatLecturerName("Budi S.")).toBe("Budi S");
  });

  test("keys come from the catalog spelling, so links never use the display form", () => {
    // The formatter adds a space after "M." which changes the key: link with the raw name.
    expect(lecturerKey("M.irfan Maulana")).toBe("mirfan maulana");
    expect(lecturerKey(formatLecturerName("M.irfan Maulana"))).not.toBe(
      lecturerKey("M.irfan Maulana"),
    );
    expect(lecturerKey("Al-Anshary")).toBe(lecturerKey("Al-anshary"));
    expect(lecturerKey("  Siti   Sa'adah ")).toBe("siti saadah");
  });

  test("profile links keep the catalog spelling and carry the topic", () => {
    expect(lecturerHref("Z. K. Abdurahman Baizal")).toBe(
      "/dosen/Z.%20K.%20Abdurahman%20Baizal",
    );
    expect(lecturerHref("Ema", { q: "analisis sentimen" })).toBe(
      "/dosen/Ema?q=analisis+sentimen",
    );
  });
});

const row = (over: Partial<RankRow> & { id: number }): RankRow => ({
  name: `Dosen ${over.id}`,
  thesisCount: 20,
  relevant: 0,
  similarity: 0.5,
  recent: 0,
  firstYear: 2020,
  lastYear: 2025,
  ...over,
});

describe("ranking", () => {
  test("more relevant theses rank higher when similarity is equal", () => {
    const ranked = rankLecturers([
      row({ id: 1, relevant: 2 }),
      row({ id: 2, relevant: 9 }),
      row({ id: 3, relevant: 5 }),
    ]);
    expect(ranked.map((r) => r.row.id)).toEqual([2, 3, 1]);
  });

  test("a one-thesis lecturer's similarity is shrunk toward the pool mean", () => {
    const ranked = rankLecturers([
      row({ id: 1, thesisCount: 1, relevant: 1, similarity: 0.7 }),
      row({ id: 2, thesisCount: 40, relevant: 1, similarity: 0.6 }),
      row({ id: 3, thesisCount: 40, relevant: 1, similarity: 0.4 }),
    ]);
    const one = ranked.find((r) => r.row.id === 1);
    const big = ranked.find((r) => r.row.id === 2);
    expect(one?.adjustedSimilarity).toBeLessThan(0.6);
    expect(ranked[0].row.id).toBe(2);
    expect(big?.adjustedSimilarity).toBeCloseTo(0.6, 1);
  });

  test("null similarity and zero relevant theses do not break the score", () => {
    const ranked = rankLecturers([
      row({ id: 1, similarity: null, relevant: 3 }),
      row({ id: 2, relevant: 0 }),
    ]);
    for (const r of ranked) expect(Number.isFinite(r.score)).toBe(true);
    expect(ranked.find((r) => r.row.id === 1)?.adjustedSimilarity).toBeNull();
  });

  test("all zero relevant: similarity alone orders the list", () => {
    const ranked = rankLecturers([
      row({ id: 1, similarity: 0.3 }),
      row({ id: 2, similarity: 0.45 }),
    ]);
    expect(ranked.map((r) => r.row.id)).toEqual([2, 1]);
  });

  test("similarity rank is exact only above the pool cutoff", () => {
    const ranked = rankLecturers(
      [
        row({ id: 1, similarity: 0.62 }),
        row({ id: 2, similarity: 0.58 }),
        row({ id: 3, similarity: 0.31, relevant: 4 }),
      ],
      { similarityCutoff: 0.5 },
    );
    const rank = (id: number) =>
      ranked.find((r) => r.row.id === id)?.similarityRank;
    expect(rank(1)).toBe(1);
    expect(rank(2)).toBe(2);
    expect(rank(3)).toBeNull();
  });

  test("no rows, no ranking", () => {
    expect(rankLecturers([])).toEqual([]);
  });

  test("browsing ranks by recent activity, then total", () => {
    const out = rankByActivity([
      row({ id: 1, recent: 3, thesisCount: 50 }),
      row({ id: 2, recent: 8, thesisCount: 10 }),
      row({ id: 3, recent: 3, thesisCount: 70 }),
    ]);
    expect(out.map((r) => r.id)).toEqual([2, 3, 1]);
  });
});

describe("Kenapa cocok", () => {
  const ctx = { lecturerTotal: 1454, latestYear: 2025 };

  test("every line states a number the row carries", () => {
    const [ranked] = rankLecturers(
      [
        row({
          id: 1,
          relevant: 8,
          thesisCount: 40,
          recent: 6,
          similarity: 0.6,
        }),
      ],
      { similarityCutoff: 0.5 },
    );
    expect(whyFits(ranked, ctx)).toEqual([
      "8 dari 40 TA bimbingannya dekat dengan topik ini",
      "Arah bimbingannya ke-1 terdekat dari 1.454 dosen",
      "Masih aktif: 6 TA di 2024–2025",
    ]);
  });

  test("project overlap is stated when present, and at most three lines", () => {
    const [ranked] = rankLecturers(
      [row({ id: 1, relevant: 3, recent: 2, similarity: 0.6 })],
      { similarityCutoff: 0.5 },
    );
    const lines = whyFits(ranked, {
      ...ctx,
      projects: [{ title: "Deteksi hoaks", theses: 2 }],
    });
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe("2 TA di proyek “Deteksi hoaks” dibimbing beliau");
  });

  test("a one-thesis lecturer reads as such, inactive lecturers claim nothing", () => {
    const [ranked] = rankLecturers([
      row({ id: 1, thesisCount: 1, relevant: 1, lastYear: 2021, recent: 0 }),
    ]);
    expect(whyFits(ranked, ctx)).toEqual([
      "Semua 1 TA bimbingannya dekat dengan topik ini",
    ]);
  });

  test("browse reasons", () => {
    expect(whyListed(row({ id: 1, recent: 5, thesisCount: 30 }), 2025)).toEqual(
      ["5 TA dibimbing di 2024–2025", "30 TA di katalog sejak 2020"],
    );
    expect(
      whyListed(
        row({ id: 2, thesisCount: 1, firstYear: 2023, lastYear: 2023 }),
        2025,
      ),
    ).toEqual(["1 TA di katalog, semuanya tahun 2023"]);
  });
});

describe("aggregates", () => {
  test("year span and counts per year ignore out-of-range and null years", () => {
    const years = yearSpan(2020, 2023);
    expect(years).toEqual([2020, 2021, 2022, 2023]);
    expect(yearSpan(2025, 2020)).toEqual([]);
    expect(
      countByYear(
        [
          { year: 2020 },
          { year: 2023 },
          { year: 2023 },
          { year: null },
          { year: 2019 },
        ],
        years,
      ),
    ).toEqual([1, 0, 0, 2]);
  });

  test("methods are normalised and counted once per thesis", () => {
    expect(
      topMethods(
        [
          ["Support Vector Machine (SVM)", "SVM"],
          ["SVM", "Naive Bayes"],
          ["naive bayes classifier"],
        ],
        5,
      ),
    ).toEqual([
      { label: "Naive Bayes", count: 2 },
      { label: "SVM", count: 2 },
    ]);
  });

  test("SQL spelling counts merge into normalised methods", () => {
    expect(
      mergeMethodCounts(
        [
          { method: "SVM", count: 4 },
          { method: "Support Vector Machine", count: 2 },
          { method: "Wawancara", count: 3 },
        ],
        2,
      ),
    ).toEqual([
      { label: "SVM", count: 6 },
      { label: "Wawancara", count: 3 },
    ]);
  });

  test("research types get their labels and unknown keys pass through", () => {
    expect(
      researchTypeCounts(["eksperimen", "eksperimen", null, "baru"]),
    ).toEqual([
      { label: "Eksperimen", count: 2 },
      { label: "baru", count: 1 },
    ]);
  });
});

describe("heatmap", () => {
  test("ramp steps follow the legend: 0, 1–2, 3–5, 6–9, 10+", () => {
    expect([0, 1, 2, 3, 5, 6, 9, 10, 40].map(seqLevel)).toEqual([
      0, 1, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });

  test("top topics get rows, the rest fold into one row, untagged are counted", () => {
    const t = (topicId: string | null, year: number) => ({
      year,
      topicId,
      topicLabel: topicId ? `Topik ${topicId}` : null,
    });
    const map = topicYearHeatmap(
      [
        t("A", 2020),
        t("A", 2021),
        t("A", 2021),
        t("B", 2021),
        t("C", 2020),
        t("D", 2021),
        t(null, 2020),
      ],
      [2020, 2021],
      2,
    );
    expect(map.rows.map((r) => r.key)).toEqual(["A", "B"]);
    expect(map.rows[0].cells.map((c) => c.count)).toEqual([1, 2]);
    expect(map.other?.label).toBe("Topik lain (2)");
    expect(map.other?.cells.map((c) => c.count)).toEqual([1, 1]);
    expect(map.untagged).toBe(1);
  });

  test("a lecturer with one thesis and no topics gives an empty grid", () => {
    const map = topicYearHeatmap(
      [{ year: 2022, topicId: null, topicLabel: null }],
      [2022],
      6,
    );
    expect(map.rows).toEqual([]);
    expect(map.other).toBeNull();
    expect(map.untagged).toBe(1);
  });
});
