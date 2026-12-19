import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { catalogue, selection } from "./lib/catalog.mjs";
import { subjectStyle } from "./reading-ui.jsx";

const styleKey = "cd.reading.style.1";
function read(key) {
  try { return key ? JSON.parse(localStorage.getItem(key)) : null; }
  catch { return null; }
}
function write(key, value) {
  if (!key) return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Session-only if storage is unavailable. */ }
}
const empty = { saved: [], bin: [], recent: [] };
const rank=title=>subjectStyle(title).rank;
function preferences(key) {
  const saved=read(key);
  return Object.fromEntries(Object.keys(empty).map(k=>[k,Array.isArray(saved?.[k])?saved[k]:[]]));
}
function theme() {
  const s=read(styleKey);
  return {dark:s?.dark===true,size:Number.isInteger(s?.size)&&s.size>=16&&s.size<=26?s.size:19};
}

// Titles, questions and card text never enter browser storage. A key from a
// previous deployment can be read only against IDs in the active catalogue.
function usePreferences(data, index) {
  const key = data?.scope ? "cd.reading.1."+data.scope : null;
  const [cached, setCached]=useState(()=>({key, value:preferences(key)}));
  const prefs=cached.key===key?cached.value:preferences(key);
  const [style,setStyle]=useState(theme);
  const tokens=useMemo(()=>new Map(index.cards.map(c=>[c.token??c.id,c.id])),[index]);
  const ids=k=>prefs[k].map(token=>tokens.get(token)).filter(Boolean);
  const binIds=ids("bin");
  const binned=new Set(binIds);
  const visible=id=>!binned.has(id);
  const savedIds=ids("saved").filter(visible);
  const recentIds=ids("recent").filter(visible);
  useLayoutEffect(()=>{
    document.documentElement.classList.toggle("night",style.dark);
    document.documentElement.style.setProperty("--reading-size",style.size+"px");
  },[style]);
  useEffect(()=>{
    function sync(event) {
      if (key && event.key===key) setCached({key,value:preferences(key)});
      if(event.key===styleKey)setStyle(theme());
    }
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[key]);
  function changeStyle(patch) {
    const next={...style,...patch};
    setStyle(next);
    write(styleKey,next);
  }
  function change(k,id,add) {
    const card=index.byId.get(id);
    if(!card)return;
    const token=card.token??card.id;
    const rest=prefs[k].filter(t=>t!==token);
    const next={...prefs,[k]:(add?[token,...rest]:rest).slice(0,k==="recent"?12:undefined)};
    setCached({key,value:next});
    write(key,next);
  }
  return {
    ...style, savedIds, binIds, recentIds,
    isBinned:id=>binned.has(id), isSaved:id=>savedIds.includes(id),
    change, setSize:size=>changeStyle({size}), toggleTheme:()=>changeStyle({dark:!style.dark}),
  };
}

export function useRoom(state,workspace) {
  const [indexError,setIndexError]=useState(false);
  const [retry,setRetry]=useState(0);
  const data=state.scenarioRelationsData;
  const {route,current}=state;
  useEffect(()=>{
    if (route==="scenarios"||route==="wiki"||data)return;
    const request=new AbortController();
    setIndexError(false);
    workspace.readAtlasRelations(request.signal).catch(()=>{
      if(!request.signal.aborted)setIndexError(true);
    });
    return ()=>request.abort();
  },[route,data,workspace,retry]);
  const index=useMemo(()=>catalogue(data,rank),[data]);
  const prefs=usePreferences(data,index);
  const memory=useRef(new Map());
  const savedKey=prefs.savedIds.join("|");
  useEffect(()=>{
    for(const [key,log] of memory.current) {
      if(String(key).startsWith("undo:")&&Array.isArray(log))
        memory.current.set(key,log.filter(entry=>prefs.isSaved(entry.id)));
    }
  },[savedKey]);
  const [notice,setNotice]=useState(null);
  const timeout=useRef();
  useEffect(()=>()=>clearTimeout(timeout.current),[]);
  const toast=useCallback((text,action)=>{
    clearTimeout(timeout.current);
    setNotice({text,action});
    timeout.current=setTimeout(()=>setNotice(null),action?4200:1450);
  },[]);
  const sequence=useRef([]);
  const openCollection=useCallback(name=>{
    workspace.openShelf({collection:name});
  },[workspace]);
  const room={
    ...index,...prefs,data,notice,toast,indexError,openCollection,
    retryIndex:()=>setRetry(n=>n+1),deckMemory:memory.current,
    setSaved(id,add) {
      if(prefs.isBinned(id)||!index.byId.has(id))return;
      prefs.change("saved",id,add);
      toast(add?"已收藏":"已取消收藏");
    },
    moveToBin(id) {
      if(route!=="detail"||current?.id!==id||prefs.isBinned(id))return;
      prefs.change("bin",id,true);
      toast("已移入本机回收站",{id});
    },
    restore(id) {prefs.change("bin",id,false); toast("已恢复");},
  };
  const readerId=route==="detail"?current?.id:null;
  const seen=useRef(null);
  useEffect(()=>{
    if(!readerId){seen.current=null;return;}
    if(index.byId.has(readerId)&&seen.current!==readerId&&!prefs.isBinned(readerId)){
      seen.current=readerId;
      if(prefs.recentIds[0]!==readerId)prefs.change("recent",readerId,true);
    }
  },[readerId,index]);
  if(route==="scenarios"||route==="list") {
    const view=selection(state,room);
    room.view=view;
    if((view.deck || !view.gallery) && !state.listLoading && data)
      sequence.current=(view.deck?.cards??view.rows).map(c=>c.id);
  }
  const pool=sequence.current.includes(readerId)?sequence.current:index.cards.map(c=>c.id);
  room.readingOrder=pool.filter(id=>prefs.isBinned(id)===prefs.isBinned(readerId));
  return room;
}
