// What an open teardown hands to the other lines of Industriverse I to M. Loaded by the site on demand
// (src/main.jsx), so none of the Lab's geometry code lands in the site's first bundle.
//
//  - Engineering: one KiCad board file per circuit board in the product (the same .kicad_pcb the Lab's
//    export writes), which Board studio opens like any other board.
//  - Supply: BOM rows for the electronic parts, in the BOM tool's own row shape, with the first candidate
//    part number as the MPN so Get prices can ask the suppliers for it.
import { finishOf, surfaceOf } from '../../partSurface.js';
import { boards, type BoardModel } from './board';
import { buildKicadPcb } from './exportPcbProject';
import { partPrims, slug } from './geometry';
import type { Finish, Part, PartCategory, Teardown } from './types';

/** One solid of a component, in Board studio's frame for that component: x along the board's x, y away from the
 *  board on its top side, z along KiCad's y (down the board), in millimetres, centred on the footprint in x and z
 *  and on the component's own height in y. */
export interface LookPrim {
  k: 'box' | 'cyl';
  /** Box: its size along x, y, z. */
  s?: [number, number, number];
  /** Cylinder: radius, length and the axis it runs along (0 x, 1 y, 2 z). */
  r?: number;
  len?: number;
  axis?: 0 | 1 | 2;
  c: [number, number, number];
  color?: string;
  finish?: Finish;
  round?: number;
}

/** How a component looks in the product: Board studio draws it the same way instead of guessing a body from
 *  its footprint name. */
export interface PartLook {
  category: PartCategory;
  color: string;
  finish?: Finish;
  metalness: number;
  roughness: number;
  clearcoat: number;
  /** Height above the board, mm. */
  h: number;
  prims: LookPrim[];
}

export interface BoardFile {
  /** The board's id in the teardown (its part id). */
  id: string;
  /** "Main PCB", "PCB1": the board's reference or name. */
  label: string;
  fileName: string;
  text: string;
  /** Each component's look, by its reference on the board (copies share their part's look). */
  looks: Record<string, PartLook>;
  /** The solder mask's colour when the product's board is dark (a phone's black logic board, a black
   *  motherboard). Board studio draws a bare board green otherwise. */
  maskColor?: string;
}

/** A dark board's colour, for its solder mask: HSL lightness under 0.16. */
export function darkMask(color: string | undefined): string | undefined {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(color ?? '').trim());
  if (!m) return undefined;
  const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  return (Math.max(...c) + Math.min(...c)) / 2 < 0.16 ? `#${m[1].toLowerCase()}` : undefined;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** The look of every component on a board, by reference. */
export function partLooks(b: BoardModel, td: Teardown): Record<string, PartLook> {
  const { n, u, v, sv, sn } = b.axes;
  const out: Record<string, PartLook> = {};
  const byId = new Map(td.parts.map((p) => [p.id, p]));
  for (const f of b.footprints) {
    const ref = f.ref.replace(/\.\d+$/, '');
    if (out[ref]) continue;
    const p = byId.get(f.partId);
    if (!p) continue;
    // World axis index → Board studio's axis, and a world vector → Board studio's frame.
    const to = (i: number): 0 | 1 | 2 => (i === u ? 0 : i === n ? 1 : 2);
    const map = (w: readonly number[]): [number, number, number] => [w[u], sn * w[n], -sv * w[v]];
    const prims: LookPrim[] = partPrims(p).map((q) => {
      const c = map(q.center);
      if (q.kind === 'cyl') {
        return { k: 'cyl', r: q.radius, len: q.length, axis: to(['x', 'y', 'z'].indexOf(q.axis)), c, color: q.color, finish: q.finish };
      }
      return { k: 'box', s: [q.size[u], q.size[n], q.size[v]], c, color: q.color, finish: q.finish, round: q.round ?? (p.shapes && p.shapes.length >= 2 ? undefined : p.round) };
    });
    if (!prims.length) continue;
    // Centre the solids on the component's height, so Board studio can seat it on the board face.
    let lo = Infinity;
    let hi = -Infinity;
    for (const q of prims) {
      const half = q.k === 'box' ? q.s![1] / 2 : q.axis === 1 ? q.len! / 2 : q.r!;
      lo = Math.min(lo, q.c[1] - half);
      hi = Math.max(hi, q.c[1] + half);
    }
    const mid = (lo + hi) / 2;
    const surf = surfaceOf(p);
    out[ref] = {
      category: p.category,
      color: p.color,
      finish: finishOf(p),
      ...surf,
      h: r2(Math.max(0.1, hi - lo)),
      prims: prims.map((q) => ({
        ...q,
        c: [r2(q.c[0]), r2(q.c[1] - mid), r2(q.c[2])],
        ...(q.s ? { s: q.s.map(r2) as [number, number, number] } : {}),
        ...(q.r != null ? { r: r2(q.r), len: r2(q.len!) } : {}),
      })),
    };
  }
  return out;
}

/** Board studio's parts with their looks: the height the product gives, the solids, colours and finishes. A part
 *  with no look keeps the body Board studio makes from its footprint. */
export function withLooks<T extends { ref: string; h: number }>(parts: T[], looks: Record<string, PartLook>): (T & { look?: PartLook })[] {
  return parts.map((p) => {
    const look = looks[p.ref] ?? looks[p.ref.replace(/\.\d+$/, '')];
    return look ? { ...p, h: look.h, look } : p;
  });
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
    return { id: b.part.id, label, fileName: `${base}-${slug(b.part.refDes ?? b.part.id)}.kicad_pcb`, text: buildKicadPcb(b, td.product.name), looks: partLooks(b, td), maskColor: darkMask(b.part.color) };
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
