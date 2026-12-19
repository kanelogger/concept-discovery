import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { routeHref } from "./routes.mjs";
import { revealSelection, scrollWorkspaceTo } from "./lib/utils.mjs";
import { lazyRoute } from "./components/lazy-route.jsx";

const CardDeck = lazyRoute(() => import("./card-deck.jsx"), "default", <p id="deck-loading" role="status">正在打开卡堆…</p>);
const emptyCategories = [];
const modified = event => event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

function AtlasEntry({ entry, open, onToggle, cardMap, currentId, onTurn, cardHref, view, data, onContentReady, onCrossJump, isJumpTarget }) {
  const items = entry.items.flatMap(item => {
    const card = cardMap.get(item.cardId);
    return card ? [{ ...item, card }] : [];
  });
  const panelId = `atlas-deck-${entry.id}`;
  const Heading = view === "disciplines" ? "h2" : "h3";
  function toggle(event) {
    const section = event.currentTarget.closest(".atlas-entry");
    onToggle();
    // Switching decks restores the other group's list and can move this heading.
    requestAnimationFrame(() => {
      const pane = section.closest("#workspace");
      if (pane && section.isConnected) scrollWorkspaceTo(pane, section);
    });
  }
  return <section className="atlas-entry" id={view === "disciplines" ? entry.id : undefined}>
    <header className="atlas-entry-heading">
      <Heading id={`atlas-entry-${entry.id}`} tabIndex={-1}>
        {entry.title}
        {entry.featured && <span className="atlas-featured">精选</span>}
        <span className="atlas-entry-count">{items.length} 张</span>
      </Heading>
      {items.length > 0 && <button type="button" className="atlas-entry-toggle"
        aria-expanded={open} aria-controls={panelId} onClick={toggle}>
        <i className="atlas-stack-icon" aria-hidden="true" />
        {open ? "返回列表" : "卡堆阅读"}
      </button>}
    </header>
    {entry.description && !open && <p className="atlas-description">{entry.description}</p>}
    <div id={panelId} hidden={!open}>
      {open && items.length > 0 && <CardDeck items={items} currentId={currentId}
        entryId={entry.id} description={entry.description} onTurn={onTurn} cardHref={cardHref}
        view={view} data={data} onContentReady={onContentReady} onCrossJump={onCrossJump} contextLabel={isJumpTarget ? entry.title : undefined} />}
    </div>
    {!open && items.length > 0 && <ul className="atlas-card-list">
      {items.map(({ card, note }) => <li key={card.id}>
        <a id={`atlas-row-${entry.id}-${card.id}`} className="card-title-link" href={cardHref(card.id)}
          data-card-id={card.id}>{card.title}</a>
        {(note || card.excerpt) && <p>{note || card.excerpt.split(/(?<=[。！？])/u, 1)[0]}</p>}
      </li>)}
    </ul>}
    {!items.length && <p className="atlas-empty">{view === "disciplines" ? "这个学科暂无已标注的知识卡。" : "这个问题还没有可浏览的知识卡。"}</p>}
  </section>;
}

export function ScenarioAtlas({ data, loading, error, position, onPosition, onRetry, cardHref, onCrossJump, onBack, onContentReady }) {
  useLayoutEffect(() => {
    onContentReady("scenarios");
  }, [data, onContentReady]);
  const view = position.view === "disciplines" ? "disciplines" : "scenes";
  const catalog = data?.catalog;
  const groups = catalog?.status === "ready" ? catalog.groups : emptyCategories;
  const disciplines = data?.disciplines ?? emptyCategories;
  const cardMap = useMemo(() => new Map((data?.cards ?? []).map(card => [card.id, card])), [data]);
  const categories = view === "disciplines" ? disciplines : groups;
  const returnButton = Number.isInteger(position.returnIndex) && onBack &&
    <button type="button" className="atlas-return" onClick={() => void onBack()}>返回原处</button>;
  const open = position.open?.[view];
  const rail = useRef(null);
  const entries = useRef(null);
  const clicked = useRef(null);
  const [visible, setVisible] = useState(null);
  const activeId = visible?.view === view && categories.some(category => category.id === visible.id)
    ? visible.id : position.categoryId || categories[0]?.id;

  useEffect(() => {
    const body = entries.current;
    const pane = body?.closest("#workspace");
    if (!pane) return;
    const targets = categories.map(category => document.getElementById(category.id))
      .filter(target => target && body.contains(target));
    if (!targets.length) return;
    let frame = 0;
    function syncCategory() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const top = pane.scrollTop;
        // At the bottom several headings can be out of reach of the reading
        // line. Keep an explicit jump selected until the pane moves again.
        if (clicked.current?.view === view &&
            (clicked.current.top === null || clicked.current.top === top)) return;
        clicked.current = null;
        const margin = parseFloat(getComputedStyle(targets[0]).scrollMarginBlockStart) || 0;
        const line = pane.getBoundingClientRect().top + margin + 2;
        const atEnd = top > 0 && pane.scrollHeight - pane.clientHeight - top <= 1;
        const target = atEnd ? targets.at(-1) : targets.findLast(node => node.getBoundingClientRect().top <= line) ?? targets[0];
        setVisible(previous => previous?.view === view && previous.id === target.id ? previous : { view, id: target.id });
      });
    }
    pane.addEventListener("scroll", syncCategory, { passive: true });
    const observer = new ResizeObserver(syncCategory);
    observer.observe(pane);
    observer.observe(body);
    syncCategory();
    return () => {
      pane.removeEventListener("scroll", syncCategory);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [categories, view, loading, error]);

  useLayoutEffect(() => {
    revealSelection(rail.current, '[aria-current="location"]');
  }, [activeId, view, loading, error]);

  function jump(event, id) {
    if (event.button || modified(event)) return;
    event.preventDefault();
    const pending = { view, id, top: null };
    clicked.current = pending;
    setVisible({ view, id });
    onPosition({ categoryId: id });
    const category = document.getElementById(id);
    const focus = view === "disciplines" ? document.getElementById(`atlas-entry-${id}`) : category;
    focus?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (clicked.current !== pending || !category?.isConnected) return;
      const pane = category.closest("#workspace");
      scrollWorkspaceTo(pane, category);
      pending.top = pane?.scrollTop ?? 0;
    });
  }

  function renderEntry(entry, categoryId) {
    return <AtlasEntry key={entry.id} entry={entry} cardMap={cardMap} cardHref={cardHref}
      view={view} data={data} onContentReady={onContentReady} onCrossJump={onCrossJump} open={open === entry.id}
      isJumpTarget={position.jumpEntry === entry.id}
      currentId={position.cards?.[entry.id]}
      onToggle={() => onPosition({ categoryId, open: { ...position.open, [view]: open === entry.id ? null : entry.id } })}
      onTurn={cardId => onPosition({ cards: { ...position.cards, [entry.id]: cardId } })} />;
  }

  return <div className="atlas-page" id={data && !loading ? "atlas-content" : undefined} aria-busy={loading || undefined}>
    {(!categories.length || loading || error) && returnButton}
    {loading && <p className="atlas-status" role="status">正在读取分类…</p>}
    {error && <div className="atlas-status" role="alert">
      <p>暂时无法读取分类，可按更新时间浏览或重新读取。</p>
      <button className="atlas-action" type="button" onClick={onRetry}>重新读取</button>
    </div>}
    {!loading && !error && data && <>
      {catalog.status === "duplicate" && <div className="atlas-empty" role="status">
        <p>发现多张名为「场景图鉴」的知识卡，问题场景暂不可用。</p>
        <ul>{catalog.ids.map((id, i) => <li key={id}><a href={cardHref(id)}>查看目录卡 {i + 1}</a></li>)}</ul>
      </div>}
      {catalog.status !== "duplicate" && catalog.diagnostics.length > 0 && <details className="atlas-diagnostics">
        <summary>目录中有 {catalog.diagnostics.length} 处需要检查</summary>
        <ul>{catalog.diagnostics.map((diagnostic, i) => <li key={i}>{diagnostic}</li>)}</ul>
      </details>}
      {!categories.length && <p className="atlas-empty">还没有标注学科的知识卡，可按更新时间查看全部卡片。</p>}
      {categories.length > 0 && <div className="atlas-layout">
        <nav ref={rail} className="atlas-category-nav" aria-label={view === "scenes" ? "问题场景类目" : "学科类目"}>
          {returnButton}
          {categories.map(category => <a key={category.id}
            href={routeHref("scenarios", { view, categoryId: category.id })}
            aria-current={activeId === category.id ? "location" : undefined}
            onClick={event => jump(event, category.id)}>
            <span>{category.title}</span>
            <span className="atlas-count">{view === "scenes" ? category.entries.length : category.items.length}</span>
          </a>)}
        </nav>
        <div ref={entries} className="atlas-entries">
          {view === "scenes" ? groups.map(group => <section className="atlas-group"
            key={group.id} id={group.id} tabIndex={-1}>
            <h2>{group.title}</h2>
            {group.entries.map(entry => renderEntry(entry, group.id))}
          </section>) : disciplines.map(entry => renderEntry(entry, entry.id))}
        </div>
      </div>}
    </>}
    <p className="visually-hidden" id="atlas-card-help">使用左方向键查看上一张，右方向键查看下一张。</p>
  </div>;
}
