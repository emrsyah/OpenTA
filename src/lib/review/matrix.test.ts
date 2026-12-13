import { describe, expect, test } from "bun:test";
import {
  cacheKey,
  type Matrix,
  parseNumber,
  presetCell,
  toCsv,
} from "./matrix";

describe("parseNumber", () => {
  test("Indonesian and English separators", () => {
    expect(parseNumber("92,5%")).toBe(92.5);
    expect(parseNumber("1.200 data")).toBe(1200);
    expect(parseNumber("12.000 tweet")).toBe(12000);
    expect(parseNumber("0.89")).toBe(0.89);
    expect(parseNumber("1,234.5")).toBe(1234.5);
    expect(parseNumber("tidak ada")).toBeNull();
  });
});

describe("presetCell", () => {
  const attr = {
    catalogId: 1,
    methods: ["IndoBERT", "SVM"],
    dataSource: null,
    findings: "IndoBERT lebih akurat.",
    keyFigures: [
      {
        metric: "akurasi",
        label: "akurasi",
        value: 92.5,
        display: "92,5%",
        context: null,
        quote: "Akurasi mencapai 92,5%.",
      },
    ],
  } as unknown as Parameters<typeof presetCell>[1];
  test("lists, missing values and figures with quotes", () => {
    expect(presetCell("methods", attr).value).toBe("IndoBERT, SVM");
    expect(presetCell("data", attr).status).toBe("not_in_abstract");
    const f = presetCell("figures", attr);
    expect(f.value).toBe("akurasi 92,5%");
    expect(f.quote).toBe("Akurasi mencapai 92,5%.");
    expect(presetCell("findings", undefined).status).toBe("not_in_abstract");
  });
});

describe("cacheKey", () => {
  test("same instruction ignoring case and spaces, different paper differs", () => {
    expect(cacheKey(" Ukuran data ", "number", 5)).toBe(
      cacheKey("ukuran data", "number", 5),
    );
    expect(cacheKey("ukuran data", "number", 5)).not.toBe(
      cacheKey("ukuran data", "number", 6),
    );
  });
});

describe("toCsv", () => {
  test("quotes commas, quotes and newlines; blanks not-in-abstract", () => {
    const m: Matrix = {
      columns: [
        {
          id: 1,
          label: "Metode",
          instruction: null,
          valueKind: "list",
          preset: "methods",
        },
        {
          id: 2,
          label: "Data",
          instruction: null,
          valueKind: "text",
          preset: "data",
        },
      ],
      rows: [
        {
          catalogId: 9,
          title: 'Analisis "sentimen", ulasan',
          authors: ["A", "B"],
          year: 2024,
          kind: "skripsi",
          cells: {
            1: {
              value: "IndoBERT, SVM",
              quote: null,
              note: null,
              status: "verified",
              editedByUser: false,
              source: "attributes",
            },
            2: {
              value: null,
              quote: null,
              note: null,
              status: "not_in_abstract",
              editedByUser: false,
              source: "attributes",
            },
          },
        },
      ],
    };
    expect(toCsv(m)).toBe(
      'Judul,Penulis,Tahun,Metode,Data\r\n"Analisis ""sentimen"", ulasan",A; B,2024,"IndoBERT, SVM",',
    );
  });
});
