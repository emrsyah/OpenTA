import { describe, expect, test } from "bun:test";
import { gapReason } from "./gap";
import { mostReported, topicPosition } from "./metrics";
import {
  activeFilters,
  browseHref,
  browseQuery,
  parseBrowseParams,
} from "./params";
import { splitTerms, whyReasons } from "./why";

describe("parseBrowseParams", () => {
  test("defaults: all thesis kinds, page 1, nothing else", () => {
    const s = parseBrowseParams({});
    expect(s.q).toBe("");
    expect(s.kinds).toEqual(["ta_d3", "skripsi", "tesis", "disertasi"]);
    expect(s.page).toBe(1);
    expect(s.yearFrom).toBeNull();
    expect(s.programs).toEqual([]);
    expect(s.supervisor).toBeNull();
    expect(browseQuery(s)).toBe("");
  });

  test("reads every field and drops junk", () => {
    const s = parseBrowseParams(
      new URLSearchParams(
        "q=  deteksi   hoaks &jenis=tesis,buku,skripsi&dari=2024&sampai=2021&prodi=s1-informatika,BAD KEY&dosen=Ana&hal=3&tetap=1",
      ),
    );
    expect(s.q).toBe("deteksi hoaks");
    expect(s.kinds).toEqual(["skripsi", "tesis"]);
    // Swapped so the range is valid.
    expect(s.yearFrom).toBe(2021);
    expect(s.yearTo).toBe(2024);
    expect(s.programs).toEqual(["s1-informatika"]);
    expect(s.supervisor).toBe("Ana");
    expect(s.page).toBe(3);
    expect(s.showAll).toBe(true);
  });

  test("bad page and years fall back", () => {
    const s = parseBrowseParams({ hal: "-2", dari: "abc", sampai: "99999" });
    expect(s.page).toBe(1);
    expect(s.yearFrom).toBeNull();
    expect(s.yearTo).toBeNull();
  });

  test("array values (Next searchParams) use the first", () => {
    expect(parseBrowseParams({ q: ["a", "b"] }).q).toBe("a");
  });

  test("round-trips through the query string", () => {
    const s = parseBrowseParams(
      new URLSearchParams("q=iot&jenis=tesis&dari=2022&prodi=s2-x&hal=2"),
    );
    expect(parseBrowseParams(new URLSearchParams(browseQuery(s)))).toEqual(s);
  });
});

describe("browseHref", () => {
  const base = parseBrowseParams({ q: "iot", hal: "4", tetap: "1" });

  test("changing a filter resets page and show-anyway", () => {
    expect(browseHref(base, { yearFrom: 2023 })).toBe(
      "/jelajah?q=iot&dari=2023",
    );
  });

  test("changing only the page keeps the rest", () => {
    expect(browseHref(base, { page: 5 })).toBe("/jelajah?q=iot&hal=5&tetap=1");
  });

  test("empty state is the bare route", () => {
    expect(browseHref(parseBrowseParams({}), {})).toBe("/jelajah");
  });

  test("counts active filters, not the default kinds", () => {
    expect(activeFilters(parseBrowseParams({}))).toBe(0);
    expect(
      activeFilters(
        parseBrowseParams({ jenis: "skripsi", dari: "2022", dosen: "X" }),
      ),
    ).toBe(3);
  });
});

describe("gapReason", () => {
  const base = { total: 120, terms: ["metaverse", "umkm"], allTermsCount: 0 };

  test("empty result is a filter gap", () => {
    expect(gapReason({ ...base, total: 0, showAll: false })).toBe("filters");
    expect(gapReason({ ...base, total: 0, showAll: true })).toBe("filters");
  });

  test("short query with no thesis combining every word is a keyword gap", () => {
    expect(gapReason({ ...base, showAll: false })).toBe("keywords");
  });

  test("show-anyway skips the keyword gap", () => {
    expect(gapReason({ ...base, showAll: true })).toBeNull();
  });

  test("sentence queries and queries with combined matches are not gaps", () => {
    expect(
      gapReason({
        ...base,
        terms: ["sentimen", "twitter", "pemilu", "2024", "indobert"],
        showAll: false,
      }),
    ).toBeNull();
    expect(gapReason({ ...base, allTermsCount: 7, showAll: false })).toBeNull();
    expect(
      gapReason({ ...base, allTermsCount: null, showAll: false }),
    ).toBeNull();
  });
});

describe("whyReasons", () => {
  const none = {
    matchedBy: [] as Array<"semantic" | "keyword">,
    titleTerms: [],
    bodyTerms: [],
    topic: null,
    supervisor: null,
    program: null,
  };

  test("keyword hits first, then meaning", () => {
    expect(
      whyReasons("deteksi hoaks", {
        ...none,
        matchedBy: ["semantic", "keyword"],
        titleTerms: ["hoaks"],
        bodyTerms: ["deteksi"],
      }),
    ).toEqual([
      "Judul menyebut “hoaks”",
      "Abstrak menyebut “deteksi”",
      "Maknanya juga dekat dengan pencarianmu",
    ]);
  });

  test("meaning-only hits say the words are absent", () => {
    expect(whyReasons("hoaks", { ...none, matchedBy: ["semantic"] })).toEqual([
      "Maknanya dekat dengan “hoaks”, walau kata kuncinya tidak muncul",
    ]);
  });

  test("topic needs enough peers; filters are named", () => {
    const r = whyReasons("x", {
      ...none,
      topic: { name: "Fake News Detection", others: 2 },
      supervisor: "Ana",
    });
    expect(r).toEqual(["Dibimbing Ana"]);
    expect(
      whyReasons("x", {
        ...none,
        topic: { name: "Fake News Detection", others: 12 },
      }),
    ).toEqual(["Topik Fake News Detection, sama dengan 12 hasil lain"]);
  });

  test("splitTerms keeps typed order and puts title hits first", () => {
    expect(splitTerms(["a", "b", "c"], ["c"], ["a", "c"])).toEqual({
      titleTerms: ["c"],
      bodyTerms: ["a"],
    });
  });
});

describe("metrics", () => {
  const rows = [
    { paperId: 1, metric: "akurasi", value: 92, display: "92%" },
    { paperId: 1, metric: "akurasi", value: 95, display: "95%" },
    { paperId: 2, metric: "akurasi", value: 0.8, display: "0.8" },
    { paperId: 3, metric: "akurasi", value: 88.5, display: "88,5%" },
    { paperId: 4, metric: "akurasi", value: 70, display: "70%" },
    { paperId: 5, metric: "akurasi", value: 99, display: "99%" },
    { paperId: 1, metric: "F1", value: 0.9, display: "0,90" },
    { paperId: 6, metric: "lainnya", value: 3, display: "3" },
  ];

  test("mostReported counts each paper once with its best value", () => {
    expect(mostReported(rows)).toEqual({
      metric: "akurasi",
      label: "Akurasi",
      papers: 5,
      median: "88,5%",
    });
    expect(mostReported(rows, 6)).toBeNull();
  });

  test("topicPosition skips metrics with too few peers", () => {
    const p = topicPosition(rows, 1);
    expect(p?.metric).toBe("akurasi");
    expect(p?.self).toBe(0.95);
    expect(p?.values).toEqual([0.7, 0.8, 0.885, 0.95, 0.99]);
    expect(p?.below).toBe(3);
    expect(topicPosition(rows, 6)).toBeNull();
  });
});
