import { forwardRef, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { select, zoom, zoomIdentity, zoomTransform } from 'd3';
import { Drawing } from './reading-ui.jsx';
import { placeGraphPins } from './graph-layout.mjs';

// Reverse citations bend in opposite directions. Stop before the target disc so
// the arrowhead and the hit area remain visible at any zoom level.
function curve(from, to) {
  const cx = (from.x + to.x) / 2 + (to.y - from.y) * 0.085;
  const cy = (from.y + to.y) / 2 - (to.x - from.x) * 0.085;
  function end({ x, y, r, kind }) {
    const ratio = (r + (kind === 'center' ? 9 : kind === 'near' ? 2 : 6)) / (Math.hypot(cx - x, cy - y) || 1);
    return [x + (cx - x) * ratio, y + (cy - y) * ratio];
  }
  const [x1, y1] = end(from), [x2, y2] = end(to);
  return { path: 'M' + x1 + ',' + y1 + 'Q' + cx + ',' + cy + ' ' + x2 + ',' + y2,
    x: (x1 + 2 * cx + x2) / 4, y: (y1 + 2 * cy + y2) / 4 };
}

export const GraphOrbit = forwardRef(function GraphOrbit({
  model, layout, view, edge, room, onCamera, onPick, onRead, onDoubleClick, onEdge, onDismiss,
}, ref) {
  const chart = useRef(null), field = useRef(null), controller = useRef(null);
  const marker = 'orbit-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hover, setHover] = useState(null);
  const { width, height } = size;
  const pins = useMemo(() => placeGraphPins(model, width, height), [model, width, height]);
  const paths = useMemo(() => model.edges.map(item => ({
    item, ...curve(pins.get(item.source), pins.get(item.target)),
  })), [model, pins]);
  const nextCamera = useRef(onCamera);
  nextCamera.current = onCamera;

  useLayoutEffect(() => {
    const area = chart.current, scene = field.current;
    const viewport = select(area);
    function resize() { setSize({ width: area.clientWidth, height: area.clientHeight }); }
    const observer = new ResizeObserver(resize);
    observer.observe(area);
    resize();
    const readCamera = () => {
      const transform = zoomTransform(area);
      const [x, y] = transform.invert([area.clientWidth / 2, area.clientHeight / 2]);
      return { x: x - area.clientWidth / 2, y: y - area.clientHeight / 2, k: transform.k };
    };
    let disposed = false;
    const behavior = zoom().scaleExtent([0.65, 2.25]).extent(() => [[0, 0], [area.clientWidth, area.clientHeight]])
      .on('zoom', event => {
        const { x, y, k } = event.transform;
        scene.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
      })
      .on('end', event => {
        if (!disposed && event.sourceEvent) nextCamera.current(readCamera());
      });
    viewport.call(behavior).on('dblclick.zoom', null);
    controller.current = {
      apply(camera) {
        const { x = 0, y = 0, k = 1 } = camera ?? {};
        const ox = area.clientWidth / 2, oy = area.clientHeight / 2;
        viewport.call(behavior.transform, zoomIdentity.translate(ox, oy).scale(k).translate(-ox - x, -oy - y));
      },
      zoomBy(scale) {
        viewport.call(behavior.scaleBy, scale);
        nextCamera.current(readCamera());
      },
      shift(x, y) {
        const k = readCamera().k;
        viewport.call(behavior.translateBy, x / k, y / k);
        nextCamera.current(readCamera());
      },
    };
    return () => {
      disposed = true;
      controller.current = null;
      observer.disconnect();
      viewport.on('.zoom', null);
    };
  }, []);
  useLayoutEffect(() => {
    controller.current?.apply(view.camera);
  }, [view.camera, width, height, model.center.id]);
  function reset() {
    controller.current?.apply(null);
    onCamera({ x: 0, y: 0, k: 1 });
  }
  useImperativeHandle(ref, () => ({ reset, zoomBy: scale => controller.current?.zoomBy(scale) }));
  function move(event) {
    const shift = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[event.key];
    const scale = { '+': 1.22, '=': 1.22, '-': 1 / 1.22 }[event.key];
    if (!shift && !scale && event.key !== 'Home') return;
    event.preventDefault();
    if (shift) controller.current?.shift(...shift);
    if (scale) controller.current?.zoomBy(scale);
    if (event.key === 'Home') reset();
  }

  // The first click of a double-click must leave its target in place. Keyboard
  // activation does not need to wait for a possible second pointer click.
  const pending = useRef();
  const keyboardPick = useRef(null);
  const cancelClick = () => clearTimeout(pending.current);
  useLayoutEffect(() => {
    setHover(null);
    if (keyboardPick.current === model.center.id) chart.current.querySelector('.pin.center')?.focus({ preventScroll: true });
    keyboardPick.current = null;
    return cancelClick;
  }, [model]);
  function activate(event, id) {
    event.stopPropagation();
    cancelClick();
    const pick = () => id === model.center.id ? onRead(id) : onPick(id);
    if (event.detail === 0) {
      keyboardPick.current = id;
      pick();
    } else if (event.detail === 1) pending.current = setTimeout(pick, 250);
  }

  return <div className="graph-orbit" ref={chart} tabIndex={0} role="group" aria-label="知识图谱画布"
    onKeyDown={move} onClick={() => { cancelClick(); onDismiss(); }}
    onDoubleClick={event => { if (!event.target.closest('.graph-edge')) reset(); }}>
    <div ref={field} className="graph-orbit-field">
      {width > 0 && <div key={model.center.id} className="graph-pins">
        {[...pins.values()].map(({ node, kind, x, y, r }) =>
          <button key={node.id} data-node-id={node.id} aria-pressed={kind === 'center'}
            className={'graph-node pin ' + kind} aria-label={node.title}
            title={node.title + ' · ' + node.category + ' · 被 ' + node.count + ' 张卡引用'}
            style={{ left: x, top: y, '--node': layout.colors.get(node.category), '--size': r * 2 + 'px' }}
            onMouseEnter={() => setHover(node.id)} onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(node.id)} onBlur={() => setHover(null)}
            onClick={event => activate(event, node.id)}
            onDoubleClick={event => { event.stopPropagation(); cancelClick(); onDoubleClick(node.id); }}>
            <i>{kind !== 'far' && <Drawing card={room.byId.get(node.id) ?? node} />}</i>
            <span className="pin-title">{node.title}</span>
          </button>)}
        <svg className="graph-threads" width={width} height={height}>
          <defs><marker id={marker} viewBox="0 0 6 6" refX="5.5" refY="3" markerWidth="4.5" markerHeight="4.5" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="var(--bronze)" />
          </marker></defs>
          {paths.map(({ item, path, x, y }) => {
            const { source, target } = item;
            const direct = source === model.center.id || target === model.center.id;
            const glow = hover ? hover === item || hover === source || hover === target : edge === item;
            const name = layout.byId.get(source).title + ' 引用 ' + layout.byId.get(target).title;
            function choose(event) { event.stopPropagation(); cancelClick(); onEdge(item); }
            return <g key={source + '/' + target} data-source={source} data-target={target}
              className={'graph-edge' + (direct ? ' hot' : '') + (glow ? ' glow' : '')}
              role="button" aria-label={name} aria-pressed={edge === item} tabIndex={direct ? 0 : -1}
              onMouseEnter={() => setHover(item)} onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(item)} onBlur={() => setHover(null)} onClick={choose}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(event); }
              }}>
              <title>{name}</title>
              <path d={path} className="graph-edge-hit" />
              <path d={path} className="graph-edge-line" markerEnd={glow ? 'url(#' + marker + ')' : undefined} />
              {glow && (hover === item || edge === item) && view.showLabels !== false &&
                <text x={x} y={y - 3} textAnchor="middle">引用</text>}
            </g>;
          })}
        </svg>
      </div>}
    </div>
  </div>;
});
