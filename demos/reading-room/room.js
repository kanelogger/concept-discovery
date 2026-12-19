'use strict';

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const surface = $('#surface'), search = $('#search'), popup = $('#popup');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const store = {
  read(k, fallback) {
    try { return JSON.parse(localStorage.getItem('cd.studio.1.' + k)) ?? fallback; }
    catch { return fallback; }
  },
  put(k, value) {
    try { localStorage.setItem('cd.studio.1.' + k, JSON.stringify(value)); } catch {}
  }
};
const saved = new Set(store.read('saves', [1, 13, 18]).filter(id => cards[id]));
let recent = store.read('recent', []).filter(id => cards[id]);
let dark = store.read('dark', false), size = store.read('size', 19);
let narrow = false, typing = false, scrollFrame = 0, deckBusy = false;
let toastTimer, hintTimer, popupTrigger;
const sortLabels = ['按学科', '最近更新', '按名称'];
const base = { page:'library', id:5, slide:0, cat:-1, saved:false, order:0, q:'', scroll:0, depth:0, focused:false, answers:false };
let state = { ...base };
const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const readId = value => /^\d+$/.test(value) && cards[Number(value)] ? Number(value) : null;
const initial = location.hash.slice(1).split('/');
if (['read','graph','deck'].includes(initial[0])) {
  state.page = initial[0];
  state.id = readId(initial[1]) ?? 5;
}
if (history.state?.demo === 'room') state = history.state;
history.scrollRestoration = 'manual';

function button(action, symbol, label, value = '', cls = '', sz = 20) {
  return '<button type="button" class="tool '+cls+'" data-do="'+action+'" data-value="'+value+'" aria-label="'+label+'" data-hint="'+label+'">'+icon(symbol, sz)+'</button>';
}
function bookmark(id) {
  const on = saved.has(id);
  return button('bookmark','save',on ? '取消收藏' : '收藏',id,'save-card'+(on ? ' marked':''),19);
}
function drawing(id, cls = '') {
  // Each of the two plates contains twelve individual engravings.
  const pos = id % 12;
  return '<span aria-hidden="true" class="drawing plate-'+(id<12?'a':'b')+' '+cls+'" style="background-position:'+(pos%4)*100/3+'% '+Math.floor(pos/4)*50+'%"></span>';
}
function toast(text) {
  const node = $('#toast');
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 1350);
}
function theme() {
  document.documentElement.classList.toggle('night',dark);
  document.documentElement.style.setProperty('--reading-size',size+'px');
  $$('[data-do="theme"]').forEach(item => {
    item.innerHTML = icon(dark ? 'sun' : 'moon');
    item.setAttribute('aria-label',item.dataset.hint = dark ? '日间模式' : '夜间模式');
    item.setAttribute('aria-pressed',String(dark));
  });
}
function toggleSave(id) {
  const on = !saved.has(id);
  if (on) saved.add(id); else saved.delete(id);
  store.put('saves',[...saved]);
  $$('[data-do="bookmark"][data-value="'+id+'"]').forEach(node => {
    node.classList.toggle('marked',on);
    node.setAttribute('aria-label',node.dataset.hint=on?'取消收藏':'收藏');
    node.setAttribute('aria-pressed',String(on));
    if (on && !motion.matches) node.animate([{transform:'scale(.78)'},{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:330});
  });
  if (state.page === 'library' && state.saved) updateList();
  toast(on ? '已收藏' : '已取消收藏');
}
function noteReading(id) {
  recent = [id,...recent.filter(item => item!==id)].slice(0,8);
  store.put('recent',recent);
}
function hideHint() {
  clearTimeout(hintTimer);
  $('#hint').classList.remove('show');
}
function hintAt(el) {
  hideHint();
  hintTimer = setTimeout(() => {
    if (!el.isConnected || popupTrigger===el) return;
    const hint = $('#hint'), box = el.getBoundingClientRect();
    hint.textContent = el.dataset.hint;
    hint.style.left = Math.min(innerWidth - hint.offsetWidth - 10, Math.max(10,box.left+(box.width-hint.offsetWidth)/2))+'px';
    hint.style.top = (box.bottom + 45 > innerHeight ? box.top - hint.offsetHeight - 6 : box.bottom+7)+'px';
    hint.classList.add('show');
  },350);
}
function closePopup(focus = false) {
  if (popupTrigger) {
    popupTrigger.setAttribute('aria-expanded','false');
    if (focus) popupTrigger.focus({ preventScroll:true });
  }
  popupTrigger = null;
  popup.hidden = true;
  popup.replaceChildren();
}
function pop(trigger, content, kind) {
  if (popupTrigger === trigger) return closePopup(true);
  closePopup();
  trigger.setAttribute('aria-expanded','true');
  popupTrigger = trigger;
  popup.hidden = false;
  popup.className = kind;
  popup.innerHTML = content;
  const box = trigger.getBoundingClientRect();
  popup.style.left = Math.max(12,Math.min(box.right-popup.offsetWidth, innerWidth-popup.offsetWidth-12))+'px';
  popup.style.top = (box.bottom+popup.offsetHeight+15 > innerHeight ? Math.max(10,box.top-popup.offsetHeight-9) : box.bottom+9)+'px';
  if (trigger.matches(':focus-visible')) $('button',popup)?.focus();
}
function recentMenu(trigger) {
  pop(trigger,'<strong>最近阅读</strong>' + (recent.length ? recent.map(id =>
    '<button data-do="read" data-value="'+id+'">'+drawing(id)+'<span>'+cards[id].name+'</span>'+icon('next',15)+'</button>').join('') :
    '<p>还没有阅读记录</p>'),'recent-menu');
}

function filtered() {
  const needle = state.q.trim().toLowerCase();
  const rank = new Map();
  const matches = cards.filter(c => {
    if (state.saved && !saved.has(c.id) || state.cat>=0 && c.subject!==state.cat) return false;
    if (!needle) return true;
    const alias=c.alias.toLowerCase();
    const score = c.name === needle ? 0 : alias===needle ? 1 : c.name.includes(needle) ? 2 :
      alias.includes(needle) ? 3 : [c.intro,c.idea,c.story,c.prompt,c.answer,subjects[c.subject].title].some(x=>x.toLowerCase().includes(needle)) ? 4 : 5;
    rank.set(c.id,score);
    return score<5;
  });
  return matches.sort((a,b) => (needle ? rank.get(a.id)-rank.get(b.id) : 0) ||
    (state.order===1 ? b.date-a.date : state.order===2 ? a.name.localeCompare(b.name,'zh-CN') : a.id-b.id));
}
function matched(text) {
  const word=state.q.trim().toLowerCase();
  if (!word) return esc(text);
  const at = text.toLowerCase().indexOf(word);
  if (at<0) return esc(text);
  return esc(text.slice(0,at))+'<mark>'+esc(text.slice(at,at+word.length))+'</mark>'+esc(text.slice(at+word.length));
}
function preview(c) {
  const q = state.q.trim().toLowerCase();
  if (!q || (c.name+c.alias).toLowerCase().includes(q)) return esc(c.intro);
  const bit = [c.intro,c.idea,c.story,c.prompt,c.answer].find(text=>text.toLowerCase().includes(q));
  if (!bit) return esc(c.intro);
  const start = Math.max(0,bit.toLowerCase().indexOf(q)-12);
  return (start ? '…' : '') + matched(bit.slice(start));
}
function coverCopy(slide) {
  const card=cards[features[slide].id];
  return '<h1><a href="#read/'+card.id+'" data-do="read" data-value="'+card.id+'">'+card.name+'</a><span class="seal">选读</span></h1>'+
    '<p>'+card.intro+'<br>'+card.line+'</p><div class="cover-actions"><a class="read-it" data-do="read" data-value="'+card.id+'" href="#read/'+card.id+'">开始阅读 '+icon('arrow',18)+'</a>'+bookmark(card.id)+'</div>';
}
function cover() {
  return '<section class="panorama" aria-label="精选知识卡">'+features.map((f,i) =>
    '<img alt="" draggable="false" class="vista vista-'+f.art+(i===state.slide?' shown':'')+'" src="art/'+f.art+'.webp" fetchpriority="'+(i===state.slide?'high':'low')+'">').join('')+
    '<div class="wrap panorama-page"><div class="cover-copy" aria-live="polite">'+coverCopy(state.slide)+'</div>'+
    '<div class="cover-controls">'+button('feature','prev','上一张选读',-1,'',18)+
    '<div class="indicators">'+features.map((_,i)=>'<button aria-label="第 '+(i+1)+' 张选读" aria-pressed="'+(i===state.slide)+'" data-do="feature-at" data-value="'+i+'"></button>').join('')+
    '</div>'+button('feature','next','下一张选读',1,'',18)+'</div></div></section>';
}
function rotateFeature(n) {
  state.slide=(n+features.length)%features.length;
  $$('.vista').forEach((el,i)=>el.classList.toggle('shown',i===state.slide));
  $$('.indicators button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===state.slide)));
  const copy=$('.cover-copy');
  copy.innerHTML=coverCopy(state.slide);
  if (!motion.matches) copy.animate([{opacity:.2,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],
    {duration:410,easing:'cubic-bezier(.2,.8,.2,1)'});
  record();
}
function categories() {
  const choices=[{title:'全部学科',icon:'grid'},...subjects];
  return '<aside class="categories"><div class="rail-title"><h2>学科目录</h2>'+
    button('collapse','panel',narrow?'展开目录':'收起目录','','',17)+'</div><div class="rail-items">'+
    choices.map((s,i)=>{
      const count=cards.filter(c=>(i===0 || c.subject===i-1)&&(!state.saved || saved.has(c.id))).length;
      return '<button data-do="category" data-value="'+(i-1)+'" aria-label="'+s.title+'" '+(narrow?'data-hint="'+s.title+'" ':'')+
        'aria-pressed="'+(state.cat===i-1)+'">'+icon(s.icon,18)+'<span>'+s.title+'</span><small>'+count+'</small></button>';
    }).join('')+'</div></aside>';
}
function row(c) {
  const date = (c.date.getMonth()+1)+' 月 '+c.date.getDate()+' 日';
  return '<article class="row" data-card="'+c.id+'"><a href="#read/'+c.id+'" data-do="read" data-value="'+c.id+'" class="open-row" aria-label="'+esc(c.name)+'">'+
    drawing(c.id)+'<div class="row-text"><div class="row-title"><h3>'+matched(c.name)+'</h3><i>'+matched(c.alias)+'</i></div><p>'+preview(c)+'</p></div></a>'+
    (state.order===1?'<time>'+date+'</time>':'')+bookmark(c.id)+'</article>';
}
function collection() {
  const items = filtered();
  const headline = state.q.trim() ? '搜索结果' : state.saved ? '我的收藏' : subjects[state.cat]?.title ?? '全部知识卡';
  const clear = (state.q||state.saved||state.cat!==-1) ? button('reset','close','清除筛选','','clear',16) : '';
  return '<div class="collection-tools"><div class="section-title"><h2>'+headline+'</h2><span aria-live="polite">'+items.length+'</span>'+clear+'</div>'+
    '<div class="arrange"><button class="order" data-do="sort" aria-expanded="false">'+icon('sort',18)+sortLabels[state.order]+icon('down',14)+'</button>'+
    '<i class="divider"></i>'+button('random','shuffle','随机阅读','','',19)+
    '<div class="view-picker">'+button('list','list','列表视图','','picked',19)+button('deck','stack','卡堆阅读','','',19)+'</div></div></div>'+
    (items.length?'<div class="rows">'+items.map(row).join('')+'</div>':
     '<div class="empty">'+icon(state.saved?'save':'search',30)+'<h3>'+(state.saved&&!saved.size?'还没有收藏':'没有找到匹配的卡片')+'</h3><button data-do="reset">查看全部知识卡</button></div>');
}
function showCover() {
  return !state.saved && !state.q.trim();
}
function library() {
  return (showCover()?cover():'')+'<div class="wrap library'+(narrow?' narrow':'')+'">'+categories()+
    '<section class="collection">'+collection()+'</section></div>'+button('top','up','回到顶部','','to-top');
}
function updateList() {
  if (state.page!=='library') return;
  const list=$('.library');
  const banner=$('.panorama');
  if (showCover() && !banner) list.insertAdjacentHTML('beforebegin',cover());
  else if (!showCover()) banner?.remove();
  $('.categories').outerHTML=categories();
  $('.collection').innerHTML=collection();
  $('.arrange [data-do="deck"]').disabled=!filtered().length;
  $('.arrange [data-do="random"]').disabled=!filtered().length;
  syncHeader();
  record();
}
function searchNow() {
  if (typing) return;
  const q=search.value;
  if (state.page!=='library') return travel({page:'library',cat:-1,q,saved:false});
  if (!state.q && q) {
    state.beforeSearch = {cat:state.cat,saved:state.saved,order:state.order,scroll:scrollY};
    state.cat=-1; state.saved=false;
  }
  state.q=q;
  const restore=!q && state.beforeSearch;
  if (restore) { Object.assign(state,restore); delete state.beforeSearch; }
  updateList();
  scrollTo(0,restore?.scroll||0);
}
function syncHeader() {
  $$('.tabs a').forEach(a=>a.setAttribute('aria-current',a.dataset.label===state.page&&!state.saved?'page':'false'));
  $('[data-do="saved"]').classList.toggle('active',state.saved && state.page==='library');
  if(search.value!==state.q) search.value=state.q;
  $('#shortcut').hidden=!!state.q;
  $('[data-do="clear"]').hidden=!state.q;
  document.body.dataset.page=state.page;
}

function readScreen(c) {
  const recommendation=features.find(item=>item.id===c.id);
  const text = state.answers;
  const entryList = state.ids?.length ? state.ids : cards.map(x=>x.id);
  const next=cards[entryList[(entryList.indexOf(c.id)+1)%entryList.length]];
  const artwork=recommendation?'<img class="folio" alt="" src="art/'+recommendation.art+'.webp">':'';
  return '<div class="reader-top"><div class="wrap"><div class="book-path">'+button('back','back','返回','','',22)+
    '<span>'+subjects[c.subject].title+'</span></div><span class="running-title">'+c.name+'</span><div class="reader-actions">'+
    button('graph','network','在图谱中查看',c.id)+bookmark(c.id)+'<i class="divider"></i>'+
    '<button class="tool font-button" data-do="font" aria-label="文字大小" data-hint="文字大小" aria-expanded="false">Aa</button>'+
    button('theme','moon','夜间模式')+button('concentrate',state.focused?'shrink':'focus',state.focused?'退出专注':'专注阅读')+'</div></div>'+
    '<div id="reading-progress" class="progress"></div></div>'+
    '<div class="book-grid"><article class="story"><header class="title-page'+(!recommendation?' illustrated':'')+'"><h1>'+c.name+'</h1><i>'+c.alias+'</i>'+
    (!recommendation?drawing(c.id):'')+'</header>'+artwork+
    '<section class="opening" id="chapter-0"><p class="lead">'+c.intro+'</p><p>'+c.idea+'</p></section>'+
    '<section id="chapter-1"><h2>换个角度</h2><p>'+c.story+'</p>'+example(c.id)+'</section>'+
    '<section id="chapter-2" class="thought"><h2>'+icon('bulb',21)+'试着回想</h2><p>'+c.prompt+'</p>'+
    '<button class="think-toggle" data-do="answer" aria-expanded="'+text+'">'+(text?'收起':'看答案')+icon('down',16)+'</button>'+
    '<div class="reply"><div><p>'+c.answer+'</p></div></div></section>'+
    '<section class="connections" id="chapter-3"><h2>接着读</h2><div class="linked">'+
    c.links.map(id=>'<a data-do="read" data-value="'+id+'" href="#read/'+id+'">'+drawing(id)+'<span>'+cards[id].name+'</span>'+icon('arrow',16)+'</a>').join('')+
    '</div></section>'+
    (next.id!==c.id?'<a class="next-page" href="#read/'+next.id+'" data-do="turn-read" data-value="'+next.id+'"><span>下一张</span> '+next.name+icon('arrow',20)+'</a>':'')+
    '</article><aside class="chapter-rail"><nav aria-label="本页目录">'+
    ['核心理解','换个角度','试着回想','接着读'].map((name,i)=>'<button data-do="jump" data-value="'+i+'">'+name+'</button>').join('')+
    '</nav><button class="rail-graph" data-do="graph" data-value="'+c.id+'">'+icon('network',16)+'图谱</button></aside></div>';
}
function readingScroll() {
  scrollFrame=0;
  if (state.page==='library') {
    $('.to-top')?.classList.toggle('visible',scrollY>540);
    return;
  }
  if (state.page!=='read') return;
  const max=document.documentElement.scrollHeight-innerHeight;
  $('#reading-progress').style.transform='scaleX('+(max>0 ? Math.min(1,scrollY/max):1)+')';
  $('.running-title').classList.toggle('appear',scrollY>146);
  let index=0;
  if (max>0&&scrollY>=max-2) index=3;
  else $$('section[id^=chapter-]').forEach((el,i)=>{ if(el.getBoundingClientRect().top<200) index=i; });
  $$('[data-do="jump"]').forEach((b,i)=>b.classList.toggle('current',index===i));
}
function changeSize(delta) {
  size=Math.max(16,Math.min(26,size+delta));
  store.put('size',size);
  theme();
  $('#type-size').textContent=size;
  $$('[data-do="resize-type"]').forEach(el=>el.disabled=(size===16&&el.dataset.value==='-1'||size===26&&el.dataset.value==='1'));
  readingScroll();
}
function deckMarkup() {
  const c=cards[state.id], index=state.ids.indexOf(state.id);
  return '<div class="study-top wrap"><div class="book-path">'+button('back','back','返回','','',22)+
    '<span>'+(state.q?'搜索结果':state.saved?'我的收藏':subjects[state.cat]?.title||'全部知识卡')+
    '</span></div><div class="meter"><span>'+(index+1)+' <small>/ '+state.ids.length+'</small></span><div><i style="width:'+((index+1)/state.ids.length*100)+'%"></i></div></div>'+
    '<div class="reader-actions">'+button('shuffle','shuffle','打乱顺序')+button('theme','moon','夜间模式')+button('back','close','退出卡堆')+'</div></div>'+
    '<div class="desk"><div class="study-zone">'+button('move','prev','上一张',-1,'turn',26)+
    '<div class="pack"><div class="flash" tabindex="0" role="button" aria-label="翻转卡片" aria-pressed="false" data-do="flip">'+
    '<div class="paper-face front">'+drawing(c.id)+'<h1>'+c.name+'</h1><i>'+c.alias+'</i><p>'+c.prompt+'</p><span class="turn-over">'+icon('flip',18)+'翻转</span></div>'+
    '<div class="paper-face reverse" aria-hidden="true"><h2>'+c.name+'</h2><p>'+c.answer+'</p><div class="answer-note">'+c.intro+'</div><span class="turn-over">'+icon('flip',18)+'翻转</span></div></div>'+
    '<div class="deck-actions">'+bookmark(c.id)+button('read','pages','阅读全文',c.id)+'</div></div>'+
    button('move','next','下一张',1,'turn',26)+'</div></div>';
}
function flip() {
  const pack=$('.pack'), yes=pack.classList.toggle('flipped');
  $('.flash').setAttribute('aria-pressed',String(yes));
  $('.front').setAttribute('aria-hidden',String(yes));
  $('.reverse').setAttribute('aria-hidden',String(!yes));
}
function advance(step) {
  if (deckBusy || state.page!=='deck' || state.ids.length<2) return;
  deckBusy=true;
  const pack=$('.pack'), index=state.ids.indexOf(state.id);
  const move=()=>{
    deckBusy=false;
    if (!pack.isConnected || state.page!=='deck') return;
    state.id=state.ids[(index+step+state.ids.length)%state.ids.length];
    record();
    draw(false);
    if(!motion.matches) $('.pack').animate([{transform:'translateY(12px) scale(.97)',opacity:.5},{transform:'none',opacity:1}],{duration:280,easing:'cubic-bezier(.2,.9,.2,1)'});
    $('.flash').focus({preventScroll:true});
  };
  if (motion.matches) move();
  else pack.animate([{transform:getComputedStyle(pack).transform},{transform:'translateX('+(-step*270)+'px) rotate('+(-step*7)+'deg)',opacity:0}],
    {duration:190,fill:'forwards',easing:'ease-in'}).finished.then(move,()=>{deckBusy=false;});
}
function connectPack() {
  const flash=$('.flash'), pack=$('.pack');
  if (state.ids.length<2) {
    $$('[data-do="move"],[data-do="shuffle"]').forEach(el=>el.disabled=true);
    $('[data-do="shuffle"]').hidden=true;
    return;
  }
  let startX=null, offset=0;
  flash.onpointerdown=e=>{
    if (e.button || deckBusy || !e.isPrimary) return;
    startX=e.clientX; offset=0;
    flash.setPointerCapture(e.pointerId);
  };
  flash.onpointermove=e=>{
    if(startX===null)return;
    offset=e.clientX-startX;
    if(Math.abs(offset)>5) {
      flash.dataset.drag='yes';
      pack.style.transform='translateX('+offset+'px) rotate('+offset/33+'deg)';
    }
  };
  flash.onpointerup=flash.onpointercancel=e=>{
    if (startX===null) return;
    startX=null;
    if(e.type!=='pointercancel' && Math.abs(offset)>80) advance(offset<0?1:-1);
    else if (offset) {
      if(!motion.matches)pack.animate([{transform:pack.style.transform},{transform:'none'}],{duration:170});
      pack.style.transform='';
    }
    setTimeout(()=>{delete flash.dataset.drag;},0);
  };
}
function path() { return '#'+state.page+(state.page==='library'?'':'/'+state.id); }
function record() {
  state.scroll=scrollY;
  history.replaceState({...state,demo:'room'},'',path());
}
function travel(changes) {
  record();
  const last = state.page;
  const cover = last==='library' && changes.page==='read' && features[state.slide].id===changes.id
    ? $('.panorama')?.getBoundingClientRect() : null;
  state={...state,focused:false,answers:false, exercise:null, beforeSearch:null, ...changes,depth:state.depth+1,scroll:0};
  history.pushState({...state,demo:'room'},'',path());
  const transition = cover && cover.bottom>90 && !motion.matches;
  draw(!transition && (last!==state.page || state.page==='read'));
  if (transition) {
    const image=$('.folio'), end=image.getBoundingClientRect();
    const ease={duration:520,easing:'cubic-bezier(.2,.86,.25,1)'};
    const layer=image.cloneNode();
    Object.assign(layer.style,{position:'fixed',zIndex:30,left:end.left+'px',top:end.top+'px',width:end.width+'px',height:end.height+'px',pointerEvents:'none'});
    document.body.append(layer);
    image.style.visibility='hidden';
    layer.animate([
      { transform:'translate('+(cover.left-end.left)+'px,'+(cover.top-end.top)+'px)',width:cover.width+'px',height:cover.height+'px',transformOrigin:'top left',borderRadius:'0' },
      { transform:'none',width:end.width+'px',height:end.height+'px',transformOrigin:'top left',borderRadius:'5px' }
    ],ease).finished.finally(()=>{image.style.visibility='';layer.remove();});
    for (const node of $$('.title-page, .story section, .chapter-rail, .reader-top')) {
      node.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{...ease,delay:90,fill:'backwards'});
    }
  }
}
function goBack() {
  if(state.depth>0)history.back();
  else {state={...base};draw();record();}
}
function showCard(id, keepList=false) {
  const ids = state.page==='library'?filtered().map(c=>c.id):state.ids;
  travel({page:'read',id,ids:ids?.includes(id) && (state.page!=='read'||keepList) ? ids : cards.map(c=>c.id)});
}
function draw(animate=true) {
  hideHint();closePopup();
  document.querySelector('body>.folio')?.remove();
  if(!state.ids?.length)state.ids=cards.map(c=>c.id);
  if(state.page==='deck'&&!state.ids.includes(state.id))state.id=state.ids[0];
  syncHeader();
  const c=cards[state.id];
  let title='知识卡';
  if(state.page==='library') {
    surface.innerHTML=library();
    document.body.classList.remove('quiet');
    if (!filtered().length) $$('[data-do="deck"],[data-do="random"]').forEach(b=>b.disabled=true);
  } else if(state.page==='read') {
    title=c.name; noteReading(c.id);
    surface.innerHTML=readScreen(c);
  } else if(state.page==='deck') {
    title='卡堆';surface.innerHTML=deckMarkup();connectPack();
  } else if(state.page==='graph'){
    title='图谱'; surface.innerHTML=graphScreen();bindGraph();
  }
  document.body.classList.toggle('quiet',state.focused);
  theme();
  document.title=title+' · Concept Discovery';
  scrollTo({top:state.scroll,behavior:'instant'});
  if(state.page==='read') bindExample();
  if(animate&&!motion.matches)surface.animate([{opacity:.35},{opacity:1}],{duration:340,easing:'cubic-bezier(.16,.9,.25,1)'});
  readingScroll();
}
function goLibrary(options={}) {
  travel({...base,slide:state.slide,...options});
}
function selectCategory(n) {
  const top = Math.min(scrollY,$('.library').offsetTop-$('#mast').offsetHeight);
  state.cat=n;
  updateList();
  scrollTo({top,behavior:'instant'});
  record();
  if (!motion.matches) $('.rows')?.animate([{opacity:.4,transform:'translateX(-6px)'},{opacity:1,transform:'none'}],{duration:220});
}
function perform(trigger) {
  const action=trigger.dataset.do, v=Number(trigger.dataset.value);
  if(!['sort','recent','font','resize-type'].includes(action))closePopup();
  hideHint();
  switch(action) {
    case 'home': goLibrary();break;
    case 'back': goBack();break;
    case 'read': showCard(v);break;
    case 'turn-read': showCard(v,true);break;
    case 'graph': {
      const id=trigger.dataset.value!==undefined&&cards[v]?v:features[state.slide].id;
      travel({page:'graph',id,q:'',saved:false,cat:-1});break;
    }
    case 'saved': goLibrary({saved:!(state.saved && state.page==='library')});break;
    case 'theme': dark=!dark;store.put('dark',dark);theme();break;
    case 'bookmark':toggleSave(v);break;
    case 'recent':recentMenu(trigger);break;
    case 'feature':rotateFeature(state.slide+v);break;
    case 'feature-at':rotateFeature(v);break;
    case 'category':selectCategory(v);break;
    case 'collapse':
      narrow=!narrow;
      $('.library').classList.toggle('narrow',narrow);
      $('.categories').outerHTML=categories();break;
    case 'sort':
      pop(trigger,sortLabels.map((label,i)=>'<button data-do="order" data-value="'+i+'" aria-pressed="'+(state.order===i)+'">'+icon(['grid','clock','sort'][i],16)+label+(state.order===i?icon('check',16):'')+'</button>').join(''),'sort-menu');break;
    case 'order':state.order=v;selectCategory(state.cat);break;
    case 'clear':search.value='';searchNow();search.focus();break;
    case 'reset':goLibrary();break;
    case 'random':{
      let pool=filtered();
      if (pool.length>1)pool=pool.filter(c=>c.id!==recent[0]);
      if (pool.length)showCard(pool[Math.floor(Math.random()*pool.length)].id);break;
    }
    case 'deck': {
      const ids=filtered().map(c=>c.id);
      if(ids.length)travel({page:'deck',id:ids[0],ids});
      break;
    }
    case 'list':scrollTo({top:0,behavior:motion.matches?'instant':'smooth'});break;
    case 'move':advance(v);break;
    case 'flip': if(!trigger.dataset.drag)flip();break;
    case 'shuffle':{
      const ids=[...state.ids];
      for(let n=ids.length-1;n>0;n--){
        const j=Math.floor(Math.random()*(n+1));
        [ids[n],ids[j]]=[ids[j],ids[n]];
      }
      if(ids[0]===state.id)ids.push(ids.shift());
      state.ids=ids;state.id=ids[0];draw();record();break;
    }
    case 'answer':
      state.answers=!state.answers;
      trigger.setAttribute('aria-expanded',String(state.answers));
      trigger.innerHTML=(state.answers?'收起':'看答案')+icon('down',16);
      record();
      if (state.answers) {
        const question=trigger.closest('section');
        const cutoff=question.getBoundingClientRect().bottom+$('.reply>div',question).scrollHeight;
        if (cutoff>innerHeight-28) scrollBy({top:cutoff-innerHeight+42,behavior:motion.matches?'instant':'smooth'});
      }
      break;
    case 'jump':$('#chapter-'+v).scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});break;
    case 'top':scrollTo({top:0,behavior:motion.matches?'instant':'smooth'});break;
    case 'concentrate':
      state.focused=!state.focused;
      document.body.classList.toggle('quiet',state.focused);
      trigger.innerHTML=icon(state.focused?'shrink':'focus');
      trigger.setAttribute('aria-label',trigger.dataset.hint=state.focused?'退出专注':'专注阅读');
      record();break;
    case 'font':
      pop(trigger,button('resize-type','minus','缩小字号',-1,'',16)+'<span id="type-size">'+size+'</span>'+button('resize-type','plus','放大字号',1,'',16),'type-menu');
      if(!popup.hidden)changeSize(0);break;
    case 'resize-type':changeSize(v);break;
    case 'route':changeRoute(v);break;
    case 'node':selectNode(v);break;
    case 'zoom':mapZoom(v);break;
    case 'map-reset':resetMap();break;
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]');
  if(!el||el.disabled || (el.tagName==='A'&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)))return;
  e.preventDefault();
  perform(el);
});
document.addEventListener('pointerdown',e=>{
  if(!popup.hidden&&!popup.contains(e.target)&&!popupTrigger?.contains(e.target))closePopup();
});
document.addEventListener('pointerover',e=>{
  const el=e.target.closest('[data-hint]');
  if(el&&!el.contains(e.relatedTarget))hintAt(el);
});
document.addEventListener('pointerout',e=>{
  const el=e.target.closest('[data-hint]');
  if(el&&!el.contains(e.relatedTarget))hideHint();
});
document.addEventListener('focusin',e=>{
  if (e.target.matches('[data-hint]:focus-visible'))hintAt(e.target);
});
document.addEventListener('focusout',hideHint);
document.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  const key=e.key.toLowerCase(), input=e.target.tagName==='INPUT';
  if(e.key==='Escape'){
    if(!popup.hidden)closePopup(true);
    else if(e.target===search && search.value) { search.value='';searchNow(); }
    else if(e.target===search)search.blur();
    else if(state.focused)perform($('[data-do="concentrate"]'));
    else if(state.page!=='library')goBack();
    else if(state.q||state.saved||state.cat!==-1)goLibrary();
    return;
  }
  if ((key==='k'&&(e.metaKey||e.ctrlKey))||(!input&&key==='/')) {
    e.preventDefault();
    if(state.page!=='library')goLibrary();
    search.focus();search.select();return;
  }
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(input) {
    if (e.key==='Enter' && filtered().length && search.value.trim()) { e.preventDefault(); search.blur();showCard(filtered()[0].id); }
    if (e.key==='ArrowDown') {e.preventDefault();$('.open-row')?.focus();}
    return;
  }
  if(state.page==='deck') {
    if (key==='arrowright'||key==='arrowleft') {e.preventDefault();advance(key==='arrowright'?1:-1);}
    if((key===' '||key==='enter')&&!e.target.closest('button')) {e.preventDefault();flip();}
  } else if(state.page==='read'){
    if(key==='f')perform($('[data-do="concentrate"]'));
    if(key==='b')toggleSave(state.id);
  } else if(state.page==='library'&&['arrowdown','arrowup'].includes(key)&&popup.hidden){
    const all=$$('.open-row'), pos=all.indexOf(document.activeElement);
    const next=key==='arrowup'?pos-1:pos+1;
    if(all[next]){e.preventDefault();all[next].focus();}
    else if(next===-1){e.preventDefault();search.focus();}
  }
});
search.addEventListener('compositionstart',()=>{typing=true;});
search.addEventListener('compositionend',()=>{typing=false;searchNow();});
search.addEventListener('input',searchNow);
window.addEventListener('popstate',e=>{
  if (!e.state?.demo) {state={...base};}
  else state=e.state;
  draw();
});
window.addEventListener('scroll',()=>{
  hideHint();
  if (!popup.hidden) closePopup();
  if (!scrollFrame) scrollFrame=requestAnimationFrame(readingScroll);
},{passive:true});
window.addEventListener('resize',()=>{hideHint();closePopup();readingScroll();});
window.addEventListener('pagehide',record);
window.addEventListener('DOMContentLoaded',()=>{
  $$('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon,el.dataset.icon==='search'?17:20);});
  if (!/mac/i.test(navigator.platform)) $('#shortcut').textContent='Ctrl K';
  draw(false); record();
});
