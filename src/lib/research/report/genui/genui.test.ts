import { describe, expect, test } from "bun:test";
import {
  analyse,
  type BuildInput,
  buildReport,
  type PaperAttributesRow,
} from "../build";
import { fallbackCharts, resolveBlock, salvageChart } from "../compose";
import { reportSchema } from "../schema";
import {
  composeProgram,
  elementToSpec,
  genuiPrompt,
  leafBlocks,
  parseProgram,
  programMarkdown,
} from "./catalog";
import { createPageChecker } from "./checker";
import { packDataset, unpackAnalysis } from "./dataset";

function attr(methods: string[], value: number | null): PaperAttributesRow {
  return {
    researchType: "eksperimen",
    problem: "Deteksi hoaks berita",
    methods,
    dataSource: "Tweet berbahasa Indonesia",
    findings: "Model terbaik unggul pada data tweet.",
    keywords: ["hoaks"],
    keyFigures:
      value === null
        ? []
        : [
            {
              metric: "akurasi",
              label: "akurasi",
              value,
              display: `${value}%`,
              context: null,
              quote: `Akurasi mencapai ${value}%.`,
            },
          ],
  };
}

const rows: Array<[number, number, PaperAttributesRow]> = [
  [11, 2020, attr(["IndoBERT"], 91)],
  [12, 2021, attr(["IndoBERT", "SVM"], null)],
  [13, 2022, attr(["Support Vector Machine (SVM)"], 79)],
  [14, 2023, attr(["IndoBERT"], 95)],
  [15, 2023, attr(["SVM"], 81)],
  [16, 2024, attr(["Naive Bayes"], 70)],
];

const input: BuildInput = {
  depth: "mendalam",
  format: "otomatis",
  queries: ["hoax detection"],
  found: 120,
  screened: true,
  papers: rows.map(([id, year]) => ({
    id,
    title: `Paper ${id}`,
    authors: ["Rizky Aditya Pratama"],
    year,
    kind: "Skripsi",
    abstract: null,
    accessLink: null,
  })),
  attributes: new Map([
    ...rows.map(([id, , a]) => [id, a] as const),
    // Screened out: in the pool, never in the dataset.
    [99, attr(["CNN"], 99)],
  ]),
  supervisors: [
    { catalogId: 11, name: "Yuliant Sibaroni", total: 114 },
    { catalogId: 12, name: "Yuliant Sibaroni", total: 114 },
    { catalogId: 99, name: "Ade Romadhony", total: 38 },
  ],
};

const analysis = analyse(input);

describe("dataset", () => {
  const report = { ...buildReport(input), dataset: packDataset(input) };

  test("keeps only the relevant papers and still matches the schema", () => {
    expect(Object.keys(report.dataset.attributes)).not.toContain("99");
    expect(report.dataset.supervisors.map((s) => s.catalogId)).toEqual([
      11, 12,
    ]);
    expect(reportSchema.safeParse(report).success).toBe(true);
  });

  test("the browser rebuilds the exact analysis the server checked against", () => {
    const parsed = reportSchema.parse(JSON.parse(JSON.stringify(report)));
    const client = unpackAnalysis(parsed);
    expect(client).not.toBeNull();
    if (!client) return;
    expect(client.figures).toEqual(analysis.figures);
    expect(client.methodCounts).toEqual(analysis.methodCounts);
    expect(client.supervisors).toEqual(analysis.supervisors);
    expect(client.metric("akurasi")).toEqual(analysis.metric("akurasi"));
    for (const split of [null, "IndoBERT", "SVM"]) {
      const key = split ? client.methodKey(split) : null;
      expect(client.trend(key)).toEqual(
        analysis.trend(split ? analysis.methodKey(split) : null),
      );
    }
  });
});

const PROGRAM = `root = Page("IndoBERT paling sering dipakai", [answer, row, table, gone])
answer = Text("Ada 6 paper relevan, IndoBERT dipakai di 3 [1][4].")
row = Row([methods, Trend("SVM")])
methods = Methods(5, "Kenapa IndoBERT?")
table = Table("Perbandingan", [1, 3, 99], ["methods", "metric"])
gone = Metric("F1")
`;

describe("catalog", () => {
  test("the prompt carries every block's signature and the house rules", () => {
    const prompt = genuiPrompt("RULES", ["EXTRA"]);
    expect(prompt).toContain("RULES");
    expect(prompt).toContain("EXTRA");
    expect(prompt).toContain("Trend(split?: string, ask?: string)");
    expect(prompt).toContain("Text(markdown: string, heading?: string)");
    expect(prompt).toMatch(
      /Row\(blocks: \(Methods \| Trend \| Supervisors \| ResearchTypes\)\[\]\)/,
    );
  });

  test("blocks map to the specs resolveBlock() checks, Row flattened in place", () => {
    const specs = leafBlocks(parseProgram(PROGRAM).root).map(elementToSpec);
    expect(specs).toEqual([
      {
        type: "text",
        heading: null,
        markdown: "Ada 6 paper relevan, IndoBERT dipakai di 3 [1][4].",
      },
      { type: "methods", limit: 5 },
      { type: "trend", split_by_method: "SVM" },
      {
        type: "table",
        title: "Perbandingan",
        papers: [1, 3, 99],
        columns: ["methods", "metric"],
      },
      { type: "metric", metric: "F1" },
    ]);
  });

  test("a patch wins over the statement it replaces and the open statement stays last", () => {
    const raw = `root = Page("H", [a, b])\na = Text("satu")\nb = Text("du`;
    const program = composeProgram(raw, ['a = Text("SATU")']);
    expect(program.endsWith('b = Text("du')).toBe(true);
    const texts = leafBlocks(parseProgram(`${program}a")`).root).map(
      (b) => b.props.markdown,
    );
    expect(texts).toEqual(["SATU", "dua"]);
  });

  test("the stored page reads as Markdown: headline and prose only", () => {
    expect(programMarkdown(PROGRAM)).toBe(
      "# IndoBERT paling sering dipakai\n\nAda 6 paper relevan, IndoBERT dipakai di 3 [1][4].",
    );
  });
});

describe("page checker", () => {
  async function run(
    program: string,
    chunk = 17,
    maxBlocks = 9,
    extra: Partial<Parameters<typeof createPageChecker>[0]> = {},
  ) {
    const patches: string[] = [];
    const checker = createPageChecker({
      ...extra,
      maxBlocks,
      resolve: (spec) => resolveBlock(spec, analysis),
      unknownNumbers: (md) => (md.includes("999") ? ["999"] : []),
      repair: async (md) => md.replace(/[^.]*999[^.]*\./, "").trim(),
      onPatch: (p) => patches.push(p),
    });
    // Streamed in small chunks, as the model writes.
    for (let i = chunk; i < program.length; i += chunk)
      checker.update(program.slice(0, i));
    checker.update(program, true);
    const stored = await checker.finish(program);
    return {
      patches,
      stored,
      specs: leafBlocks(parseProgram(stored).root).map(elementToSpec),
    };
  }

  test("drops blocks the data cannot fill, keeps what it can, and patches only those", async () => {
    const { patches, specs } = await run(PROGRAM);
    // No F1 values in the data: the metric block goes.
    expect(patches).toContain("gone = null");
    expect(specs.map((s) => s?.type)).toEqual([
      "text",
      "methods",
      "trend",
      "table",
    ]);
  });

  test("rewrites prose with numbers the data does not hold", async () => {
    const { specs } = await run(
      `root = Page("H", [a])\na = Text("Ada 6 paper. Akurasinya 999 persen.")\n`,
    );
    expect(specs).toEqual([
      { type: "text", heading: null, markdown: "Ada 6 paper." },
    ]);
  });

  test("drops a repeated data block and blocks past the cap", async () => {
    const { specs } = await run(
      `root = Page("H", [a, m1, m2, s, t])\na = Text("x")\nm1 = Methods(5)\nm2 = Methods(3)\ns = Supervisors()\nt = Text("y")\n`,
      11,
      3,
    );
    expect(specs.map((s) => s?.type)).toEqual([
      "text",
      "methods",
      "supervisors",
    ]);
  });

  test("an inline block that fails is removed from its row", async () => {
    const { patches, specs } = await run(
      `root = Page("H", [a, r])\na = Text("x")\nr = Row([Methods(5), Metric("F1")])\n`,
    );
    expect(patches).toEqual(["r = Row([Methods(5)])"]);
    expect(specs.map((s) => s?.type)).toEqual(["text", "methods"]);
  });

  test("a chart the data cannot show as asked moves to the nearest one it can", async () => {
    const { specs } = await run(
      `root = Page("H", [a, r])\na = Text("x")\nr = Row([Methods(5), Metric("F1")])\n`,
      17,
      9,
      { salvage: (spec) => salvageChart(spec, analysis) },
    );
    expect(specs.map((s) => s?.type)).toEqual(["text", "methods", "metric"]);
    expect(specs[2]).toEqual({ type: "metric", metric: "akurasi" });
  });

  test("a page that ends without a chart gets one after the opening text", async () => {
    const charts = fallbackCharts(
      "Metode apa yang dipakai?",
      analysis,
      "otomatis",
    );
    expect(charts[0]).toEqual({ type: "methods", call: "Methods(6)" });
    expect(
      fallbackCharts("Akurasi terbaik?", analysis, "otomatis")[0]?.type,
    ).toBe("metric");
    expect(fallbackCharts("Metode apa?", analysis, "singkat")).toEqual([]);

    const { specs, patches } = await run(
      `root = Page("H", [a, p, b])\na = Text("x")\np = Papers("Baca", [1, 2])\nb = Text("y", "Lanjut")\n`,
      17,
      9,
      { fallbackCharts: charts },
    );
    expect(patches[0]).toBe("chart_auto = Methods(6)");
    expect(specs.map((s) => s?.type)).toEqual([
      "text",
      "methods",
      "papers",
      "text",
    ]);

    const withChart = await run(
      `root = Page("H", [a, t])\na = Text("x")\nt = Trend()\n`,
      17,
      9,
      { fallbackCharts: charts },
    );
    expect(withChart.patches).toEqual([]);
  });

  test("the page's first chart survives the cap", async () => {
    const { specs } = await run(
      `root = Page("H", [a, b, m, s])\na = Text("x")\nb = Text("y")\nm = Methods(5)\ns = Supervisors()\n`,
      11,
      2,
    );
    expect(specs.map((s) => s?.type)).toEqual(["text", "text", "methods"]);
  });
});
