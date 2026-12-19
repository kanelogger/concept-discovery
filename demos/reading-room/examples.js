'use strict';

// Small, deterministic exercises. All data belongs to this demo.
function example(id) {
  if (id===5) return '<figure class="sample routes">'+
    '<figcaption><div class="route-mode"><button data-do="route" data-value="0" aria-pressed="true">地铁</button><button data-do="route" data-value="1" aria-pressed="false">步行</button></div><output id="distance">1 站</output></figcaption>'+
    '<svg viewBox="0 0 680 210" class="route-drawing" role="img" aria-label="河岸两端的地铁和步行路线对比">'+
    '<g class="streets"><path d="M0 28h680M0 72h418l26 25h236M0 124h680M0 172h680M58 0v210M156 0v210M266 0v210M409 0v210M525 0v210M619 0v210"/>'+
    '<path d="M0 84l142 126M604 0l76 52M680 134l-93 76M172 0l98 77M195 0l98 77"/></g>'+
    '<path d="M345 -15Q306 44 344 106T339 222" fill="none" stroke="var(--water)" stroke-width="59"/>'+
    '<path d="M286 28h77" stroke="var(--dim)" stroke-width="12"/><path d="M286 28h77" stroke="var(--surface)" stroke-width="9"/>'+
    '<g fill="var(--dim)" font-size="14" text-anchor="middle"><text x="156" y="160">河西站</text><text x="525" y="160">书店</text><text x="324" y="14" font-size="12">桥</text></g>'+
    '<g fill="none" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"><path stroke="var(--jade)" d="M156 124H525" class="subway"/>'+
    '<path class="walking" pathLength="1" stroke="var(--bronze)" d="M156 124H266V28H409V72H525V124"/></g>'+
    '<g stroke="var(--ink)" stroke-width="3" fill="var(--surface)"><circle cx="156" cy="124" r="7"/><circle cx="525" cy="124" r="7"/></g></svg></figure>';
  if (id===14) return '<figure class="sample growth"><figcaption><label for="period">生长时间</label><output id="elapsed"></output></figcaption>'+
    '<div class="measure"><div>等量增长</div><div class="bar"><i></i></div><b></b></div><div class="measure"><div>复利增长</div><div class="bar"><i></i></div><b></b></div>'+
    '<input type="range" min="0" max="24" value="12" id="period"></figure>';
  if (id===13) return '<figure class="sample odds"><figcaption><label for="prior">贴错标签的比例</label><output id="rate"></output></figcaption>'+
    '<input type="range" min="0.1" max="10" step="0.1" value="1" id="prior"><div class="odds-line"><span>被标记的包裹中，真正贴错的占比</span><strong id="posterior"></strong></div>'+
    '<div class="bar"><i></i></div></figure>';
  return '';
}
function changeRoute(index) {
  state.exercise = index;
  $('.routes').classList.toggle('walk',index===1);
  $$('[data-do="route"]').forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
  $('#distance').textContent=index?'绕行 1 公里':'1 站';
}
function bindExample() {
  const prior=$('#prior'), period=$('#period');
  if ($('.routes') && state.exercise) changeRoute(state.exercise);
  if (prior) {
    if (state.exercise!=null) prior.value=state.exercise;
    prior.oninput=()=>{
      state.exercise=prior.valueAsNumber;
      const p=state.exercise/100;
      const posterior = 100*(.9*p)/(.9*p+.01*(1-p));
      $('#rate').textContent=prior.value+'%';
      $('#posterior').textContent=posterior.toFixed(1)+'%';
      $('.odds .bar i').style.width=posterior+'%';
    };
    prior.oninput();
  }
  if(period) {
    if(state.exercise!=null)period.value=state.exercise;
    period.oninput=()=>{
      const n=period.valueAsNumber;
      state.exercise=n;
      $('#elapsed').textContent=n+' 小时';
      const values=[100+10*n,100*Math.pow(1.1,n)];
      $$('.measure').forEach((node,i)=>{
        $('b',node).textContent=values[i].toFixed(1);
        $('i',node).style.width=100*values[i]/Math.max(300,values[1])+'%';
      });
    };
    period.oninput();
  }
}
