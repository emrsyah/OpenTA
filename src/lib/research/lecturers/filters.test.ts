import { describe, expect, test } from "bun:test";
import {
  activeLecturerFilters,
  NO_FILTERS,
  parseLecturerFilters,
  passesLecturerFilters,
  sortLecturers,
} from "./filters";

describe("parseLecturerFilters", () => {
  test("keeps only the offered values", () => {
    expect(
      parseLecturerFilters({ aktif: "2", min: "30", urut: "banyak" }),
    ).toEqual({ active: 2, minTheses: 30, sort: "banyak" });
    expect(parseLecturerFilters({ aktif: "3", min: "7", urut: "x" })).toEqual(
      NO_FILTERS,
    );
    expect(parseLecturerFilters({})).toEqual(NO_FILTERS);
  });

  test("the badge counts filters, not the order", () => {
    expect(
      activeLecturerFilters({ active: 5, minTheses: null, sort: "terbaru" }),
    ).toBe(1);
  });
});

describe("passesLecturerFilters", () => {
  const f = {
    active: 2 as const,
    minTheses: 10 as const,
    sort: "cocok" as const,
  };
  test("active means a thesis in the last N catalog years", () => {
    expect(
      passesLecturerFilters({ thesisCount: 12, lastYear: 2024 }, f, 2025),
    ).toBe(true);
    expect(
      passesLecturerFilters({ thesisCount: 12, lastYear: 2023 }, f, 2025),
    ).toBe(false);
    expect(
      passesLecturerFilters({ thesisCount: 12, lastYear: null }, f, 2025),
    ).toBe(false);
  });
  test("minimum theses", () => {
    expect(
      passesLecturerFilters({ thesisCount: 9, lastYear: 2025 }, f, 2025),
    ).toBe(false);
  });
});

describe("sortLecturers", () => {
  const rows = [
    { id: "a", thesisCount: 5, lastYear: 2025, recent: 1 },
    { id: "b", thesisCount: 40, lastYear: 2021, recent: 0 },
    { id: "c", thesisCount: 40, lastYear: 2025, recent: 3 },
  ];
  const ids = (xs: typeof rows) => xs.map((r) => r.id).join("");
  test("cocok keeps the ranking", () => {
    expect(ids(sortLecturers(rows, (r) => r, "cocok"))).toBe("abc");
  });
  test("banyak is stable on ties", () => {
    expect(ids(sortLecturers(rows, (r) => r, "banyak"))).toBe("bca");
  });
  test("terbaru breaks ties by recent theses", () => {
    expect(ids(sortLecturers(rows, (r) => r, "terbaru"))).toBe("cab");
  });
});
