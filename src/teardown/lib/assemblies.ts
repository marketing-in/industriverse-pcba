import { CATEGORY_ORDER, type Confidence, type Part, type PartCategory, type Teardown } from './types';

// The product's bill of materials arranged the way the product comes apart: the housing and its fixings, the
// loose modules, then one group per circuit board with the bare board first and its components after it, in
// designator order. Each line of the BOM is one item with the data the Product BOM and Home show (part number,
// alternatives, package or material, pieces, unit and line cost, what it is short of), each group has its
// totals. Then the BOM checks. Pure functions, no React or three.js, so they run in Node tests.

export type AssemblyKind = 'housing' | 'loose' | 'board';

/** What a line is short of, worst first: no part number on an electronic part, no price. */
export type Gap = 'number' | 'price' | null;

export interface BomItem {
  partId: string;
  /** Place in its group, from 1. */
  step: number;
  name: string;
  refDes: string;
  partNumber: string;
  alternatives: string[];
  /** Package for a component, material (and process) for a mechanical part. */
  pkg: string;
  category: PartCategory;
  pieces: number;
  unitUsd: number | null;
  lineUsd: number | null;
  confidence: Confidence;
  gap: Gap;
}

export interface GroupStatus {
  lines: number;
  pieces: number;
  priced: number;
  noNumber: number;
  noPrice: number;
  costUsd: number;
  /** Every line priced and every electronic part numbered. */
  complete: boolean;
}

export interface Assembly {
  id: string;
  kind: AssemblyKind;
  name: string;
  /** The board this group holds (board groups only). */
  boardId?: string;
  items: BomItem[];
  status: GroupStatus;
}

export interface Assemblies {
  groups: Assembly[];
  /** Every item by part id, with its group. */
  at: Map<string, { group: Assembly; item: BomItem }>;
  status: GroupStatus;
}

const ELECTRONIC = new Set<PartCategory>(['ic', 'power', 'passive', 'connector', 'sensor', 'antenna', 'display']);
const HOUSING = new Set<PartCategory>(['enclosure', 'fastener', 'thermal']);

export const piecesOf = (p: Part) => Math.max(1, Math.round(Number(p.qty) || 1));
export const partNumberOf = (p: Part) => (p.candidates ?? []).map((c) => String(c ?? '').trim()).find(Boolean) ?? '';
const priceOf = (p: Part) => (Number.isFinite(p.estCostUsd) && (p.estCostUsd as number) >= 0 ? (p.estCostUsd as number) : null);
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Natural order of designators: R2 before R10. */
export function refCompare(a: string, b: string): number {
  const pa = /^([A-Za-z]*)(\d*)/.exec(a) ?? ['', '', ''], pb = /^([A-Za-z]*)(\d*)/.exec(b) ?? ['', '', ''];
  return pa[1].localeCompare(pb[1]) || (Number(pa[2]) || 0) - (Number(pb[2]) || 0) || a.localeCompare(b);
}

/** A part's gap: an electronic part with no part number first, then any line with no price. */
export function gapOf(p: Part): Gap {
  if (ELECTRONIC.has(p.category) && !partNumberOf(p)) return 'number';
  return priceOf(p) == null ? 'price' : null;
}

/** The board a part is mounted on, following parents up to the first circuit board; null when none. */
export function boardOf(td: Teardown, p: Part): Part | null {
  const by = new Map(td.parts.map((x) => [x.id, x]));
  let cur = p.parentId ? by.get(p.parentId) : undefined;
  for (let guard = 0; cur && guard < 32; guard++) {
    if (cur.category === 'pcb') return cur;
    cur = cur.parentId ? by.get(cur.parentId) : undefined;
  }
  return null;
}

/** Which group a part is in: a circuit board starts its own group, a part on a board is in that board's group,
 *  the housing and its fixings share one, and everything else is a loose module. */
export function assemblyOf(td: Teardown, p: Part): { kind: AssemblyKind; boardId?: string } {
  if (p.category === 'pcb') return { kind: 'board', boardId: p.id };
  const b = boardOf(td, p);
  if (b) return { kind: 'board', boardId: b.id };
  if (HOUSING.has(p.category)) return { kind: 'housing' };
  if (p.category === 'other') {
    const by = new Map(td.parts.map((x) => [x.id, x]));
    const parent = p.parentId ? by.get(p.parentId) : undefined;
    if (!parent || HOUSING.has(parent.category)) return { kind: 'housing' };
  }
  return { kind: 'loose' };
}

function statusOf(items: BomItem[]): GroupStatus {
  let pieces = 0, priced = 0, noNumber = 0, noPrice = 0, cost = 0;
  for (const s of items) {
    pieces += s.pieces;
    if (s.unitUsd != null) { priced++; cost += s.lineUsd ?? 0; } else noPrice++;
    if (s.gap === 'number') noNumber++;
  }
  return { lines: items.length, pieces, priced, noNumber, noPrice, costUsd: r2(cost), complete: noNumber === 0 && noPrice === 0 };
}

/** The BOM in groups, the way the product comes apart. */
export function groupByAssembly(td: Teardown): Assemblies {
  const parts = Array.isArray(td?.parts) ? td.parts : [];
  const order = (p: Part) => { const i = CATEGORY_ORDER.indexOf(p.category); return i < 0 ? CATEGORY_ORDER.length : i; };
  const sortParts = (a: Part, b: Part) => order(a) - order(b) || refCompare(a.refDes ?? '', b.refDes ?? '') || a.name.localeCompare(b.name);

  const housing: Part[] = [], loose: Part[] = [];
  const boardParts = new Map<string, Part[]>();
  const boards = parts.filter((p) => p.category === 'pcb');
  for (const b of boards) boardParts.set(b.id, []);
  for (const p of parts) {
    if (p.category === 'pcb') continue;
    const at = assemblyOf(td, p);
    if (at.kind === 'board' && at.boardId && boardParts.has(at.boardId)) boardParts.get(at.boardId)!.push(p);
    else if (at.kind === 'housing') housing.push(p);
    else loose.push(p);
  }

  const raw: { id: string; kind: AssemblyKind; name: string; boardId?: string; parts: Part[] }[] = [];
  if (housing.length) raw.push({ id: 'housing', kind: 'housing', name: 'Housing and fixings', parts: housing.sort(sortParts) });
  if (loose.length) raw.push({ id: 'loose', kind: 'loose', name: 'Modules and loose parts', parts: loose.sort(sortParts) });
  for (const b of boards) raw.push({ id: `board-${b.id}`, kind: 'board', name: b.name, boardId: b.id, parts: [b, ...boardParts.get(b.id)!.sort(sortParts)] });

  const groups: Assembly[] = [];
  const at = new Map<string, { group: Assembly; item: BomItem }>();
  for (const g of raw) {
    const items = g.parts.map((p, i): BomItem => {
      const unit = priceOf(p), pieces = piecesOf(p), number = partNumberOf(p);
      return {
        partId: p.id, step: i + 1, name: p.name, refDes: p.refDes?.trim() ?? '',
        partNumber: number, alternatives: (p.candidates ?? []).map((c) => String(c ?? '').trim()).filter((c) => c && c !== number),
        pkg: p.package?.trim() || [p.material, p.process].filter(Boolean).join(' · '),
        category: p.category, pieces, unitUsd: unit, lineUsd: unit == null ? null : r2(unit * pieces),
        confidence: p.confidence, gap: gapOf(p),
      };
    });
    const group: Assembly = { id: g.id, kind: g.kind, name: g.name, boardId: g.boardId, items, status: statusOf(items) };
    groups.push(group);
    for (const item of items) at.set(item.partId, { group, item });
  }
  return { groups, at, status: statusOf(groups.flatMap((g) => g.items)) };
}

// ---------------------------------------------------------------------------------------------------------
// BOM checks, the traps an EMS engineer looks for in a verification BoM (the bom-verification skill): quantity
// against the designators written, the same designator on two lines, an electronic part with no part number,
// words where a part number belongs, and lines with no price. Each finding names the part lines it is about.

export interface BomFinding { kind: 'qty' | 'duplicate' | 'number' | 'words' | 'price'; partIds: string[]; text: string }

/** The designators a line names: "R1-R4" or "R1–R4" is four, "C1, C2, C5" three, "U1" one. */
export function designators(refDes: string | undefined): string[] {
  const out: string[] = [];
  for (const raw of String(refDes ?? '').split(/[,;\s]+/)) {
    const t = raw.trim();
    if (!t) continue;
    const m = /^([A-Za-z]+)(\d+)\s*[-–]\s*([A-Za-z]*)(\d+)$/.exec(t);
    if (m && (!m[3] || m[3] === m[1]) && Number(m[4]) >= Number(m[2]) && Number(m[4]) - Number(m[2]) < 500) {
      for (let k = Number(m[2]); k <= Number(m[4]); k++) out.push(m[1].toUpperCase() + k);
    } else out.push(t.toUpperCase());
  }
  return out;
}

/** A part number is a code: letters and digits, usually no spaces. A sentence there is a description. */
export const looksLikeWords = (s: string) => /\s/.test(s.trim()) && !/\d/.test(s) && s.trim().split(/\s+/).length >= 2;

export function bomChecks(td: Teardown): BomFinding[] {
  const parts = Array.isArray(td?.parts) ? td.parts : [];
  const out: BomFinding[] = [];
  const seen = new Map<string, string[]>();
  for (const p of parts) {
    const refs = designators(p.refDes);
    if (refs.length > 1 && refs.length !== piecesOf(p)) out.push({ kind: 'qty', partIds: [p.id], text: `${p.refDes}: quantity ${piecesOf(p)}, but ${refs.length} designators are written.` });
    for (const r of refs) seen.set(r, [...(seen.get(r) ?? []), p.id]);
    const number = partNumberOf(p);
    if (ELECTRONIC.has(p.category) && !number) out.push({ kind: 'number', partIds: [p.id], text: `${p.refDes || p.name}: no part number, so it cannot be bought as it stands.` });
    else if (number && looksLikeWords(number)) out.push({ kind: 'words', partIds: [p.id], text: `${p.refDes || p.name}: "${number}" reads as a description, not a part number.` });
    if (priceOf(p) == null) out.push({ kind: 'price', partIds: [p.id], text: `${p.refDes || p.name}: no price yet.` });
  }
  for (const [ref, ids] of seen) {
    const uniq = [...new Set(ids)];
    if (uniq.length > 1) out.push({ kind: 'duplicate', partIds: uniq, text: `${ref} is written on ${uniq.length} lines.` });
  }
  const rank = { qty: 0, duplicate: 1, number: 2, words: 3, price: 4 } as const;
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]);
}

export const GAP_LABEL: Record<Exclude<Gap, null>, string> = { number: 'No part number', price: 'No price' };
export const ASSEMBLY_KIND_LABEL: Record<AssemblyKind, string> = { housing: 'Housing', loose: 'Modules', board: 'Circuit board' };
