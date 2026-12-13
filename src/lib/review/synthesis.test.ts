import { describe, expect, test } from "bun:test";
import type { SynthesisContent } from "@/db/schema/review";
import { gapMap } from "./gap";
import { citeProse, resolve } from "./synthesis";

const ids = [101, 102, 103, 104];

describe("citeProse", () => {
  test("brackets, lists and bare numbers become markers; unknown dropped", () => {
    expect(citeProse("Akurasi naik [P1].", ids)).toBe("Akurasi naik [#101].");
    expect(citeProse("Dua studi [P2, P3] setuju.", ids)).toBe(
      "Dua studi [#102][#103] setuju.",
    );
    expect(citeProse("P1 dan P4 menemukan ini, P9 tidak.", ids)).toBe(
      "[#101] dan [#104] menemukan ini, tidak.",
    );
  });
});

describe("resolve", () => {
  const raw = {
    themes: [
      { title: "Kecil", summary: "s", papers: [4] },
      { title: "Besar", summary: "s [P1]", papers: [1, 2, 2, 9] },
      { title: "Kosong", summary: "s", papers: [7] },
    ],
    conflicts: [
      {
        question: "q",
        sides: [
          { claim: "a", papers: [1] },
          { claim: "b", papers: [2] },
        ],
        cause: null,
      },
      {
        question: "same papers both sides",
        sides: [
          { claim: "a", papers: [1] },
          { claim: "b", papers: [1] },
        ],
        cause: null,
      },
    ],
    outline: [{ title: "Landasan teori", note: null, papers: [1, 3] }],
    methods: [
      { label: "CNN", papers: [1, 2] },
      { label: "SVM", papers: [2, 3] },
    ],
    data: [{ label: "Twitter", papers: [1, 2, 3, 4] }],
  };
  const out = resolve(raw, ids);
  test("maps numbers to ids, drops unknowns and empty groups, sorts themes", () => {
    expect(out.themes.map((t) => t.title)).toEqual(["Besar", "Kecil"]);
    expect(out.themes[0].papers).toEqual([101, 102]);
    expect(out.themes[0].summary).toBe("s [#101]");
  });
  test("a difference needs two different sides", () => {
    expect(out.conflicts).toHaveLength(1);
  });
  test("each paper in one method group; the rest go to Lainnya", () => {
    expect(out.methods).toEqual([
      { label: "CNN", papers: [101, 102] },
      { label: "SVM", papers: [103] },
      { label: "Lainnya", papers: [104] },
    ]);
  });
});

describe("gapMap", () => {
  const c: SynthesisContent = {
    themes: [],
    conflicts: [],
    outline: [],
    methods: [
      { label: "CNN", papers: [1, 2, 3] },
      { label: "SVM", papers: [4, 5] },
    ],
    data: [
      { label: "Twitter", papers: [1, 2, 4, 5] },
      { label: "Ulasan", papers: [3, 6, 7] },
    ],
  };
  test("counts each pairing and finds the biggest empty one", () => {
    const { cells, gap } = gapMap(c);
    expect(
      cells.find((x) => x.method === "CNN" && x.data === "Twitter")?.count,
    ).toBe(2);
    expect(gap).toMatchObject({ method: "SVM", data: "Ulasan", count: 0 });
  });
});
