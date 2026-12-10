import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';

import { boards } from '../lib/board';
import { connValues, fmtW, partPower } from '../lib/power';
import { CATEGORY_LABEL, CATEGORY_ORDER, KIND_LABEL, type ConnectionKind, type Part, type Teardown } from '../lib/types';
import { Conf, useLabMoney } from './bits';
import { KIND_COLOR } from './Viewer3D';

interface Props {
  td: Teardown;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  if (children == null || children === '' || children === false) return null;
  return (
    <div className="spec-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const mm = (n: number) => (n >= 10 ? n.toFixed(0) : n.toFixed(1)).replace(/\.0$/, '');
const pieces = (p: Part) => Math.max(1, p.qty || 1);
const lineCost = (p: Part) => (p.estCostUsd ?? 0) * pieces(p);
/** The part number a component is bought by: its first likely part. */
const partNumber = (p: Part) => (p.candidates ?? []).map((c) => String(c).trim()).find(Boolean) ?? '';

/** Every part of the product, the way Board studio lists a board's components: each circuit board with the parts
 *  mounted on it, then the rest by kind, filtered by ref, name, part number or package. */
export function Components({ td, onSelect }: { td: Teardown; onSelect: (id: string) => void }) {
  const money = useLabMoney();
  const [query, setQuery] = useState('');
  const shown = useDeferredValue(query);
  const groups = useMemo(() => {
    const q = shown.trim().toLowerCase();
    const match = (p: Part) => !q || [p.refDes, p.name, p.package, ...(p.candidates ?? [])].some((v) => v?.toLowerCase().includes(q));
    const pcbs = td.parts.filter((p) => p.category === 'pcb');
    const onBoard = new Set(pcbs.map((b) => b.id));
    const out: { key: string; title: string; sub: string; board?: Part; parts: Part[] }[] = pcbs.map((b) => ({
      key: b.id, title: b.name, sub: `${mm(Math.max(b.size[0], b.size[1], b.size[2]))} × ${mm([...b.size].sort((x, y) => y - x)[1])} mm board`, board: b,
      parts: td.parts.filter((p) => p.parentId === b.id && match(p)),
    }));
    for (const cat of CATEGORY_ORDER) {
      if (cat === 'pcb') continue;
      const parts = td.parts.filter((p) => p.category === cat && !(p.parentId && onBoard.has(p.parentId)) && match(p));
      if (parts.length) out.push({ key: cat, title: CATEGORY_LABEL[cat], sub: '', parts });
    }
    return out.filter((g) => g.parts.length || (g.board && match(g.board)));
  }, [td, shown]);
  const lines = td.parts.length;
  return (
    <section className="components" aria-label="Product components">
      <div className="components-head"><h3>Product components</h3><span className="count td-num">{lines}</span></div>
      <label className="search components-search">
        <Search size={14} aria-hidden="true" />
        <span className="sr-only">Find a component</span>
        <input type="search" value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder="Find ref, part or package…" />
      </label>
      {groups.length === 0 && <p className="td-empty">Nothing matches “{query}”.</p>}
      {groups.map((g) => (
        <div key={g.key} className="comp-group">
          {g.board
            ? <button type="button" className="comp-group-head" onClick={() => onSelect(g.board!.id)}><strong>{g.title}</strong><span>{g.sub} · {g.parts.length} {g.parts.length === 1 ? 'component' : 'components'}</span></button>
            : <p className="comp-group-head"><strong>{g.title}</strong></p>}
          <ul>
            {g.parts.map((p) => {
              const pn = partNumber(p);
              return (
                <li key={p.id}>
                  <button type="button" className="comp-row" onClick={() => onSelect(p.id)}>
                    <span className={p.refDes ? 'comp-ref' : 'comp-ref none'}>{p.refDes ?? ''}</span>
                    <span className="comp-main">
                      <span className="comp-name">{p.name}</span>
                      <span className="comp-sub">{[pn, p.package].filter(Boolean).join(' · ') || [p.material, p.process].filter(Boolean).join(' · ') || p.function}</span>
                    </span>
                    <span className="comp-cost td-num">{p.estCostUsd != null ? money.fmt(lineCost(p)) : ''}{pieces(p) > 1 ? <small> ×{pieces(p)}</small> : null}</span>
                    <Conf level={p.confidence} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

export default function Inspector({ td, selectedId, onSelect }: Props) {
  const money = useLabMoney();
  const part = td.parts.find((p) => p.id === selectedId);
  const byId = new Map(td.parts.map((p) => [p.id, p]));

  if (!part) {
    const [x, y, z] = td.product.dimensionsMm;
    const pcbs = td.parts.filter((p) => p.category === 'pcb');
    const count = td.parts.reduce((n, p) => n + pieces(p), 0);
    const cost = td.parts.reduce((n, p) => n + lineCost(p), 0);
    const costliest = [...td.parts].filter((p) => p.estCostUsd != null).sort((a, b) => lineCost(b) - lineCost(a)).slice(0, 3);
    const byKind = (['power', 'ground', 'signal', 'rf', 'mechanical'] as ConnectionKind[])
      .map((k) => [k, td.connections.filter((c) => c.kind === k).length] as const).filter(([, n]) => n > 0);
    return (
      <aside className="td-inspector" aria-label="Product overview">
        <header className="inspector-head">
          <div>
            <p className="inspector-kind">{td.product.category}</p>
            <h2>{td.product.name}</h2>
          </div>
        </header>
        <div className="inspector-scroll">
          <p className="facts td-num">
            {mm(x)} × {mm(y)} × {mm(z)} mm · {td.parts.length} part lines · {count} pieces · {pcbs.length} {pcbs.length === 1 ? 'board' : 'boards'} · {td.connections.length} connections
          </p>
          <p className="lede">{td.product.summary}</p>
          <dl className="spec">
            <Row label="Size">
              <span className="td-num">{mm(x)} × {mm(y)} × {mm(z)} mm</span>
            </Row>
            <Row label="Power in">{td.product.powerInput}</Row>
            <Row label="Parts cost">{cost > 0 ? <span className="td-num">{money.fmt(cost)} per unit</span> : null}</Row>
            <Row label="Boards">
              {pcbs.length ? (
                <ul className="spec-list">
                  {pcbs.map((b) => {
                    const sz = [...b.size].sort((p, q) => q - p);
                    const n = td.parts.filter((p) => p.parentId === b.id).length;
                    return <li key={b.id}><button type="button" className="link" onClick={() => onSelect(b.id)}>{b.name}</button> <span className="dim td-num">{mm(sz[0])} × {mm(sz[1])} mm, {n} {n === 1 ? 'component' : 'components'}</span></li>;
                  })}
                </ul>
              ) : null}
            </Row>
            <Row label="Connections">{byKind.length ? <span className="td-num">{byKind.map(([k, n]) => `${n} ${KIND_LABEL[k].toLowerCase()}`).join(' · ')}</span> : null}</Row>
            <Row label="Costliest">
              {costliest.length ? (
                <ul className="spec-list">
                  {costliest.map((p) => <li key={p.id}><button type="button" className="link" onClick={() => onSelect(p.id)}>{p.name}</button> <span className="dim td-num">{money.fmt(lineCost(p))}{cost > 0 ? `, ${Math.round((lineCost(p) / cost) * 100)} %` : ''}</span></li>)}
                </ul>
              ) : null}
            </Row>
            <Row label="Source">
              {td.meta.source === 'sample' ? 'Built-in sample, illustrative only' : td.meta.source === 'reference' ? 'Reference model from published dimensions and public teardown reports, not measured; no AI' : td.meta.source === 'board' ? 'Generated from your board file, no AI' : `Claude (${td.meta.model ?? 'model unknown'})`}
            </Row>
          </dl>

          {td.safety.length > 0 && (
            <section className="note-block note-safety">
              <h3>Before you open it</h3>
              <ul>{td.safety.map((s) => <li key={s}>{s}</li>)}</ul>
            </section>
          )}
          {td.unknowns.length > 0 && (
            <section className="note-block">
              <h3>Still unknown</h3>
              <ul>{td.unknowns.map((s) => <li key={s}>{s}</li>)}</ul>
            </section>
          )}
          {td.verifySteps.length > 0 && (
            <section className="note-block">
              <h3>How to confirm</h3>
              <ol>{td.verifySteps.map((s) => <li key={s}>{s}</li>)}</ol>
            </section>
          )}
          <Components td={td} onSelect={(id) => onSelect(id)} />
          <p className="fineprint">
            Geometry and electrical values are estimates from the photos and description, not measurements. Select a part
            in the view or the list to see the evidence behind it.
          </p>
        </div>
      </aside>
    );
  }

  const power = partPower(td).get(part.id);
  const links = td.connections.filter((c) => c.from === part.id || c.to === part.id);
  const parent = part.parentId ? byId.get(part.parentId) : null;
  // Where it sits on its board, in the board's own drawing (mm from the lower-left corner, seen from the top).
  const seat = parent ? boards(td).find((b) => b.part.id === parent.id)?.footprints.find((f) => f.partId === part.id) : undefined;
  const pn = partNumber(part);
  const others = (part.candidates ?? []).map((c) => String(c).trim()).filter((c) => c && c !== pn);
  const productCost = td.parts.reduce((n, p) => n + lineCost(p), 0);
  const kinds = (['power', 'ground', 'signal', 'rf', 'mechanical'] as ConnectionKind[])
    .map((k) => [k, links.filter((c) => c.kind === k).length] as const).filter(([, n]) => n > 0);
  const mounted = part.category === 'pcb' ? td.parts.filter((p) => p.parentId === part.id) : [];

  return (
    <aside className="td-inspector" aria-label="Selected part">
      <header className="inspector-head">
        <div>
          <p className="inspector-kind">
            {CATEGORY_LABEL[part.category]}
            {part.refDes && <span className="ref"> {part.refDes}</span>}
          </p>
          <h2>{part.name}</h2>
        </div>
        <button type="button" className="icon-btn" aria-label="Close part details" onClick={() => onSelect(null)}>
          <X size={16} />
        </button>
      </header>

      <div className="inspector-scroll">
        <p className="lede">{part.function}</p>

        <dl className="spec">
          <Row label="Part number">{pn ? <span className="mono">{pn}</span> : null}</Row>
          <Row label="Alternatives">{others.length ? <ul className="chips">{others.map((c) => <li key={c}>{c}</li>)}</ul> : null}</Row>
          <Row label="Quantity">{part.qty > 1 ? <span className="td-num">{part.qty}</span> : null}</Row>
          <Row label="Package">{part.package}</Row>
          <Row label="Material">{part.material}</Row>
          <Row label="Process">{part.process}</Row>
          <Row label="Mounted on">
            {parent ? (
              <button type="button" className="link" onClick={() => onSelect(parent.id)}>{parent.name}</button>
            ) : null}
          </Row>
          <Row label="On the board">
            {seat ? <span className="td-num">{seat.side === 'top' ? 'Top' : 'Bottom'} side, at X {mm(seat.x)}, Y {mm(seat.y)} mm · footprint {mm(seat.w)} × {mm(seat.h)} mm{seat.pads.length ? ` · ${seat.pads.length} pads` : ''}</span> : null}
          </Row>
          <Row label="Components">{mounted.length ? <span className="td-num">{mounted.length} mounted ({mounted.filter((p) => p.refDes).map((p) => p.refDes).slice(0, 8).join(', ')}{mounted.length > 8 ? ', …' : ''})</span> : null}</Row>
          <Row label="Size">
            <span className="td-num">{mm(part.size[0])} × {mm(part.size[1])} × {mm(part.size[2])} mm</span>
          </Row>
          <Row label="In the product">
            <span className="td-num">X {mm(part.position[0])}, Y {mm(part.position[1])}, Z {mm(part.position[2])} mm from the centre</span>
          </Row>
          <Row label="Est. cost">
            {part.estCostUsd != null ? (
              <span className="td-num">
                {money.fmt(part.estCostUsd)}
                {part.qty > 1 ? ` each, ${money.fmt(part.estCostUsd * part.qty)} total` : ''}
                {productCost > 0 ? ` · ${((lineCost(part) / productCost) * 100).toFixed(lineCost(part) / productCost < 0.1 ? 1 : 0)} % of the parts cost` : ''}
              </span>
            ) : null}
          </Row>
          <Row label="Connections">{kinds.length ? <span className="td-num">{kinds.map(([k, n]) => `${n} ${KIND_LABEL[k].toLowerCase()}`).join(' · ')}</span> : null}</Row>
        </dl>

        {power && (power.hasIn || power.hasOut) && (
          <section className="power-box">
            <h3>Power</h3>
            <dl className="power-figures">
              {power.hasIn && <div><dt>Receives</dt><dd className="td-num">{fmtW(power.inW)}</dd></div>}
              {power.hasOut && <div><dt>Passes on</dt><dd className="td-num">{fmtW(power.outW)}</dd></div>}
              {power.hasIn && (
                <div>
                  <dt>{part.category === 'battery' ? 'Stores' : 'Uses here'}</dt>
                  <dd className="td-num">{fmtW(power.usedW)}</dd>
                </div>
              )}
            </dl>
          </section>
        )}

        <section className="evidence">
          <h3><Conf level={part.confidence} showLabel /></h3>
          <p>{part.evidence}</p>
          {part.unknowns && <p className="open-q"><strong>Open question.</strong> {part.unknowns}</p>}
        </section>

        {links.length > 0 && (
          <section className="links">
            <h3>Connections</h3>
            <ul>
              {links.map((c) => {
                const outgoing = c.from === part.id;
                const other = byId.get(outgoing ? c.to : c.from);
                const values = connValues(c);
                return (
                  <li key={c.id}>
                    <button type="button" className="linkrow" onClick={() => other && onSelect(other.id)}>
                      <span className="kind-dot" style={{ background: KIND_COLOR[c.kind] }} aria-hidden="true" />
                      <span className="linkrow-main">
                        <span className="linkrow-top">
                          <span className="linkrow-label">{c.label}</span>
                          {values && <span className="td-num">{values}</span>}
                        </span>
                        <span className="linkrow-sub">
                          {outgoing ? <ArrowRight size={12} aria-label="to" /> : <ArrowLeft size={12} aria-label="from" />}
                          {other?.name ?? 'Unknown part'}
                          <span className="dim"> · {KIND_LABEL[c.kind]}{c.protocol ? `, ${c.protocol}` : ''}</span>
                        </span>
                        {(c.medium || c.wire) && (
                          <span className="linkrow-sub dim">{[c.medium, c.wire].filter(Boolean).join(' · ')}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
}
