import { describe, expect, test } from "bun:test";
import { cleanLabel, cleanTitle } from "./criteria";
import { findMarks, segments } from "./highlight";
import { titleKey } from "./projects";
import { quoteIn, suggestionOf } from "./screen";

describe("suggestionOf", () => {
  test("all required met → include", () => {
    expect(
      suggestionOf([
        { met: "yes", required: true },
        { met: "no", required: false },
      ]),
    ).toBe("include");
  });
  test("a required one not met → exclude", () => {
    expect(
      suggestionOf([
        { met: "yes", required: true },
        { met: "no", required: true },
      ]),
    ).toBe("exclude");
  });
  test("a required one partial → maybe", () => {
    expect(
      suggestionOf([
        { met: "yes", required: true },
        { met: "partial", required: true },
      ]),
    ).toBe("maybe");
  });
  test("no required criteria: all checked ones count", () => {
    expect(suggestionOf([{ met: "yes", required: false }])).toBe("include");
    expect(suggestionOf([{ met: "no", required: false }])).toBe("exclude");
    expect(suggestionOf([])).toBe("maybe");
  });
});

describe("quoteIn", () => {
  const abstract =
    "Penelitian ini melakukan analisis sentimen terhadap ulasan aplikasi MyTelkomsel, dengan model IndoBERT (fine-tuning).";
  test("exact words, any case and punctuation", () => {
    expect(
      quoteIn(abstract, "analisis sentimen terhadap ulasan aplikasi"),
    ).not.toBeNull();
    expect(quoteIn(abstract, "“Model IndoBERT fine-tuning”")).not.toBeNull();
  });
  test("parts cut with an ellipsis", () => {
    expect(
      quoteIn(abstract, "analisis sentimen … model IndoBERT"),
    ).not.toBeNull();
  });
  test("words not in the abstract", () => {
    expect(quoteIn(abstract, "ulasan aplikasi Gojek")).toBeNull();
    expect(quoteIn(abstract, "sentimen")).toBeNull();
  });
  test("no partial words", () => {
    expect(quoteIn(abstract, "nalisis sentimen terhadap")).toBeNull();
  });
});

describe("findMarks", () => {
  const text =
    "Penelitian ini melakukan analisis sentimen terhadap ulasan aplikasi MyTelkomsel, dengan model IndoBERT (fine-tuning).";
  test("finds a quote with different case and punctuation", () => {
    const [m] = findMarks(text, [
      { quote: "Model IndoBERT, fine-tuning", tag: 2 },
    ]);
    expect(text.slice(m.start, m.end)).toBe("model IndoBERT (fine-tuning");
  });
  test("ellipsis parts and overlaps", () => {
    const marks = findMarks(text, [
      { quote: "analisis sentimen … ulasan aplikasi", tag: 1 },
      { quote: "sentimen terhadap ulasan", tag: 2 },
    ]);
    expect(marks.map((m) => text.slice(m.start, m.end))).toEqual([
      "analisis sentimen",
      "ulasan aplikasi",
    ]);
    const segs = segments(text, marks);
    expect(segs.map((s) => s.text).join("")).toBe(text);
  });
});

describe("proposal clean-up", () => {
  test("labels lose their prefix", () => {
    expect(cleanLabel("Topik: analisis sentimen ulasan aplikasi")).toBe(
      "Analisis sentimen ulasan aplikasi",
    );
  });
  test("titles in sentence case keep acronyms", () => {
    expect(cleanTitle("Performa IndoBERT Untuk Sentimen Ulasan", "q")).toBe(
      "Performa IndoBERT untuk sentimen ulasan",
    );
  });
  test("a title about the process falls back to the question", () => {
    expect(
      cleanTitle(
        "Kriteria Inklusi dan Query Pencarian",
        "Bagaimana performa IndoBERT untuk sentimen ulasan aplikasi?",
      ),
    ).toBe("Bagaimana performa IndoBERT untuk sentimen ulasan aplikasi");
  });
});

describe("titleKey", () => {
  test("a printed copy matches the digital one", () => {
    expect(
      titleKey(
        "Analisis Sentimen User Feedback Pada Aplikasi PLN Mobile di Play Store - Dalam bentuk buku karya ilmiah",
      ),
    ).toBe(
      titleKey(
        "ANALISIS SENTIMEN USER FEEDBACK PADA APLIKASI PLN MOBILE DI PLAY STORE",
      ),
    );
  });
});
