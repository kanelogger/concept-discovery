import { useLayoutEffect, useMemo, useRef, useState } from "react";

function reveal(target, focus) {
  let disclosure = target.closest("details");
  while (disclosure) {
    disclosure.open = true;
    disclosure = disclosure.parentElement.closest("details");
  }
  if (focus) target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
}

export function useReaderPosition({ page, sections, anchor, current, onJump }) {
  const rail = useRef(null);
  const jumpedTo = useRef(null);
  const positioned = useRef(null);
  const [active, setActive] = useState("");
  const [unavailable, setUnavailable] = useState(null);
  const [expanded, setExpanded] = useState(new Set());
  const visible = useMemo(() => sections.filter(item => !item.parent || expanded.has(item.parent)), [sections, expanded]);

  useLayoutEffect(() => {
    const root = page.current;
    function sync() {
      setExpanded(new Set([...root.querySelectorAll(".reader-chapters details[open]")].map(item => item.id)));
    }
    sync();
    root.addEventListener("toggle", sync, true);
    return () => root.removeEventListener("toggle", sync, true);
  }, [current, page, sections]);

  useLayoutEffect(() => {
    if (!anchor || !current) {
      jumpedTo.current = positioned.current = null;
      return;
    }
    // Resolving the catalogue can add a chapter after the initial render.
    // Once positioned, a recall toggle or a change to related cards must not
    // unexpectedly return the reader to the original URL fragment.
    if (positioned.current?.current === current && positioned.current.anchor === anchor) return;
    jumpedTo.current = null;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(anchor);
      const isCitation = anchor.startsWith("cd-ref-");
      const pane = page.current.closest("#workspace");
      if (!page.current.querySelector("#reader")?.contains(target)) {
        if (isCitation || anchor.startsWith("part-") || /^\d{14}-[a-z0-9]{7}$/.test(anchor)) {
          positioned.current = { current, anchor };
          setUnavailable({ current, anchor });
          pane.scrollTo(0, 0);
        }
        return;
      }
      positioned.current = { current, anchor };
      reveal(target, isCitation);
      if (sections.some(section => section.id === anchor)) {
        jumpedTo.current = pane.scrollTop;
        setActive(anchor);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [anchor, current, page, sections]);

  useLayoutEffect(() => {
    const root = page.current;
    const pane = root.closest("#workspace");
    const progress = root.querySelector("#reading-progress");
    const runningTitle = root.querySelector(".running-title");
    const targets = visible.map(({ id }) => document.getElementById(id));
    let frame = 0;
    function sync() {
      frame = 0;
      const top = pane.scrollTop;
      const max = pane.scrollHeight - pane.clientHeight;
      const fraction = max > 0 ? Math.min(1, Math.max(0, top / max)) : 1;
      progress.style.transform = "scaleX(" + fraction + ")";
      progress.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));
      runningTitle.classList.toggle("appear", top > 146);
      if (!visible.length || top === jumpedTo.current) return;
      jumpedTo.current = null;
      const marker = pane.getBoundingClientRect().top + 200;
      const current = max > 0 && top >= max - 2 ? targets.at(-1) :
        targets.findLast(target => target && target.getBoundingClientRect().top <= marker);
      setActive(current?.id ?? visible[0].id);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(sync);
    }
    // Images, disclosures and font-size changes can all change scroll progress
    // without firing a scroll event.
    const observer = new ResizeObserver(schedule);
    observer.observe(pane);
    observer.observe(root);
    pane.addEventListener("scroll", schedule, { passive: true });
    sync();
    return () => {
      pane.removeEventListener("scroll", schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [page, visible]);

  useLayoutEffect(() => {
    const directory = rail.current;
    if (!directory || directory.scrollHeight <= directory.clientHeight) return;
    const link = directory.querySelector('[aria-current="location"]');
    if (!link?.getClientRects().length) return;
    const { top } = directory.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    const upper = item.top - top - 6;
    const lower = item.bottom - top - directory.clientHeight + 6;
    if (upper < 0) directory.scrollTop += upper;
    else if (lower > 0) directory.scrollTop += lower;
  }, [active, visible]);

  function jump(event, id) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    onJump(id);
    reveal(target, true);
    jumpedTo.current = page.current.closest("#workspace").scrollTop;
    setActive(id);
  }

  return { rail, active, jump, visible, missing: unavailable?.current === current && unavailable?.anchor === anchor };
}
