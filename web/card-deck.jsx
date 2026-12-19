import { useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Counter, Drawing, Icon, subjectStyle, ThemeButton, Tool, ViewPicker } from "./reading-ui.jsx";
import { indexAtlasRelations, ScenarioLinks } from "./scenario-links.jsx";
import { revealSelection } from "./lib/utils.mjs";
import { cardDrag, recallPrompt, shuffledOrder, visibleSheets } from "./deck-model.mjs";
import { animateDraw, animatePile, reducedMotion } from "./deck-motion.mjs";
export { default as stylesheet } from "./card-deck.css?route";

const modified = event => event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
const ignoreKey = event => event.defaultPrevented || event.isComposing || modified(event) ||
  event.target.closest?.("input, textarea, select, [contenteditable=true]");

function Gallery({ room, state, piles, onOpen, onBack, onCollection }) {
  useLayoutEffect(() => {
    function escape(event) {
      if (event.key !== "Escape" || event.repeat || ignoreKey(event)) return;
      event.preventDefault();
      onBack();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onBack]);

  function open(event, pile, startId) {
    const rect = event.currentTarget.querySelector(".jacket").getBoundingClientRect();
    room.deckMemory.set("opening", { entryId: pile.id, rect });
    onOpen({ ...pile, startId });
  }

  return <div className="gallery">
    <div className="wrap shelf-head">
      <div className="section-title">
        <Tool icon="back" size={21} label="返回列表" onClick={onBack} />
        <h1 id="atlas-heading" tabIndex={-1}>卡堆</h1>
      </div>
      <div className="arrange">
        <Counter name="bin" room={room} onClick={() => onCollection("bin")} />
        <i className="divider" />
        <ViewPicker stacks onList={onBack} />
      </div>
    </div>
    <div className="shelves">
      {piles.map(pile => {
        const { icon, hue } = subjectStyle(pile.title);
        const [cover, ...tucked] = visibleSheets(pile.cards, room.deckMemory.get(`resume:${pile.id}`));
        const selected = pile.id === (state.scenarioPosition?.entryId || state.scenarioPosition?.categoryId);
        return <button type="button" className={selected ? "pile selected" : "pile"} key={pile.id} data-do="pile"
          id={`pile-${pile.id}`} style={{ "--tint": hue }} aria-label={`${pile.title}，${pile.cards.length} 张`}
          disabled={!cover} onClick={event => open(event, pile, cover.id)}>
          <span className="spread" aria-hidden="true">
            {tucked.reverse().map((card, i) => <span key={card.id} className={`slip tucked ${i ? "west" : "east"}`}>
              <Drawing card={card} />
            </span>)}
            <span className="slip jacket" data-card={cover?.id}>
              <span className="jacket-meta"><Icon name={icon} size={18} /><small>{pile.cards.length} 张</small></span>
              {cover ? <Drawing card={cover} /> : <Icon name="stack" size={42} />}
              <span className="pile-title" title={pile.title}>{pile.title}</span>
            </span>
          </span>
        </button>;
      })}
    </div>
    {!piles.length && <p className="empty-pack" role="status">暂无可选卡堆</p>}
  </div>;
}

function DeckIndex({ deck, workspace, state, card, open, setOpen, choose }) {
  const container = useRef(null);
  const list = useRef(null);
  const relations = useMemo(() => indexAtlasRelations(state.scenarioRelationsData), [state.scenarioRelationsData]);
  useLayoutEffect(() => {
    if (open) revealSelection(list.current, '[aria-current="true"]');
  }, [open, card?.id]);
  useLayoutEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!container.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open, setOpen]);

  if (!card) return <span>{deck.title}</span>;
  function moveFocus(event) {
    if (ignoreKey(event) || !open || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const entries = [...container.current.querySelectorAll(".deck-menu a, .deck-menu button")];
    const index = entries.indexOf(event.target);
    const step = event.key === "ArrowUp" ? -1 : 1;
    event.preventDefault();
    if (event.key === "Home") entries[0]?.focus();
    else if (event.key === "End") entries.at(-1)?.focus();
    else if (index === -1) list.current.querySelector('[aria-current="true"]')?.focus();
    else entries[(index + step + entries.length) % entries.length]?.focus();
  }
  return <div className="deck-index" ref={container} onKeyDown={moveFocus}>
    <button id="deck-contents" type="button" aria-expanded={open} aria-label="卡片目录" title={deck.title}
      aria-controls={open ? "deck-menu" : undefined}
      onClick={() => setOpen(!open)}>
      <span>{deck.title}</span><Icon name="down" size={14} />
    </button>
    {open && <div className="deck-menu" id="deck-menu">
      <ScenarioLinks cardId={card.id} fromView={deck.view} relations={relations.get(card.id)}
        focusPrefix={`atlas-preview-relation-${deck.entryId}-${card.id}`} onCrossJump={workspace.jumpToAtlas} />
      <ul className="deck-titles" aria-label="卡片目录" ref={list}>
        {deck.cards.map((option, i) => <li key={option.id}>
          <button type="button" aria-current={option.id === card.id ? "true" : undefined}
            onClick={() => choose(option.id)}>
            <small aria-hidden="true">{i + 1}</small>{option.title}
          </button>
        </li>)}
      </ul>
    </div>}
  </div>;
}

function Face({ card, live = false, flipped = false }) {
  const Title = live ? "h1" : "strong";
  const prompt = recallPrompt(card);
  const compact = prompt.length > 48 || card.title.length > 11;
  return <div className={`paper-face${live ? " front" : ""}${compact ? " compact" : ""}`}
    id={live ? "deck-prompt" : undefined} aria-hidden={!live || flipped}>
    <Drawing card={card} />
    <Title>{card.title}</Title>
    {card.aliases?.[0] && <i title={card.aliases[0]}>{card.aliases[0]}</i>}
    <p>{prompt}</p>
  </div>;
}

function UnderCard({ card, depth }) {
  return <div className={`sheet underneath ${depth ? "depth-" + depth : "incoming"}`} data-card={card.id} aria-hidden="true">
    <Face card={card} />
  </div>;
}

function Sheet({ room, deck, card, flipped, onRead, onFlip, onDraw, pack, onDrag, moving, saving }) {
  const pointer = useRef(null);
  const dragged = useRef(false);
  const subject = deck.fromGallery && deck.view !== "scenes" ? deck.title : card.disciplines?.[0];
  const note = card.note || (card.question?.trim() && card.situation);
  useLayoutEffect(() => {
    // A collection edit in another tab can change the card while the pointer is down.
    if (pointer.current) {
      pointer.current = null;
      dragged.current = true;
      onDrag(null);
    }
  }, [card.id, onDrag]);
  function begin(event) {
    if (!event.isPrimary || event.button || modified(event) || moving || pointer.current) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    dragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const grab = pointer.current;
    if (grab?.id !== event.pointerId) return;
    const x = event.clientX - grab.x;
    const y = event.clientY - grab.y;
    if (!dragged.current && Math.hypot(x, y) < 6) return;
    dragged.current = true;
    grab.drag = cardDrag(x, y, pack.current.offsetWidth, pack.current.offsetHeight, deck.cards.length > 1);
    onDrag(grab.drag);
  }
  function end(event) {
    const grab = pointer.current;
    if (grab?.id !== event.pointerId) return;
    pointer.current = null;
    onDrag(null);
    if (event.type === "pointerup" && grab.drag?.armed) onDraw(grab.drag.action, grab.drag.transform);
  }

  return <article className={flipped ? "sheet live flipped" : "sheet live"} data-card={card.id}>
    <div className="flash" data-do="flip" role="button" tabIndex={0} aria-label="翻转卡片" aria-pressed={flipped}
      aria-describedby={flipped ? "deck-answer" : "deck-prompt"} aria-keyshortcuts="Space Enter"
      onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onClick={event => { if (!modified(event) && (!dragged.current || !event.detail)) onFlip(); }}>
      <div key={card.id} className="faces">
        <Face card={card} live flipped={flipped} />
        <div className="paper-face reverse" id="deck-answer" aria-hidden={!flipped}>
          <h2>{card.title}</h2>
          <div className="answer-body">
            <p>{card.excerpt || "打开详情，回到原文核对你的理解。"}</p>
            {note && note !== card.excerpt && <div className="answer-note">{note}</div>}
          </div>
        </div>
      </div>
    </div>
    <div className="paper-index">
      <Icon name={subject ? subjectStyle(subject).icon : "stack"} size={18} />
      {!deck.fromGallery && subject && <span>{subject}</span>}
    </div>
    <Bookmark card={card} room={room} />
    <Tool icon="book" data-do="read" label="阅读详情" size={26} id="deck-read" className="read-detail" onClick={() => onRead(card.id)} />
    {saving && <span className="decision" aria-hidden="true"><Icon name="star" size={35} /></span>}
  </article>;
}

function Study({ room, workspace, state, deck, onChange, onBack, onRead, onCollection, onLogout }) {
  const pack = useRef(null);
  const [open, setOpen] = useState(() => Boolean(state.scenarioPosition?.focusId?.startsWith("atlas-preview-relation-")));
  const [drag, setDrag] = useState(null);
  const [flight, setFlight] = useState(null);
  const { cards } = deck;
  const index = Math.max(0, cards.findIndex(c => c.id === deck.id));
  const active = cards[index];
  const flipped = Boolean(active?.id === deck.id && deck.flipped);
  const canTurn = cards.length > 1;
  const memory = room.deckMemory;
  const undoKey = `undo:${deck.key}`;
  const log = memory.get(undoKey) ?? [];
  const lastIndex = log.findLastIndex(entry => room.isSaved(entry.id) && !room.isBinned(entry.id));
  const latest = log[lastIndex];

  // Navigation records the destination immediately. Only the outgoing face waits for animation.
  const moving = Boolean(flight && active?.id === flight.to && cards.some(c => c.id === flight.from));
  const action = drag?.action || (moving ? flight.action : "");
  const incoming = moving && flight.incoming;
  const step = !incoming && action === "previous" ? -1 : 1;
  const [current, under, bottom] = visibleSheets(cards, moving ? flight.from : active?.id, step);

  useLayoutEffect(() => {
    if (!flight) return;
    if (!moving) { setFlight(null); return; }
    const animation = animateDraw(pack.current, flight);
    animation.finished.then(() => setFlight(null), () => {});
    return () => animation.cancel();
  }, [flight, moving]);

  useLayoutEffect(() => {
    if (active && deck.entryId && deck.fromGallery) memory.set(`resume:${deck.entryId}`, active.id);
    if (!active) {
      setDrag(null);
      setOpen(false);
    }
  }, [active, deck.entryId, deck.fromGallery, memory]);

  function show(id, face = false) {
    onChange({ id, flipped: face });
  }
  function choose(id) {
    setOpen(false);
    if (id !== active.id) show(id);
    pack.current?.querySelector(".flash").focus({ preventScroll: true });
  }
  function draw(action, transform) {
    if (moving || !active || (!canTurn && action !== "save")) return;
    const step = action === "previous" ? -1 : 1;
    const next = cards[(index + step + cards.length) % cards.length];
    if (action === "save") {
      if (room.isSaved(active.id)) room.toast("已在收藏中");
      else {
        memory.set(undoKey, [...log, { id: active.id, flipped }]);
        room.setSaved(active.id, true);
      }
    }
    if (!reducedMotion() && canTurn) {
      setFlight({ from: active.id, to: next.id, flipped, action, transform: transform || "none",
        incoming: action === "previous" && !transform });
    }
    show(next.id);
  }
  function undo() {
    memory.set(undoKey, log.slice(0, lastIndex));
    room.setSaved(latest.id, false);
    if (cards.some(c => c.id === latest.id)) show(latest.id, latest.flipped);
    room.toast("已撤销");
  }
  function shuffle() {
    const order = shuffledOrder(cards, active.id);
    onChange({ id: order[0], flipped: false, order });
  }
  function flip() {
    if (active && !moving && !drag) show(active.id, !flipped);
  }

  const keyDown = useEffectEvent(event => {
    if (ignoreKey(event)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (event.repeat) return;
      if (!open) return onBack();
      setOpen(false);
      document.getElementById("deck-contents")?.focus({ preventScroll: true });
      return;
    }
    if (!active || open || drag || moving || state.navigating) return;
    const move = { ArrowLeft: "previous", ArrowRight: "next", ArrowUp: "save" }[event.key];
    if (move) {
      event.preventDefault();
      if (!event.repeat) draw(move);
    } else if ((event.key === " " || event.key === "Enter") && !event.target.closest?.("button,a")) {
      event.preventDefault();
      if (!event.repeat) flip();
    }
  });
  useLayoutEffect(() => {
    document.addEventListener("keydown", keyDown);
    return () => document.removeEventListener("keydown", keyDown);
  }, []);

  return <>
    <div className="study-top wrap">
      <div className="book-path" id="atlas-heading" tabIndex={-1}>
        <Tool icon="back" label={deck.fromGallery ? "返回卡堆" : "返回列表"} size={22} onClick={onBack} />
        <DeckIndex {...{ deck, workspace, state, open, setOpen, choose }} card={active} />
      </div>
      <div className="meter" aria-live="polite" aria-atomic="true">
        <span>{active ? index + 1 : 0} <small>/ {cards.length}</small></span>
        <div><i style={{ width: `${active ? (index + 1) * 100 / cards.length : 0}%` }} /></div>
      </div>
      <div className="reader-actions">
        {latest && <Tool icon="undo" data-do="undo" label="撤销上次操作" disabled={moving} onClick={undo} />}
        {canTurn && <Tool icon="shuffle" label="打乱顺序" data-do="shuffle" disabled={moving} onClick={shuffle} />}
        <i className="divider" />
        <Counter name="saved" room={room} onClick={() => onCollection("saved")} />
        <Counter name="bin" room={room} onClick={() => onCollection("bin")} />
        <ThemeButton room={room} />
        {onLogout && <Tool icon="exit" label="退出登录" onClick={onLogout} />}
      </div>
    </div>
    <div className="desk" id={deck.entryId ? `atlas-preview-${deck.entryId}` : undefined} tabIndex={-1}>
      {current ? <div className="study-zone">
        <Tool icon="prev" className="turn" label="上一张" size={26} disabled={!canTurn} onClick={() => draw("previous")} />
        <div className={["pack", drag && "dragging", moving && "settling", drag?.armed && "ready", incoming && "pulling"].filter(Boolean).join(" ")}
          ref={pack} data-direction={action} style={{ "--pull": drag?.pull ?? (moving && !incoming ? 1 : 0), "--drag": drag?.transform }}>
          {bottom && !(incoming && bottom.id === active.id) && <UnderCard card={bottom} depth={2} />}
          {under && !(incoming && under.id === active.id) && <UnderCard card={under} depth={1} />}
          <Sheet room={room} deck={deck} card={current} pack={pack} onRead={onRead} onFlip={flip}
            onDraw={draw} onDrag={setDrag} flipped={moving ? flight.flipped : flipped} moving={moving} saving={action === "save"} />
          {incoming && <UnderCard card={active} />}
        </div>
        <Tool icon="next" className="turn" label="下一张" size={26} disabled={!canTurn} onClick={() => draw("next")} />
      </div> : <div className="empty-pack">
        <Icon name="stack" size={40} />
        <h1>这叠卡已空</h1>
        <div>
          <Tool icon="grid" label="返回挑选" onClick={onBack} />
          <Tool icon="bin" label="查看回收站" onClick={() => onCollection("bin")} />
        </div>
      </div>}
    </div>
  </>;
}

export default function CardDeck(props) {
  const { deck, workspace, state, room } = props;
  const root = useRef(null);
  const memory = room.deckMemory;
  useLayoutEffect(() => {
    workspace.routeContentReady(state.route);
  }, [workspace, state.route, state.scenarioPosition, deck?.key, deck?.id]);

  useLayoutEffect(() => {
    const pack = root.current.querySelector(".pack");
    const source = memory.get(deck ? "opening" : "closing");
    memory.delete("opening");
    memory.delete("closing");
    if (!deck && source && state.scenarioPosition?.focusId === `pile-${source.entryId}`) {
      // Scroll restoration in the workspace precedes measuring the returning cover.
      const frame = requestAnimationFrame(() => {
        const pile = document.getElementById(`pile-${source.entryId}`);
        animatePile(source.rect, pile?.querySelector(".jacket"), false);
        pile?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(frame);
    }
    if (source && deck?.fromGallery && source.entryId === deck.entryId) {
      animatePile(source.rect, pack, true);
      pack?.querySelector(".flash").focus({ preventScroll: true });
    }
    if (pack && deck?.fromGallery) return () => {
      memory.set("closing", { entryId: deck.entryId, rect: pack.getBoundingClientRect() });
    };
  }, [deck?.key, deck?.entryId, deck?.fromGallery, memory]);

  return <section id="atlas-content" ref={root} className={deck ? "deck-room" : "deck-gallery"}>
    {deck ? <Study key={deck.key} {...props} /> : <Gallery {...props} />}
  </section>;
}
