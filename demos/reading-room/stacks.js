'use strict';

// A deck records a reading order, not a second copy of its cards.
const subjectCards = cat => cards.filter(c=>c.subject===cat && visibleCard(c.id));
const pileMemory = new Map();
let drawingCard = null;
let pendingPile = null;
const undoByDeck = new Map();
let deckSerial = 0;
function currentUndo() {
  return undoByDeck.get(state.deckKey) ?? [];
}

function cancelDeck() {
  if (drawingCard) drawingCard.cancel();
  drawingCard=null;
}
function counter(action, glyph, label) {
  return '<button class="tool counter" data-do="'+action+'" aria-label="'+label+'" data-hint="'+label+'">'+
    icon(glyph,20)+'<small data-count="'+action+'"></small></button>';
}
function stackGallery() {
  const stacks=subjects.map((subject,cat)=>{
    const group=subjectCards(cat);
    const resume=pileMemory.get(cat);
    const start=group.findIndex(c=>c.id===resume);
    if(start>0)group.push(...group.splice(0,start));
    const selected=state.cat===cat;
    const spread=group.slice(1,3).reverse().map((c,i)=>
      '<span class="slip tucked '+(i===0?'east':'west')+'">'+drawing(c.id)+'</span>').join('');
    return '<button class="pile'+(selected?' selected':'')+'" data-do="pile" data-value="'+cat+'" style="--tint:'+subject.hue+'"'+
      ' aria-label="'+subject.title+'，'+group.length+' 张"'+(!group.length?' disabled':'')+'>'+
      '<span class="spread">'+spread+'<span class="slip jacket">'+
      '<span class="jacket-meta">'+icon(subject.icon,18)+'<small>'+group.length+' 张</small></span>'+
      (group.length?drawing(group[0].id):icon('stack',42))+
      '<span class="pile-title">'+subject.title+'</span>'+
      '</span></span></button>';
  }).join('');
  return '<div class="gallery"><div class="wrap shelf-head"><div class="section-title">'+
    button('list','back','返回列表','','',21)+'<h1>卡堆</h1></div><div class="arrange">'+
    counter('bin','bin','回收站')+'<i class="divider"></i>'+viewPicker(true)+'</div></div>'+
    '<div class="shelves">'+stacks+'</div></div>';
}
function bindGallery() {
  const chosen=pendingPile;
  pendingPile=null;
  if(!chosen || !chosen.width || motion.matches)return;
  const pile=$('.pile[data-value="'+chosen.cat+'"] .jacket');
  if(!pile)return;
  const end=pile.getBoundingClientRect();
  pile.animate([{transform:fit(chosen,end),opacity:.5},{transform:'none',opacity:1}],
    {duration:360,easing:'cubic-bezier(.16,.88,.24,1)'});
}
function fit(a,b) {
  return 'translate('+(a.left+a.width/2-b.left-b.width/2)+'px,'+(a.top+a.height/2-b.top-b.height/2)+'px) scale('+
    a.width/b.width+','+a.height/b.height+')';
}
function returnToList() {
  if(state.depth>0)goBack();
  else goLibrary();
}
function openDeck(ids,cat,trigger) {
  const live=ids.filter(visibleCard);
  if(!live.length)return;
  const source=trigger && $('.jacket',trigger).getBoundingClientRect();
  const resume=trigger && pileMemory.get(cat);
  const id=live.includes(resume)?resume:live[0];
  travel({page:'deck',cat,ids,id,flipped:false,fromGallery:!!source,deckKey:performance.timeOrigin+'-'+(++deckSerial)});
  const pack=$('.pack');
  if(!source||motion.matches||!pack)return;
  pack.animate([{transform:fit(source,pack.getBoundingClientRect())+' rotate(-3deg)'},{transform:'none'}],
    {duration:490,easing:'cubic-bezier(.18,.8,.18,1)'});
  for(const node of $$('.study-top,.swipe-strip,.turn,.live .flash>*')) {
    node.animate([{opacity:0},{opacity:1}],{duration:280,delay:120,fill:'backwards'});
  }
}
function deckIds() {
  const ids=state.ids ?? cards.map(c=>c.id);
  return ids.filter(id=>visibleCard(id) && (!state.saved || saved.has(id)));
}
function forgetUndo(id) {
  for(const [key,actions] of undoByDeck){
    const kept=actions.filter(entry=>entry.id!==id);
    if (kept.length)undoByDeck.set(key,kept);
    else undoByDeck.delete(key);
  }
  if(!currentUndo().length) $('.study-top [data-do="undo"]')?.remove();
}
function undoMove() {
  const last=currentUndo().pop();
  if(!last)return;
  if(last.action==='bin') {
    bin.delete(last.id);
    store.put('bin',[...bin]);
  } else {
    setSaved(last.id,false);
  }
  if(deckIds().includes(last.id)) {
    state.id=last.id;
    state.flipped=last.flipped;
  }
  draw(false);
  record();
  toast('已撤销');
}
function deckTitle() {
  return state.q?'搜索结果':state.saved?'我的收藏':subjects[state.cat]?.title||'全部知识卡';
}
function face(c,live=false) {
  const title = live?'<h1>'+c.name+'</h1>':'<strong>'+c.name+'</strong>';
  return drawing(c.id)+title+'<i>'+c.alias+'</i><p>'+c.prompt+'</p>';
}
function sheet(c) {
  return '<article class="sheet live'+(state.flipped?' flipped':'')+'" data-card="'+c.id+'">'+
    '<div class="flash" tabindex="0" role="button" aria-label="翻转卡片" aria-keyshortcuts="Space Enter" aria-pressed="'+state.flipped+'" data-do="flip">'+
      '<div class="paper-face front" aria-hidden="'+state.flipped+'">'+face(c,true)+'</div>'+
      '<div class="paper-face reverse" aria-hidden="'+!state.flipped+'"><h2>'+c.name+'</h2><p>'+c.answer+'</p><div class="answer-note">'+c.intro+'</div></div>'+
    '</div><div class="paper-index">'+icon(subjects[c.subject].icon,18)+
      (state.fromGallery?'':'<span>'+subjects[c.subject].title+'</span>')+'</div>'+
    bookmark(c.id)+button('read','book','阅读详情',c.id,'read-detail',26)+
    '<span class="decision" aria-hidden="true"></span></article>';
}
function underCard(c,level) {
  return '<div class="sheet underneath depth-'+level+'" data-card="'+c.id+'" aria-hidden="true">'+
    '<div class="paper-face">'+face(c)+'</div></div>';
}
function packMarkup(ids) {
  const index=ids.indexOf(state.id);
  const at=step=>cards[ids[(index+step)%ids.length]];
  return (ids.length>2?underCard(at(2),2):'')+(ids.length>1?underCard(at(1),1):'')+sheet(at(0));
}
function gesture(action,arrow,symbol,label) {
  return '<button class="gesture '+action+'" data-do="swipe" data-value="'+action+'" aria-label="'+label+'" data-hint="'+label+'">'+
    icon(arrow,15)+icon(symbol,20)+'</button>';
}
function deckMarkup() {
  const ids=deckIds();
  if(!ids.includes(state.id)) {
    state.id=ids[0]??state.id;
    state.flipped=false;
  }
  const index=ids.indexOf(state.id);
  if(state.fromGallery && ids.length)pileMemory.set(state.cat,state.id);
  const heading='<div class="study-top wrap"><div class="book-path">'+
    button('back','back',state.fromGallery?'返回卡堆':'返回列表','','',22)+'<span>'+esc(deckTitle())+'</span></div>'+
    '<div class="meter" aria-live="polite"><span>'+(index+1)+' <small>/ '+ids.length+'</small></span><div><i style="width:'+((index+1)/(ids.length||1)*100)+'%"></i></div></div>'+
    '<div class="reader-actions">'+(currentUndo().length?button('undo','undo','撤销上次操作'):'')+
    button('shuffle','shuffle','打乱顺序')+'<i class="divider"></i>'+counter('saved','star','我的收藏')+
    counter('bin','bin','回收站')+button('theme','moon','夜间模式')+'</div></div>';
  if (!ids.length) return heading+'<div class="desk"><div class="empty-pack">'+icon('stack',40)+
    '<h1>这叠卡已空</h1><div>'+button('back','grid','返回挑选')+counter('bin','bin','查看回收站')+'</div></div></div>';
  return heading+'<div class="desk"><div class="study-zone">'+
    button('move','prev','上一张',-1,'turn',26)+'<div class="pack">'+packMarkup(ids)+'</div>'+
    button('move','next','下一张',1,'turn',26)+'</div>'+
    '<div class="swipe-strip">'+(ids.length>1?gesture('next','back','stack','左滑 · 下一张'):'')+
    gesture('save','up','star','上滑 · 收藏')+gesture('bin','arrow','bin','右滑 · 移入回收站')+'</div></div>';
}
function flip() {
  const top=$('.live');
  if(!top || drawingCard)return;
  state.flipped=!state.flipped;
  top.classList.toggle('flipped',state.flipped);
  $('.flash').setAttribute('aria-pressed',String(state.flipped));
  $('.front').setAttribute('aria-hidden',String(state.flipped));
  $('.reverse').setAttribute('aria-hidden',String(!state.flipped));
  record();
}
function shuffleDeck() {
  const ids=deckIds();
  if(ids.length<2||drawingCard)return;
  for(let n=ids.length-1;n>0;n--){
    const j=Math.floor(Math.random()*(n+1));
    [ids[n],ids[j]]=[ids[j],ids[n]];
  }
  if(ids[0]===state.id)ids.push(ids.shift());
  state.ids=ids.concat(state.ids?.filter(id=>!ids.includes(id))||[]);
  state.id=ids[0];
  state.flipped=false;
  draw();record();
}

// Only the top sheet moves with the gesture. The next real face lifts out of the pile.
function lift(pack,amount) {
  pack.style.setProperty('--pull',String(amount));
}
function indicate(pack,action,armed) {
  if(pack.dataset.direction!==action){
    pack.dataset.direction=action;
    $('.decision',pack).innerHTML=action?icon({save:'star',bin:'bin',next:'stack'}[action],35):'';
  }
  pack.classList.toggle('ready',armed);
  $$('.gesture').forEach(el=>el.classList.toggle('armed',armed&&el.dataset.value===action));
}
function release(pack) {
  const top=$('.live',pack);
  indicate(pack,'',false);
  top.style.transform='';
  pack.classList.remove('dragging');
  lift(pack,0);
}
function advance(action) {
  if(drawingCard || state.page!=='deck')return;
  const ids=deckIds();
  const pack=$('.pack');
  if(!ids.length || !pack)return;
  if(ids.length===1 && (action==='previous'||action==='next'))return release(pack);
  const old=state.id;
  const previous=action==='previous';
  const next=ids[(ids.indexOf(old)+(previous?-1:1)+ids.length)%ids.length];
  const top=$('.live',pack);
  let feedback='';
  if(action==='save'||action==='bin') {
    const duplicate=action==='save'&&saved.has(old);
    if(!duplicate) {
      const log=currentUndo();
      log.push({action,id:old,flipped:state.flipped});
      undoByDeck.set(state.deckKey,log);
      if(action==='bin') {
        bin.add(old);
        store.put('bin',[...bin]);
      } else setSaved(old,true);
    }
    feedback=action==='bin'?'已移入回收站':duplicate?'已在收藏中':'已收藏';
    refreshCounts();
    indicate(pack,action,true);
    toast(feedback,!duplicate);
  }
  state.id=next;
  state.flipped=false;
  record();
  const finish=()=>{
    if(!pack.isConnected || state.page!=='deck')return;
    drawingCard=null;
    const hasFocus=$('.flash')===document.activeElement;
    const newMarkup=deckMarkup();
    // Keep the surrounding paper and toolbar still when a new sheet settles.
    const fragment=document.createElement('template');
    fragment.innerHTML=newMarkup;
    const meter=$('.meter',fragment.content);
    const toolbar=$('.study-top .reader-actions',fragment.content);
    $('.meter').replaceWith(meter);
    $('.study-top .reader-actions').replaceWith(toolbar);
    $('.desk').replaceWith($('.desk',fragment.content));
    connectPack();
    refreshCounts();
    theme();
    if(hasFocus) $('.flash')?.focus({preventScroll:true});
  };
  if(motion.matches)return finish();
  pack.classList.remove('dragging');
  const dx=action==='save'?0:action==='bin'?1:-1;
  const frames=previous?[
    {transform:'translate3d(-102%, 5%, 0) rotate(-14deg)',opacity:0},
    {transform:'translate3d(-72%, 1%, 0) rotate(-10deg)',opacity:1,offset:.22},
    {transform:'translate3d(0,0,0) rotate(0deg)',opacity:1}
  ]:[
    {transform:getComputedStyle(top).transform,opacity:1},
    {transform:action==='save'?'translate3d(0,-53%,0) rotate(2deg)':
      'translate3d('+dx*62+'%, -5%,0) rotate('+dx*12+'deg)',opacity:.93,offset:.6},
    {transform:action==='save'?'translate3d(0,-125%,0) rotate(4deg)':
      'translate3d('+dx*123+'%, 4%,0) rotate('+dx*21+'deg)',opacity:0}
  ];
  let moving=top;
  if(previous) {
    pack.insertAdjacentHTML('beforeend',underCard(cards[next],0));
    moving=pack.lastElementChild;
    moving.classList.add('incoming');
    top.style.transform='translateY(9px) rotate(3deg) scale(.98)';
  } else lift(pack,1);
  pack.classList.add('settling');
  drawingCard=moving.animate(frames,{duration:previous?390:340,fill:'forwards',easing:previous?'cubic-bezier(.17,.8,.26,1)':'cubic-bezier(.37,.05,.36,1)'});
  drawingCard.finished.then(finish,()=>{});
}
function connectPack() {
  const ids=deckIds();
  if(ids.length<2){
    $$('.turn').forEach(button=>button.disabled=true);
    $('[data-do="shuffle"]').hidden=true;
  }
  const pack=$('.pack');
  if(!pack)return;
  const flash=$('.flash'), top=$('.live');
  let drag;
  flash.onpointerdown=e=>{
    if(e.button || !e.isPrimary || drawingCard || drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,action:'',armed:false};
    flash.setPointerCapture(e.pointerId);
    delete flash.dataset.drag;
  };
  flash.onpointermove=e=>{
    if(!drag || e.pointerId!==drag.id || drawingCard)return;
    const x=e.clientX-drag.x, y=e.clientY-drag.y;
    if(!flash.dataset.drag && Math.hypot(x,y)<6)return;
    flash.dataset.drag='yes';
    pack.classList.add('dragging');
    const vertical=-y>Math.abs(x)*1.08;
    const action=vertical?'save':Math.abs(x)>Math.abs(y)*1.1?(x>0?'bin':ids.length>1?'next':''):'';
    const distance=action==='save'?-y:Math.abs(x);
    const threshold=vertical?Math.min(100,pack.offsetHeight*.19):Math.min(118,pack.offsetWidth*.18);
    const fraction=action?Math.min(1,distance/threshold):0;
    drag.action=action;
    drag.armed=fraction>=1;
    indicate(pack,action,drag.armed);
    lift(pack,fraction);
    const dx=action?x:x*.3,dy=action?y:y*.3;
    top.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate('+Math.max(-16,Math.min(16,dx*.045))+'deg)';
  };
  function end(e) {
    if(!drag || drag.id!==e.pointerId)return;
    const {action,armed}=drag;
    drag=null;
    if(armed && e.type==='pointerup')advance(action);
    else release(pack);
  }
  flash.onpointerup=flash.onpointercancel=flash.onlostpointercapture=end;
}
