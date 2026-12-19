'use strict';

const links = [];
for (const c of cards) {
  for (const to of c.links) {
    if (!links.some(([a,b])=>a===to&&b===c.id)) links.push([c.id,to]);
  }
}

let camera;
function graphScreen() {
  return '<div class="constellation"><section class="map-paper" aria-label="知识图谱">'+
    '<div class="chart" tabindex="0"><div class="field"><svg viewBox="0 0 1100 780" preserveAspectRatio="none" aria-hidden="true" id="threads"></svg><div class="pins"></div></div></div>'+
    '<div class="map-actions">'+button('map-reset','locate','回到中心')+'<i class="divider"></i>'+button('zoom','minus','缩小',-1)+button('zoom','plus','放大',1)+'</div>'+
    '<div class="map-key">'+subjects.map(s=>'<span><i style="background:'+s.hue+'"></i>'+s.title+'</span>').join('')+'</div>'+
    '</section><aside class="inspector"></aside></div>';
}
function inspect(c, adjacent) {
  return '<div class="inspector-title"><button class="go-back" data-do="back" aria-label="返回" data-hint="返回">'+icon('back')+'</button>'+bookmark(c.id)+'</div>'+
    drawing(c.id)+'<h1>'+c.name+'</h1><em>'+c.alias+'</em><p>'+c.intro+'</p>'+
    '<a class="read-it" href="#read/'+c.id+'" data-do="read" data-value="'+c.id+'">开始阅读 '+icon('arrow',17)+'</a>'+
    '<h2>相关知识卡</h2>'+[...adjacent].map(id=>'<button class="nearby" data-do="node" data-value="'+id+'">'+drawing(id)+cards[id].name+icon('next',15)+'</button>').join('');
}
function coordinates(id) {
  const order=[...neighbours(id)];
  for(const c of cards)if(visibleCard(c.id)&&!order.includes(c.id)&&c.id!==id)order.push(c.id);
  const points=[];
  points[id]=[550,390];
  order.forEach((n,i)=>{
    const k=i<8?i:i-8;
    const angle=(i<8? k/Math.min(8,order.length)+.057 : k/(order.length-8)-.013)*Math.PI*2;
    points[n]=[550+Math.cos(angle)*(i<8?234:464),390+Math.sin(angle)*(i<8?151:315)];
  });
  return points;
}
function neighbours(id) {
  return new Set([...cards[id].links,...cards.filter(c=>c.links.includes(id)).map(c=>c.id)].filter(visibleCard));
}
function selectNode(id,initial=false) {
  if(!initial && id===state.id){showCard(id);return;}
  if(!initial){
    record();
    state={...state,id,depth:state.depth+1};
    history.pushState({...state,demo:'room'},'',path());
    resetMap();
  }
  const points=coordinates(id);
  const adjacent=neighbours(id);
  const paint=()=>{
    const paths=links.filter(([a,b])=>points[a] && points[b]).map(([a,b])=>{
      const active=a===id||b===id;
      const [x1,y1]=points[a],[x2,y2]=points[b];
      const mx=(x1+x2)/2+(y2-y1)*.085, my=(y1+y2)/2-(x2-x1)*.085;
      return '<path d="M'+x1+' '+y1+'Q'+mx+' '+my+' '+x2+' '+y2+'" data-a="'+a+'" data-b="'+b+'" class="'+(active?'hot':'')+'"/>';
    });
    $('#threads').innerHTML=paths.join('');
    $('.pins').innerHTML=cards.filter(c=>points[c.id]).map(c=>{
      const [x,y]=points[c.id];
      const selected=c.id===id, near=adjacent.has(c.id);
      return '<button class="pin '+(selected?'center':near?'near':'far')+'" data-do="node" data-value="'+c.id+
        '" style="left:'+x/11+'%;top:'+y/7.8+'%;--node:'+subjects[c.subject].hue+'" aria-pressed="'+selected+'">'+
        '<i>'+(selected||near?drawing(c.id):'')+'</i><span>'+c.name+'</span></button>';
    }).join('');
    $('.inspector').innerHTML=inspect(cards[id],adjacent);
    $('.inspector').scrollTop=0;
    $$('.pin').forEach(pin=>{
      pin.onpointerenter=()=>{
        const id=pin.dataset.value;
        $$('#threads path').forEach(p=>p.classList.toggle('glow',p.dataset.a===id || p.dataset.b===id));
      };
      pin.onpointerleave=()=>$$('#threads .glow').forEach(p=>p.classList.remove('glow'));
    });
  };
  paint();
  if(!initial&&!motion.matches) {
    $('.field').animate([{opacity:.35,transform:'scale(.92)'},{opacity:1,transform:'scale(1)'}],{duration:380,easing:'cubic-bezier(.25,.8,.25,1)'});
    $('.inspector').animate([{opacity:.4,transform:'translateX(12px)'},{opacity:1,transform:'none'}],{duration:300});
  }
}
function paintMap(ease=false) {
  const node=$('.field');
  if(!node)return;
  node.style.transition=(ease&&!motion.matches)?'transform .32s cubic-bezier(.22,.8,.28,1)':'none';
  node.style.transform='translate('+camera.x+'px,'+camera.y+'px) scale('+camera.scale+')';
  $('[data-do="zoom"][data-value="-1"]').disabled=camera.scale<=.65;
  $('[data-do="zoom"][data-value="1"]').disabled=camera.scale>=2.25;
}
function resetMap() {
  camera={x:0,y:0,scale:1};paintMap(true);
}
function mapZoom(direction,point) {
  const k=Math.max(.65,Math.min(2.25,camera.scale*Math.pow(1.22,direction)));
  const r=k/camera.scale;
  camera.x=(point?.x||0)*(1-r)+camera.x*r;
  camera.y=(point?.y||0)*(1-r)+camera.y*r;
  camera.scale=k;paintMap(!point);
}
function bindGraph() {
  const pane=$('.chart');
  let drag;
  resetMap();selectNode(state.id,true);
  pane.onwheel=e=>{
    e.preventDefault();
    const box=pane.getBoundingClientRect();
    mapZoom(Math.max(-1,Math.min(1,-e.deltaY/100)),{x:e.clientX-box.left-box.width/2,y:e.clientY-box.top-box.height/2});
  };
  pane.onpointerdown=e=>{
    if(e.button||e.target.closest('button'))return;
    drag=[e.clientX-camera.x,e.clientY-camera.y];
    pane.setPointerCapture(e.pointerId);
    pane.classList.add('panning');
  };
  pane.onpointermove=e=>{
    if(!drag)return;
    camera.x=e.clientX-drag[0];camera.y=e.clientY-drag[1];paintMap();
  };
  pane.onpointerup=pane.onpointercancel=()=>{drag=null;pane.classList.remove('panning');};
  pane.ondblclick=e=>{if(!e.target.closest('button'))resetMap();};
}
