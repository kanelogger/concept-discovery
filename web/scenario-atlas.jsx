import {useState} from "react";
import {routeHref} from "./routes.mjs";
import {Bookmark, Icon, Tool, subjectStyle} from "./reading-ui.jsx";
import {features} from "./reading-art.mjs";

export function Panorama({room,workspace,position}) {
  const pages=features.flatMap(feature=>{
    const card=room.cards.find(c=>c.feature===feature.kind && !room.isBinned(c.id));
    return card?[{feature,card}]:[];
  });
  const [seen,setSeen]=useState([]);
  if(!pages.length)return null;
  const index=Math.max(0,pages.findIndex(p=>p.card.id===position.feature));
  const {feature,card}=pages[index];
  const turn=i=>{
    setSeen(previous=>previous.includes(card.id)?previous:[...previous,card.id]);
    workspace.setScenarioPosition({feature:pages[(i+pages.length)%pages.length].card.id});
  };
  const sentence=card.excerpt?.split(/(?<=[。！？])/u,1)[0] || card.situation;
  return <section className="panorama" aria-label="精选知识卡">
    {pages.map(({feature:f,card:item},i)=>(i===index||seen.includes(item.id))&&<img key={f.kind} alt="" draggable={false} src={f.src}
      className={"vista vista-"+f.kind+(i===index?" shown":"")} fetchPriority={i===index?"high":"low"}/>)}
    <div className="wrap panorama-page">
      <div className="cover-copy" key={card.id} aria-live="polite">
        <h1><a href={workspace.href("detail",card.id)} id="cover-title">{card.title}</a><span className="seal">选读</span></h1>
        <p><span>{sentence}</span><span>{feature.question}</span></p>
        <div className="cover-actions">
          <a id="cover-read" className="read-it" href={workspace.href("detail",card.id)}>开始阅读 <Icon name="arrow" size={18}/></a>
          <Bookmark card={card} room={room}/>
        </div>
      </div>
      {pages.length>1 && <div className="cover-controls">
        <Tool icon="prev" label="上一张选读" size={18} onClick={()=>turn(index-1)}/>
        <div className="indicators">{pages.map(({card:c},i)=>
          <button type="button" key={c.id} aria-label={"第 "+(i+1)+" 张选读"} aria-pressed={i===index} onClick={()=>turn(i)}/>)}</div>
        <Tool icon="next" label="下一张选读" size={18} onClick={()=>turn(index+1)}/>
      </div>}
    </div>
  </section>;
}

export function Directory({room,workspace,state}) {
  const [narrow,setNarrow]=useState(false);
  const {chosen,scope,live,piles,scenes}=room.view;
  const position=state.scenarioPosition;
  const jump=(event,patch)=>{
    if(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    if(state.route==="scenarios"){
      const pane=document.getElementById("workspace");
      const limit=document.querySelector(".panorama")?.offsetHeight??0;
      pane.scrollTo(0,Math.min(pane.scrollTop,limit));
      workspace.setScenarioPosition({categoryId:"",entryId:null,focusId:undefined,returnIndex:undefined,
        view:"disciplines",collection:null,top:pane.scrollTop,...patch});
    } else void workspace.scenarioPage({position:{view:"disciplines",...patch}});
  };
  function link(title,glyph,count,active,target,action) {
    const href=routeHref("scenarios",target);
    return <a key={target.entryId??target.collection??"all"} href={href} aria-label={title} data-do={action}
      data-hint={narrow?title:undefined} title={title} aria-current={active?"location":undefined} onClick={e=>jump(e,target)}>
      <Icon name={glyph} size={18}/><span>{title}</span><small>{count}</small>
    </a>;
  }
  return <aside className={"categories"+(narrow?" compact":"")}>
    <div className="rail-title"><h2>{scenes?"问题场景":"学科目录"}</h2>
      <Tool icon="panel" label={narrow?"展开目录":"收起目录"} size={17} onClick={()=>setNarrow(!narrow)}/></div>
    <nav className="rail-items atlas-category-nav" aria-label={scenes?"问题场景类目":"学科类目"}>
      {link("全部学科","grid",live.length,!chosen&&!scope&&!scenes,{},"all")}
      {link("我的收藏","star",room.savedIds.length,scope==="saved",{collection:"saved"},"saved")}
      {link("回收站","bin",room.binIds.length,scope==="bin",{collection:"bin"},"bin")}
      <hr/>
      {piles.map(pile=>link(pile.title,subjectStyle(pile.title).icon,pile.cards.length,!scope&&chosen?.id===pile.id,
        {view:pile.view,categoryId:pile.categoryId,entryId:pile.id},"category"))}
    </nav>
  </aside>;
}
