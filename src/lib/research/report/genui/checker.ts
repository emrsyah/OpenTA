/**
 * Checks a generated page while the model writes it. Each block is checked once its
 * statement is closed: one that cannot be resolved from the data, a repeated data block or
 * one past the cap is dropped; prose with numbers the data does not hold is rewritten (by
 * the injected `repair`, then cut). Every fix is a replacement statement ("patch") that
 * the browser merges into what it renders and the server merges into what it stores.
 *
 * Pure apart from the injected callbacks, so the rules are tested without a model.
 */
import {
  createStreamingParser,
  type ElementNode,
  mergeStatements,
  split,
  tokenize,
} from "@openuidev/lang-core";
import type { BlockSpec } from "../compose";
import {
  composeProgram,
  elementToSpec,
  leafBlocks,
  promptLibrary,
  statement,
} from "./catalog";

export interface CheckerOptions {
  maxBlocks: number;
  /** Whether a data block's data exists in the paper set. */
  resolve: (
    spec: Exclude<BlockSpec, { type: "text" }>,
  ) => { ok: true } | { ok: false; reason: string };
  /** Numbers in prose that the data does not hold. */
  unknownNumbers: (markdown: string) => string[];
  /** Prose without those numbers; "" drops the block. */
  repair: (markdown: string, bad: string[]) => Promise<string>;
  onPatch: (patch: string) => void;
  warn?: (...args: unknown[]) => void;
}

export function createPageChecker(opts: CheckerOptions) {
  const parser = createStreamingParser(promptLibrary.toJSONSchema(), "Page");
  const warn = opts.warn ?? (() => {});
  const patches: string[] = [];
  /** Leaf blocks already checked, by component id. */
  const seen = new Set<string>();
  const dropped = new Set<string>();
  const fixed = new Map<string, string>();
  const kept: string[] = [];
  const repairs: Promise<void>[] = [];

  /** Rewrite statement `owner` from the latest parse, with drops and fixes applied. */
  const patchOwner = (owner: string) => {
    const find = (el: ElementNode | null): ElementNode | null => {
      if (!el) return null;
      if (el.statementId === owner) return el;
      for (const c of children(el)) {
        const hit = find(c);
        if (hit) return hit;
      }
      return null;
    };
    const apply = (el: ElementNode): ElementNode | null => {
      if (dropped.has(el.componentId ?? el.statementId ?? "")) return null;
      if (el.typeName === "Row" || el.typeName === "Page") {
        const blocks = children(el)
          // Blocks with a statement of their own are patched on their own.
          .map((c) => (c.statementId && c.statementId !== owner ? c : apply(c)))
          .filter((c): c is ElementNode => c !== null);
        if (el.typeName === "Row" && !blocks.length) return null;
        return { ...el, props: { ...el.props, blocks } };
      }
      const markdown = fixed.get(el.componentId ?? el.statementId ?? "");
      return markdown === undefined
        ? el
        : { ...el, props: { ...el.props, markdown } };
    };
    const el = find(parser.getResult().root);
    if (!el) return;
    const line = statement(owner, apply(el));
    patches.push(line);
    opts.onPatch(line);
  };

  const check = (el: ElementNode, id: string, owner: string) => {
    const drop = (why: string) => {
      warn("[compose] dropped block", el.typeName, why);
      dropped.add(id);
      patchOwner(owner);
    };
    const spec = elementToSpec(el);
    if (!spec) return drop("malformed");
    // The prompt asks for a compact page; the cap makes sure of it.
    if (kept.length >= opts.maxBlocks) return drop("over the cap");
    if (spec.type === "text") {
      const markdown = spec.markdown.trim();
      if (!markdown) return drop("empty");
      kept.push("text");
      const bad = opts.unknownNumbers(markdown);
      if (bad.length) {
        warn("[compose] unknown numbers", bad);
        repairs.push(
          opts.repair(markdown, bad).then((text) => {
            if (text.trim()) fixed.set(id, text);
            else dropped.add(id);
            patchOwner(owner);
          }),
        );
      }
      return;
    }
    // One data block per type: a repeat adds nothing the first one did not show.
    if (kept.includes(spec.type)) return drop("repeated");
    const resolved = opts.resolve(spec);
    if (!resolved.ok) return drop(resolved.reason);
    kept.push(spec.type);
  };

  return {
    /** Feed the whole program so far; `complete` once the model is done. */
    update(raw: string, complete = false) {
      const res = parser.set(raw, complete);
      const closed = new Set(
        split(tokenize(raw))
          .filter(
            (s) => complete || (s.end !== undefined && s.end < raw.length),
          )
          .map((s) => s.id),
      );
      for (const el of leafBlocks(res.root)) {
        const id = el.componentId ?? el.statementId;
        if (!id || seen.has(id)) continue;
        // An inline block ("row.1") belongs to the statement it is written in.
        const owner = el.statementId ?? id.split(".")[0];
        if (!closed.has(owner)) continue;
        seen.add(id);
        check(el, id, owner);
      }
      return res;
    },
    /** Waits for rewrites, then returns the program to store (patches merged in). */
    async finish(raw: string) {
      await Promise.all(repairs);
      for (const e of parser.set(raw, true).meta.errors)
        warn("[compose] lang:", e.statementId ?? "", e.message);
      try {
        return mergeStatements(raw, patches.join("\n"), "root");
      } catch (error) {
        warn("[compose] merge failed, keeping the patched text:", error);
        return composeProgram(raw, patches);
      }
    },
    stats: () => ({
      blocks: kept.length,
      texts: kept.filter((k) => k === "text").length,
      dropped: dropped.size,
      rewrites: repairs.length,
    }),
  };
}

function children(el: ElementNode): ElementNode[] {
  const blocks = el.props.blocks;
  return Array.isArray(blocks)
    ? blocks.filter(
        (b): b is ElementNode =>
          typeof b === "object" && b !== null && b.type === "element",
      )
    : [];
}
