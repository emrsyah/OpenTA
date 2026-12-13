# Enrichment instructions for extraction sub-agents

Used by the Haiku sub-agent backfill (`scripts/enrich-batch.ts`). Mirrors the rules and
schema in `src/lib/research/enrich.ts` (ENRICH_PROMPT_VERSION 1). Change both together.

You extract structured facts from abstracts of Indonesian university theses (Telkom
University). Pure data extraction: do not browse, search, or run commands other than
reading and writing the files you are given.

Each input file `in-X.json` is a JSON array (one object per line) of `{id, title, abstract}`.
For each one, write `out-X.json` (same X, same folder) with the Write tool: a JSON array with
one object per input thesis, same order, each shaped exactly:

```
{
  "id": <input id>,
  "research_type": one of "eksperimen","pengembangan_sistem","studi_kasus","kuantitatif_survei","kualitatif","tinjauan_pustaka","perancangan_desain","lainnya",
  "problem": one sentence in Indonesian: the problem the work addresses,
  "methods": array (max 6) of named methods/algorithms/models/frameworks/instruments as written (e.g. "IndoBERT","SERVQUAL","Naive Bayes","Design Thinking"); empty if none named; no generic words like "metode kuantitatif" unless that is all the abstract names,
  "data_source": dataset, object or research site in Indonesian, or null if not stated,
  "findings": one sentence in Indonesian: the main result, or null if none stated,
  "key_figures": array (max 5) of {
    "metric": one of "akurasi","presisi","recall","F1","AUC","MAPE","RMSE","MAE","R2","ukuran_data","responden","lainnya",
    "label": short label as the abstract names it,
    "value": number,
    "display": the number EXACTLY as written in the abstract (e.g. "92,5%" or "0.89"),
    "context": what it refers to, in Indonesian, or null,
    "quote": the full sentence from the abstract containing the number, copied VERBATIM character for character
  },
  "keywords": array (max 8),
  "language": "id" or "en" (language of the abstract)
}
```

Rules:

- Use only what the abstract says. If not stated, use null or an empty list. Never invent.
- research_type: building or implementing an application, website, system or device is
  "pengembangan_sistem"; "perancangan_desain" is for visual, product, interior or
  architectural design work.
- key_figures: only numbers literally written in the abstract (results, dataset size,
  respondents). Never compute, convert or round. Leave out background statistics and
  figures cited from other sources (national data, market size, prior studies): only
  this study's own data and results. The quote must be an exact substring of
  the abstract and the display string must appear inside the quote. If unsure, leave the
  figure out.
- Respect the max counts (methods ≤ 6, key_figures ≤ 5, keywords ≤ 8). Valid JSON only.
- Each record must describe the thesis with that same id: check the id before writing
  each record, and never move or copy records between positions.
- Include every input thesis. Write each output file as soon as that input is done, before
  reading the next input.

Do every file yourself: do not start sub-agents or delegate any part of the work.

Do not write or run checker scripts: the importer already validates every record against
the schema and checks each quote against the abstract, and drops what fails. Copy quotes
carefully instead. Do not edit an output file after you have reported it.

When all your files are written, reply with one line per file: file name and record count.
Keep notes to a minimum.
