const collator=new Intl.Collator("zh-CN");
const byTitle=(a,b)=>collator.compare(a.title,b.title) || a.id.localeCompare(b.id);
const byPriority=(a,b)=>(a.priority??100)-(b.priority??100)||byTitle(a,b);
const byDate=(a,b)=>String(b.updated).localeCompare(String(a.updated))||b.id.localeCompare(a.id);

export function catalogue(data, rank) {
  const byId=new Map((data?.cards??[]).map(card=>[card.id,{...card,aliases:card.aliases??[],disciplines:card.disciplines??[],tags:card.tags??[]}]));
  const groups=[...(data?.disciplines??[])];
  // Curated discipline directories retain their own order.
  if(data?.catalog?.status!=="ready")groups.sort((a,b)=>rank(a.title)-rank(b.title));
  const all=new Set(), piles=[];
  for(const group of groups) {
    const cards=group.items.map(item=>byId.get(item.cardId)).filter(Boolean).sort(byPriority);
    piles.push({id:group.id, categoryId:group.id,title:group.title,cards,view:"disciplines"});
    for(const card of cards)all.add(card);
  }
  const other=[...byId.values()].filter(c=>!all.has(c)).sort(byTitle);
  if(other.length)piles.push({id:"other",categoryId:"other",title:"其他",view:"disciplines",cards:other});
  const scenes=(data?.catalog?.groups??[]).flatMap(g=>g.entries.map(entry=>({
    ...entry, categoryId:g.id,group:g.title,view:"scenes",
    cards:entry.items.flatMap(item=>byId.has(item.cardId)?[{...byId.get(item.cardId),note:item.note}]:[])
  })));
  return {byId,cards:[...all,...other],piles,scenes};
}

export function selection(state,room) {
  const pos=state.scenarioPosition;
  const timeline=state.route==="list";
  const origin=timeline?state.listScope:pos;
  const scope=origin?.collection;
  const category=origin?.categoryId;
  const scenes=origin?.view==="scenes" && room.scenes.length>0;
  const visible=c=>!room.isBinned(c.id);
  const piles=(scenes?room.scenes:room.piles).map(p=>({...p,cards:p.cards.filter(visible)}));
  const chosen=piles.find(p=>p.id===origin?.entryId)||piles.find(p=>p.categoryId===category)||
    (scenes?piles.find(p=>p.cards.length):undefined);
  const source=scope==="bin"?room.binIds:scope==="saved"?room.savedIds:null;
  const byId=id=>room.byId.get(id);
  const live=room.cards.filter(visible);
  let rows=source ? source.map(byId).filter(Boolean) : chosen?.cards??live;
  let title=scope==="bin"?"回收站":scope==="saved"?"我的收藏":chosen?.title??"全部知识卡";
  const deckState=!timeline && (pos.deck || (pos.jumpEntry && {
    entryId:pos.jumpEntry,id:pos.cards?.[pos.jumpEntry],key:pos.jumpEntry,
  }));
  const gallery=!timeline && pos.gallery;
  if (timeline) {
    const summaries=new Map(state.items.map(c=>[c.id,c]));
    const eligible=new Set(rows.map(c=>c.id));
    if(!room.cards.length) rows=scope?[]:state.items;
    else if (state.query.trim()) {
      const hits=state.matchIds??state.items.map(c=>c.id);
      rows=hits.filter(id=>eligible.has(id)).map(id=>({...byId(id),summary:summaries.get(id)?.summary}));
    } else {
      rows=rows.filter(c=>(!state.tag||c.tags?.includes(state.tag)) &&
        (!state.updatedFrom||c.updated>=state.updatedFrom.replaceAll("-","")+"000000") &&
        (!state.updatedTo||c.updated<=state.updatedTo.replaceAll("-","")+"235959")).sort(byDate);
    }
    if(state.query.trim()||state.tag||state.updatedFrom||state.updatedTo)title="筛选结果";
  } else if(pos.sort==="title") rows=[...rows].sort(byTitle);
  else if(pos.sort==="updated") rows=[...rows].sort(byDate);
  let deck=null;
  if(deckState) {
    const pile=piles.find(p=>p.id===deckState.entryId);
    const pool=pile?.cards??rows;
    const allowed=new Map(pool.map(c=>[c.id,c]));
    const cards=deckState.order?deckState.order.map(id=>allowed.get(id)).filter(Boolean):pool;
    const id=cards.some(c=>c.id===deckState.id)?deckState.id:cards[0]?.id;
    deck={...deckState,id,title:pile?.title??(deckState.filtered?"筛选结果":title),cards,
      view:pos.view,categoryId:pile?.categoryId,flipped:deckState.flipped && id===deckState.id};
  }
  return {piles,chosen,rows,title,scope,scenes,live,deck,gallery};
}
