import test from "node:test";
import assert from "node:assert/strict";
import { cardDrag, recallPrompt, shuffledOrder, visibleSheets } from "../../web/deck-model.mjs";

const cards = ["a", "b", "c", "d"].map(id => ({ id }));

test("a pile previews actual neighbours in the requested direction, wrapping around and skipping missing cards", () => {
  const visible = cards.filter(card => card.id !== "b");
  assert.deepEqual(visibleSheets(visible, "d"), [cards[3], cards[0], cards[2]]);
  assert.deepEqual(visibleSheets(visible, "a", -1), [cards[0], cards[3], cards[2]]);
  assert.deepEqual(visibleSheets(visible.slice(0, 2), "b"), [cards[0], cards[2]]);
  assert.deepEqual(visibleSheets([cards[1]], "b", -1), [cards[1]]);
  assert.deepEqual(visibleSheets([], "a"), []);
});

test("shuffling keeps every live ID once and starts with a new card without changing the source", () => {
  const ids = cards.map(card => card.id);
  for (const value of [0, .55, .999]) {
    const result = shuffledOrder(cards, "a", () => value);
    assert.notEqual(result[0], "a");
    assert.deepEqual(result.sort(), ids);
  }
  assert.deepEqual(cards.map(card => card.id), ids);
  assert.deepEqual(shuffledOrder([], "missing"), []);
  assert.deepEqual(shuffledOrder([cards[0]], "a"), ["a"]);
});

test("recall uses the author's question, then a situation without revealing the whole answer", () => {
  const card = { question: "判断依据是什么？", situation: "需要比较两个方案。", excerpt: "先校准标准。" };
  assert.equal(recallPrompt(card), card.question);
  assert.equal(recallPrompt({ ...card, question: " " }), card.situation);
  for (const situation of [undefined, "", card.excerpt]) {
    const prompt = recallPrompt({ situation, excerpt: card.excerpt });
    assert.match(prompt, /？$/u);
    assert.ok(!prompt.includes(card.excerpt));
  }
});

test("only horizontal draws turn a card, upward draws save, and short or ambiguous drags release", () => {
  const drag = (x, y, multiple = true) => cardDrag(x, y, 610, 480, multiple);
  assert.equal(drag(150, 4).action, "previous");
  assert.equal(drag(-150, 4).action, "next");
  assert.equal(drag(1, -140).action, "save");
  for (const move of [drag(150, 4), drag(-150, 4), drag(1, -140, false)]) assert.ok(move.armed);
  for (const move of [drag(34, -6), drag(0, -70), drag(180, 3, false), drag(0, 180), drag(160, -160)]) {
    assert.ok(!move.armed);
  }
});
