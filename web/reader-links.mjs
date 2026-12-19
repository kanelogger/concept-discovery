// The directory contains main cards only. Supplementary documents can still
// be opened by their own links even when they have no directory entry.
export function readingLinks(room, card) {
  const related = [];
  const seen = new Set([card?.id]);
  for (const id of card?.related ?? []) {
    if (seen.has(id) || !room.byId.has(id) || room.isBinned(id)) continue;
    related.push(room.byId.get(id));
    seen.add(id);
    if (related.length === 3) break;
  }
  const order = room.readingOrder ?? [];
  const start = card ? order.indexOf(card.id) : -1;
  if (start >= 0) {
    const inBin = room.isBinned(card.id);
    for (let offset = 1; offset < order.length; offset++) {
      const id = order[(start + offset) % order.length];
      if (id !== card.id && room.byId.has(id) && room.isBinned(id) === inBin) {
        return { related, next: room.byId.get(id) };
      }
    }
  }
  return { related };
}
