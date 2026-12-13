import { describe, expect, test } from "bun:test";
import { bibtexCitation, ieeeCitation } from "./cite";
import { figureRanges, splitRanges } from "./highlight";
import { splitTitle, thesisAuthors, tidyName } from "./title";

describe("thesisAuthors", () => {
  test("'FAMILY, GIVEN' is one author; longer lists split", () => {
    expect(thesisAuthors("SAFITRI, AMALIA AGUSDINA")).toEqual([
      "Safitri, Amalia Agusdina",
    ]);
    expect(thesisAuthors("Rizky Pratama")).toEqual(["Rizky Pratama"]);
    expect(thesisAuthors("A B, C D, E F")).toEqual(["A B", "C D", "E F"]);
    expect(thesisAuthors(null)).toEqual([]);
  });
});

describe("tidyName", () => {
  test("all-caps names become name case; others stay", () => {
    expect(tidyName("ANANDITA  PRAKARSA MAULIDA")).toBe(
      "Anandita Prakarsa Maulida",
    );
    expect(tidyName("MUH. RIZKY O'NEIL-PUTRA")).toBe("Muh. Rizky O'Neil-Putra");
    expect(tidyName("Rizky deVries")).toBe("Rizky deVries");
  });
});

describe("splitTitle", () => {
  test("splits the submission form off", () => {
    expect(
      splitTitle("Deteksi Hoaks  di X - Dalam bentuk buku karya ilmiah"),
    ).toEqual({ title: "Deteksi Hoaks di X", form: "Buku karya ilmiah" });
    expect(
      splitTitle("Judul A - Dalam bentuk pengganti sidang - Artikel Jurnal"),
    ).toEqual({ title: "Judul A", form: "Pengganti sidang - Artikel Jurnal" });
  });

  test("doubled and cut-off suffixes", () => {
    expect(
      splitTitle(
        "Judul B - Dalam bentuk buku karya ilmiah - Dalam bentuk buku karya ilmiah",
      ),
    ).toEqual({ title: "Judul B", form: "Buku karya ilmiah" });
    expect(splitTitle("Judul C - Dalam bentuk")).toEqual({
      title: "Judul C",
      form: null,
    });
  });

  test("titles without a form, or other dashes, stay whole", () => {
    expect(splitTitle("Sistem X - WRAP Entrepreneurship (Capstone)")).toEqual({
      title: "Sistem X - WRAP Entrepreneurship (Capstone)",
      form: null,
    });
  });
});

const paper = {
  id: 204784,
  title: "Deteksi Hoaks 100% Akurat_v2 & {Uji}",
  authors: ["Rizky Aditya Pratama"],
  year: 2023,
  kind: "Skripsi",
  accessLink:
    "https://openlibrary.telkomuniversity.ac.id/home/catalog/id/204784",
};

describe("ieeeCitation", () => {
  test("one author, thesis degree, link", () => {
    expect(ieeeCitation(paper)).toBe(
      'R. A. Pratama, "Deteksi Hoaks 100% Akurat_v2 & {Uji}," Skripsi S1, Telkom University, Bandung, 2023. [Online]. Available: https://openlibrary.telkomuniversity.ac.id/home/catalog/id/204784',
    );
  });

  test("several authors, comma names, no year or link", () => {
    expect(
      ieeeCitation({
        ...paper,
        authors: ["Ana Sari", "Putra, Budi", "Citra"],
        year: null,
        accessLink: null,
        kind: "Tesis",
      }),
    ).toBe(
      'A. Sari, B. Putra, and Citra, "Deteksi Hoaks 100% Akurat_v2 & {Uji}," Tesis S2, Telkom University, Bandung, t.t.',
    );
  });
});

describe("bibtexCitation", () => {
  test("escapes syntax characters, keeps the url raw", () => {
    expect(bibtexCitation(paper)).toBe(
      [
        "@mastersthesis{pratama2023deteksi,",
        "  author = {Pratama, Rizky Aditya},",
        "  title = {{Deteksi Hoaks 100\\% Akurat\\_v2 \\& \\{Uji\\}}},",
        "  school = {Telkom University},",
        "  year = {2023},",
        "  type = {Skripsi S1},",
        "  url = {https://openlibrary.telkomuniversity.ac.id/home/catalog/id/204784}",
        "}",
      ].join("\n"),
    );
  });

  test("a dissertation is a phdthesis without a type", () => {
    const b = bibtexCitation({ ...paper, kind: "Disertasi", authors: [] });
    expect(b.startsWith("@phdthesis{openta2023deteksi,")).toBe(true);
    expect(b).not.toContain("type =");
    expect(b).not.toContain("author =");
  });
});

describe("figureRanges", () => {
  const abstract =
    "Penelitian ini memakai IndoBERT.\n  Hasil  pengujian menunjukkan akurasi 90% pada data uji. Model lain mencapai 90% juga.";

  test("finds the number inside its own quote, across odd whitespace and case", () => {
    const ranges = figureRanges(abstract, [
      {
        display: "90%",
        quote: "hasil pengujian menunjukkan AKURASI 90% pada data uji.",
      },
    ]);
    expect(ranges).toHaveLength(1);
    const [r] = ranges;
    expect(abstract.slice(r.start, r.end)).toBe("90%");
    // The first 90%, not the one in the later sentence.
    expect(r.start).toBe(abstract.indexOf("90%"));
  });

  test("the second sentence's figure highlights the second occurrence", () => {
    const [r] = figureRanges(abstract, [
      { display: "90%", quote: "Model lain mencapai 90% juga." },
    ]);
    expect(r.start).toBe(abstract.lastIndexOf("90%"));
  });

  test("a quote that is not in the abstract is skipped", () => {
    expect(
      figureRanges(abstract, [{ display: "90%", quote: "tidak ada 90%" }]),
    ).toEqual([]);
  });

  test("a display spanning a line break maps back to the original text", () => {
    const text = "Akurasi mencapai 92,5\n%. Selesai.";
    const [r] = figureRanges(text, [
      { display: "92,5 %", quote: "Akurasi mencapai 92,5 %." },
    ]);
    expect(text.slice(r.start, r.end)).toBe("92,5\n%");
  });

  test("splitRanges covers the text in order", () => {
    const parts = splitRanges("abcdef", [
      { start: 1, end: 2 },
      { start: 4, end: 6 },
    ]);
    expect(parts).toEqual([
      { text: "a", mark: false },
      { text: "b", mark: true },
      { text: "cd", mark: false },
      { text: "ef", mark: true },
    ]);
  });
});
