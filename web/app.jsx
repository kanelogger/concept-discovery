/*! Preact
The MIT License (MIT)

Copyright (c) 2015-present Jason Miller

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { createWorkspace } from "./workspace.mjs";
import { readRoute } from "./routes.mjs";
import { SessionGate } from "./session.jsx";
import { isSharedCardPath } from "./share-path.mjs";
import { lazyRoute } from "./components/lazy-route.jsx";
import CardList from "./card-list.jsx";
import ReaderHeader, {useSearchKeys} from "./reader-header.jsx";
import {useRoom} from "./use-room.jsx";
import {Tool} from "./reading-ui.jsx";
import {features} from "./reading-art.mjs";
import { Button } from "./components/ui/button.jsx";

const LoginPage = lazyRoute(() => import("./login.jsx"));
const CardReader = lazyRoute(() => import("./card-reader.jsx"), "default",
  <div className="room-status" role="status"><a id="cards-nav" href="/cards">知识卡</a> · 正在打开正文…</div>);
const KnowledgeGraph = lazyRoute(() => import("./knowledge-graph.jsx"));
const WikiPage = lazyRoute(() => import("./wiki.jsx"));
const SharedCardPage = lazyRoute(() => import("./card-share.jsx"), "SharedCardPage");
function DocumentMessage({ message, workspace }) {
  if (!message) return null;
  return <div id="document-message" role={message.error ? "alert" : "status"}
    className={`document-message paper-notice${message.error ? " paper-notice--error" : ""}`}>
    <span id="document-message-text">{message.text}</span>
    {message.reload && <Button id="reload-document" size="small" onClick={() => void workspace.reload()}>重新读取</Button>}
  </div>;
}

function Workspace({ workspace, onLogout }) {
  const state = useSyncExternalStore(workspace.subscribe, workspace.getSnapshot);
  const room=useRoom(state,workspace);
  useSearchKeys(workspace);
  const cover=useRef(null);
  const hiddenKey=room.binIds.join("|");
  const graph=useMemo(()=>{
    const original=state.graphData;
    if(!original || !hiddenKey)return original;
    const nodes=original.nodes.filter(n=>!room.isBinned(n.id));
    const edges=original.edges.filter(e=>!room.isBinned(e.source)&&!room.isBinned(e.target));
    return {...original,nodes,edges};
  },[state.graphData,hiddenKey]);
  const isDetail = state.route === "detail";
  const isIndex = state.route === "list" || state.route === "scenarios";
  const isGraph = state.route === "graph";
  const selectWikiSource = sourceId => workspace.wikiPage({ sourceId });
  useEffect(() => {
    void workspace.start();
    return () => workspace.destroy();
  }, [workspace]);

  function captureLink(event) {
    const link = event.target.closest("a");
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target === "_blank" || link.hasAttribute("download")) return;
    const url = new URL(link.href, location.href);
    const route = readRoute(url.href);
    if (url.origin === location.origin && route.kind === "wiki") {
      event.preventDefault();
      void selectWikiSource(url.searchParams.get("source"));
      return;
    }
    if (url.origin !== location.origin || route.kind !== "detail" || route.redirect) return;
    event.preventDefault();
    if(link.closest(".cover-copy") && !matchMedia("(prefers-reduced-motion: reduce)").matches){
      const image=document.querySelector(".vista.shown");
      if(image)cover.current={src:image.src,rect:image.getBoundingClientRect(),id:route.id};
    }
    void workspace.navigate(route.id, { hash: route.hash, focusId: link.id });
  }

  useLayoutEffect(()=>{
    const previous=cover.current;
    if(!previous||!isDetail||state.current?.id!==previous.id)return;
    const pane=document.getElementById("workspace");
    const move=()=>{
      const image=pane.querySelector(".folio");
      if(!image||image.src!==previous.src)return;
      const end=image.getBoundingClientRect(), start=previous.rect;
      if(!end.width||!end.height)return;
      cover.current=null;
      image.animate([{ transformOrigin:"top left",
        transform:"translate("+(start.left-end.left)+"px,"+(start.top-end.top)+"px) scale("+
          start.width/end.width+","+start.height/end.height+")"},{transformOrigin:"top left",transform:"none"}],
        {duration:480,easing:"cubic-bezier(.2,.86,.25,1)"});
    };
    const observer=new MutationObserver(move);
    observer.observe(pane,{childList:true,subtree:true});
    move();
    return ()=>observer.disconnect();
  },[isDetail,state.current]);
  const notice = <DocumentMessage message={state.message} workspace={workspace} />;
  return <>
    <a className="skip-link" href="#workspace">跳到正文</a>
    <div id="app" className="app" style={{"--river":'url("'+features[0].src+'")'}} onClick={captureLink}>
      <svg aria-hidden="true" width="0" height="0" className="paper-keys"><defs>
        <filter id="paper-key" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -5 -5 -5 14.7 0"/></filter>
        <filter id="night-key" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -1.2 -1.2 -1.2 3.46 0"/></filter>
      </defs></svg>
      {!isDetail&&!room.view?.deck&&<ReaderHeader {...{state,room,workspace,onLogout}}/>}
      {room.indexError&&!room.data&&state.route!=="scenarios"&&<div className="paper-notice" role="alert">
        知识卡索引未载入<button onClick={room.retryIndex}>重新读取</button></div>}
      <main id="workspace" className={isDetail ? "workspace page-workspace detail-workspace" : "workspace page-workspace"}
        tabIndex={-1} aria-label="知识卡工作区" aria-busy={state.navigating}
        onScroll={state.route === "scenarios" ? workspace.trackScenarioScroll : undefined}>
        {isIndex && <CardList {...{state,workspace,room,onLogout}}>{notice}</CardList>}
        {isGraph&&!room.data&&!room.indexError&&<p role="status" className="room-status">正在读取知识图谱…</p>}
        {isGraph && room.data && <>
          {notice}
          <KnowledgeGraph positions={workspace.graphPositions} data={graph} room={room} onRead={id=>workspace.openGraphCard({id})} onLeave={workspace.leaveGraph} loading={state.graphLoading} error={state.graphError} view={state.graphView}
            onContentReady={workspace.routeContentReady} onViewChange={workspace.setGraphView} onOpenSource={workspace.openGraphSource}
            onBack={workspace.graphBack} canGoBack={state.graphCanGoBack} onRetry={workspace.loadGraph} onOpenList={workspace.scenarioPage} />
        </>}
        {state.route === "wiki" && <WikiPage command={workspace.command}
          initialSourceId={state.wikiSourceId} onSelectSource={selectWikiSource} />}
        {state.route === "missing" && <section className="missing-page">
          <h1>页面不存在</h1>
          <Button variant="primary" onClick={() => void workspace.scenarioPage()}>返回知识卡</Button>
        </section>}
        {isDetail && <CardReader {...{state,workspace,room,onLogout}} owner={Boolean(onLogout)}>{notice}</CardReader>}
      </main>
      {room.notice&&<div className="room-toast" role="status">{room.notice.text}
        {room.notice.action&&<Tool icon="undo" label="撤销" onClick={()=>room.restore(room.notice.action.id)}/>}</div>}
    </div>
  </>;
}

const localMode = document.querySelector('meta[name="auth-mode"]')?.content === "local";
const entry = isSharedCardPath(location.pathname) ? <SharedCardPage /> : localMode ? <Workspace workspace={createWorkspace()} /> :
  location.pathname === "/login" ? <LoginPage /> :
    <SessionGate Workspace={Workspace} />;
createRoot(document.getElementById("root")).render(entry);
