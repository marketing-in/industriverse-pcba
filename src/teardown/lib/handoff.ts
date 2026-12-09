// What an open teardown hands to the other lines of Industriverse PCBA. Loaded by the site on demand
// (src/main.jsx), so none of the Lab's geometry code lands in the site's first bundle.
//
//  - Engineering: one KiCad board file per circuit board in the product (the same .kicad_pcb the Lab's
//    export writes), which Board studio opens like any other board.
//  - Supply: BOM rows for the electronic parts, in the BOM tool's own row shape, with the first candidate
//    part number as the MPN so Get prices can ask the suppliers for it.
import { boards } from './board';
import { buildKicadPcb } from './exportPcbProject';
import { slug } from './geometry';
import type { Part, PartCategory, Teardown } from './types';

export interface BoardFile {
  /** The board's id in the teardown (its part id). */
  id: string;
  /** "Main PCB", "PCB1": the board's reference or name. */
  label: string;
  fileName: string;
  text: string;
}

/** The BOM tool's row (src/bom.js rowsFromTable). */
export interface BomRow {
  id: string;
  mpn: string;
  manufacturer: string;
  description: string;
  package: string;
  type: string;
  refs: string[];
  qty: number;
  margin: null;
  source: 'auto';
  offers: [];
  fetchedAt: null;
  lifecycle: null;
}

/** Bought electronic parts: what Supply prices. Housings, the bare boards (Supply prices those from the
 *  board itself), fasteners, heat sinks and "other" stay in the teardown. */
export const SUPPLY_CATEGORIES: PartCategory[] = ['ic', 'passive', 'connector', 'power', 'battery', 'display', 'electromech', 'sensor', 'antenna'];

export function boardFiles(td: Teardown): BoardFile[] {
  const base = slug(td.product.name);
  return boards(td).map((b) => {
    const label = b.part.name || b.part.refDes || b.part.id;
    return { id: b.part.id, label, fileName: `${base}-${slug(b.part.refDes ?? b.part.id)}.kicad_pcb`, text: buildKicadPcb(b, td.product.name) };
  });
}

const mpnOf = (p: Part) => (p.candidates ?? []).map((c) => String(c).trim()).find(Boolean) ?? '';

export function bomRows(td: Teardown): BomRow[] {
  const byKey = new Map<string, BomRow>();
  for (const p of td.parts) {
    if (!SUPPLY_CATEGORIES.includes(p.category)) continue;
    const mpn = mpnOf(p);
    const key = (mpn || p.name).toUpperCase();
    const qty = Math.max(1, Number(p.qty) || 1);
    const prev = byKey.get(key);
    if (prev) {
      prev.qty += qty;
      if (p.refDes) prev.refs.push(p.refDes);
      continue;
    }
    byKey.set(key, {
      id: `td${byKey.size}-${key.replace(/[^A-Z0-9]/g, '').slice(0, 24)}`,
      mpn: mpn || p.name,
      manufacturer: '',
      description: [p.name, p.function].filter(Boolean).join(': ').slice(0, 200),
      package: p.package ?? '',
      type: p.category,
      refs: p.refDes ? [p.refDes] : [],
      qty,
      margin: null,
      source: 'auto',
      offers: [],
      fetchedAt: null,
      lifecycle: null,
    });
  }
  return [...byKey.values()];
}
