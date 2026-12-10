import { ArrowRight, Eye, EyeOff, Layers, Layers3, Maximize2, Minimize2, MousePointerClick, RotateCcw, ScanEye, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';

import { groupByAssembly } from '../lib/assemblies';
import { CATEGORY_LABEL, type ConnectionKind, type PartCategory, type Teardown } from '../lib/types';
import { Conf, useLabMoney } from './bits';
import { Components } from './Inspector';
import Viewer3D, { type ViewerControls } from './Viewer3D';

// The Model view in Board studio's design (src/Board.jsx and Board studio's page in src/main.jsx): a panel with the
// product's name, tag and facts over the 3D stage; on the stage the view badge, the tool column (full screen, zoom,
// reset, see-through, separate), the camera row and the hint; once the product is pulled apart, the assemblies
// panel with an eye on each, as Board studio lists a board's layers, and a label beside each assembly in 3D. The
// right panel's Components tab is Board studio's "Identify a component" over the product's component list.

interface Props {
  td: Teardown;
  explode: number;
  /** Set the explode by hand (stops the animation). */
  onExplode: (v: number) => void;
  playing: boolean;
  /** Animate to the other end: apart when together, together when apart. */
  onPlay: () => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  kinds: Record<ConnectionKind, boolean>;
  showValues: boolean;
  xray: boolean;
  onXray: () => void;
  resetSignal: number;
  onReset: () => void;
  /** The right panel's Components tab. */
  toolSlot: HTMLElement | null;
  /** Open a part in the right panel's Details tab. */
  onDetails: (id: string) => void;
}

interface Layer { key: string; text: string; ids: string[]; kind: 'housing' | 'loose' | 'board' }

const CAMERAS: [string, [number, number, number]][] = [['Angled', [0.62, 0.48, 0.9]], ['Top', [0, 1, 0.001]], ['Front', [0, 0.02, 1]], ['Side', [1, 0.02, 0]]];
const mm = (n: number) => (n >= 10 ? n.toFixed(0) : n.toFixed(1)).replace(/\.0$/, '');
const SOURCE: Record<Teardown['meta']['source'], string> = { reference: 'Reference', sample: 'Sample', board: 'Board file', claude: 'Teardown' };

/** The product's layers: the housing, each circuit board with what is mounted on it, and the loose modules by kind
 *  (display, battery, cameras…), in the order the product BOM lists them. */
export function productLayers(td: Teardown): Layer[] {
  const byId = new Map(td.parts.map((p) => [p.id, p]));
  const out: Layer[] = [];
  for (const g of groupByAssembly(td).groups) {
    const ids = g.items.map((i) => i.partId);
    if (g.kind !== 'loose') { out.push({ key: g.id, text: g.kind === 'housing' ? 'Housing' : g.name, ids, kind: g.kind }); continue; }
    const byCat = new Map<PartCategory, string[]>();
    for (const id of ids) {
      const c = byId.get(id)?.category ?? 'other';
      byCat.set(c, [...(byCat.get(c) ?? []), id]);
    }
    for (const [c, list] of byCat) out.push({ key: `${g.id}:${c}`, text: CATEGORY_LABEL[c] ?? 'Other parts', ids: list, kind: 'loose' });
  }
  return out;
}

export default function ModelStudio(props: Props) {
  const { td, explode, playing, selectedId, xray } = props;
  const money = useLabMoney();
  const layers = useMemo(() => productLayers(td), [td]);
  const [off, setOff] = useState<string[]>([]);
  const [focus, setFocus] = useState('');
  const [camera, setCamera] = useState('Angled');
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const controls = useRef<ViewerControls | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => { setOff([]); setFocus(''); }, [td.product.name]);
  const hiddenIds = useMemo(() => {
    const keys = new Set(focus ? layers.filter((l) => l.key !== focus).map((l) => l.key) : off);
    return new Set(layers.filter((l) => keys.has(l.key)).flatMap((l) => l.ids));
  }, [layers, off, focus]);
  const labels = useMemo(() => layers.filter((l) => !off.includes(l.key) && (!focus || l.key === focus)), [layers, off, focus]);

  useEffect(() => {
    const fn = () => setFull(document.fullscreenElement === wrap.current);
    document.addEventListener('fullscreenchange', fn);
    return () => document.removeEventListener('fullscreenchange', fn);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrap.current?.requestFullscreen?.();
  };
  const look = (name: string, dir: [number, number, number]) => { setCamera(name); controls.current?.look(dir); };
  const reset = () => { setCamera('Angled'); props.onReset(); };

  const separated = explode >= 0.5;
  const badge = playing ? (separated ? 'Joining the assemblies' : 'Separating the assemblies') : separated ? 'Assemblies separated' : camera;
  const pieces = td.parts.reduce((n, p) => n + Math.max(1, p.qty || 1), 0);
  const cost = td.parts.reduce((n, p) => n + (p.estCostUsd ?? 0) * Math.max(1, p.qty || 1), 0);
  const pcbs = td.parts.filter((p) => p.category === 'pcb').length;
  const [x, y, z] = td.product.dimensionsMm;
  const note = td.meta.source === 'reference'
    ? 'A reference model laid out from published dimensions and public teardown reports.'
    : td.meta.source === 'board' ? 'Designed around the uploaded board file.'
    : td.meta.source === 'sample' ? 'The built-in sample.' : `Designed by ${td.meta.model ?? 'Claude'} from a description or photos.`;

  const shown = hoverId ?? selectedId;
  const part = shown ? td.parts.find((p) => p.id === shown) : undefined;
  const layerOf = (id: string) => layers.find((l) => l.ids.includes(id))?.text;
  const pn = part ? (part.candidates ?? []).map((c) => String(c).trim()).find(Boolean) ?? '' : '';

  return (
    <div className="ms">
      <section className="ms-panel" aria-label="Model">
        <div className="ms-head">
          <div className="ms-head-text">
            <div className="ms-title"><h2>{td.product.name}</h2><span className="ms-tag">{SOURCE[td.meta.source] ?? 'Teardown'}</span></div>
            <small>
              {td.product.category} · {mm(x)} × {mm(y)} × {mm(z)} mm · {td.parts.length} part lines · {pieces} pieces
              {pcbs ? ` · ${pcbs} ${pcbs === 1 ? 'board' : 'boards'}` : ''}{cost ? <> · <span className="td-num">{money.fmt(cost)}</span> in parts</> : null}
            </small>
          </div>
          <div className="ms-switch">
            <select aria-label="Show" value={focus} onChange={(ev) => setFocus(ev.target.value)}>
              <option value="">Whole product</option>
              {layers.map((l) => <option key={l.key} value={l.key}>{l.text}</option>)}
            </select>
            <div className="ms-seg" role="group" aria-label="Assembly">
              <button type="button" aria-pressed={!separated} onClick={() => { if (separated && !playing) props.onPlay(); }}>Assembled</button>
              <button type="button" aria-pressed={separated} onClick={() => { if (!separated && !playing) props.onPlay(); }}>Exploded</button>
            </div>
          </div>
        </div>

        <div ref={wrap} className={`ms-view${full ? ' is-full' : ''}`}>
          <Viewer3D
            td={td}
            explode={explode}
            selectedId={selectedId}
            onSelect={props.onSelect}
            kinds={props.kinds}
            showValues={props.showValues}
            studioBoards
            xray={xray}
            resetSignal={props.resetSignal}
            hiddenIds={hiddenIds}
            labels={labels}
            controlRef={controls}
            onHover={setHoverId}
            hideViewcube
          />
          <div className="ms-badge"><span className="ms-dot" aria-hidden="true" />{badge}</div>
          <div className="ms-tools" role="toolbar" aria-label="View tools" aria-orientation="vertical">
            <button type="button" title={full ? 'Exit full screen (Esc)' : 'Full screen'} aria-label={full ? 'Exit full screen' : 'Full screen'} aria-pressed={full} onClick={toggleFull}>{full ? <Minimize2 /> : <Maximize2 />}</button>
            <button type="button" title="Zoom in" aria-label="Zoom in" onClick={() => controls.current?.zoom(0.85)}><ZoomIn /></button>
            <button type="button" title="Zoom out" aria-label="Zoom out" onClick={() => controls.current?.zoom(1.15)}><ZoomOut /></button>
            <button type="button" title="Reset view" aria-label="Reset view" onClick={reset}><RotateCcw /></button>
            <button type="button" title="See through the housing" aria-label="See through the housing" aria-pressed={xray} className={xray ? 'active' : ''} onClick={props.onXray}><ScanEye /></button>
            <button type="button" title={separated ? 'Join the assemblies' : 'Separate the assemblies'} aria-label="Separate the assemblies" aria-pressed={separated} className={separated ? 'active' : ''} onClick={props.onPlay}><Layers3 /></button>
          </div>
          {separated && (
            <div className="ms-legend" role="group" aria-label="Product assemblies">
              <strong>Product assemblies</strong>
              {layers.map((l) => {
                const hidden = off.includes(l.key) || Boolean(focus && focus !== l.key);
                return (
                  <button key={l.key} type="button" aria-pressed={!hidden} onClick={() => { setFocus(''); setOff((o) => (o.includes(l.key) ? o.filter((k) => k !== l.key) : [...o, l.key])); }}>
                    {hidden ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}{l.text}
                  </button>
                );
              })}
              <label className="ms-spread">
                <span>Spread</span>
                <input
                  type="range" min={0.5} max={1} step={0.01} value={Math.max(0.5, explode)}
                  style={{ '--fill': `${((Math.max(0.5, explode) - 0.5) / 0.5) * 100}%` } as CSSProperties}
                  onChange={(ev) => props.onExplode(Number(ev.target.value))}
                />
              </label>
              <span className="ms-quick">
                <button type="button" onClick={() => { setFocus(''); setOff(layers.filter((l) => l.kind !== 'board').map((l) => l.key)); }}>Boards only</button>
                <button type="button" onClick={() => { setFocus(''); setOff(layers.filter((l) => l.kind !== 'housing').map((l) => l.key)); }}>Housing only</button>
                <button type="button" onClick={() => { setFocus(''); setOff([]); }}>All parts</button>
              </span>
            </div>
          )}
          <div className="ms-bottom">
            <span>Drag to orbit · Scroll to zoom · Click to inspect</span>
            <div className="ms-seg ms-cams" role="group" aria-label="Camera view">
              {CAMERAS.map(([name, dir]) => (
                <button key={name} type="button" aria-pressed={!separated && camera === name} onClick={() => look(name, dir)}>{name}</button>
              ))}
            </div>
          </div>
        </div>

        <p className="ms-note"><Layers aria-hidden="true" />{note} Each part is drawn at its size, colour and finish; sizes, positions and part numbers are estimates until measured.</p>
      </section>

      {props.toolSlot && createPortal(
        <div className="ms-side">
          <div className="ms-identify" aria-live="polite">
            {part ? (
              <>
                <p className="ms-id-kind">{[part.refDes, CATEGORY_LABEL[part.category], layerOf(part.id)].filter(Boolean).join(' · ')}</p>
                <strong className="ms-id-name">{part.name}</strong>
                {(pn || part.package) && <span className="ms-id-line">{[pn, part.package].filter(Boolean).join(' · ')}</span>}
                <span className="ms-id-line">
                  {part.estCostUsd != null ? <span className="td-num">{money.fmt(part.estCostUsd * Math.max(1, part.qty || 1))}{(part.qty || 1) > 1 ? ` for ${part.qty}` : ''}</span> : 'No price yet'}
                  {' · '}{mm(part.size[0])} × {mm(part.size[1])} × {mm(part.size[2])} mm
                </span>
                <Conf level={part.confidence} />
                {!hoverId && (
                  <button type="button" className="btn ms-id-more" onClick={() => props.onDetails(part.id)}>Details<ArrowRight size={14} aria-hidden="true" /></button>
                )}
              </>
            ) : (
              <div className="ms-id-empty">
                <MousePointerClick size={20} aria-hidden="true" />
                <strong>Identify a component</strong>
                <small>Move the cursor over any part of the product. Its name, part number and cost appear here and beside the cursor.</small>
              </div>
            )}
          </div>
          <Components td={td} onSelect={(id) => props.onSelect(id)} />
        </div>,
        props.toolSlot,
      )}
    </div>
  );
}
