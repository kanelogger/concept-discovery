import test from "node:test";
import assert from "node:assert/strict";
import { readingLinks } from "../../web/reader-links.mjs";

const cards = ["a", "b", "c", "d", "e", "f"].map(id => ({ id, title: id }));
const byId = new Map(cards.map(card => [card.id, card]));

test("continuation cards use real unique neighbours and skip unavailable and locally binned targets", () => {
  const room = { byId, isBinned: id => id === "b" };
  const card = { id: "a", related: ["missing", "a", "b", "d", "d", "c", "f", "e"] };
  assert.deepEqual(readingLinks(room, card).related, [byId.get("d"), byId.get("c"), byId.get("f")]);
  assert.deepEqual(readingLinks(room, undefined), { related: [] });
});

test("next follows the reader's actual order within the same collection, including wraparound", () => {
  const room = { byId, readingOrder: ["a", "b", "removed", "f", "d"], isBinned: id => ["b", "d"].includes(id) };
  assert.equal(readingLinks(room, byId.get("a")).next, byId.get("f"));
  assert.equal(readingLinks(room, byId.get("f")).next, byId.get("a"));
  assert.equal(readingLinks(room, byId.get("d")).next, byId.get("b"));
  assert.equal(readingLinks(room, byId.get("c")).next, undefined);
  const onlyOne = { ...room, readingOrder: ["a", "a", "b", "removed"] };
  assert.equal(readingLinks(onlyOne, byId.get("a")).next, undefined);
});
