import {useEffect,useLayoutEffect,useRef,useState} from "react";
import { Icon, Tool, Drawing, Bookmark, ViewPicker } from "./reading-ui.jsx";
import { Menu } from "./reader-header.jsx";
import { Panorama, Directory } from "./scenario-atlas.jsx";
import { pageSize, emptyFilters, hasFilters, hasScenes } from "./routes.mjs";
import { lazyRoute } from "./components/lazy-route.jsx";

const Filters=lazyRoute(()=>import("./card-timeline.jsx"),"Filters");
const Pagination=lazyRoute(()=>import("./card-timeline.jsx"),"Pagination");
const Deck=lazyRoute(()=>import("./card-deck.jsx"),"default",<p id="deck-loading" className="room-status" role="status">正在打开卡堆…</p>);

function SortMenu({state,room,workspace}) {
  const {scope,scenes}=room.view;
  const order=state.route==="list"?"updated":scenes?"scenes":state.scenarioPosition.sort||"disciplines";
  const options=[
    ["disciplines",scope==="saved"?"收藏顺序":"按学科","grid"],
    ...(!scope&&hasScenes(room.data)?[["scenes","按问题场景","compass"]]:[]),
    ["updated","按更新时间","clock"],["title","按名称","sort"],
  ];
  const choice=options.find(([value])=>value===order)??options[0];
  function choose(value) {
    if(value===order)return;
    const position={view:value==="scenes"?"scenes":"disciplines",sort:["title","updated"].includes(value)?value:undefined,collection:scope};
    if(value==="updated"&&!scope)void workspace.listPage({nextFilters:emptyFilters});
    else void workspace.scenarioPage({position});
  }
  return <Menu className="sort-menu" trigger={props=>
    <button type="button" className="order" {...props}><Icon name="sort" size={18}/>{choice[1]}<Icon name="down" size={14}/></button>}>
    {close=>options.map(([value,label,glyph])=><button type="button" key={value} aria-pressed={order===value}
      onClick={()=>{close();choose(value);}}><Icon name={glyph} size={16}/>{label}{value===order&&<Icon name="check" size={16}/>}</button>)}
  </Menu>;
}

function Highlight({text="",query}) {
  if(!query)return text;
  const at=text.toLowerCase().indexOf(query.toLowerCase());
  if(at<0)return text;
  return <>{text.slice(0,at)}<mark>{text.slice(at,at+query.length)}</mark>{text.slice(at+query.length)}</>;
}

function CardRow({card,room,workspace,query,dated}) {
  const alias=card.aliases?.[0];
  const plain=card.note || card.excerpt?.split(/(?<=[。！？])/u,1)[0] || card.situation;
  const snippet=card.summary && !card.title.includes(query) ? card.summary:plain;
  return <article className="row" data-card={card.id}>
    <a href={workspace.href("detail",card.id)} id={"atlas-row-"+card.id} data-card-id={card.id}
      className="open-row card-title-link" aria-label={card.title}>
      <Drawing card={card}/>
      <div className="row-text">
        <div className="row-title"><h3><Highlight text={card.title} query={query}/></h3>
          {alias&&<i><Highlight text={alias} query={query}/></i>}</div>
        {snippet&&<p title={snippet}><Highlight text={snippet} query={query}/></p>}
      </div>
    </a>
    {dated&&card.updated&&<time>{card.updated.slice(0,4)} / {card.updated.slice(4,6)} / {card.updated.slice(6,8)}</time>}
    <Bookmark room={room} card={card}/>
  </article>;
}

function DeckView({state,room,workspace,onLogout}) {
  const {deck,piles}=room.view;
  const position=state.scenarioPosition;
  useLayoutEffect(()=>{
    if(deck?.id && deck.id!==(position.deck?.id??position.cards?.[position.jumpEntry]))
      change({id:deck.id,flipped:false});
  },[deck?.id]);
  function change(patch) {
    const selected={...position.deck,key:deck.key,entryId:deck.entryId,id:deck.id,...patch};
    workspace.setScenarioPosition({deck:selected, jumpEntry:undefined,focusId:undefined});
  }
  return <Deck room={room} workspace={workspace} state={state} piles={piles} deck={deck}
    onOpen={pile=>workspace.openShelf({view:pile.view,categoryId:pile.categoryId,
      deck:{key:performance.now(),entryId:pile.id,id:pile.startId??pile.cards[0]?.id,fromGallery:true}},
      "pile-"+pile.id)}
    onChange={change} onBack={workspace.backFromAtlasJump}
    onRead={id=>void workspace.navigate(id,{focusId:"deck-read"})}
    onCollection={room.openCollection} onLogout={onLogout}/>;
}

export default function CardList({state,room,workspace,onLogout,children}) {
  const {rows,scope,scenes,chosen,gallery,deck,title}=room.view;
  const position=state.scenarioPosition;
  const timeline=state.route==="list";
  const filtering=timeline&&hasFilters(state);
  const slides=!timeline&&!scope&&!scenes&&!position.sort;
  const waiting=timeline?state.listLoading || (!room.data&&!room.indexError):state.scenarioLoading&&!room.data;
  const error=timeline?state.listError:state.scenarioError;
  const total=timeline && !room.data ? state.total:rows.length;
  const last=Math.max(1,Math.ceil(total/pageSize));
  const page=timeline?Math.min(state.page,last):1;
  const visible=timeline&&room.data?rows.slice((page-1)*pageSize,page*pageSize):rows;
  const [extra,setExtra]=useState(null);
  const missing=timeline&&state.matchIds&&!waiting
    ?visible.filter(card=>card.summary===undefined).map(card=>card.id):[];
  useEffect(()=>{
    if(!missing.length)return;
    const controller=new AbortController();
    workspace.readPreviews(missing,controller.signal).then(summaries=>{
      if(!controller.signal.aborted)setExtra({matchIds:state.matchIds,summaries});
    }).catch(()=>{ /* Keep the public card summary when a supplement fails. */ });
    return ()=>controller.abort();
  },[workspace,state.matchIds,JSON.stringify(missing)]);
  const supplements=extra&&extra.matchIds===state.matchIds?extra.summaries:null;
  const [showTop,setShowTop]=useState(false);
  const pendingFocus=useRef(false);
  useLayoutEffect(()=>{
    if(deck||gallery||waiting)return;
    workspace.routeContentReady(state.route);
    if(pendingFocus.current){
      pendingFocus.current=false;
      document.querySelector(".card-title-link, #retry-list")?.focus();
    }
    const pane=document.getElementById("workspace");
    const sync=()=>setShowTop(pane.scrollTop>540);
    pane.addEventListener("scroll",sync,{passive:true});
    sync();
    return ()=>pane.removeEventListener("scroll",sync);
  },[state.route,state.items,room.data,waiting,deck,gallery,workspace]);
  useLayoutEffect(()=>{
    if(timeline&&!waiting&&!error&&room.data&&state.page>last) {
      const {query,tag,updatedFrom,updatedTo}=state;
      void workspace.listPage({replace:true,nextFilters:{query,tag,updatedFrom,updatedTo,page:last}});
    }
  },[last,state.page,timeline,waiting,error,room.data]);
  if(!timeline&&state.scenarioError&&!room.data)return <section className="room-status" role="alert">
    <p>暂时无法读取分类</p><button onClick={()=>void workspace.loadScenarios()}>重新读取</button>
    <button onClick={()=>void workspace.listPage({nextFilters:emptyFilters})}>按更新时间</button></section>;
  if(!timeline&&!room.data)return <p role="status" className="room-status">正在读取知识卡…</p>;
  if(timeline&&scope&&!room.data)return room.indexError?null:<p role="status" className="room-status">正在读取知识卡…</p>;
  if(deck||gallery)return <>{children}<DeckView state={state} room={room} workspace={workspace} onLogout={onLogout}/></>;
  const reset=()=>filtering?workspace.applyFilters({...emptyFilters,page:undefined}):workspace.scenarioPage();
  function study(){
    if(!rows.length)return;
    if (scope==="saved"||timeline) {
      workspace.openShelf({collection:scope,deck:{key:performance.now(),id:rows[0].id,order:rows.map(c=>c.id),filtered:filtering}},"library-deck");
    } else if(scenes&&chosen){
      workspace.openShelf({view:"scenes",categoryId:chosen.categoryId,
        deck:{key:performance.now(),id:rows[0].id,entryId:chosen.id}},"library-deck");
    } else {
      workspace.openShelf({gallery:true,categoryId:position.categoryId},"library-deck");
    }
  }
  return <section id="list-page" className="list-page">
    {slides&&<Panorama room={room} workspace={workspace} position={position}/>}
    <div id={timeline?undefined:"atlas-content"} className="wrap library">
      <Directory room={room} state={state} workspace={workspace}/>
      <section className="collection" aria-labelledby="atlas-heading">
        {children}
        <div className="collection-tools">
          <div className="section-title">
            {scope&&Number.isInteger(position.returnIndex)&&!timeline&&<Tool icon="back" label="返回原处" onClick={workspace.backFromAtlasJump}/>}
            <h2 id="atlas-heading" tabIndex={-1}>{title}</h2>
            <span className="list-meta" role="status">{waiting?"…":total}</span>
            {(filtering||scope||chosen||scenes)&&<Tool icon="close" label="重置" id="clear-search" size={16} className="clear" onClick={reset}/>}
          </div>
          <div className="arrange">
            {!filtering&&scope!=="bin"&&<SortMenu workspace={workspace} state={state} room={room}/>}
            <Menu className="filter-menu" trigger={props=><Tool label="筛选" icon="filter" size={18} className={state.tag||state.updatedFrom||state.updatedTo?"active":""} {...props}/>}>
              {close=><Filters state={state} workspace={workspace} onClose={close}/>}
            </Menu>
            {scope!=="bin"&&<><i className="divider"/>
              <Tool icon="shuffle" size={19} label="随机阅读" disabled={waiting||!rows.length}
                onClick={()=>void workspace.navigate(rows[Math.floor(Math.random()*rows.length)].id)}/>
              <ViewPicker onList={()=>document.getElementById("workspace").scrollTo(0,0)} onDeck={study} disabled={waiting||!rows.length}/>
            </>}
          </div>
        </div>
        {(state.tag||state.updatedFrom||state.updatedTo)&&<div className="active-filters">
          {state.tag&&<button onClick={()=>workspace.applyFilters({tag:""})}>{state.tag}<Icon name="close" size={14}/></button>}
          {(state.updatedFrom||state.updatedTo)&&<button onClick={()=>workspace.applyFilters({updatedFrom:"",updatedTo:""})}>
            {state.updatedFrom===state.updatedTo?state.updatedFrom:[state.updatedFrom||"不限",state.updatedTo||"不限"].join(" – ")}
            <Icon name="close" size={14}/></button>}
        </div>}
        {room.data?.catalog?.diagnostics?.length>0&&<details className="atlas-diagnostics"><summary>检查场景目录</summary>
          {room.data.catalog.diagnostics.map((text,i)=><p key={i}>{text}</p>)}</details>}
        {scenes && chosen?.description && <p className="scene-note">{chosen.description}</p>}
        {error&&<div className="paper-notice paper-notice--error" role="alert">
          {timeline?state.listMessage:state.scenarioError}<button id="retry-list" onClick={()=>timeline?workspace.loadList():workspace.loadScenarios()}>重新读取</button>
        </div>}
        <div id={timeline?"card-list":chosen?.categoryId} className={"rows"+(timeline?"":" atlas-card-list")} aria-busy={waiting}>
          {!waiting&&visible.map(card=><CardRow key={card.id} card={supplements?.has(card.id)?{...card,summary:supplements.get(card.id)}:card}
            room={room} workspace={workspace} query={state.query.trim()} dated={timeline&&!state.query}/>)}
        </div>
        {!waiting&&!error&&!total&&<div className="empty list-empty"><Icon name={scope==="bin"?"bin":scope?"star":"search"} size={30}/>
          <h3>{filtering?"没有找到匹配的卡片":scope==="saved"?"还没有收藏":scope==="bin"?"回收站是空的":"暂无知识卡"}</h3>
          <button onClick={reset}>查看全部知识卡</button></div>}
        {timeline&&total>pageSize&&<Pagination page={page} total={total} loading={waiting} changePage={page=>{
          pendingFocus.current=true;void workspace.applyFilters({page});
        }}/>}
      </section>
    </div>
    {showTop&&<Tool icon="up" label="回到顶部" className="to-top visible" onClick={()=>document.getElementById("workspace").scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})}/>}
  </section>;
}
