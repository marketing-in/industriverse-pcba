import { boards } from './board';
import { connPower, partPower } from './power';
import { CATEGORY_LABEL, KIND_LABEL, type Teardown } from './types';

// The bill of materials as tables. The same tables feed the CSV files and the Excel workbook, so the
// two never disagree. Numbers stay numbers (a spreadsheet can sum them); blanks mean unknown.

export type Cell = string | number | null | undefined;
export interface Column { head: string; width: number; kind?: 'text' | 'long' | 'int' | 'usd' | 'mm' | 'w' | 'v' | 'a' }
export interface Sheet { name: string; columns: Column[]; rows: Cell[][]; total?: Cell[] }

const num = (v: number | undefined | null, digits: number): number | null =>
  v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** digits) / 10 ** digits;

/** One line per part: what to buy, how many and what it costs. */
export function bomSheet(td: Teardown): Sheet {
  const lines = td.parts.map((p, i) => [
    i + 1, p.refDes ?? '', p.name, CATEGORY_LABEL[p.category], p.qty, p.package ?? '',
    p.candidates?.[0] ?? '', num(p.estCostUsd, 2), p.estCostUsd != null ? num(p.estCostUsd * p.qty, 2) : null, p.confidence,
  ]);
  const total = td.parts.reduce((s, p) => s + (p.estCostUsd ?? 0) * p.qty, 0);
  return {
    name: 'BOM',
    columns: [
      { head: 'Line', width: 6, kind: 'int' }, { head: 'Ref', width: 10 }, { head: 'Part', width: 34 }, { head: 'Category', width: 20 },
      { head: 'Qty', width: 6, kind: 'int' }, { head: 'Package', width: 22 }, { head: 'Likely part number', width: 24 },
      { head: 'Unit cost (USD)', width: 14, kind: 'usd' }, { head: 'Line cost (USD)', width: 14, kind: 'usd' }, { head: 'Confidence', width: 12 },
    ],
    rows: lines,
    total: ['', '', 'Total', '', td.parts.reduce((s, p) => s + p.qty, 0), '', '', null, num(total, 2), ''],
  };
}

/** Every detail of every part. */
export function componentsSheet(td: Teardown): Sheet {
  const power = partPower(td);
  const byId = new Map(td.parts.map((p) => [p.id, p]));
  const wires = (id: string) => td.connections.filter((c) => c.from === id || c.to === id).length;
  return {
    name: 'Components',
    columns: [
      { head: 'Ref', width: 10 }, { head: 'Part', width: 34 }, { head: 'Category', width: 20 }, { head: 'Qty', width: 6, kind: 'int' },
      { head: 'Function', width: 44, kind: 'long' }, { head: 'Package', width: 22 }, { head: 'Material', width: 22 }, { head: 'Process', width: 20 },
      { head: 'Candidate part numbers', width: 32, kind: 'long' }, { head: 'Mounted on', width: 22 },
      { head: 'Size X (mm)', width: 11, kind: 'mm' }, { head: 'Size Y (mm)', width: 11, kind: 'mm' }, { head: 'Size Z (mm)', width: 11, kind: 'mm' },
      { head: 'Position X (mm)', width: 13, kind: 'mm' }, { head: 'Position Y (mm)', width: 13, kind: 'mm' }, { head: 'Position Z (mm)', width: 13, kind: 'mm' },
      { head: 'Unit cost (USD)', width: 14, kind: 'usd' }, { head: 'Power in (W)', width: 12, kind: 'w' }, { head: 'Power used (W)', width: 13, kind: 'w' },
      { head: 'Wires', width: 7, kind: 'int' }, { head: 'Confidence', width: 12 }, { head: 'Evidence', width: 50, kind: 'long' }, { head: 'Open questions', width: 44, kind: 'long' },
    ],
    rows: td.parts.map((p) => {
      const pw = power.get(p.id);
      const parent = p.parentId ? byId.get(p.parentId) : undefined;
      return [
        p.refDes ?? '', p.name, CATEGORY_LABEL[p.category], p.qty, p.function, p.package ?? '', p.material ?? '', p.process ?? '',
        (p.candidates ?? []).join(' / '), parent ? (parent.refDes ? `${parent.refDes} ${parent.name}` : parent.name) : '',
        num(p.size[0], 1), num(p.size[1], 1), num(p.size[2], 1), num(p.position[0], 1), num(p.position[1], 1), num(p.position[2], 1),
        num(p.estCostUsd, 2), pw?.hasIn ? num(pw.inW, 3) : null, pw?.hasIn ? num(pw.usedW, 3) : null,
        wires(p.id), p.confidence, p.evidence, p.unknowns ?? '',
      ];
    }),
  };
}

/**
 * The parts on each circuit board: one row per placed part (copies listed one by one), grouped by
 * board, with its side and its place on the board. Like a board BOM or a pick-and-place list.
 */
export function boardComponentsSheet(td: Teardown): Sheet | null {
  const all = boards(td);
  if (!all.length) return null;
  const byId = new Map(td.parts.map((p) => [p.id, p]));
  const rows: Cell[][] = [];
  for (const b of all) {
    const boardName = b.part.refDes ? `${b.part.refDes} ${b.part.name}` : b.part.name;
    const seen = new Map<string, number>();
    const list = [...b.footprints].sort((x, y) => (x.side === y.side ? 0 : x.side === 'top' ? -1 : 1) || refOrder(byId.get(x.partId)?.refDes, byId.get(y.partId)?.refDes) || y.w * y.h - x.w * x.h);
    for (const f of list) {
      const p = byId.get(f.partId);
      if (!p) continue;
      const n = (seen.get(p.id) ?? 0) + 1;
      seen.set(p.id, n);
      // Each placed copy gets its own reference. A line placed once for several pieces keeps its
      // whole reference ("FB1–FB4") and says how many pieces that place stands for.
      const placed = 1 + (p.copies?.length ?? 0);
      const each = placed === p.qty;
      const refs = each ? refsOf(p.refDes, p.qty) : [];
      rows.push([
        boardName, each ? (refs[n - 1] ?? '') : (p.refDes ?? ''), p.qty <= 1 ? '' : each ? `${n} of ${p.qty}` : `${p.qty} pieces`,
        p.name, CATEGORY_LABEL[p.category], p.package ?? '', p.candidates?.[0] ?? '', f.side === 'top' ? 'Top' : 'Bottom',
        num(f.x, 2), num(f.y, 2), num(f.w, 2), num(f.h, 2), num(p.size[b.axes.n], 2),
        p.pads?.length ?? null, num(p.estCostUsd, 2), p.confidence,
      ]);
    }
  }
  return {
    name: 'Board components',
    columns: [
      { head: 'Board', width: 28 }, { head: 'Ref', width: 10 }, { head: 'Copy', width: 9 }, { head: 'Part', width: 34 }, { head: 'Category', width: 20 },
      { head: 'Package', width: 22 }, { head: 'Likely part number', width: 24 }, { head: 'Side', width: 8 },
      { head: 'X on board (mm)', width: 14, kind: 'mm' }, { head: 'Y on board (mm)', width: 14, kind: 'mm' },
      { head: 'Footprint W (mm)', width: 15, kind: 'mm' }, { head: 'Footprint H (mm)', width: 15, kind: 'mm' }, { head: 'Height (mm)', width: 11, kind: 'mm' },
      { head: 'Pads (from file)', width: 14, kind: 'int' }, { head: 'Unit cost (USD)', width: 14, kind: 'usd' }, { head: 'Confidence', width: 12 },
    ],
    rows,
  };
}

/**
 * One reference per piece: "FB1–FB4" or "R1, R2" with the matching quantity becomes FB1…FB4 or R1, R2;
 * anything else gets a copy number (C5.1, C5.2).
 */
function refsOf(refDes: string | undefined, qty: number): string[] {
  if (!refDes) return [];
  if (qty <= 1) return [refDes];
  const list = refDes.split(/\s*,\s*/).filter(Boolean);
  if (list.length === qty) return list;
  const m = /^([A-Za-z]+)(\d+)\s*[–-]\s*(?:[A-Za-z]+)?(\d+)$/.exec(refDes);
  if (m && Number(m[3]) - Number(m[2]) + 1 === qty) return Array.from({ length: qty }, (_, i) => `${m[1]}${Number(m[2]) + i}`);
  return Array.from({ length: qty }, (_, i) => `${refDes}.${i + 1}`);
}

/** U2 before U10, and parts with a reference before those without. */
function refOrder(a?: string, b?: string): number {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  const [pa, na] = [a.replace(/\d.*$/, ''), Number(a.match(/\d+/)?.[0] ?? 0)];
  const [pb, nb] = [b.replace(/\d.*$/, ''), Number(b.match(/\d+/)?.[0] ?? 0)];
  return pa.localeCompare(pb) || na - nb;
}

/** Every wire between parts, with its values. */
export function connectionsSheet(td: Teardown): Sheet {
  const byId = new Map(td.parts.map((p) => [p.id, p]));
  const who = (id: string) => byId.get(id)?.name ?? id;
  const ref = (id: string) => byId.get(id)?.refDes ?? '';
  return {
    name: 'Connections',
    columns: [
      { head: 'From', width: 30 }, { head: 'From ref', width: 10 }, { head: 'To', width: 30 }, { head: 'To ref', width: 10 },
      { head: 'Kind', width: 12 }, { head: 'Label', width: 28 }, { head: 'Voltage (V)', width: 11, kind: 'v' }, { head: 'Current (A)', width: 11, kind: 'a' },
      { head: 'Power (W)', width: 10, kind: 'w' }, { head: 'Protocol', width: 14 }, { head: 'Wire', width: 22 }, { head: 'Confidence', width: 12 },
    ],
    rows: td.connections.map((c) => [
      who(c.from), ref(c.from), who(c.to), ref(c.to), KIND_LABEL[c.kind], c.label,
      num(c.voltageV, 3), num(c.currentA, 4), num(connPower(c), 3), c.protocol ?? '', c.wire ?? c.medium ?? '', c.confidence,
    ]),
  };
}

/** What the workbook is about. */
export function aboutSheet(td: Teardown): Sheet {
  const pieces = td.parts.reduce((s, p) => s + p.qty, 0);
  const cost = td.parts.reduce((s, p) => s + (p.estCostUsd ?? 0) * p.qty, 0);
  return {
    name: 'About',
    columns: [{ head: 'Item', width: 22 }, { head: 'Value', width: 90, kind: 'long' }],
    rows: [
      ['Product', td.product.name],
      ['Category', td.product.category],
      ['Summary', td.product.summary],
      ['Size (mm)', td.product.dimensionsMm.map((v) => Math.round(v)).join(' × ')],
      ['Part lines', td.parts.length],
      ['Pieces', pieces],
      ['Material cost, one unit (USD)', num(cost, 2)],
      ['Priced lines', `${td.parts.filter((p) => p.estCostUsd != null).length} of ${td.parts.length}`],
      ['Connections', td.connections.length],
      ['Made', `${new Date().toISOString().slice(0, 10)} by Industriverse I to M`],
      ['Note', 'Sizes, part numbers, costs and electrical values are engineering estimates until measured. Confidence: observed, inferred or assumed.'],
    ],
  };
}

export function bomSheets(td: Teardown): Sheet[] {
  const board = boardComponentsSheet(td);
  return [bomSheet(td), componentsSheet(td), ...(board ? [board] : []), connectionsSheet(td), aboutSheet(td)];
}

const cell = (v: Cell): string => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One sheet as CSV text. */
export function sheetCsv(sheet: Sheet): string {
  const lines = [sheet.columns.map((c) => cell(c.head)).join(','), ...sheet.rows.map((r) => r.map(cell).join(','))];
  if (sheet.total) lines.push(sheet.total.map(cell).join(','));
  return lines.join('\n') + '\n';
}

/** The bill of materials: one line per part, what to buy, how many and the cost, with a total. */
export function buildBomCsv(td: Teardown): string {
  return sheetCsv(bomSheet(td));
}

/** The parts on each board with their place on it, for tools that only read CSV. Empty when there is no board. */
export function buildBoardComponentsCsv(td: Teardown): string | null {
  const sheet = boardComponentsSheet(td);
  return sheet ? sheetCsv(sheet) : null;
}

/** Every component's details on their own, for tools that only read CSV. */
export function buildComponentsCsv(td: Teardown): string {
  return sheetCsv(componentsSheet(td));
}

export function download(filename: string, text: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
