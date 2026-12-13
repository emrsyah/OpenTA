import { describe, expect, test } from "bun:test";
import { apaCitation, apaList, bibtexList, citeLabel, csvTable } from "./cite";

const skripsi = {
  title: "Analisis Sentimen Ulasan Aplikasi dengan SVM ",
  authors: ["Rizky Aditya Pratama"],
  year: 2023,
  kind: "Skripsi",
  accessLink: "https://openlibrary.telkomuniversity.ac.id/home/catalog/id/1",
};

describe("apaCitation", () => {
  test("thesis with one author", () => {
    expect(apaCitation(skripsi)).toBe(
      "Pratama, R. A. (2023). Analisis Sentimen Ulasan Aplikasi dengan SVM [Skripsi, Telkom University]. https://openlibrary.telkomuniversity.ac.id/home/catalog/id/1",
    );
  });
  test("two authors, no year, no link", () => {
    expect(
      apaCitation({
        title: "Judul",
        authors: ["Ani Lestari", "Budi Santoso"],
        year: null,
      }),
    ).toBe("Lestari, A., & Santoso, B. (t.t.). Judul.");
  });
  test("no author and a 'Family, Given' name", () => {
    expect(apaCitation({ title: "X", authors: [], year: 2020 })).toBe(
      "Tanpa nama (2020). X.",
    );
    expect(
      apaCitation({ title: "X", authors: ["PRATAMA, Rizky"], year: 2020 }),
    ).toBe("Pratama, R. (2020). X.");
  });
  test("list is sorted by author", () => {
    const list = apaList([
      { title: "B", authors: ["Zaki Umar"], year: 2021 },
      { title: "A", authors: ["Ani Lestari"], year: 2022 },
    ]);
    expect(list.split("\n\n")[0]).toStartWith("Lestari");
  });
});

describe("citeLabel", () => {
  test("family name and year", () => {
    expect(citeLabel(skripsi)).toBe("Pratama 2023");
    expect(citeLabel({ authors: [], year: null })).toBe("Tanpa nama");
  });
});

describe("bibtexList", () => {
  test("skripsi is a mastersthesis typed Skripsi, special characters escaped", () => {
    const out = bibtexList([
      { ...skripsi, title: "Prediksi 50% & Biaya_Total {v2}" },
    ]);
    expect(out).toStartWith("@mastersthesis{pratama2023prediksi,");
    expect(out).toContain("author = {Pratama, Rizky Aditya}");
    expect(out).toContain(
      "title = {{Prediksi 50\\% \\& Biaya\\_Total \\{v2\\}}}",
    );
    expect(out).toContain("school = {Telkom University}");
    expect(out).toContain("type = {Skripsi}");
    expect(out).toContain("year = {2023}");
  });
  test("disertasi and other kinds", () => {
    expect(bibtexList([{ ...skripsi, kind: "Disertasi" }])).toStartWith(
      "@phdthesis{",
    );
    const misc = bibtexList([{ ...skripsi, kind: "Buku" }]);
    expect(misc).toStartWith("@misc{");
    expect(misc).toContain("howpublished = {Telkom University}");
    expect(misc).not.toContain("type =");
  });
  test("keys stay unique", () => {
    const out = bibtexList([skripsi, skripsi, skripsi]);
    expect(out).toContain("{pratama2023analisis,");
    expect(out).toContain("{pratama2023analisisa,");
    expect(out).toContain("{pratama2023analisisb,");
  });
});

describe("csvTable", () => {
  test("quotes, CRLF rows and formula guard", () => {
    expect(
      csvTable(
        ["a", "b"],
        [
          ["x, y", 'he said "hi"'],
          ["=SUM(A1)", null],
        ],
      ),
    ).toBe('a,b\r\n"x, y","he said ""hi"""\r\n\'=SUM(A1),');
  });
});
