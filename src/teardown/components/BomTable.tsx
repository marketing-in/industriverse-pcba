import { useEffect, useMemo, useRef, useState } from 'react';

import { ASSEMBLY_KIND_LABEL, GAP_LABEL, bomChecks, groupByAssembly } from '../lib/assemblies';
import { mpnCandidates, resultFor, supplierTotals, trimOffer, type Lookup, type PriceResult } from '../lib/supplierPrices';
import { type Teardown } from '../lib/types';
import { Conf, Swatch, useLabMoney } from './bits';

interface Props {
  td: Teardown;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

// Supplier answers are kept in this browser for 12 hours (the price carries its time), so reopening the BOM or
// changing the build quantity reprices from them without asking the suppliers again.
const STORE = 'teardown-lab:supplier-offers-v1';
const FRESH_MS = 12 * 3600e3;
function loadStore(): Record<string, Lookup> {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { return {}; }
}
function saveStore(all: Record<string, Lookup>) {
  try {
    const keep = Object.entries(all).filter(([, l]) => Date.now() - Date.parse(l.fetchedAt) < 7 * 24 * 3600e3).slice(-400);
    localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(keep)));
  } catch { /* storage full or off: the prices still show for this visit */ }
}
const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };

// The product's bill of materials, arranged the way it comes apart (lib/assemblies.ts): the housing and its
// fixings, the loose modules, then each circuit board with the board first and its components after it. Each
// group has its subtotal; every line shows its part number and the alternatives, what it costs one by one and
// for the quantity, and how sure the teardown is of it. The checks an EMS engineer runs on a verification BoM
// (quantity against designators, a designator on two lines, no part number, words for a part number) sit on top.
// "Get supplier prices" asks the distributors the site has keys for about each likely part number
// (lib/supplierPrices.ts) and shows the best offer for the build quantity beside the teardown's estimate.
export default function BomTable({ td, selectedId, onSelect }: Props) {
  const money = useLabMoney();
  const plan = useMemo(() => groupByAssembly(td), [td]);
  const checks = useMemo(() => bomChecks(td).filter((c) => c.kind !== 'price'), [td]);
  const [showChecks, setShowChecks] = useState(false);
  const byId = useMemo(() => new Map(td.parts.map((p) => [p.id, p])), [td]);
  const total = plan.status;
  const items = useMemo(() => plan.groups.flatMap((g) => g.items), [plan]);
  const wanted = useMemo(() => [...new Set(items.flatMap((i) => mpnCandidates(i).map((m) => m.toUpperCase())))], [items]);

  // Supplier lookups by upper-case part number, from this browser's store and from what is asked now.
  const [lookups, setLookups] = useState<Map<string, Lookup>>(() => new Map(Object.entries(loadStore()).map(([k, v]) => [k.toUpperCase(), v])));
  const [units, setUnits] = useState(100);
  const [asking, setAsking] = useState<{ done: number; of: number } | null>(null);
  const [problem, setProblem] = useState('');
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const results = useMemo(() => new Map(items.map((i) => [i.partId, resultFor(i, lookups, units)] as [string, PriceResult])), [items, lookups, units]);
  const sums = useMemo(() => supplierTotals(items, results), [items, results]);
  const asked = wanted.filter((m) => lookups.has(m));
  const newest = asked.map((m) => lookups.get(m)!.fetchedAt).sort().at(-1) ?? '';
  const providers = useMemo(() => {
    const seen = new Map<string, string>();
    for (const m of asked) for (const p of lookups.get(m)!.providers ?? []) if (!seen.has(p.id) || p.status === 'ok') seen.set(p.id, p.status === 'ok' ? p.name : '');
    return [...seen.values()].filter(Boolean);
  }, [asked, lookups]);

  async function askSuppliers(force: boolean) {
    // A line asks for its next part number only when the ones before it were not found, so a found part costs
    // one lookup; every lookup goes to all the distributors at once.
    setProblem('');
    const store = loadStore();
    const have = new Map(lookups);
    const fresh = (m: string) => { const l = have.get(m); return Boolean(l) && !force && Date.now() - Date.parse(l!.fetchedAt) < FRESH_MS; };
    const queue = items.map((i) => mpnCandidates(i).map((m) => m.toUpperCase())).filter((c) => c.length);
    let done = 0;
    setAsking({ done, of: queue.length });
    let configured = false, failures = 0, firstError = '';
    const one = async (mpn: string): Promise<Lookup | null> => {
      if (fresh(mpn)) return have.get(mpn)!;
      const r = await fetch('/api/compare?sources=distributors&mpn=' + encodeURIComponent(mpn));
      let j: { error?: string; offers?: unknown[]; providers?: { id: string; name: string; status: string }[]; fetchedAt?: string } = {};
      try { j = await r.json(); } catch { /* not JSON: an offline server */ }
      if (!r.ok) throw new Error(r.status === 401 ? 'Sign in again to ask the suppliers.' : j.error || `The supplier service answered ${r.status}.`);
      const l: Lookup = { mpn, fetchedAt: j.fetchedAt || new Date().toISOString(), offers: ((j.offers ?? []) as Lookup['offers']).map(trimOffer), providers: (j.providers ?? []).map((p) => ({ id: p.id, name: p.name, status: p.status })) };
      have.set(mpn, l);
      store[mpn] = l;
      return l;
    };
    const work = queue.slice();
    const worker = async () => {
      while (work.length && alive.current) {
        const cands = work.shift()!;
        for (const mpn of cands) {
          try {
            const l = await one(mpn);
            if (l?.providers.some((p) => p.status === 'ok')) configured = true;
            if (l && l.offers.length) break;
          } catch (e) { failures++; firstError = firstError || (e as Error).message; break; }
        }
        done++;
        if (alive.current) { setAsking({ done, of: queue.length }); setLookups(new Map(have)); }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    saveStore(store);
    if (!alive.current) return;
    setLookups(new Map(have));
    setAsking(null);
    if (failures) setProblem(`${failures} ${failures === 1 ? 'lookup' : 'lookups'} failed: ${firstError}`);
    else if (!configured && queue.length) setProblem('No supplier answered: this server has no DigiKey, Mouser, Nexar, TME or Master Electronics key set.');
  }

  const cell = (r: PriceResult | undefined, pieces: number) => {
    if (!r || r.status === 'skipped') return <span className="dim" title="No exact part number to ask a supplier about">—</span>;
    if (r.status === 'error') return <span className="bom-gap price">{r.error}</span>;
    if (r.status === 'none') return lookups.size && r.tried.some((m) => lookups.has(m.toUpperCase())) ? <span className="dim" title={`Asked for ${r.tried.join(', ')}`}>Not found</span> : <span className="dim">Not asked yet</span>;
    return (
      <span className="bom-supplier" title={`${r.reason}. ${r.mpn} at ${r.seller}, ${when(r.fetchedAt)}`}>
        <span className="tnum">{money.fmt(r.unitUsd)}</span>
        <small className="dim">{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" onClick={(ev) => ev.stopPropagation()}>{r.seller}</a> : r.seller}{r.stock != null ? ` · ${r.stock.toLocaleString('en-IN')} in stock` : ''}{r.short ? ' · short' : ''}{pieces > 1 ? ` · ${money.fmt(r.unitUsd * pieces)} for ${pieces}` : ''}</small>
      </span>
    );
  };

  return (
    <div className="bomtab">
      <dl className="bom-facts">
        <div><dt>Part lines</dt><dd className="tnum">{total.lines}</dd></div>
        <div><dt>Pieces</dt><dd className="tnum">{total.pieces}</dd></div>
        <div><dt>Priced</dt><dd className="tnum">{total.priced} of {total.lines}</dd></div>
        <div><dt>Parts cost, one unit</dt><dd className="tnum">{money.fmt(total.costUsd)}</dd></div>
        <div><dt>No part number</dt><dd className="tnum">{total.noNumber}</dd></div>
      </dl>
      <div className="bom-suppliers" role="region" aria-label="Supplier prices">
        <div className="bom-suppliers-row">
          <label className="bom-units">Build quantity<input type="number" min={1} step={1} inputMode="numeric" value={units} onChange={(ev) => setUnits(Math.max(1, Math.round(Number(ev.target.value) || 1)))} /></label>
          <button type="button" className="btn btn-primary" disabled={Boolean(asking) || !wanted.length} onClick={() => void askSuppliers(false)}>
            {asking ? `Asking suppliers… ${asking.done} of ${asking.of}` : asked.length ? 'Ask for the rest' : 'Get supplier prices'}
          </button>
          {asked.length > 0 && !asking && <button type="button" className="td-chip" onClick={() => void askSuppliers(true)}>Refresh prices</button>}
        </div>
        <p className="bom-suppliers-note">
          {!wanted.length ? 'No line has an exact part number to ask a supplier about yet.'
            : sums.priced ? <><strong className="tnum">{sums.priced}</strong> of {items.filter((i) => mpnCandidates(i).length).length} lines with a part number found at {sums.sellers.slice(0, 4).join(', ')}{sums.sellers.length > 4 ? ` and ${sums.sellers.length - 4} more` : ''}: <strong className="tnum">{money.fmt(sums.supplierUsd)}</strong> per unit at {units.toLocaleString('en-IN')} units, against an estimate of {money.fmt(sums.estimateUsd)} for the same lines{sums.short ? `; ${sums.short} short of stock` : ''}. Prices from {when(newest)}{providers.length ? ` (${providers.join(', ')})` : ''}.</>
            : asked.length ? 'The suppliers have none of these part numbers. Most are likely parts, not read from a marking: confirm them, then ask again.'
            : `${wanted.length} likely part ${wanted.length === 1 ? 'number' : 'numbers'} can be asked about at the distributors this site has keys for. Only exact part numbers are sent; nothing about the product.`}
        </p>
        {problem && <p className="bom-suppliers-problem" role="alert">{problem}</p>}
      </div>
      {checks.length > 0 && (
        <div className="bom-checks" role="note">
          <button type="button" className="link" aria-expanded={showChecks} onClick={() => setShowChecks((v) => !v)}>
            {checks.length} {checks.length === 1 ? 'thing' : 'things'} to check before buying
          </button>
          {showChecks && (
            <ul>
              {checks.map((c, i) => <li key={i} className={`check-${c.kind}`}><button type="button" className="link" onClick={() => onSelect(c.partIds[0])}>{c.text}</button></li>)}
            </ul>
          )}
        </div>
      )}
      <table className="bom">
        <caption className="sr-only">Bill of materials, grouped by assembly</caption>
        <thead>
          <tr>
            <th scope="col">Ref</th>
            <th scope="col">Part</th>
            <th scope="col">Part number</th>
            <th scope="col">Package or material</th>
            <th scope="col" className="r">Qty</th>
            <th scope="col" className="r">Estimate</th>
            <th scope="col" className="r">Line cost</th>
            <th scope="col" className="r">At suppliers</th>
            <th scope="col">Basis</th>
          </tr>
        </thead>
        {plan.groups.map((l) => (
          <tbody key={l.id}>
            <tr className="bom-group">
              <th scope="rowgroup" colSpan={4}>{l.name} <span className="dim">· {ASSEMBLY_KIND_LABEL[l.kind]} · {l.items.length} {l.items.length === 1 ? 'line' : 'lines'}, {l.status.pieces} {l.status.pieces === 1 ? 'piece' : 'pieces'}</span></th>
              <td className="r tnum" colSpan={3}>{money.fmt(l.status.costUsd)}{l.status.noPrice ? <span className="dim"> · {l.status.noPrice} not priced</span> : null}</td>
              <td colSpan={2} />
            </tr>
            {l.items.map((s) => {
              const p = byId.get(s.partId);
              if (!p) return null;
              return (
                <tr key={s.partId} aria-selected={s.partId === selectedId} className={s.gap ? `gap-${s.gap}` : undefined} onClick={() => onSelect(s.partId)}>
                  <td className="ref"><i className={`bom-state${s.gap ? ` ${s.gap}` : ''}`} aria-hidden="true" />{s.refDes}</td>
                  <th scope="row">
                    <button type="button" className="link td-bom-name" onClick={(ev) => { ev.stopPropagation(); onSelect(s.partId); }}>
                      <Swatch color={p.color} />
                      {p.name}
                    </button>
                  </th>
                  <td className="bom-pn">
                    {s.partNumber ? <span className={/\s/.test(s.partNumber) ? undefined : 'td-num'}>{s.partNumber}</span> : s.gap === 'number' ? <span className="bom-gap number">{GAP_LABEL.number}</span> : <span className="dim">—</span>}
                    {s.alternatives.length > 0 && <small className="dim">or {s.alternatives.slice(0, 3).join(', ')}</small>}
                  </td>
                  <td>{s.pkg}</td>
                  <td className="r tnum">{s.pieces}</td>
                  <td className="r tnum">{s.unitUsd != null ? money.fmt(s.unitUsd) : <span className="bom-gap price">{GAP_LABEL.price}</span>}</td>
                  <td className="r tnum">{s.lineUsd != null ? money.fmt(s.lineUsd) : ''}</td>
                  <td className="r">{cell(results.get(s.partId), s.pieces)}</td>
                  <td className="bom-basis"><Conf level={p.confidence} /></td>
                </tr>
              );
            })}
          </tbody>
        ))}
        <tfoot>
          <tr>
            <th scope="row" colSpan={6}>Parts cost for one unit, {total.priced} of {total.lines} lines estimated</th>
            <td className="r tnum">{money.fmt(total.costUsd)}</td>
            <td className="r tnum">{sums.priced ? <>{money.fmt(sums.supplierUsd)}<small className="dim"> for {sums.priced} {sums.priced === 1 ? 'line' : 'lines'}</small></> : ''}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      <p className="fineprint">
        Estimates are rough volume figures from the teardown, not quotes. Supplier prices are what the distributors answered for the exact part number at the build quantity (the best authorised offer with enough stock, as the BOM tool picks), converted at the day's rate, with their time; a part not found keeps its estimate. Part numbers are likely parts until a marking is read. Shown in the currency picked in the top bar.
      </p>
    </div>
  );
}
