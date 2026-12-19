// Graph sidebar and controls adapted from yibie/claude-best-practices-zh, mindmap/graph.html (MIT).
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { buildGraphLayout, localGraph, relatedCards } from './graph-layout.mjs';
export { default as stylesheet } from "./knowledge-graph.css?route";
import { routeHref } from './routes.mjs';
import { GraphCanvas } from './graph-canvas.jsx';
import { GraphPanel } from './graph-panel.jsx';
import { GraphOrbit } from './graph-orbit.jsx';
import { Icon, Tool, subjectStyle } from './reading-ui.jsx';
import { Menu } from './reader-header.jsx';

const empty = Object.freeze({});
const none = Object.freeze([]);
const sameEdge = (a, b) => a && b && a.source === b.source && a.target === b.target;

function GraphSearch({ nodes, room, query, setQuery, onChoose, duplicateTitles }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const resultsId = useId();
  const term = query.trim().toLocaleLowerCase();
  const results = useMemo(() => term ? nodes.filter(node => {
    const card = room.byId.get(node.id);
    return [node.title, node.id, card?.slug, ...(card?.aliases ?? [])]
      .some(text => text?.toLowerCase().includes(term));
  }).sort((a, b) => Number(b.title === query.trim()) - Number(a.title === query.trim())) : [],
  [nodes, room.byId, term, query]);
  const active = Math.min(index, results.length - 1);
  const optionId = i => resultsId + '-' + i;
  const expanded = Boolean(term && open);
  function choose(node) {
    setOpen(false);
    onChoose(node);
  }
  function onKey(event) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape' && expanded) {
      event.stopPropagation();
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === 'Enter' && results.length) {
      event.preventDefault();
      choose(results[Math.max(0, active)]);
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = open ? Math.max(0, Math.min(results.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1))) : 0;
      setOpen(true);
      setIndex(next);
      requestAnimationFrame(() => document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' }));
    }
  }
  return <div className="graph-search" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <Icon name="search" size={17} />
    <input id="graph-search" type="search" autoComplete="off" role="combobox" aria-label="图内搜索"
      placeholder="在图中定位卡片" aria-autocomplete="list" aria-expanded={expanded}
      aria-controls={resultsId} aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
      value={query} onChange={event => { setIndex(0); setOpen(true); setQuery(event.target.value); }}
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey} />
    <div className="graph-search-popup" hidden={!expanded}>
      <ul id={resultsId} role="listbox" aria-label="卡片搜索结果">
        {expanded && results.map((node, i) => <li id={optionId(i)} key={node.id} role="option"
          aria-selected={active === i} onPointerDown={event => event.preventDefault()} onClick={() => choose(node)}>
          {node.title}{duplicateTitles.has(node.title) && <small>{node.id}</small>}
        </li>)}
      </ul>
      {expanded && !results.length && <p role="status">没有匹配的卡片</p>}
    </div>
  </div>;
}

function Filters({ layout, hidden, core, labels, onFilters, onLabels }) {
  function toggle(category) {
    const next = hidden.includes(category) ? hidden.filter(item => item !== category) : [...hidden, category];
    onFilters(next, core);
  }
  return <Menu className="graph-settings-panel" trigger={props =>
    <Tool {...props} label="图谱筛选" icon="sort" size={18} className={core || hidden.length ? 'filtered' : ''} />}>
    {() => <>
      <div className="graph-filter-head">
        <span>显示分类</span><button onClick={() => onFilters([], false)}>全部显示</button>
      </div>
      <div className="graph-filters" role="group" aria-label="分类筛选">
        {layout.categories.map(category => <button key={category} aria-pressed={!hidden.includes(category)}
          onClick={() => toggle(category)}>
          <i style={{ background: layout.colors.get(category) }} />
          <span>{category}</span>
          {!hidden.includes(category) && <Icon name="check" size={15} />}
        </button>)}
      </div>
      <div className="graph-filter-options">
        <label><input type="checkbox" checked={labels} onChange={onLabels} />关系标签</label>
        <label><input type="checkbox" checked={core} onChange={() => onFilters(hidden, !core)} />只看核心
          <span>被至少 {layout.coreThreshold} 张卡引用</span></label>
      </div>
    </>}
  </Menu>;
}

function Legend({ layout, visible, model }) {
  const nodes = model ? [model.center, ...model.nearby, ...model.outside] : layout.nodes.filter(n => visible.has(n.id));
  const categories = [...new Set(nodes.map(node => node.category))];
  return <div className="graph-legend" aria-label="图例">
    {categories.slice(0, 5).map(name => <span key={name} title={name}>
      <i style={{ background: layout.colors.get(name) }} /><span>{name}</span>
    </span>)}
    {categories.length > 5 && <span className="graph-legend-more" title={categories.slice(5).join('、')}>等 {categories.length} 类</span>}
  </div>;
}

export default function KnowledgeGraph({ data, positions, view = empty, onViewChange, onOpenSource, onOpenList,
  onRetry, loading, error, onBack, canGoBack, onContentReady, room, onRead, onLeave }) {
  useLayoutEffect(() => { onContentReady('graph'); }, [onContentReady, data, loading, error]);
  const layout = useMemo(() => buildGraphLayout(data, category => subjectStyle(category).hue), [data]);
  const duplicateTitles = useMemo(() => {
    const names = new Set(), repeated = new Set();
    for (const node of layout.nodes) {
      if (names.has(node.title)) repeated.add(node.title);
      names.add(node.title);
    }
    return repeated;
  }, [layout]);
  const canvas = useRef(null);
  const stage = useRef(null);
  const pendingSearch = useRef(null);
  const latest = useRef(view);
  latest.current = view;
  const hidden = view.hiddenCategories || none;
  const core = Boolean(view.coreOnly);
  const labels = view.showLabels !== false;
  const visible = useMemo(() => new Set(layout.nodes.filter(node =>
    !hidden.includes(node.category) && (!core || node.count >= layout.coreThreshold)).map(node => node.id)),
  [layout, hidden, core]);
  // A card opened from its reader takes precedence over the featured card. A
  // library with no edges starts on the full map so isolated cards are findable.
  const local = view.mode ? view.mode === 'local' : Boolean(view.nodeId || layout.edges.length);
  const preferred = room.cards.find(card => card.feature === 'river')?.id;
  const fallback = useMemo(() => layout.nodes.reduce((best, node) => visible.has(node.id) &&
    (!best || best.count < node.count) ? node : best, null), [layout, visible]);
  const selected = visible.has(view.nodeId) ? layout.byId.get(view.nodeId) : local
    ? visible.has(preferred) ? layout.byId.get(preferred) : fallback : null;
  const edge = view.edge && selected && visible.has(view.edge.source) && visible.has(view.edge.target)
    ? layout.adjacent.get(selected.id).find(item => sameEdge(item, view.edge)) : null;
  const model = useMemo(() => local && selected ? localGraph(layout, selected, visible, edge) : null,
    [layout, local, selected, visible, edge]);
  const related = model?.related ?? relatedCards(layout, selected?.id, visible);
  const idx = Math.min(Math.max(0, Number(view.occurrenceIndex) || 0), Math.max(0, (edge?.occurrences.length || 0) - 1));
  const partial = data?.complete === false;
  const hasGraph = layout.nodes.length > 0;
  const message = error ? (typeof error === 'string' ? error : error.message || '图谱读取失败') : '';

  const patchView = useCallback((patch, replace = false) => {
    const previous = latest.current;
    const camera = previous.camera?.focusId && 'nodeId' in patch ? canvas.current?.getCamera?.() : null;
    const next = { ...previous, mode: local ? 'local' : 'all', ...(camera && { camera }), ...patch };
    latest.current = next;
    onViewChange(next, { replace });
  }, [local, onViewChange]);

  // The library can still contain a card that was put in this browser's bin in
  // another tab. Drop a stale selection from history and from the force map.
  useLayoutEffect(() => {
    if (!data || partial || loading || error) return;
    if (view.nodeId && !visible.has(view.nodeId)) {
      patchView({ nodeId: selected?.id ?? null, camera: null, edge: null, occurrenceIndex: 0, popup: false }, true);
    } else if (view.edge && !edge) {
      patchView({ edge: null, occurrenceIndex: 0, popup: false }, true);
    }
  }, [data, partial, loading, error, visible, view, selected, edge, patchView]);

  function changeMode(toLocal) {
    if (local === toLocal) return;
    const id = toLocal ? selected?.id || view.localId : null;
    patchView({ mode: toLocal ? 'local' : 'all', localId: local ? selected?.id : view.localId,
      nodeId: id, camera: null, edge: null, occurrenceIndex: 0, popup: false });
  }
  function chooseNode(id, search = false) {
    const node = layout.byId.get(id);
    if (!node) return;
    pendingSearch.current = !local && search ? id : null;
    patchView({ nodeId: id, edge: null, occurrenceIndex: 0, popup: false,
      hiddenCategories: hidden.filter(item => item !== node.category),
      coreOnly: core && node.count >= layout.coreThreshold,
      ...(local && { camera: null }), ...(search && { query: node.title }) },
    id === selected?.id && !edge);
  }
  useLayoutEffect(() => {
    const id = pendingSearch.current;
    pendingSearch.current = null;
    if (id && id === view.nodeId && !local) canvas.current?.focusNode(id);
  }, [view, local]);

  function chooseEdge(item) {
    const id = [item.source, item.target].includes(selected?.id) ? selected.id : item.source;
    patchView({ nodeId: id, edge: { source: item.source, target: item.target }, occurrenceIndex: 0,
      ...(local && id !== selected?.id && { camera: null }), popup: true }, Boolean(sameEdge(item, edge)));
  }
  function changeFilters(categories, coreOnly) {
    const show = node => node && !categories.includes(node.category) && (!coreOnly || node.count >= layout.coreThreshold);
    const clear = selected && !show(selected);
    const clearEdge = clear || (edge && (!show(layout.byId.get(edge.source)) || !show(layout.byId.get(edge.target))));
    patchView({ hiddenCategories: categories, coreOnly, ...(clear && { nodeId: null, camera: null }),
      ...(clearEdge && { edge: null, occurrenceIndex: 0, popup: false }) }, true);
  }

  const dismiss = useCallback((restoreFocus = false) => {
    if (!edge && (local || !selected)) return;
    if (!local) canvas.current?.dismissFocus(restoreFocus ? selected?.id : null, restoreFocus ? edge : null);
    else if (restoreFocus) stage.current?.querySelector('.pin.center')?.focus({ preventScroll: true });
    patchView({ nodeId: edge ? selected.id : null, edge: null, occurrenceIndex: 0, popup: false });
  }, [local, selected, edge, patchView]);
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && stage.current?.parentElement.contains(event.target))
        dismiss(true);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dismiss]);

  const canvasProps = {
    ref: canvas, layout, view, onPick: chooseNode, onEdge: chooseEdge, onDismiss: () => dismiss(),
    onDoubleClick: id => window.open(routeHref('detail', id), '_blank', 'noopener'),
    onCamera: camera => patchView({ camera }, true),
  };
  const scale = view.camera?.k ?? 1;
  return <section className="knowledge-graph" aria-label="知识图谱">
    <div className="graph-stage" ref={stage}>
      <span id="graph-heading" className="visually-hidden" tabIndex={-1}>知识图谱</span>
      {hasGraph ? <>
        <div className="graph-toolbar">
          <div className="graph-modes" role="group" aria-label="图谱视图">
            <button aria-pressed={local} onClick={() => changeMode(true)}>局部</button>
            <button aria-pressed={!local} onClick={() => changeMode(false)}>全图</button>
          </div>
          {canGoBack && <Tool icon="undo" label="上一步" size={17} onClick={onBack} />}
          <GraphSearch room={room} nodes={layout.nodes} query={view.query || ''} setQuery={query => patchView({ query }, true)}
            duplicateTitles={duplicateTitles} onChoose={node => chooseNode(node.id, true)} />
          <Filters {...{ layout, hidden, core, labels }} onFilters={changeFilters}
            onLabels={() => patchView({ showLabels: !labels }, true)} />
        </div>
        {!local && <GraphCanvas {...canvasProps} positions={positions} />}
        {model && <GraphOrbit {...canvasProps} model={model} room={room} edge={edge} onRead={onRead} />}
        {!visible.size ? <div className="graph-empty" role="status">
          <p>{core ? '当前分类中没有符合核心条件的卡片' : '所有分类均已隐藏'}</p>
          <button onClick={() => changeFilters([], false)}>显示全部卡片</button>
        </div> : <>
          <Legend {...{ layout, visible, model }} />
          <div className="graph-actions">
            <Tool icon="locate" label={local ? '回到中心' : '重置视图'} onClick={() => canvas.current?.reset()} />
            <i className="divider" />
            <Tool icon="minus" label="缩小" disabled={scale <= (local ? .65 : .35)} onClick={() => canvas.current?.zoomBy(1 / 1.22)} />
            <Tool icon="plus" label="放大" disabled={scale >= (local ? 2.25 : 3.5)} onClick={() => canvas.current?.zoomBy(1.22)} />
          </div>
        </>}
      </> : <div className="graph-empty" role="status">
        {data ? <>
          <h2>{partial ? '尚未读取到知识卡' : '还没有知识卡'}</h2><button onClick={onOpenList}>查看知识卡</button>
        </> : message ? <>
          <h2>图谱读取失败</h2><p>{message}</p><button onClick={onRetry}>重试</button>
        </> : <p>正在读取知识图谱…</p>}
      </div>}
      {data && (partial || loading || message) && <div className="graph-notice" role="status">
        {loading ? '正在读取知识图谱…' : message || <>部分知识卡未能读取。{Number.isInteger(data.scanned) &&
          `已读取正文 ${data.scanned} / ${data.total ?? layout.nodes.length} 张。`}</>}
        {!loading && <button onClick={onRetry}>重试</button>}
      </div>}
    </div>
    {hasGraph && <GraphPanel {...{ room, layout, visible, related, edge, onRead, onLeave, duplicateTitles }}
      node={selected} index={idx} setIndex={occurrenceIndex => patchView({ occurrenceIndex }, true)}
      onPick={id => chooseNode(id, !local)} onPickEdge={chooseEdge} onSource={onOpenSource} onClose={() => dismiss(true)} />}
  </section>;
}
