// Graph inspector adapted from yibie/claude-best-practices-zh, mindmap/graph.html (MIT).
import { useLayoutEffect, useRef } from 'react';
import { Bookmark, Drawing, Icon, Tool } from './reading-ui.jsx';

function Citation({ edge, layout, index, setIndex, onPick, onSource, title }) {
  const active = edge.occurrences[index];
  return <div className="graph-evidence">
    <div className="graph-endpoints">
      <button onClick={() => onPick(edge.source)}>{title(layout.byId.get(edge.source))}</button>
      <span>引用 <Icon name="arrow" size={15} /></span>
      <button onClick={() => onPick(edge.target)}>{title(layout.byId.get(edge.target))}</button>
    </div>
    {active && <>
      <blockquote>{active.excerpt}</blockquote>
      {edge.occurrences.length > 1 && <div className="graph-citations">
        <Tool icon="prev" disabled={index === 0} label="上一处引用" onClick={() => setIndex(index - 1)} />
        <span aria-live="polite">{index + 1} / {edge.occurrences.length}</span>
        <Tool icon="next" disabled={index === edge.occurrences.length - 1} label="下一处引用" onClick={() => setIndex(index + 1)} />
      </div>}
      <button className="read-it" id="graph-open-source" onClick={() => onSource(edge, active)}>
        回到引用原文 <Icon name="arrow" size={17} />
      </button>
    </>}
  </div>;
}

export function GraphPanel({ room, node, layout, visible, related, edge, index, setIndex, onPick, onPickEdge, onSource,
  onRead, onLeave, onClose, duplicateTitles }) {
  const panel = useRef(null);
  const header = useRef(null);
  const previous = useRef(null);
  const fromPanel = useRef(false);
  const previousScroll = useRef(0);
  const card = room.byId.get(node?.id);
  const title = item => <>{item.title}{duplicateTitles.has(item.title) && <small>{item.id}</small>}</>;
  const picture = item => <Drawing card={room.byId.get(item.id) ?? item} />;
  const pick = id => {
    fromPanel.current = true;
    onPick(id);
  };
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { id: node?.id };
    if (old?.id !== node?.id) previousScroll.current = 0;
    panel.current.scrollTop = old && old.id === node?.id && !edge && !fromPanel.current ? previousScroll.current : 0;
    if (old && (edge || fromPanel.current)) header.current?.focus({ preventScroll: true });
    fromPanel.current = false;
  }, [node?.id, edge?.source, edge?.target]);
  const heading = edge ? '引用依据' : node ? title(node) : '知识图谱';
  const popular = node ? [] : layout.nodes.filter(item => visible.has(item.id) && item.count)
    .sort((a, b) => b.count - a.count).slice(0, 8);
  return <aside className="graph-inspector" ref={panel} aria-labelledby="graph-selected-title"
    onScroll={event => { if (!edge) previousScroll.current = event.currentTarget.scrollTop; }}>
    <div className="graph-inspector-title">
      {edge ? <Tool icon="back" label="返回卡片" onClick={onClose} /> : <Tool icon="back" label="返回" onClick={onLeave} />}
      {card && <Bookmark card={card} room={room} />}
    </div>
    <div key={node?.id} className="graph-inspector-content">
      {node && !edge && picture(node)}
      <h1 id="graph-selected-title" ref={header} tabIndex={-1}>{heading}</h1>
      {edge ? <Citation {...{ edge, layout, index, setIndex, onSource, title }} onPick={pick} /> : node ? <>
        {card?.aliases?.length > 0 && <em title={card.aliases.join(' · ')}>{card.aliases[0]}</em>}
        {(card?.excerpt || node.summary) && <p className="graph-definition">{card?.excerpt || node.summary}</p>}
        <button className="read-it" id="graph-open-card" onClick={() => onRead(node.id)}>
          开始阅读 <Icon name="arrow" size={17} />
        </button>
        <h2>相关知识卡 <span>{related.length}</span></h2>
        {related.map(({ node: other, edges }) =>
          <div key={other.id} className="graph-row">
            <button className="nearby" onClick={() => pick(other.id)}>
              {picture(other)}<span>{title(other)}</span><Icon name="next" size={15} />
            </button>
            <div className="graph-directions">
              {edges.map(item => {
                const label = '查看引用依据 ' + layout.byId.get(item.source).title + ' → ' + layout.byId.get(item.target).title;
                return <button key={item.source} aria-label={label} title={label} onClick={() => onPickEdge(item)}>
                  {item.source === node.id ? '引用' : '被引'} {item.occurrences.length}
                </button>;
              })}
            </div>
          </div>)}
        {!related.length && <p className="graph-hint">{visible.size < layout.nodes.length
          ? '当前筛选下没有相关知识卡' : '这张卡暂时没有卡间引用'}</p>}
      </> : <>
        <p className="graph-count">{layout.nodes.length} 张知识卡 · {layout.edges.length} 条引用</p>
        <p className="graph-hint">引用这张卡的卡片越多，节点越大。单击节点查看关联，双击打开知识卡。点连线可查看引用原文。</p>
        {popular.length > 0 && <h2>被引用最多</h2>}
        {popular.map(item => <button key={item.id} className="nearby" onClick={() => pick(item.id)}>
          {picture(item)}<span>{title(item)}</span><small>{item.count}</small><Icon name="next" size={15} />
        </button>)}
      </>}
    </div>
  </aside>;
}
