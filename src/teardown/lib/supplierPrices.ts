// Supplier prices for the product's likely parts. The teardown names each electronic part by its likely part
// numbers (candidates); this asks the distributors the site has keys for (DigiKey, Mouser, Nexar, TME, Master
// Electronics, through the site's own /api/compare, keys on the server) for each of them in turn, and keeps the
// best offer for the quantity a build needs, picked the way the BOM tool picks (recommend in src/bom.js: the
// cheapest authorised distributor with enough stock first). Suppliers match part numbers exactly, so a loose
// name ("LPDDR4", "RV11xx family") is skipped or comes back not found: a price is shown only when a supplier
// gave it, with its seller, stock and time.
import { recommend } from '../../bom.js';
import type { BomItem } from './assemblies';

export interface Offer {
  seller?: string; source?: string; mpn?: string; manufacturer?: string; stock?: number | null; priceUsd?: number | null;
  breaksUsd?: { qty: number; price: number }[]; moq?: number | null; mult?: number | null; authorized?: boolean; marketType?: string; url?: string;
}
export interface Lookup { mpn: string; fetchedAt: string; offers: Offer[]; providers: { id: string; name: string; status: string }[] }

export type PriceResult =
  | { status: 'found'; mpn: string; seller: string; unitUsd: number; stock: number | null; short: boolean; reason: string; url: string; fetchedAt: string; tried: string[] }
  | { status: 'none'; tried: string[]; fetchedAt: string }
  | { status: 'skipped' }
  | { status: 'error'; error: string };

// Package and size names are not part numbers.
const PACKAGE = /^(0[1-9]0[1-9]|0[1-9]0[1-9]|0201|0402|0603|0805|1206|1210|1812|2010|2512|SOT-?\d+(-\d+)?|SOD-?\d+|SOIC-?\d*|TSSOP-?\d*|SSOP-?\d*|MSOP-?\d*|QFN-?\d*|DFN-?\d*|LQFP-?\d*|TQFP-?\d*|BGA-?\d*|FBGA-?\d*|DIP-?\d*|TO-?\d+|SMA|SMB|SMC|USB-?C|JST-?\w*)$/i;

/** The exact part numbers worth asking a supplier about, in the teardown's order: codes with letters and
 *  digits, no wildcards ("RV11xx"), no packages ("0603"), no sizes or versions on their own, four at most. */
export function mpnCandidates(item: Pick<BomItem, 'partNumber' | 'alternatives'>): string[] {
  const out: string[] = [];
  for (const raw of [item.partNumber, ...(item.alternatives ?? [])]) {
    for (const piece of String(raw ?? '').split(/\s*(?:\/|,|;|\bor\b)\s*/i)) {
      const words = piece.split(/\s+/);
      for (let k = 0; k < words.length; k++) {
        const w = words[k].replace(/^[("'\[]+|[)"'\].,:]+$/g, '');
        // A code just before "family" or "series" names a family of parts, not one part ("LSM6DS family").
        if (/^(family|families|series|range|types?|class)$/i.test(words[k + 1] ?? '')) continue;
        if (w.length < 4 || w.length > 40) continue;
        if (!/[A-Za-z]/.test(w) || !/\d/.test(w)) continue;
        // Family wildcards: "AP62xx", "BQ2588x", "RTL876x" (a lower-case x after a digit), "*" or "?".
        if (/x{2,}/i.test(w) || /\dx+(?![a-z])/.test(w) || /[*?]/.test(w)) continue;
        if (!/^[A-Za-z0-9][A-Za-z0-9\-._#+/]*$/.test(w)) continue;
        if (PACKAGE.test(w)) continue;
        // Standards and interfaces name a kind of part, not a part: LPDDR4X, DDR4, USB3, PCIe4, Wi-Fi6, BT5.
        if (/^((LP)?DDR\d+X?|E?MMC\d*|USB\d+(\.\d+)?|PCIE?\d*|WIFI\d+E?|BT\d+(\.\d+)?|BLE\d*|I2C|I2S|LTE\d*|5G|4K|8K)$/i.test(w)) continue;
        if (/^\d+(\.\d+)?(V|A|W|MHZ|GHZ|KHZ|MAH|MM|GB|MB|KB|UF|NF|PF|K|M|R|OHM|IN)$/i.test(w)) continue;
        if (!out.some((x) => x.toUpperCase() === w.toUpperCase())) out.push(w);
      }
    }
  }
  return out.slice(0, 4);
}

/** The offer to buy `need` units from, the BOM tool's way; null when no supplier priced it. */
export function bestOffer(lookup: Lookup, need: number): { offer: Offer; unitUsd: number; short: boolean; reason: string } | null {
  const r = recommend(lookup.offers ?? [], Math.max(1, need)) as { offer: Offer; unit: number; short: boolean; reason: string } | null;
  return r ? { offer: r.offer, unitUsd: r.unit, short: r.short, reason: r.reason } : null;
}

/** One line's result from the lookups made for its candidates, in order: the first part number a supplier priced. */
export function resultFor(item: Pick<BomItem, 'partNumber' | 'alternatives' | 'pieces'>, lookups: Map<string, Lookup>, units: number): PriceResult {
  const tried = mpnCandidates(item);
  if (!tried.length) return { status: 'skipped' };
  const need = Math.max(1, item.pieces) * Math.max(1, Math.round(units) || 1);
  let latest = '';
  for (const mpn of tried) {
    const l = lookups.get(mpn.toUpperCase());
    if (!l) continue;
    latest = l.fetchedAt > latest ? l.fetchedAt : latest;
    const b = bestOffer(l, need);
    if (b) return { status: 'found', mpn, seller: b.offer.seller || b.offer.source || 'Supplier', unitUsd: b.unitUsd, stock: Number.isFinite(b.offer.stock as number) ? (b.offer.stock as number) : null, short: b.short, reason: b.reason, url: b.offer.url || '', fetchedAt: l.fetchedAt, tried };
  }
  return { status: 'none', tried, fetchedAt: latest };
}

/** Totals for one unit of the product over the lines a supplier priced, beside the teardown's estimate for the same lines. */
export function supplierTotals(items: Pick<BomItem, 'partId' | 'pieces' | 'lineUsd'>[], results: Map<string, PriceResult>) {
  let priced = 0, looked = 0, supplierUsd = 0, estimateUsd = 0, short = 0;
  const sellers = new Set<string>();
  for (const i of items) {
    const r = results.get(i.partId);
    if (!r || r.status === 'skipped') continue;
    looked++;
    if (r.status !== 'found') continue;
    priced++;
    supplierUsd += r.unitUsd * Math.max(1, i.pieces);
    estimateUsd += i.lineUsd ?? 0;
    if (r.short) short++;
    sellers.add(r.seller);
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { looked, priced, short, supplierUsd: r2(supplierUsd), estimateUsd: r2(estimateUsd), sellers: [...sellers].sort() };
}

/** Keep what an offer needs for pricing at any quantity; drop the rest before it is stored in the browser. */
export const trimOffer = (o: Offer): Offer => ({ seller: o.seller, source: o.source, mpn: o.mpn, manufacturer: o.manufacturer, stock: o.stock ?? null, priceUsd: o.priceUsd ?? null, breaksUsd: (o.breaksUsd ?? []).slice(0, 12), moq: o.moq ?? null, mult: o.mult ?? null, authorized: o.authorized, marketType: o.marketType, url: o.url });
