import {useLayoutEffect, useRef, useState} from "react";
import {Icon, Tool, Drawing, ThemeButton} from "./reading-ui.jsx";

export function Menu({trigger,children,className=""}) {
  const [open,setOpen]=useState(false);
  const host=useRef(null);
  useLayoutEffect(()=>{
    if(!open)return;
    const outside=event=>{ if(!host.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
    };
  },[open]);
  return <div ref={host} className="menu-host" onKeyDown={event=>{
    if(open&&event.key==="Escape"){
      event.preventDefault();event.stopPropagation();setOpen(false);host.current.firstElementChild.focus();
    }
  }}>
    {trigger({"aria-expanded":open,onClick:()=>setOpen(!open)})}
    {open && <div className={"room-popup "+className}>{children(()=>setOpen(false))}</div>}
  </div>;
}

export function useSearchKeys(workspace) {
  useLayoutEffect(()=>{
    const focus=()=>{
      const input=document.getElementById("search-input");
      input?.focus();
      input?.select();
    };
    function keydown(event) {
      if(event.isComposing||event.defaultPrevented||event.altKey)return;
      const editing=event.target.closest?.("input, textarea, select, [contenteditable]");
      if(((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k") || (event.key==="/"&&!editing)) {
        event.preventDefault();
        if(document.getElementById("list-page")) focus();
        else {
          void workspace.scenarioPage();
          requestAnimationFrame(focus);
        }
        return;
      }
      if(editing||event.ctrlKey||event.metaKey||event.shiftKey||!["ArrowDown","ArrowUp"].includes(event.key))return;
      if(event.target!==document.body&&!event.target.closest?.(".open-row"))return;
      const rows=[...document.querySelectorAll("#list-page .open-row")];
      if(!rows.length)return;
      const next=rows.indexOf(document.activeElement)+(event.key==="ArrowDown"?1:-1);
      const target=next===-1?document.getElementById("search-input"):rows[next];
      if(target){event.preventDefault();target.focus();}
    }
    window.addEventListener("keydown",keydown);
    return ()=>window.removeEventListener("keydown",keydown);
  },[workspace]);
}

function Finder({state,workspace}) {
  const local=["list","scenarios"].includes(state.route);
  const query=local?state.query:"";
  const input=useRef(null), composing=useRef(false);
  const [draft,setDraft]=useState("");
  const key=/mac/i.test(navigator.platform)?"⌘ K":"Ctrl K";
  function type(value,immediate=false) {
    if(local) workspace.setQuery(value,{immediate});
    else void workspace.applyFilters({query:value,tag:"",updatedFrom:"",updatedTo:""});
  }
  return <form role="search" className="finder" onSubmit={event=>{
    event.preventDefault();
    if(composing.current)return;
    const first=document.querySelector("#card-list .card-title-link");
    if(first&&query.trim()&&!state.listLoading)first.click();
    else type(input.current.value,true);
  }}>
    <button className="search-submit" aria-label="搜索" type="submit"><Icon name="search" size={17}/></button>
    <input id="search-input" ref={input} type="search" aria-label="关键词" placeholder="搜索知识卡" autoComplete="off" maxLength={1000}
      value={composing.current?draft:query}
      onCompositionStart={e=>{composing.current=true;setDraft(e.currentTarget.value);workspace.pauseQuery();}}
      onCompositionEnd={e=>{composing.current=false;type(e.currentTarget.value);}}
      onChange={e=>{
        const value=e.currentTarget.value;
        if(composing.current)setDraft(value);
        else if(value!==workspace.getSnapshot().query||!local)type(value);
      }}
      onKeyDown={e=>{
        if(composing.current||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229){
          if(e.key==="Enter")e.preventDefault();
          return;
        }
        if(e.key==="Escape"){
          e.preventDefault();e.stopPropagation();
          if(query)type("",true);else input.current.blur();
        }
        if(e.key==="ArrowDown") {
          e.preventDefault();document.querySelector(".card-title-link")?.focus();
        }
      }}/>
    {query?<button type="button" aria-label="清空搜索" onClick={()=>{type("",true);input.current.focus();}}><Icon name="close" size={16}/></button>:<kbd>{key}</kbd>}
  </form>;
}

export default function ReaderHeader({state,workspace,room,onLogout}) {
  const graph=state.route==="graph";
  const home=()=>void workspace.scenarioPage();
  return <header className="mast">
    <div className="wrap mast-inner">
      <a className="brand" href="/" id="home-link" onClick={event=>{
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();home();
      }}><img src="/favicon.svg" alt="" width="37" height="37"/>Concept Discovery</a>
      <nav className="tabs app-nav" aria-label="主导航">
        <button id="cards-nav" aria-current={!graph&&state.route!=="wiki"?"page":undefined} onClick={home}><Icon name="pages" size={18}/>知识卡</button>
        <a href="/graph" id="graph-nav" aria-current={graph?"page":undefined} onClick={event=>{
          if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
          event.preventDefault();if(!graph)void workspace.graphPage();
        }}><Icon name="network" size={18}/>图谱</a>
      </nav>
      <div className="mast-tools">
        <Finder state={state} workspace={workspace}/>
        <Menu className="recent-menu" trigger={props=><Tool icon="clock" label="最近阅读" {...props}/>}>
          {close=><><strong>最近阅读</strong>{room.recentIds.length?room.recentIds.map(id=>{
            const c=room.byId.get(id);
            return <button key={id} onClick={()=>{close(); void workspace.navigate(id);}}>
              <Drawing card={c}/><span>{c.title}</span><Icon name="next" size={15}/>
            </button>;
          }):<p>还没有阅读记录</p>}</>}
        </Menu>
        <Tool icon="star" label="打开收藏" className={room.view?.scope==="saved"?"active":""}
          onClick={()=>room.view?.scope==="saved"?home():room.openCollection("saved")}/>
        <i className="divider"/>
        <ThemeButton room={room}/>
        {onLogout && <Tool icon="exit" label="退出登录" onClick={onLogout}/>}
      </div>
    </div>
  </header>;
}
