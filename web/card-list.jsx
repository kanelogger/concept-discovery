import { useEffect, useRef, useState } from "react";
import { Button } from "./components/ui/button.jsx";
import { ScenarioAtlas } from "./scenario-atlas.jsx";
import { lazyRoute } from "./components/lazy-route.jsx";
import { emptyFilters, hasFilters, hasScenes } from "./routes.mjs";

function KeywordSearch({ query, workspace }) {
  const composing = useRef(false);
  const [draft, setDraft] = useState("");
  return <form className="keyword-field" onSubmit={event => {
    event.preventDefault();
    if (!composing.current) void workspace.setQuery(event.currentTarget.elements.keyword.value, { immediate: true });
  }}>
    <label className="visually-hidden" htmlFor="search-input">关键词</label>
    <div className="keyword-control">
      <input id="search-input" name="keyword" type="search" placeholder="搜索标题、正文和补充阅读" maxLength={1000}
        value={composing.current ? draft : query}
        onCompositionStart={event => {
          composing.current = true;
          setDraft(event.currentTarget.value);
          workspace.pauseQuery();
        }}
        onCompositionEnd={event => {
          composing.current = false;
          void workspace.setQuery(event.currentTarget.value);
        }}
        onKeyDown={event => {
          if (event.key === "Enter" && (composing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229))
            event.preventDefault();
        }}
        onChange={event => {
          const value = event.currentTarget.value;
          if (composing.current) setDraft(value);
          else if (value !== workspace.getSnapshot().query) void workspace.setQuery(value);
        }} />
      <button type="submit" className="search-submit" aria-label="搜索"><span aria-hidden="true" /></button>
    </div>
  </form>;
}

function TagFilter({ state, workspace }) {
  const [open, setOpen] = useState(false);
  const field = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!field.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  function close() {
    trigger.current.focus();
    setOpen(false);
  }
  function toggle() {
    if (!open) void workspace.loadListTags();
    setOpen(!open);
  }
  function choose(tag) {
    close();
    if (tag !== state.tag) void workspace.applyFilters({ tag });
  }
  function onKeyDown(event) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) { toggle(); return; }
      const choices = Array.from(field.current.querySelectorAll(".tag-options button"));
      const current = choices.indexOf(event.target);
      const next = current < 0
        ? choices.findIndex(button => button.getAttribute("aria-pressed") === "true")
        : (current + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length;
      choices[next]?.focus();
    }
  }
  return <div ref={field} className="tag-field" onKeyDown={onKeyDown}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <label className="visually-hidden" id="tag-label" htmlFor="tag-filter">标签</label>
    <button type="button" id="tag-filter" ref={trigger} className="tag-trigger"
      aria-labelledby="tag-label tag-value" aria-expanded={open} aria-controls="tag-options" onClick={toggle}>
      <span id="tag-value">{state.tag || "全部标签"}</span>
    </button>
    {open && <div id="tag-options" className="tag-options" role="group" aria-labelledby="tag-label">
      <TagOptions state={state} choose={choose} onRetry={() => {
        trigger.current.focus();
        void workspace.loadListTags();
      }} />
    </div>}
  </div>;
}

const loadTimeline = () => import("./card-timeline.jsx");
const Timeline = lazyRoute(loadTimeline);
const TagOptions = lazyRoute(loadTimeline, "TagOptions", <p role="status">正在读取标签…</p>);
const labels = { disciplines: "按学科", scenes: "按问题场景", updated: "按更新时间" };

function IndexTabs({ state, workspace, view }) {
  const [scenesAvailable, setScenesAvailable] = useState(false);
  const data = state.scenarioRelationsData;
  // A direct link to the timeline can bypass the grouped index entirely.
  useEffect(() => {
    if (data || view !== "updated") return;
    const controller = new AbortController();
    void workspace.readAtlasRelations(controller.signal).then(result => {
      if (!controller.signal.aborted) setScenesAvailable(hasScenes(result));
    }).catch(() => { /* Timeline navigation still works offline. */ });
    return () => controller.abort();
  }, [data, view, workspace]);
  const showScenes = view === "scenes" || (data ? hasScenes(data) : scenesAvailable);
  const views = Object.keys(labels).filter(key => key !== "scenes" || showScenes);

  function switchTo(next) {
    if (next === view) return;
    if (next === "updated") void workspace.listPage({ nextFilters: emptyFilters });
    else if (view === "updated") void workspace.scenarioPage({ position: { view: next } });
    else workspace.setScenarioPosition({ view: next, categoryId: "", top: 0, focusId: undefined });
    document.getElementById("workspace")?.scrollTo(0, 0);
  }

  function onKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const index = views.indexOf(view);
    const next = {
      ArrowLeft: views.at(index - 1), ArrowRight: views[(index + 1) % views.length],
      Home: views[0], End: views.at(-1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    switchTo(next);
    document.getElementById("index-tab-" + next)?.focus();
  }
  return <div className="index-tabs" role="tablist" aria-label="知识卡浏览方式" onKeyDown={onKeyDown}>
    {views.map(key => <button key={key} type="button" role="tab" id={"index-tab-" + key}
      aria-selected={view === key} aria-controls="index-panel" tabIndex={view === key ? 0 : -1}
      onClick={() => switchTo(key)}>{labels[key]}</button>)}
  </div>;
}

export default function CardList({ state, workspace, children }) {
  const { updatedFrom, updatedTo } = state;
  const hasDateRange = updatedFrom !== updatedTo;
  const grouped = state.route === "scenarios";
  const filtered = !grouped && hasFilters(state);
  const view = grouped ? state.scenarioPosition.view : "updated";
  const count = grouped ? state.libraryTotal : state.total;
  return <section id="list-page" className="list-page">
    <header className="index-heading">
      <h1 className="page-heading" id="atlas-heading" tabIndex={-1}>知识卡</h1>
      <span className="list-meta" role="status">
        {state.listLoading ? "正在读取…" : count != null && !state.listError &&
          `${filtered ? "匹配" : "共"} ${count} 张知识卡${state.listRefreshing ? " · 正在更新…" : ""}`}
      </span>
    </header>
    {children}
    <search id="search-form" className="list-filters">
      <KeywordSearch query={state.query} workspace={workspace} />
      <TagFilter state={state} workspace={workspace} />
      <div className="date-field">
        <label className="visually-hidden" htmlFor="updated-date">更新日期</label>
        <div className="date-control">
          <input id="updated-date" type="date" value={hasDateRange ? "" : updatedFrom}
            aria-describedby={hasDateRange ? "active-date-range" : undefined}
            onChange={event => {
              const day = event.currentTarget.value;
              void workspace.applyFilters({ updatedFrom: day, updatedTo: day });
            }} />
          {(hasDateRange || !updatedFrom) && <span aria-hidden="true">更新日期</span>}
        </div>
      </div>
      <Button id="clear-search" variant="text"
        onClick={() => void workspace.applyFilters({ query: "", tag: "", updatedFrom: "", updatedTo: "" })}>重置</Button>
      {hasDateRange && <span id="active-date-range" className="active-date-range">
        当前按更新日期范围筛选（{updatedFrom || "不限"} 至 {updatedTo || "不限"}）。
      </span>}
    </search>
    {!filtered && <IndexTabs state={state} workspace={workspace} view={view} />}
    <div id="index-panel" role={filtered ? undefined : "tabpanel"} aria-labelledby={filtered ? undefined : "index-tab-" + view}>
      {grouped ? <ScenarioAtlas data={state.scenarioData} loading={state.scenarioLoading} error={state.scenarioError}
        onContentReady={workspace.routeContentReady} position={state.scenarioPosition} onPosition={workspace.setScenarioPosition}
        onRetry={workspace.loadScenarios} cardHref={id => workspace.href("detail", id)} onCrossJump={workspace.jumpToAtlas}
        onBack={workspace.backFromAtlasJump} /> : <Timeline state={state} workspace={workspace} />}
    </div>
  </section>;
}
