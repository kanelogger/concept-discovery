import { Fragment, useEffect, useState } from "react";
import { pageSize } from "./routes.mjs";
import { Icon } from "./reading-ui.jsx";
export { default as stylesheet } from "./card-timeline.css?route";

export function Filters({state,workspace,onClose}) {
  const [term,setTerm]=useState("");
  useEffect(()=>{ void workspace.loadListTags(); },[workspace,state.query,state.updatedFrom,state.updatedTo]);
  const tags=state.tags.filter(t=>t.toLocaleLowerCase().includes(term.toLocaleLowerCase()));
  function apply(patch){onClose();void workspace.applyFilters(patch);}
  return <div className="filters">
    <label htmlFor="updated-date">更新日期</label>
    <input id="updated-date" type="date" value={state.updatedFrom===state.updatedTo?state.updatedFrom:""}
      onChange={event=>apply({updatedFrom:event.target.value,updatedTo:event.target.value})}/>
    <label htmlFor="tag-filter">标签</label>
    <input id="tag-filter" placeholder="查找标签" value={term} onChange={e=>setTerm(e.target.value)}/>
    <div id="tag-options">
      <button onClick={()=>apply({tag:""})} aria-pressed={!state.tag}>全部标签{!state.tag&&<Icon name="check" size={15}/>}</button>
      {tags.map(tag=><button key={tag} aria-pressed={state.tag===tag} onClick={()=>apply({tag})}>
        {tag}{state.tag===tag&&<Icon name="check" size={15}/>}</button>)}
      {state.tagsLoading&&<p role="status">正在读取标签…</p>}
      {state.tagsError&&<div role="alert">{state.tagsError}<button onClick={()=>void workspace.loadListTags()}>重试标签</button></div>}
      {!tags.length&&!state.tagsLoading&&!state.tagsError&&<p>没有匹配的标签</p>}
    </div>
  </div>;
}
export function Pagination({ page, total, loading, changePage }) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  const firstNumber = Math.max(1, Math.min(page - 2, last - 4));
  const numbers = [1, ...Array.from({ length: Math.min(last, 5) }, (_, i) => firstNumber + i), last];
  const visible = [...new Set(numbers)];
  return <nav className="pagination" aria-label="列表分页">
    <button type="button" aria-label="上一页" disabled={loading || page <= 1}
      onClick={() => changePage(page - 1)}>‹</button>
    {visible.map((number, i) => <Fragment key={number}>
      {number - visible[i - 1] > 1 && <span aria-hidden="true">…</span>}
      <button type="button" aria-current={number === page ? "page" : undefined} aria-label={`第 ${number} 页`}
        disabled={loading} onClick={() => { if (number !== page) changePage(number); }}>{number}</button>
    </Fragment>)}
    <button type="button" aria-label="下一页" disabled={loading || page >= last}
      onClick={() => changePage(page + 1)}>›</button>
  </nav>;
}
