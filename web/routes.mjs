export const pageSize = 20;
export const emptyFilters = { query: "", tag: "", updatedFrom: "", updatedTo: "", page: 1 };
export const hasFilters = filters => Boolean(filters.query?.trim() || filters.tag || filters.updatedFrom || filters.updatedTo);
export const hasScenes = data => data?.catalog?.status === "ready" &&
  data.catalog.groups.some(group => group.entries.some(entry => entry.items.length));

function atlasPosition(url, legacy) {
  const params = url.searchParams;
  let categoryId = "";
  try { categoryId = decodeURIComponent(url.hash.slice(1)); } catch {}
  const view = params.get("view") === "scenes" || (legacy && params.get("view") !== "discipline") ? "scenes" : "disciplines";
  const entryId = params.get("entry"), cardId = params.get("card");
  const selection = entryId && cardId ? { jumpEntry: entryId, open: { [view]: entryId }, cards: { [entryId]: cardId } } : {};
  const mode=params.get("view");
  return { view, categoryId, ...selection,
    ...(view==="scenes" && params.has("topic") && {entryId:params.get("topic")}),
    ...(["bin","saved"].includes(mode) && {collection:mode}),
    ...(mode==="saved" && ["title","updated"].includes(params.get("sort")) && {sort:params.get("sort")}),
    ...(mode==="stacks" && {gallery:true}),
    ...(mode==="title" && {sort:"title"}),
    ...(mode==="deck" && !entryId && {deck:{id:cardId,key:"direct"}}),
  };
}

export function readRoute(value) {
  const url = new URL(value, 'http://localhost');
  const params = url.searchParams;
  const number = Number(params.get('page') || 1);
  const filters = { query: params.get('q') || '', tag: params.get('tag') || '', updatedFrom: params.get('from') || '', updatedTo: params.get('to') || '', page: Number.isSafeInteger(number) && number>0 ? number : 1 };
  if (url.pathname==='/' && params.get('id')) return {kind:'detail',id:params.get('id'),filters,hash:url.hash};
  if (url.pathname==='/' || url.pathname==='/cards') {
    // All index views share the server's private list seed, including its total.
    const grouped = !hasFilters(filters) && !params.has("page") && params.get("view") !== "updated";
    return {kind:'list',filters,hash:url.hash, ...(grouped && { scenario: atlasPosition(url, false) })};
  }
  if (url.pathname === '/cards/new') {
    return { kind: 'list', filters, hash: url.hash, redirect: routeHref('list', null, filters, url.hash) };
  }
  if (url.pathname==='/wiki') return {kind:'wiki',filters,hash:''};
  if (url.pathname === '/graph') return { kind: 'graph', filters, hash: '' };
  if (url.pathname === '/scenarios') {
    return { kind: 'scenarios', filters, hash: url.hash, scenario: atlasPosition(url, true) };
  }
  const match=url.pathname.match(/^\/cards\/([^/]+)(\/edit)?$/);
  if (match) {
    try {
      const id = decodeURIComponent(match[1]);
      return { kind: 'detail', id, filters, hash: url.hash,
        ...(match[2] && { redirect: routeHref('detail', id, filters, url.hash) }) };
    } catch {}
  }
  return {kind:'missing',filters,hash:''};
}
export function routeHref(kind, id, filters = {}, hash = '') {
  if (kind === 'graph') return '/graph';
  if(kind==='wiki')return '/wiki'+(id?'?source='+encodeURIComponent(id):'');
  if (kind === 'scenarios') {
    if(id?.deck) {
      const {id:cardId,entryId}=id.deck;
      if(entryId && cardId)return atlasTargetHref({view:id.view,entryId,categoryId:id.categoryId},cardId);
      return "/cards?view=deck"+(cardId?"&card="+encodeURIComponent(cardId):"");
    }
    if(id?.gallery)return "/cards?view=stacks";
    if(id?.collection)return "/cards?view="+id.collection+(id.sort?"&sort="+encodeURIComponent(id.sort):"");
    const entryId = id?.jumpEntry;
    if (entryId && id.open?.[id.view] === entryId && id.cards?.[entryId]) {
      return atlasTargetHref({ view: id.view, categoryId: id.categoryId, entryId }, id.cards[entryId]);
    }
    return '/cards' + (id?.view === 'scenes' ? '?view=scenes'+(id.entryId?'&topic='+encodeURIComponent(id.entryId):'') : id?.sort==='title' ? '?view=title' : '') +
      (id?.categoryId ? '#' + encodeURIComponent(id.categoryId) : '');
  }
  const reserved = kind === 'detail' && id === 'new';
  const path = kind === 'list' ? '/cards' : reserved ? '/' : '/cards/' + encodeURIComponent(id);
  const params=new URLSearchParams();
  if (kind === "list" && !hasFilters(filters)) params.set("view", "updated");
  if (reserved) params.set('id', id);
  for(const [key,value]of[['q',filters.query],['tag',filters.tag],['from',filters.updatedFrom],['to',filters.updatedTo],['page',filters.page>1?filters.page:'']])if(value)params.set(key,String(value));
  return path+(params.size?'?'+params:'')+hash;
}

export function atlasTargetHref({ view, categoryId, entryId }, cardId) {
  const params = new URLSearchParams();
  if (view === 'scenes') params.set('view', 'scenes');
  params.set('entry', entryId);
  params.set('card', cardId);
  return '/cards?' + params + (categoryId ? '#' + encodeURIComponent(categoryId) : '');
}
