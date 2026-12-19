import { Fragment, useLayoutEffect, useRef } from "react";
import { Button } from "./components/ui/button.jsx";
import { formatDate } from "./lib/card-format.mjs";
import { pageSize } from "./routes.mjs";
import { TagChip } from "./tag-chip.jsx";
export { default as stylesheet } from "./card-timeline.css?route";

export function TagOptions({ state, choose, onRetry }) {
  const tags = state.tag && !state.tags.includes(state.tag) ? [state.tag, ...state.tags] : state.tags;
  return <>
    <button type="button" aria-pressed={!state.tag} onClick={() => choose("")}>全部标签</button>
    {tags.map(tag => <button type="button" key={tag} aria-pressed={tag === state.tag} onClick={() => choose(tag)}>{tag}</button>)}
    {state.tagsLoading && <p role="status">正在读取标签…</p>}
    {state.tagsError && <div role="alert">{state.tagsError} <button type="button" onClick={onRetry}>重试标签</button></div>}
    {!tags.length && !state.tagsLoading && !state.tagsError && <p>暂无标签</p>}
  </>;
}

function PageNavigation({ page, total, loading, changePage }) {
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

export default function Timeline({ state, workspace }) {
  const list = useRef(null);
  const pendingPage = useRef(null);
  useLayoutEffect(() => {
    workspace.routeContentReady("list");
    if (pendingPage.current === null || state.listLoading) return;
    const active = document.activeElement;
    if (pendingPage.current === state.page && (active === document.body || active.closest(".pagination")))
      list.current.querySelector(".card-title-link, #retry-list")?.focus();
    pendingPage.current = null;
  }, [workspace, state.items, state.listLoading, state.listError, state.page]);

  return <div className="index-timeline" ref={list}>
    <div className="list-table-wrap">
      <table id="card-list" aria-label="知识卡列表" aria-busy={state.listLoading}>
        <colgroup><col className="title-column" /><col className="tags-column" /><col className="date-column" /><col /></colgroup>
        <thead><tr>
          <th scope="col">标题</th><th scope="col">标签</th><th scope="col">更新时间</th>
          <th scope="col"><span className="visually-hidden">操作</span></th>
        </tr></thead>
        <tbody>{state.items.map(item => {
          const href = workspace.href("detail", item.id);
          return <tr key={item.id}>
            <td><a className="card-title-link" href={href} data-card-id={item.id}>{item.title || "未命名卡片"}</a></td>
            <td>{item.tags?.length
              ? <div className="row-tags">{item.tags.map(tag => <TagChip key={tag} tag={tag} />)}</div>
              : <span className="list-secondary">未设置</span>}</td>
            <td className="updated-cell">{formatDate(item.updated)}</td>
            <td><a href={href}>查看</a></td>
          </tr>;
        })}</tbody>
      </table>
      {!state.items.length && !state.listLoading && !state.listError && <p id="list-message" className="list-empty">{state.listMessage}</p>}
    </div>
    {state.listError && <div id="list-message" className="list-alert" role="alert">{state.listMessage}
      <Button id="retry-list" size="small" onClick={() => void workspace.loadList()}>重新读取</Button>
    </div>}
    <PageNavigation page={state.page} total={state.total} loading={state.listLoading} changePage={page => {
      pendingPage.current = page;
      void workspace.applyFilters({ page });
    }} />
  </div>;
}
