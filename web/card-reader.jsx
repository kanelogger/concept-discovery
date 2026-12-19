import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatDate } from "./lib/card-format.mjs";
import { TagChip } from "./tag-chip.jsx";
import { prepareCardBody } from "./card-sections.mjs";
import { ReaderScenarioLinks } from "./scenario-links.jsx";
import { lazyRoute } from "./components/lazy-route.jsx";
import { Bookmark, Drawing, Icon, ThemeButton, Tool } from "./reading-ui.jsx";
import { featureFor } from "./reading-art.mjs";
import { exampleFor } from "./reader-examples.jsx";
import { readingLinks } from "./reader-links.mjs";
import { useReaderPosition } from "./reader-position.mjs";
export { default as stylesheet } from "./card-reader.css?route";

const CardSharePanel = lazyRoute(() => import("./card-share.jsx"), "CardSharePanel");

function FontMenu({ room, open, setOpen }) {
  const menu = useRef(null);
  useLayoutEffect(() => {
    if (!open) return;
    const dismiss = event => {
      if (!menu.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open, setOpen]);
  return <div ref={menu} className="reader-font">
    <Tool id="reader-size" className="font-button" label="文字大小"
      aria-expanded={open} aria-controls={open ? "reader-type-menu" : undefined} onClick={() => setOpen(!open)}>Aa</Tool>
    {open && <div id="reader-type-menu" className="type-menu" role="group" aria-label="调整字号">
      <Tool icon="minus" size={16} label="缩小字号" disabled={room.size <= 16} onClick={() => room.setSize(room.size - 1)} />
      <output id="type-size">{room.size}</output>
      <Tool icon="plus" size={16} label="放大字号" disabled={room.size >= 26} onClick={() => room.setSize(room.size + 1)} />
    </div>}
  </div>;
}

function ReaderToolbar({ state, card, room, workspace, owner, onLogout, quiet, setQuiet, sharing, onShare, recalling, onRecall }) {
  const [fontOpen, setFontOpen] = useState(false);
  const binned = card && room.isBinned(card.id);
  const backLabel = state.graphReturn ? "返回图谱" : state.scenarioReturn ? "返回知识卡" : "返回列表";
  const subject = card?.disciplines?.join(" · ") || state.current?.tags?.find(tag => /^学科[：:]/.test(tag))?.slice(3);
  useLayoutEffect(() => {
    function keydown(event) {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "Escape") {
        if (fontOpen) {
          setFontOpen(false);
          document.getElementById("reader-size")?.focus();
        } else if (sharing) onShare();
        else if (recalling) onRecall();
        else if (quiet) setQuiet(false);
        else if (!event.target.closest?.("input, textarea, select, [contenteditable]")) void workspace.backFromCard();
        return;
      }
      if (fontOpen || sharing || state.navigating || event.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if (event.key.toLowerCase() === "f") setQuiet(!quiet);
      if (event.key.toLowerCase() === "b" && card && !binned) room.setSaved(card.id, !room.isSaved(card.id));
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [fontOpen, sharing, onShare, recalling, onRecall, quiet, setQuiet, state.navigating, workspace, card, binned, room]);

  return <header className="reader-top">
    <div className="wrap">
      <div className="book-path">
        <Tool icon="back" size={22} label={backLabel} id="back-to-list" onClick={() => void workspace.backFromCard()} />
        {subject && <span title={subject}>{subject}</span>}
        <span id="document-status" role="status" aria-live="polite">{state.navigating ? "正在读取…" : ""}</span>
      </div>
      <span className="running-title" aria-hidden="true">{state.current?.title}</span>
      <div className="reader-actions">
        {state.current?.shareable && owner && <button className="reader-text-action" aria-expanded={sharing}
          aria-controls={sharing ? "card-share-panel" : undefined} onClick={onShare}>分享</button>}
        {state.current?.question && <Tool icon={recalling ? "book" : "bulb"} id="try-recall"
          label={recalling ? "返回阅读" : "试着回想"} aria-pressed={recalling} onClick={onRecall} />}
        {card && !binned && <>
          <Tool icon="network" label="在图谱中查看" id="reader-graph" onClick={() => void workspace.graphPage({ nodeId: card.id })} />
          <Tool icon="bin" label="移入回收站" id="reader-bin" disabled={state.navigating} onClick={() => room.moveToBin(card.id)} />
        </>}
        {card && <Bookmark card={card} room={room} />}
        <i className="divider" aria-hidden="true" />
        <FontMenu room={room} open={fontOpen} setOpen={setFontOpen} />
        <ThemeButton room={room} />
        <Tool icon={quiet ? "shrink" : "focus"} label={quiet ? "退出专注" : "专注阅读"} aria-pressed={quiet}
          onClick={() => setQuiet(!quiet)} />
        {onLogout && <button className="reader-text-action session-logout" onClick={onLogout}>退出登录</button>}
      </div>
    </div>
    <div id="reading-progress" className="progress" role="progressbar" aria-label="阅读进度" />
  </header>;
}

// The only HTML passed to this component comes from the server-rendered
// document. Keep its DOM stable across progress and directory updates.
function RenderedField({ html, className }) {
  const markup = useMemo(() => ({ __html: html }), [html]);
  return html ? <div className={className} dangerouslySetInnerHTML={markup} /> : null;
}

function ReaderHeading({ state, card, prepared, workspace, atlasData }) {
  const current = state.current;
  const artwork = card && featureFor(card);
  const tags = (current.tags ?? []).filter(tag => !/^学科[：:]/.test(tag) || !card?.disciplines?.includes(tag.slice(3).trim()));
  return <>
    <header className={"reader-heading title-page" + (card && !artwork ? " illustrated" : "")}>
      {prepared.metadata.name.map(id => <span key={id} id={id} className="reader-field-anchor" aria-hidden="true" />)}
      <h1 id="document-title">{current.title}</h1>
      <RenderedField html={prepared.aliases} className="reader-aliases" />
      {prepared.metadata.tags.map(id => <span key={id} id={id} className="reader-field-anchor" aria-hidden="true" />)}
      {tags.length > 0 && <div className="record-meta">{tags.map(tag => <TagChip key={tag} tag={tag} />)}</div>}
      {state.scenarioSourceView && atlasData && <ReaderScenarioLinks cardId={current.id} fromView={state.scenarioSourceView}
        atlasData={atlasData} readAtlas={workspace.readAtlasRelations} onCrossJump={workspace.jumpToAtlas} />}
      {card && !artwork && <Drawing card={card} />}
    </header>
    {artwork && <img className="folio" src={artwork.src} alt="" />}
  </>;
}

function ReaderDirectory({ position, workspace, card, room }) {
  const { rail, visible, active, jump } = position;
  return <aside className="chapter-rail">
    <div className="reader-rail-inner" ref={rail}>
      <nav className="reader-contents" aria-label="本文目录">
        {visible.map(({ id, label, parent }) => <a key={id} href={"#" + encodeURIComponent(id)}
          className={parent ? "reader-subsection" : undefined} aria-current={active === id ? "location" : undefined}
          onClick={event => jump(event, id)}>{label}</a>)}
      </nav>
      {card && !room.isBinned(card.id) && <button className="rail-graph" id="reader-graph-rail"
        onClick={() => void workspace.graphPage({ nodeId: card.id })}><Icon name="network" size={16} />图谱</button>}
    </div>
  </aside>;
}

function Recall({ question, answer }) {
  return <section className="thought" id="reader-thought" tabIndex={-1}>
    <h2><Icon name="bulb" size={21} />试着回想</h2>
    <p>{question}</p>
    <details id="reader-answer">
      <summary className="think-toggle">
        <span className="reference-open">看答案</span><span className="reference-close">收起</span>
        <Icon name="down" size={16} />
      </summary>
      <div className="reply"><p>{answer}</p></div>
    </details>
  </section>;
}

function ReaderBody({ prepared, current, Example, recalling, question }) {
  const understanding = <RenderedField html={prepared.understanding} className="prose reader-understanding" />;
  const situation = <RenderedField html={prepared.situation} className="prose reader-situation" />;
  const chapters = <RenderedField html={prepared.html} className="prose reader-chapters" />;
  return <div id="document-body">
    {recalling ? <>
      {situation}
      <section className="thought reader-recall" aria-labelledby="reader-recall-heading">
        <h2 id="reader-recall-heading" tabIndex={-1}><Icon name="bulb" size={21} />先试着回想</h2>
        <p>{current.question}</p>
      </section>
      <details id="reader-reference" className="reader-reference">
        <summary>
          <span className="reference-open">展开理解与参考</span>
          <span className="reference-close">收起理解与参考</span>
          <Icon name="down" size={16} />
        </summary>
        {understanding}{chapters}
      </details>
    </> : <>
      {understanding}{situation}
      {Example && <section className="reader-example" id="reader-example" tabIndex={-1}>
        <h2>换个角度 <small>补充示例</small></h2>
        <Example />
      </section>}
      {chapters}
      {question && <Recall question={question} answer={prepared.answer} />}
    </>}
  </div>;
}

function ReaderFooter({ current, related, next, workspace }) {
  const readings = current.readings ?? [];
  return <footer className="reader-footer">
    {readings.length > 0 && <section id="readings" className="readings" tabIndex={-1} aria-labelledby="readings-heading">
      <h2 id="readings-heading">补充阅读</h2>
      <ul id="reading-list">{readings.map(item => <li key={item.id}>
        <a href={workspace.href("detail", item.id)} data-card-id={item.id}>
          {item.title}<Icon name="next" size={15} />
        </a>
      </li>)}</ul>
    </section>}
    {related.length > 0 && <section id="reader-related" tabIndex={-1}>
      <h2>接着读</h2>
      <div className="linked">{related.map(item => <a key={item.id} data-card-id={item.id} href={workspace.href("detail", item.id)}>
        <Drawing card={item} /><span>{item.title}</span><Icon name="arrow" size={16} />
      </a>)}</div>
    </section>}
    {next && <a className="next-page" href={workspace.href("detail", next.id)}>
      <span>下一张</span>{next.title}<Icon name="arrow" size={20} />
    </a>}
    {current.updated && <time className="reader-updated">更新于 {formatDate(current.updated)}</time>}
  </footer>;
}

export default function CardReader({ state, workspace, owner, onLogout, room, children }) {
  const page = useRef(null);
  const current = state.current;
  const card = current && room.byId.get(current.id);
  const prepared = useMemo(() => current && prepareCardBody(current), [current]);
  const [recallCard, setRecallCard] = useState(null);
  const [shareCard, setShareCard] = useState(null);
  const [quiet, setQuiet] = useState(false);
  const sharing = Boolean(current && shareCard === current);
  const recalling = Boolean(current?.question && recallCard === current);
  const Example = exampleFor(card);
  const { related, next } = readingLinks(room, card);
  const question = prepared?.answer && (current.question || "你会怎样用自己的话解释「" + current.title + "」？");
  const sections = useMemo(() => {
    if (!prepared || recalling) return [];
    const entries = prepared.sections.filter(item => item.overview);
    if (Example) entries.push({ id: "reader-example", label: "换个角度" });
    entries.push(...prepared.sections.filter(item => !item.overview));
    if (question) entries.push({ id: "reader-thought", label: "试着回想" });
    if (current.readings?.length) entries.push({ id: "readings", label: "补充阅读" });
    if (related.length) entries.push({ id: "reader-related", label: "接着读" });
    return entries.length >= 3 ? entries : [];
  }, [prepared, current, Example, question, recalling, related.length]);
  const position = useReaderPosition({ page, current, sections, anchor: state.documentAnchor, onJump: workspace.setCardFragment });

  useLayoutEffect(() => {
    workspace.routeContentReady("detail");
  }, [workspace, current]);
  useLayoutEffect(() => {
    if (recalling) document.getElementById("reader-recall-heading")?.focus({ preventScroll: true });
  }, [recalling]);

  function onRecall() {
    setRecallCard(recalling ? null : current);
    page.current.closest("#workspace").scrollTo(0, 0);
  }
  function onShare() {
    setShareCard(sharing ? null : current);
    if (!sharing) page.current.closest("#workspace").scrollTo(0, 0);
  }

  return <div ref={page} className={"record-page" + (quiet ? " quiet" : "")}>
    <ReaderToolbar key={current?.id} state={state} card={card} room={room} workspace={workspace} owner={owner}
      onLogout={onLogout} quiet={quiet} setQuiet={setQuiet} sharing={sharing} onShare={onShare}
      recalling={recalling} onRecall={onRecall} />
    <div className={"book-grid" + (sections.length ? " record-page--indexed" : "")}>
      {sharing && <CardSharePanel key={"share-" + current.id} cardId={current.id} />}
      {children}
      {current && <article key={current.id} id="reader" className="reader story" aria-labelledby="document-title">
        <ReaderHeading state={state} card={card} prepared={prepared} workspace={workspace} atlasData={room.data} />
        {position.missing && <p className="reader-notice paper-notice" role="status">
          原来的引用位置已变化。已打开来源卡，可在正文中查看当前内容。
        </p>}
        <ReaderBody current={current} prepared={prepared} Example={Example} question={question} recalling={recalling} />
        <ReaderFooter current={current} related={related} next={next} workspace={workspace} />
      </article>}
      {sections.length > 0 && <ReaderDirectory position={position} card={card} room={room} workspace={workspace} />}
    </div>
  </div>;
}
