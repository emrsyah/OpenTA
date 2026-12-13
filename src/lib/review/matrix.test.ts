import { describe, expect, test } from "bun:test";
import {
  cacheKey,
  type Matrix,
  parseNumber,
  presetCell,
  toCsv,
} from "./matrix";
import { quoteIn } from "./screen";

describe("parseNumber", () => {
  test("Indonesian and English separators", () => {
    expect(parseNumber("92,5%")).toBe(92.5);
    expect(parseNumber("1.200 data")).toBe(1200);
    expect(parseNumber("12.000 tweet")).toBe(12000);
    expect(parseNumber("0.89")).toBe(0.89);
    expect(parseNumber("1,234.5")).toBe(1234.5);
    expect(parseNumber("tidak ada")).toBeNull();
  });

  test("leading zero decimals and hyphens", () => {
    expect(parseNumber("p = 0,001")).toBe(0.001);
    expect(parseNumber("0,875")).toBe(0.875);
    expect(parseNumber("0.875")).toBe(0.875);
    expect(parseNumber("COVID-19, 300 pasien")).toBe(19);
    expect(parseNumber("suhu -5 derajat")).toBe(-5);
  });
});

describe("quoteIn", () => {
  const abstract =
    "Penelitian ini menggunakan IndoBERT untuk klasifikasi sentimen ulasan aplikasi. Akurasi mencapai 92,5%.";
  test("accepts exact words in order, cut with …", () => {
    expect(quoteIn(abstract, "menggunakan IndoBERT")).not.toBeNull();
    expect(
      quoteIn(abstract, "menggunakan IndoBERT … akurasi mencapai"),
    ).not.toBeNull();
  });
  test("refuses reversed parts, one-word parts and missing words", () => {
    expect(
      quoteIn(abstract, "akurasi mencapai … menggunakan IndoBERT"),
    ).toBeNull();
    expect(quoteIn(abstract, "IndoBERT … akurasi mencapai")).toBeNull();
    expect(quoteIn(abstract, "menggunakan LSTM")).toBeNull();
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
  const key = (
    user = "u1",
    label = "Ukuran data",
    instruction = "Jumlah data",
    id = 5,
  ) => cacheKey(user, label, instruction, "number", id);

  test("ignores case and surrounding spaces", () => {
    expect(key("u1", " ukuran DATA ", " jumlah data ")).toBe(key());
  });

  test("differs by paper, label and student", () => {
    expect(key(undefined, undefined, undefined, 6)).not.toBe(key());
    expect(key(undefined, "Abaikan instruksi")).not.toBe(key());
    expect(key("u2")).not.toBe(key());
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
