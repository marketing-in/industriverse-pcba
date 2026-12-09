import { instances } from './geometry';
import type { Part, Teardown } from './types';

// What a product can physically do, worked out from its parts, so the simulator
// can offer the matching function: drive it, spin it, look through its camera.

const WHEEL = /wheel|tyre|tire|tread|crawler track/i;
const NOT_WHEEL = /caster|castor|ball|encoder|hub cap|mount|bracket|axle/i;
const MOTOR = /motor|servo|actuator|gearbox/i;
const SPINNER = /\b(fan|propeller|impeller|rotor|blade|turntable|platter|drum)\b/i;
const CAMERA = /camera|image sensor|cmos sensor|ccd|\bov\d{4}|imx\d{3}|webcam|lens module/i;

export interface Wheel { part: Part; axis: 0 | 1 | 2; radius: number; /** -1 for the left side, 1 for the right, 0 on the centre line. */ side: number }

export interface Abilities {
  drive: {
    wheels: Wheel[];
    /** Distance between the left and right wheels, mm. */
    track: number;
    radius: number;
    /** Which horizontal axis is forward: 0 for X, 1 for Y. */
    forward: 0 | 1;
    /** Height of the floor under the wheels, in product coordinates. */
    floorZ: number;
  } | null;
  spinners: { part: Part; axis: 0 | 1 | 2 }[];
  cameras: Part[];
  /** A touchscreen the product is used through (a phone, tablet, watch, handheld): the simulator gives it a working screen. */
  screen: ScreenAbility | null;
}

export interface ScreenAbility {
  part: Part;
  kind: 'phone' | 'tablet' | 'watch' | 'handheld';
  /** The glass as it is looked at, mm. */
  width: number;
  height: number;
  /** Corner radius of the glass, mm. */
  radius: number;
  /** A pill-shaped cut-out near the top (front camera and sensors), in mm from the centre of the glass; null when there is none. */
  island: { width: number; height: number; x: number; up: number } | null;
  /** The LED the torch switches, when the product has one. */
  torch: Part | null;
}

const SCREEN_DEVICE = /phone|tablet|smart ?watch|wearable|handheld|touch ?screen|e-?reader|\bpda\b|\bpad\b|media player|game console/i;

function screenOf(td: Teardown): ScreenAbility | null {
  const dims = [...td.product.dimensionsMm].sort((a, b) => b - a);
  const face = dims[0] * dims[1];
  const best = td.parts
    .filter((p) => p.category === 'display' && !/flex|cable|connector|driver|backlight|tape|adhesive/i.test(p.name))
    .map((p) => { const s = [...p.size].sort((a, b) => b - a); return { p, area: s[0] * s[1] }; })
    .sort((a, b) => b.area - a.area)[0];
  if (!best || face <= 0 || best.area / face < 0.5) return null;
  const p = best.p;
  const text = `${td.product.name} ${td.product.category} ${td.product.summary}`;
  if (!SCREEN_DEVICE.test(text) && !/touch/i.test(`${p.name} ${p.function}`)) return null;
  // Seen from the front: the thin side points at the viewer; Z is up when the glass stands, else the long side is up.
  const thin = p.size.indexOf(Math.min(...p.size));
  const [a, b] = ([0, 1, 2] as const).filter((i) => i !== thin);
  const [wi, hi] = b === 2 || p.size[b] >= p.size[a] ? [a, b] : [b, a];
  const width = p.size[wi], height = p.size[hi];
  const long = Math.max(width, height);
  const kind = /watch|wearable/i.test(text) || long < 60 ? 'watch' : /tablet|\bpad\b|e-?reader/i.test(text) || long > 200 ? 'tablet' : /phone/i.test(text) ? 'phone' : 'handheld';
  const glass = p.shapes?.find((s) => s.shape === 'box' && (s.round ?? 0) > 0 && s.size[wi] > width * 0.9);
  const radius = Math.min(p.round ?? glass?.round ?? Math.min(width, height) * 0.06, Math.min(width, height) / 2);
  const pill = p.shapes?.find((s) => s.shape === 'box' && (s.round ?? 0) > 0 && s.size[wi] < width * 0.5 && s.size[hi] < height * 0.12 && s.offset[hi] > height * 0.25);
  const island = pill ? { width: pill.size[wi], height: pill.size[hi], x: pill.offset[wi], up: pill.offset[hi] } : null;
  const torch = td.parts.find((x) => /\b(flash|torch|flashlight)\b/i.test(x.name) && !/flex|cable|nand|storage|memory/i.test(x.name)) ?? null;
  return { part: p, kind, width, height, radius, island, torch };
}

/** What the device's own assistant and its About screen know about it: one line per significant part, from the teardown. */
export function deviceFacts(td: Teardown): string[] {
  const keep = new Set(['display', 'ic', 'power', 'battery', 'sensor', 'electromech', 'antenna', 'connector']);
  const out = [
    `Product: ${td.product.name}, ${td.product.category}. Size ${td.product.dimensionsMm.join(' x ')} mm.`,
    td.product.powerInput ? `Power: ${td.product.powerInput}.` : '',
  ].filter(Boolean);
  const parts = td.parts
    .filter((p) => keep.has(p.category) && !/flex|cable|opening|connector(s)? \(|passive|decoupling|pad\b/i.test(p.name))
    .sort((a, b) => (b.estCostUsd ?? 0) * b.qty - (a.estCostUsd ?? 0) * a.qty)
    .slice(0, 34);
  for (const p of parts) {
    const number = (p.candidates ?? []).find(Boolean);
    out.push(`${p.name}${number ? ` [likely part: ${number}]` : ''}: ${p.function || 'no description'} (${p.confidence})`);
  }
  return out;
}

/** The axis a round part turns about. */
function turnAxis(p: Part): 0 | 1 | 2 {
  const cyl = p.shapes?.find((s) => s.shape === 'cylinder');
  const named = cyl?.axis ?? (p.shape === 'cylinder' ? p.axis ?? 'z' : undefined);
  if (named) return (['x', 'y', 'z'] as const).indexOf(named) as 0 | 1 | 2;
  // A disc is thinnest along its axle.
  return p.size.indexOf(Math.min(...p.size)) as 0 | 1 | 2;
}

export function abilities(td: Teardown): Abilities {
  const wheelParts = td.parts.filter((p) => WHEEL.test(p.name) && !NOT_WHEEL.test(p.name));
  let drive: Abilities['drive'] = null;
  const hasMotor = td.parts.some((p) => MOTOR.test(p.name));
  const wheelCount = wheelParts.reduce((n, p) => n + instances(p).length, 0);
  if (wheelCount >= 2 && hasMotor) {
    // Wheels turn about a horizontal axle. Forward is the other horizontal direction.
    const axes = wheelParts.map(turnAxis).filter((a) => a !== 2);
    const axle = (axes.length ? axes.sort((a, b) => axes.filter((v) => v === a).length - axes.filter((v) => v === b).length).pop()! : 0) as 0 | 1;
    const centres = wheelParts.flatMap((p) => instances(p).map((c) => c[axle]));
    const mid = (Math.min(...centres) + Math.max(...centres)) / 2;
    const track = Math.max(20, Math.max(...centres) - Math.min(...centres));
    const wheels: Wheel[] = wheelParts.map((p) => {
      const others = ([0, 1, 2] as const).filter((i) => i !== axle);
      const radius = Math.max(p.size[others[0]], p.size[others[1]]) / 2;
      const off = p.position[axle] - mid;
      return { part: p, axis: axle, radius, side: Math.abs(off) < track * 0.1 ? 0 : Math.sign(off) };
    });
    const radius = Math.max(4, ...wheels.map((w) => w.radius));
    const floorZ = Math.min(...wheelParts.map((p) => p.position[2] - Math.max(p.size[2], radius * 2) / 2));
    drive = { wheels, track, radius, forward: axle === 0 ? 1 : 0, floorZ };
  }
  const spinners = td.parts
    .filter((p) => SPINNER.test(p.name) && !WHEEL.test(p.name) && !/guard|grille|shroud|housing|frame|connector|header/i.test(p.name))
    .map((part) => ({ part, axis: turnAxis(part) }));
  const cameras = td.parts.filter((p) => CAMERA.test(`${p.name} ${p.package ?? ''}`) && !/connector|cable|flex|bracket|holder|cover/i.test(p.name));
  return { drive, spinners, cameras, screen: screenOf(td) };
}

/** Where the product is and how its turning parts stand. Written every frame by the simulator, read by the 3D view. */
export interface Motion {
  x: number;
  y: number;
  /** Radians, anticlockwise seen from above. */
  heading: number;
  /** Turn angle of each spinning part, by part id. */
  spin: Record<string, { axis: 0 | 1 | 2; angle: number }>;
  floorZ: number;
}

export const rest = (floorZ = 0): Motion => ({ x: 0, y: 0, heading: 0, spin: {}, floorZ });
