import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  bearerKey,
  cleanAppLabel,
  generateKey,
  hashKey,
  isWellFormedKey,
  KEY_PREFIX_LENGTH,
  keyPrefix,
  sameHash,
} from "./keys";
import {
  cleanToolList,
  DEFAULT_TOOLS,
  TOOL_NAMES,
  TOOLS,
  toolInput,
} from "./tools";

describe("keys", () => {
  test("generated keys are well formed, unique, and never equal their hash", () => {
    const a = generateKey();
    const b = generateKey();
    expect(isWellFormedKey(a.plain)).toBe(true);
    expect(a.plain).toHaveLength(4 + 43);
    expect(a.plain).not.toBe(b.plain);
    expect(a.hash).not.toBe(b.hash);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hash).not.toContain(a.plain.slice(4));
  });

  test("prefix is the first characters and does not reveal the secret part", () => {
    const k = generateKey();
    expect(k.prefix).toBe(k.plain.slice(0, KEY_PREFIX_LENGTH));
    expect(keyPrefix(k.plain)).toBe(k.prefix);
    expect(k.prefix.length).toBeLessThan(k.plain.length / 3);
  });

  test("hash is deterministic and verifies only the same key", () => {
    const k = generateKey();
    expect(hashKey(k.plain)).toBe(k.hash);
    expect(sameHash(k.hash, hashKey(k.plain))).toBe(true);
    expect(sameHash(k.hash, generateKey().hash)).toBe(false);
  });

  test("sameHash rejects malformed digests instead of throwing", () => {
    const k = generateKey();
    expect(sameHash(k.hash, "")).toBe(false);
    expect(sameHash(k.hash, "abc")).toBe(false);
    expect(sameHash("zz", k.hash)).toBe(false);
  });

  test("bearerKey accepts only a well-formed bearer key", () => {
    const k = generateKey();
    expect(bearerKey(`Bearer ${k.plain}`)).toBe(k.plain);
    expect(bearerKey(`bearer ${k.plain}`)).toBe(k.plain);
    expect(bearerKey(null)).toBeNull();
    expect(bearerKey(k.plain)).toBeNull();
    expect(bearerKey("Bearer ")).toBeNull();
    expect(bearerKey("Bearer ota_short")).toBeNull();
    expect(bearerKey(`Basic ${k.plain}`)).toBeNull();
    expect(bearerKey(`Bearer ${k.plain}x`)).toBeNull();
    expect(bearerKey(`Bearer ${k.plain} extra`)).toBeNull();
    expect(bearerKey(`Bearer sk_${k.plain.slice(4)}`)).toBeNull();
  });

  test("app labels are trimmed, single-line and 1–40 characters", () => {
    expect(cleanAppLabel("  Claude\n Desktop ")).toBe("Claude Desktop");
    expect(cleanAppLabel("")).toBeNull();
    expect(cleanAppLabel("   ")).toBeNull();
    expect(cleanAppLabel("x".repeat(41))).toBeNull();
    expect(cleanAppLabel(42)).toBeNull();
  });
});

describe("tools", () => {
  const schema = <T extends keyof typeof toolInput>(name: T) =>
    z.object(toolInput[name]);

  test("catalog, schemas and defaults agree", () => {
    expect(TOOLS.map((t): string => t.name).sort()).toEqual(
      Object.keys(toolInput).sort(),
    );
    expect(DEFAULT_TOOLS).toEqual(TOOL_NAMES);
  });

  test("search_theses validates query, filters and limit", () => {
    const s = schema("search_theses");
    expect(s.safeParse({ query: "deteksi hoaks" }).success).toBe(true);
    expect(
      s.safeParse({
        query: "deteksi hoaks",
        kinds: ["skripsi", "tesis"],
        year_from: 2021,
        year_to: 2024,
        program: "S1 Informatika",
        limit: 20,
      }).success,
    ).toBe(true);
    expect(s.safeParse({}).success).toBe(false);
    expect(s.safeParse({ query: " a " }).success).toBe(false);
    expect(s.safeParse({ query: "x".repeat(301) }).success).toBe(false);
    expect(s.safeParse({ query: "hoaks", limit: 21 }).success).toBe(false);
    expect(s.safeParse({ query: "hoaks", limit: 2.5 }).success).toBe(false);
    expect(s.safeParse({ query: "hoaks", kinds: ["buku"] }).success).toBe(
      false,
    );
    expect(s.safeParse({ query: "hoaks", kinds: [] }).success).toBe(false);
    expect(s.safeParse({ query: "hoaks", year_from: 1800 }).success).toBe(
      false,
    );
  });

  test("get_thesis needs a positive integer id", () => {
    const s = schema("get_thesis");
    expect(s.safeParse({ id: 193161 }).success).toBe(true);
    expect(s.safeParse({ id: 0 }).success).toBe(false);
    expect(s.safeParse({ id: -3 }).success).toBe(false);
    expect(s.safeParse({ id: "193161" }).success).toBe(false);
  });

  test("find_supervisors and topic_stats need a topic", () => {
    expect(
      schema("find_supervisors").safeParse({ topic: "IoT", limit: 10 }).success,
    ).toBe(true);
    expect(
      schema("find_supervisors").safeParse({ topic: "IoT", limit: 11 }).success,
    ).toBe(false);
    expect(schema("topic_stats").safeParse({ topic: "IoT" }).success).toBe(
      true,
    );
    expect(schema("topic_stats").safeParse({ query: "IoT" }).success).toBe(
      false,
    );
  });

  test("cleanToolList keeps known names once, in catalog order", () => {
    expect(
      cleanToolList(["topic_stats", "nope", "search_theses", "topic_stats"]),
    ).toEqual(["search_theses", "topic_stats"]);
    expect(cleanToolList("search_theses")).toBeNull();
    expect(cleanToolList([])).toEqual([]);
  });
});
