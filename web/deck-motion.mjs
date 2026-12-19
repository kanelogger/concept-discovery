export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Move between the pile cover and the reading table in viewport coordinates.
export function animatePile(start, target, opening) {
  if (!start?.width || !target || reducedMotion()) return;
  const end = target.getBoundingClientRect();
  if (!end.width || !end.height) return;
  const x = start.left + start.width / 2 - end.left - end.width / 2;
  const y = start.top + start.height / 2 - end.top - end.height / 2;
  const transform = `translate(${x}px, ${y}px) scale(${start.width / end.width}, ${start.height / end.height})`;
  target.animate([
    { transform: transform + (opening ? " rotate(-3deg)" : ""), opacity: opening ? 1 : .5 },
    { transform: "none", opacity: 1 },
  ], { duration: opening ? 490 : 360, easing: "cubic-bezier(.18,.8,.18,1)" });
  if (opening) {
    for (const node of target.closest(".deck-room").querySelectorAll(".study-top, .turn, .live .flash")) {
      node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, delay: 120, fill: "backwards" });
    }
  }
}

export function animateDraw(pack, { incoming, action, transform }) {
  if (incoming) {
    return pack.querySelector(".incoming").animate([
      { transform: "translate3d(-102%, 5%, 0) rotate(-14deg)", opacity: 0 },
      { transform: "translate3d(-72%, 1%, 0) rotate(-10deg)", opacity: 1, offset: .22 },
      { transform: "none", opacity: 1 },
    ], { duration: 390, fill: "forwards", easing: "cubic-bezier(.17,.8,.26,1)" });
  }
  const sign = action === "previous" ? 1 : -1;
  const save = action === "save";
  return pack.querySelector(".live").animate([
    { transform, opacity: 1 },
    { transform: save ? "translate3d(0,-53%,0) rotate(2deg)" :
      `translate3d(${sign * 62}%, -5%,0) rotate(${sign * 12}deg)`, opacity: .93, offset: .6 },
    { transform: save ? "translate3d(0,-125%,0) rotate(4deg)" :
      `translate3d(${sign * 123}%, 4%,0) rotate(${sign * 21}deg)`, opacity: 0 },
  ], { duration: 340, fill: "forwards", easing: "cubic-bezier(.37,.05,.36,1)" });
}
