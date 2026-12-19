import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { revealSelection, scrollWorkspaceTo } from "./lib/utils.mjs";
import { indexAtlasRelations, ScenarioLinks } from "./scenario-links.jsx";
export { default as stylesheet } from "./card-deck.css?route";

const easing = "cubic-bezier(.16, 1, .3, 1)";
const modified = event => event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

function CardContent({ item, titleHref, titleId }) {
  return <>
    {item.note && <p className="atlas-card-note">{item.note}</p>}
    <h3>{titleHref ? <a className="atlas-card-title-link" id={titleId} href={titleHref}>{item.card.title}</a> : item.card.title}</h3>
    {item.card.excerpt && <p className="atlas-card-excerpt">{item.card.excerpt}</p>}
  </>;
}

export default function CardDeck({ items, currentId, entryId, description, onTurn, cardHref, view, data, onCrossJump, contextLabel, onContentReady }) {
  const relations = useMemo(() => indexAtlasRelations(data), [data]);
  useLayoutEffect(() => { onContentReady("scenarios"); }, [onContentReady]);
  const card = useRef(null);
  const picker = useRef(null);
  const gesture = useRef(null);
  const animation = useRef(null);
  const [preview, setPreview] = useState(null);
  const index = Math.max(0, items.findIndex(item => item.card.id === currentId));
  const active = items[index];
  const canTurn = direction => Boolean(items[index + direction]);
  const hasGestures = items.length > 1;
  const motionReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => () => animation.current?.cancel(), []);
  useLayoutEffect(() => {
    revealSelection(picker.current, '[aria-current="true"]');
  }, [active.card.id]);

  function offset(distance) {
    card.current.style.setProperty("--atlas-drag", `${distance}px`);
    card.current.style.setProperty("--atlas-tilt", `${Math.max(-13, Math.min(13, distance / 13))}deg`);
  }

  function chooseCard(id, pointerSelection) {
    animation.current?.cancel();
    animation.current = null;
    const node = card.current;
    if (gesture.current) {
      const { id: pointerId } = gesture.current;
      gesture.current = null;
      delete node.dataset.dragging;
      if (node.hasPointerCapture(pointerId)) node.releasePointerCapture(pointerId);
    }
    offset(0);
    setPreview(null);
    if (active.card.id !== id) onTurn(id);
    if (pointerSelection) requestAnimationFrame(() => {
      if (!node.isConnected) return;
      const pane = node.closest("#workspace");
      if (pane && node.getBoundingClientRect().top + 88 > pane.getBoundingClientRect().bottom) scrollWorkspaceTo(pane, node);
    });
  }

  async function turn(direction) {
    if (animation.current || !canTurn(direction)) return;
    const next = items[index + direction];
    if (motionReduced()) {
      offset(0);
      setPreview(null);
      onTurn(next.card.id);
      return;
    }
    const node = card.current;
    const distance = Math.max(350, node.clientWidth * 1.14);
    setPreview(next);
    const release = node.animate([
      { transform: getComputedStyle(node).transform },
      { transform: `translateX(${-direction * distance}px) rotate(${-direction * 13}deg)` },
    ], { duration: 190, easing: "cubic-bezier(.32,.62,.78,1)", fill: "forwards" });
    animation.current = release;
    try {
      await release.finished;
      onTurn(next.card.id);
      offset(0);
      setPreview(null);
      release.cancel();
      const advance = node.animate([
        { transform: "translateY(5px) scale(.976)" }, { transform: "none" },
      ], { duration: 210, easing });
      animation.current = advance;
      await advance.finished;
    } catch (error) {
      if (error.name !== "AbortError") throw error;
    } finally {
      animation.current = null;
    }
  }

  async function settle() {
    const node = card.current;
    const from = getComputedStyle(node).transform;
    offset(0);
    if (!motionReduced() && from !== getComputedStyle(node).transform) {
      const reset = node.animate([{ transform: from }, { transform: "none" }], { duration: 220, easing });
      animation.current = reset;
      try {
        await reset.finished;
      } catch (error) {
        if (error.name !== "AbortError") throw error;
      } finally {
        animation.current = null;
      }
    }
    if (node.isConnected) setPreview(null);
  }

  function start(event) {
    if (!hasGestures || !event.isPrimary || event.button !== 0 || modified(event) ||
        animation.current || gesture.current || event.target.closest("a")) return;
    gesture.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0, horizontal: false,
    };
  }

  function move(event) {
    const grab = gesture.current;
    if (grab?.id !== event.pointerId) return;
    const dx = event.clientX - grab.x;
    const dy = event.clientY - grab.y;
    if (!grab.horizontal) {
      if (Math.abs(dy) >= 9 && Math.abs(dy) > Math.abs(dx)) {
        finish(event, false);
        return;
      }
      if (Math.abs(dx) < 9) return;
      grab.horizontal = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "";
    }
    grab.distance = dx;
    if (!motionReduced()) {
      const direction = dx < 0 ? 1 : -1;
      setPreview(items[index + direction] ?? null);
      offset(dx * (canTurn(direction) ? 1 : .28));
    }
  }

  function finish(event, commit) {
    const grab = gesture.current;
    if (grab?.id !== event.pointerId) return;
    const node = event.currentTarget;
    gesture.current = null;
    delete node.dataset.dragging;
    if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
    const threshold = Math.max(44, Math.min(90, node.clientWidth * .19));
    let direction = 0;
    if (commit && Math.abs(grab.distance) >= threshold) {
      direction = grab.distance < 0 ? 1 : -1;
    } else if (commit && !grab.horizontal && Math.hypot(event.clientX - grab.x, event.clientY - grab.y) < 9) {
      const bounds = node.getBoundingClientRect();
      const hit = (event.clientX - bounds.left) / bounds.width;
      if (hit >= 0 && hit <= .24) direction = -1;
      if (hit >= .76 && hit <= 1) direction = 1;
    }
    if (direction && canTurn(direction)) void turn(direction);
    else if (grab.horizontal) void settle();
  }

  function arrowTurn(event) {
    if (!hasGestures || event.target !== event.currentTarget || modified(event) || gesture.current) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    void turn(direction);
  }

  return <div className={description || hasGestures ? "atlas-deck" : "atlas-deck atlas-deck--solo"}>
    {(description || hasGestures) && <div className="atlas-deck-intro">
      {description && <p>{description}</p>}
      {hasGestures && <>
        <p className="atlas-gesture-hint">选卡名切换，或左右滑动翻卡。</p>
        <ul className="atlas-card-picker" ref={picker} aria-label="卡片目录">
          {items.map(({ card: option }) => <li key={option.id}>
            <button type="button" aria-current={option.id === active.card.id ? "true" : undefined}
              onClick={event => chooseCard(option.id, event.detail > 0)}>{option.title}</button>
          </li>)}
        </ul>
      </>}
    </div>}
    <div className="atlas-deck-main">
      <div className="atlas-stage">
        {hasGestures && <>
          <div className="atlas-card-back" aria-hidden="true" />
          <div className="atlas-card-back" aria-hidden="true" />
        </>}
        {preview && <article className="atlas-card atlas-card-preview" aria-hidden="true">
          <CardContent item={preview} />
        </article>}
        <article className="atlas-card" id={`atlas-preview-${entryId}`} ref={card}
          data-gestures={hasGestures || undefined}
          tabIndex={hasGestures ? 0 : -1}
          aria-describedby={hasGestures ? "atlas-card-help" : undefined}
          aria-keyshortcuts={hasGestures ? "ArrowLeft ArrowRight" : undefined}
          onPointerDown={start} onPointerMove={move}
          onPointerUp={event => finish(event, true)}
          onPointerCancel={event => finish(event, false)}
          onLostPointerCapture={event => finish(event, false)}
          onPointerLeave={event => { if (!gesture.current?.horizontal) finish(event, false); }}
          onKeyDown={arrowTurn}>
          {contextLabel && <p className="atlas-cross-context">{contextLabel}</p>}
          <CardContent item={active} titleHref={hasGestures ? undefined : cardHref(active.card.id)}
            titleId={hasGestures ? undefined : `atlas-card-${entryId}`} />
          <ScenarioLinks cardId={active.card.id} fromView={view} relations={relations.get(active.card.id)}
            focusPrefix={`atlas-preview-relation-${entryId}-${active.card.id}`} onCrossJump={onCrossJump} />
          {hasGestures && <a className="atlas-card-link" id={`atlas-card-${entryId}`} href={cardHref(active.card.id)} draggable={false}>
            打开知识卡
          </a>}
        </article>
      </div>
      {hasGestures && <div className="atlas-controls">
        <button type="button" disabled={!canTurn(-1)} onClick={() => void turn(-1)}>上一张</button>
        <span role="status">{index + 1} / {items.length}<span className="visually-hidden">，{active.card.title}</span></span>
        <button type="button" disabled={!canTurn(1)} onClick={() => void turn(1)}>下一张</button>
      </div>}
    </div>
  </div>;
}
