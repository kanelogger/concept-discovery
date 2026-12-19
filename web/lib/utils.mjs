export function scrollWorkspaceTo(pane, target) {
  if (!pane || !target) return;
  const margin = parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0;
  pane.scrollTo(0, pane.scrollTop + target.getBoundingClientRect().top - pane.getBoundingClientRect().top - margin);
}

// Move only the inner directory, never the surrounding reading pane.
export function revealSelection(nav, selector) {
  const link = nav?.querySelector(selector);
  if (!link) return;
  const bounds = nav.getBoundingClientRect();
  const item = link.getBoundingClientRect();
  const clip = (start, end, size) => start < 0 ? start : Math.max(0, end - size);
  nav.scrollBy(clip(item.left - bounds.left, item.right - bounds.left, nav.clientWidth),
    clip(item.top - bounds.top, item.bottom - bounds.top, nav.clientHeight));
}
