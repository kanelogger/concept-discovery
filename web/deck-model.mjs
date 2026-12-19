// Only the cards in the current, filtered pile may appear under the reader.
export function visibleSheets(cards, id, direction = 1) {
  const start = Math.max(0, cards.findIndex(card => card.id === id));
  return Array.from({ length: Math.min(cards.length, 3) }, (_, depth) =>
    cards[(start + depth * direction + cards.length) % cards.length]);
}

export function recallPrompt(card) {
  const question = card.question?.trim();
  if (question) return question;
  const situation = card.situation?.trim();
  return situation && situation !== card.excerpt ? situation : "你会怎样用自己的话解释这个概念？";
}

export function shuffledOrder(cards, currentId, random = Math.random) {
  const ids = cards.map(card => card.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  if (ids.length > 1 && ids[0] === currentId) ids.push(ids.shift());
  return ids;
}

export function cardDrag(x, y, width, height, canTurn) {
  const upwards = -y > Math.abs(x) * 1.08;
  const sideways = canTurn && Math.abs(x) > Math.abs(y) * 1.1;
  const action = upwards ? "save" : sideways ? (x > 0 ? "previous" : "next") : "";
  const distance = upwards ? -y : Math.abs(x);
  const threshold = upwards ? Math.min(100, height * .19) : Math.min(118, width * .18);
  const pull = action ? Math.min(1, distance / threshold) : 0;
  const dx = action ? x : x * .3;
  const dy = action ? y : y * .3;
  const angle = Math.max(-16, Math.min(16, dx * .045));
  return { action, pull, armed: pull === 1, transform: `translate3d(${dx}px,${dy}px,0) rotate(${angle}deg)` };
}
