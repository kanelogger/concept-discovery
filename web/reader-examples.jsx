import { useState } from "react";

function RouteExample() {
  const [walking, setWalking] = useState(false);
  return <>
    <p>从河西站去河对岸的书店，地铁图上只隔一站。如果改成步行，最近的桥会让你多走多远？</p>
    <figure className={walking ? "sample routes walk" : "sample routes"}>
      <figcaption>
        <div className="route-mode">
          <button aria-pressed={!walking} onClick={() => setWalking(false)}>地铁</button>
          <button aria-pressed={walking} onClick={() => setWalking(true)}>步行</button>
        </div>
        <output id="distance">{walking ? "绕行 1 公里" : "1 站"}</output>
      </figcaption>
      <svg viewBox="0 0 680 210" className="route-drawing" role="img" aria-label="从河西站到书店，地铁直达，步行需要向北绕行过桥">
        <g className="streets">
          <path d="M0 28h680M0 72h418l26 25h236M0 124h680M0 172h680M58 0v210M156 0v210M266 0v210M409 0v210M525 0v210M619 0v210" />
          <path d="M0 84l142 126M604 0l76 52M680 134l-93 76M172 0l98 77M195 0l98 77" />
        </g>
        <path d="M345 -15Q306 44 344 106T339 222" fill="none" stroke="var(--water)" strokeWidth="59" />
        <path d="M286 28h77" stroke="var(--dim)" strokeWidth="12" />
        <path d="M286 28h77" stroke="var(--surface)" strokeWidth="9" />
        <g fill="var(--dim)" fontSize="14" textAnchor="middle">
          <text x="156" y="160">河西站</text><text x="525" y="160">书店</text><text x="324" y="14" fontSize="12">桥</text>
        </g>
        <g fill="none" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
          <path stroke="var(--jade)" d="M156 124H525" className="subway" />
          <path className="walking" pathLength="1" stroke="var(--bronze)" d="M156 124H266V28H409V72H525V124" />
        </g>
        <g stroke="var(--ink)" strokeWidth="3" fill="var(--surface)">
          <circle cx="156" cy="124" r="7" /><circle cx="525" cy="124" r="7" />
        </g>
      </svg>
    </figure>
  </>;
}

function GrowthExample() {
  const [period, setPeriod] = useState(3);
  const values = [100 + 10 * period, 100 * 1.1 ** period];
  return <>
    <p>同样从 100 元开始。一种做法每期取出 10 元，另一种把收益留下，让本息每期一起增长 10%。拉长时间，看看两种做法的总额相差多少。</p>
    <figure className="sample growth">
      <figcaption><label htmlFor="period">增长期数</label><output id="elapsed">{period} 期</output></figcaption>
      {values.map((value, index) => <div key={index} className="measure">
        <span>{index ? "复利增长" : "等量增长"}</span>
        <div className="bar"><i style={{ width: 100 * value / Math.max(300, values[1]) + "%" }} /></div>
        <b>{value.toFixed(1)}</b>
      </div>)}
      <input type="range" min="0" max="24" id="period" value={period} onChange={event => setPeriod(event.target.valueAsNumber)} />
    </figure>
  </>;
}

function BayesExample() {
  const [rate, setRate] = useState(1);
  const prior = rate / 100;
  const posterior = 100 * (.9 * prior) / (.9 * prior + .03 * (1 - prior));
  return <>
    <p>仓库系统能发现 90% 的错发包裹，也会误报 3% 的正确包裹。调整仓库的错发率，看看一次警报有多可靠。</p>
    <figure className="sample odds">
      <figcaption><label htmlFor="prior">包裹错发率</label><output id="rate">{rate}%</output></figcaption>
      <input type="range" min="0.1" max="10" step="0.1" id="prior" value={rate} onChange={event => setRate(event.target.valueAsNumber)} />
      <div className="odds-line">
        <span>触发警报的包裹中，真正错发的占比</span>
        <output id="posterior">{posterior.toFixed(1)}%</output>
      </div>
      <div className="bar"><i style={{ width: posterior + "%" }} /></div>
    </figure>
  </>;
}

const examples = new Map([
  ["route", RouteExample],
  ["growth", GrowthExample],
  ["probability", BayesExample],
]);

export function exampleFor(card) {
  return examples.get(card?.example);
}
