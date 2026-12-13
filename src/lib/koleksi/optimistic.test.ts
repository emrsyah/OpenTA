import { describe, expect, test } from "bun:test";
import { applyToIndex } from "./optimistic";
import type { SavedIndex } from "./types";

const index: SavedIndex = {
  collections: [
    { id: 1, name: "A", count: 2, createdAt: "" },
    { id: 2, name: "B", count: 1, createdAt: "" },
  ],
  saved: { 10: [1], 11: [1, 2], 12: [] },
};
const counts = (i: SavedIndex) => i.collections.map((k) => k.count);

describe("applyToIndex", () => {
  test("save into a collection adds and recounts", () => {
    const out = applyToIndex(index, {
      action: "save",
      catalogIds: [12, 13],
      collectionId: 2,
    });
    expect(out.saved[12]).toEqual([2]);
    expect(out.saved[13]).toEqual([2]);
    expect(counts(out)).toEqual([2, 3]);
  });
  test("save without a collection keeps existing memberships", () => {
    const out = applyToIndex(index, {
      action: "save",
      catalogIds: [10, 14],
      collectionId: null,
    });
    expect(out.saved[10]).toEqual([1]);
    expect(out.saved[14]).toEqual([]);
  });
  test("remove from a collection keeps the paper saved; null unsaves", () => {
    const out = applyToIndex(index, {
      action: "remove",
      catalogIds: [10],
      collectionId: 1,
    });
    expect(out.saved[10]).toEqual([]);
    expect(counts(out)).toEqual([1, 1]);
    const gone = applyToIndex(index, {
      action: "remove",
      catalogIds: [11],
      collectionId: null,
    });
    expect(gone.saved[11]).toBeUndefined();
    expect(counts(gone)).toEqual([1, 0]);
  });
  test("move and delete", () => {
    const moved = applyToIndex(index, {
      action: "move",
      catalogIds: [10, 11],
      from: 1,
      to: 2,
    });
    expect(moved.saved[10]).toEqual([2]);
    expect(moved.saved[11]).toEqual([2]);
    expect(counts(moved)).toEqual([0, 2]);
    const deleted = applyToIndex(index, { action: "delete", collectionId: 1 });
    expect(deleted.collections.map((k) => k.id)).toEqual([2]);
    expect(deleted.saved[10]).toEqual([]);
  });
});
