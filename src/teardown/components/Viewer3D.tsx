import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
// Board studio's own board builder and KiCad reader (src/Board.jsx, src/blueprint.js): the product's circuit
// boards are drawn exactly as Board studio draws them.
import { buildBoard } from '../../Board.jsx';
import { parseBlueprint } from '../../blueprint.js';
import { boardFiles, withLooks } from '../lib/handoff';
// How surfaces take the light: the same rules as Board studio's component bodies.
import { applyFinish, finishOf, surfaceOf } from '../../partSurface.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import type { Motion } from '../lib/abilities';
import { boards, type BoardModel } from '../lib/board';
import { routeBoard } from '../lib/route';

import { add, instances, partPrims, scale, sceneRadius } from '../lib/geometry';
import { connPower, connValues } from '../lib/power';
import type { Connection, ConnectionKind, Finish, Part, Teardown, Vec3 } from '../lib/types';
import { CATEGORY_LABEL } from '../lib/types';
import { useLabMoney } from './bits';

export const KIND_COLOR: Record<ConnectionKind, string> = {
  power: '#c4421c',
  ground: '#8b929b',
  signal: '#2a5fb0',
  rf: '#12827a',
  mechanical: '#8f8a7f',
};

// The selected part: the Teardown line's violet, light enough to read on the site's stage in both themes.
const SELECT_COLOR = 0x8f6cf0;
const EDGE_COLOR = 0x1d2126;

/** The layers of a board that can be shown, hidden and spread apart in the 3D view. */
export type LayerKey = 'topParts' | 'topSilk' | 'topMask' | 'topCopper' | 'core' | 'bottomCopper' | 'bottomMask' | 'bottomSilk' | 'bottomParts';
export const LAYERS: { key: LayerKey; label: string }[] = [
  { key: 'topParts', label: 'Top parts' }, { key: 'topSilk', label: 'Top silkscreen' }, { key: 'topMask', label: 'Top solder mask' },
  { key: 'topCopper', label: 'Top copper' }, { key: 'core', label: 'Core (FR-4)' }, { key: 'bottomCopper', label: 'Bottom copper' },
  { key: 'bottomMask', label: 'Bottom solder mask' }, { key: 'bottomSilk', label: 'Bottom silkscreen' }, { key: 'bottomParts', label: 'Bottom parts' },
];
export interface LayerView { show: Record<LayerKey, boolean>; /** 0: assembled, 1: the layers pulled fully apart. */ spread: number }
const FR4 = '#b9a46e';

/** Gap between neighbouring layers when they are fully spread, in mm. */
export const layerGap = (b: { width: number; height: number }) => Math.max(3, Math.max(b.width, b.height) * 0.06);

/**
 * The printed face of one side of a board, as separate layers stacked just above the core:
 * copper (traces, pads, vias, plated holes), solder mask (with openings at the pads) and
 * silkscreen (part outlines and reference designators). Each is its own mesh, tagged with its
 * layer, so the 3D view can hide it or lift it away from the board.
 */
export function boardFace(b: BoardModel, side: 'top' | 'bottom'): THREE.Group | null {
  const pxPerMm = Math.max(6, Math.min(24, 2048 / Math.max(b.width, b.height)));
  const make = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(b.width * pxPerMm);
    canvas.height = Math.round(b.height * pxPerMm);
    return { canvas, g: canvas.getContext('2d') };
  };
  const copper = make();
  const mask = make();
  const silk = make();
  if (!copper.g || !mask.g || !silk.g) return null;
  const X = (x: number) => x * pxPerMm;
  const Y = (y: number) => (b.height - y) * pxPerMm;
  const dot = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => { g.beginPath(); g.arc(X(x), Y(y), r * pxPerMm, 0, Math.PI * 2); g.fill(); };
  const shown = b.footprints.filter((f) => f.side === side);
  const routing = routeBoard(b);
  const traces = routing.traces.filter((t) => t.layer === side);
  const stroke = (g: CanvasRenderingContext2D) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const t of traces) {
      g.lineWidth = Math.max(1.5, t.width * pxPerMm);
      g.beginPath();
      t.points.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      g.stroke();
    }
  };

  // Copper: traces, then the pads and plated holes in their surface finish.
  {
    const g = copper.g;
    g.strokeStyle = '#c47b3c';
    stroke(g);
    g.fillStyle = '#cfd2d6';
    for (const v of routing.vias) dot(g, v.x, v.y, v.pad / 2);
    for (const f of shown) for (const p of f.pads) g.fillRect(X(f.x + p.x - p.w / 2), Y(f.y + p.y + p.h / 2), p.w * pxPerMm, p.h * pxPerMm);
    g.fillStyle = '#d8b25a';
    for (const h of b.holes) dot(g, h.x, h.y, (h.d + 1.6) / 2);
    g.fillStyle = '#14171a';
    for (const v of routing.vias) dot(g, v.x, v.y, v.drill / 2);
    for (const h of b.holes) dot(g, h.x, h.y, h.d / 2);
  }

  // Solder mask: coloured lacquer over everything but the pads; traces show through as a lighter shade.
  {
    const g = mask.g;
    const tint = new THREE.Color(b.part.color);
    g.fillStyle = `#${tint.clone().multiplyScalar(0.72).getHexString()}`;
    g.fillRect(0, 0, mask.canvas.width, mask.canvas.height);
    g.strokeStyle = `#${tint.clone().multiplyScalar(0.86).getHexString()}`;
    g.lineWidth = pxPerMm * 0.12;
    for (let i = -mask.canvas.height; i < mask.canvas.width; i += pxPerMm * 1.6) { g.beginPath(); g.moveTo(i, mask.canvas.height); g.lineTo(i + mask.canvas.height, 0); g.stroke(); }
    g.strokeStyle = `#${tint.clone().multiplyScalar(1.28).getHexString()}`;
    stroke(g);
    g.globalCompositeOperation = 'destination-out';
    const open = 0.05;
    for (const f of shown) for (const p of f.pads) g.fillRect(X(f.x + p.x - p.w / 2 - open), Y(f.y + p.y + p.h / 2 + open), (p.w + open * 2) * pxPerMm, (p.h + open * 2) * pxPerMm);
    for (const v of routing.vias) dot(g, v.x, v.y, v.drill / 2);
    for (const h of b.holes) dot(g, h.x, h.y, (h.d + 1.6) / 2);
    g.globalCompositeOperation = 'source-over';
  }

  // Silkscreen: outlines and references in white ink.
  {
    const g = silk.g;
    g.strokeStyle = '#f2f1ec';
    g.fillStyle = '#f2f1ec';
    g.lineWidth = Math.max(1, pxPerMm * 0.12);
    g.textBaseline = 'bottom';
    for (const f of shown) {
      const grow = 0.35;
      if (f.round) { g.beginPath(); g.arc(X(f.x), Y(f.y), (f.w / 2 + grow) * pxPerMm, 0, Math.PI * 2); g.stroke(); }
      else g.strokeRect(X(f.x - f.w / 2 - grow), Y(f.y + f.h / 2 + grow), (f.w + grow * 2) * pxPerMm, (f.h + grow * 2) * pxPerMm);
      const size = Math.max(0.9, Math.min(1.6, Math.min(f.w, f.h) * 0.45)) * pxPerMm;
      g.font = `600 ${size}px "Geist Mono", ui-monospace, monospace`;
      const label = f.ref.replace(/\s+/g, '');
      const tw = g.measureText(label).width;
      const lx = Math.max(2, Math.min(silk.canvas.width - tw - 2, X(f.x - f.w / 2 - grow)));
      const above = Y(f.y + f.h / 2 + grow) - pxPerMm * 0.15;
      g.fillText(label, lx, above > size ? above : Y(f.y - f.h / 2 - grow) + size + pxPerMm * 0.15);
    }
  }

  // Quads just above the board face, in the board's own axes, one per layer.
  const { n, u, v, sv, sn } = b.axes;
  const sign = side === 'top' ? sn : -sn;
  const quadGeo = (lift: number) => {
    const corner = (cu: number, cv: number) => { const p = [0, 0, 0]; p[u] = cu * b.width / 2; p[v] = sv * cv * b.height / 2; p[n] = sign * (b.thickness / 2 + lift); return p; };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)].flat(), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    return geo;
  };
  const group = new THREE.Group();
  const layer = (name: 'core' | 'copper' | 'mask' | 'silk', canvas: HTMLCanvasElement | null, step: number) => {
    const map = canvas ? new THREE.CanvasTexture(canvas) : null;
    if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; }
    const mat = new THREE.MeshPhysicalMaterial({
      ...(map ? { map } : { color: FR4 }),
      transparent: Boolean(map), depthWrite: !map, roughness: name === 'copper' ? 0.4 : 0.72, metalness: name === 'copper' ? 0.35 : 0,
      clearcoat: name === 'mask' ? 0.2 : 0.06, clearcoatRoughness: 0.5, envMapIntensity: 0.5, side: THREE.DoubleSide,
      // Drawn in front of the layer below it, whatever the zoom.
      polygonOffset: true, polygonOffsetFactor: -2 - step * 2, polygonOffsetUnits: -2 - step * 2,
    });
    const mesh = new THREE.Mesh(quadGeo(0.02 + step * 0.015), mat);
    mesh.renderOrder = step + 1;
    mesh.receiveShadow = true;
    const key = name === 'core' ? 'core' : `${side}${name === 'copper' ? 'Copper' : name === 'mask' ? 'Mask' : 'Silk'}` as LayerKey;
    mesh.userData.layer = key;
    mesh.userData.step = step;
    mesh.userData.normal = n;
    mesh.userData.sign = sign;
    group.add(mesh);
  };
  layer('core', null, 0);
  layer('copper', copper.canvas, 1);
  layer('mask', mask.canvas, 2);
  layer('silk', silk.canvas, 3);
  return group;
}

interface Props {
  td: Teardown;
  explode: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  kinds: Record<ConnectionKind, boolean>;
  showValues: boolean;
  xray: boolean;
  resetSignal: number;
  /** Slowly turn the model until the user takes over. Off for reduced motion. */
  autoRotate?: boolean;
  /** Simulator: parts that are running, and connections carrying something. */
  activeIds?: Set<string>;
  liveWires?: Set<string> | null;
  /** Called with the part and which copy of it was clicked. */
  onPick?: (id: string, index: number) => void;
  /** Keep the camera where it is when the teardown is edited. */
  keepView?: boolean;
  /** Simulator: a live screen drawn on the product itself. The glass of this part (its outward face, `width` by
   *  `height` mm) carries a DOM element that follows the model as it turns; `onScreenMount` hands that element
   *  over so the caller can render the working screen into it (and null when it goes away). */
  screenFace?: { partId: string; width: number; height: number };
  onScreenMount?: (el: HTMLElement | null) => void;
  /** Simulator: where the product has driven to and how its wheels and fans stand. Read every frame. */
  motion?: { current: Motion };
  /** Live build: one cursor per agent, moving over the place it is working on. */
  cursors?: AgentCursor[];
  /** Design editor: the selected part can be dragged. Called once on release, in millimetres. */
  onMovePart?: (id: string, delta: Vec3) => void;
  /** Board view: which board layers show and how far apart they are pulled. */
  layers?: LayerView;
  /** Draw the connections as 3D wires with flowing dots and value labels. Off by default. */
  wires?: boolean;
  /** Draw each circuit board, with its components, the way Board studio draws it. */
  studioBoards?: boolean;
  /** Model view: parts left out of the view (an assembly switched off in the layer panel). */
  hiddenIds?: Set<string>;
  /** Model view: a label beside each group of parts once the product is pulled apart, as Board studio names each
   *  layer of a board. */
  labels?: { key: string; text: string; ids: string[] }[];
  /** Model view: the camera buttons and zoom of Board studio's tool column, driven from outside. */
  controlRef?: { current: ViewerControls | null };
  /** Model view: the part under the cursor (null when none), for Board studio's "Identify a component". */
  onHover?: (id: string | null) => void;
  /** Model view: the caller draws the camera buttons, so the 3D / Top / Front / Side box is left out. */
  hideViewcube?: boolean;
}

/** What the Model view's tools do to the camera. */
export interface ViewerControls {
  look: (dir: [number, number, number]) => void;
  /** Move the camera towards (k < 1) or away from (k > 1) what it looks at. */
  zoom: (k: number) => void;
}

export interface AgentCursor {
  id: string;
  name: string;
  color: string;
  /** work: busy inside its box. wait: parked beside it. roam: hopping between the stops. done: leaving. */
  mode: 'work' | 'wait' | 'roam' | 'done';
  /** Centre and size of the box it works in, in product coordinates. */
  center: Vec3;
  size: Vec3;
  stops?: Vec3[];
}

/** Part ids already drawn for a product, so only new arrivals pop in. */
const drawn = new Map<string, Set<string>>();

interface PartObj {
  part: Part;
  groups: THREE.Group[];
  material: THREE.MeshPhysicalMaterial;
  /** Extra materials for solids with their own colour. They follow the main one. */
  tints: THREE.MeshPhysicalMaterial[];
  edges: THREE.LineBasicMaterial;
  /** On a Board studio board: the materials of Board studio's body for this part, lit with it. */
  studio?: THREE.MeshStandardMaterial[];
}

interface WireObj {
  conn: Connection;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  dots: THREE.Mesh[];
  curve: THREE.QuadraticBezierCurve3;
  radius: number;
  speed: number;
  label: HTMLDivElement | null;
  bend: number;
}

interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  root: THREE.Group;
  parts: Map<string, PartObj>;
  wires: WireObj[];
  /** Board studio's boards stand in for the Lab's own boards (the Lab's layer view does not apply). */
  studio: boolean;
  userMoved: boolean;
  partLabel: HTMLDivElement;
  hoverLabel: HTMLDivElement;
  // Live view settings, read by the render loop.
  explode: number;
  selectedId: string | null;
  kinds: Record<ConnectionKind, boolean>;
  showValues: boolean;
  active: Set<string>;
  live: Set<string> | null;
  cursors: AgentCursor[];
  fit: () => void;
  look: (dir: [number, number, number]) => void;
  layout: () => void;
  restyle: () => void;
}

/** A rounded rectangle outline, centred. */
function roundRect(w: number, h: number, r: number): THREE.Shape {
  const rr = Math.max(0.01, Math.min(r, w / 2 - 0.005, h / 2 - 0.005));
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + rr, -h / 2);
  s.lineTo(w / 2 - rr, -h / 2);
  s.absarc(w / 2 - rr, -h / 2 + rr, rr, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, h / 2 - rr);
  s.absarc(w / 2 - rr, h / 2 - rr, rr, 0, Math.PI / 2, false);
  s.lineTo(-w / 2 + rr, h / 2);
  s.absarc(-w / 2 + rr, h / 2 - rr, rr, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -h / 2 + rr);
  s.absarc(-w / 2 + rr, -h / 2 + rr, rr, Math.PI, Math.PI * 1.5, false);
  return s;
}
/** Turn a solid extruded along +z so that its extrusion runs along the given axis. */
function alongAxis(g: THREE.BufferGeometry, thin: number): THREE.BufferGeometry {
  if (thin === 1) g.rotateX(-Math.PI / 2);
  else if (thin === 0) g.rotateY(Math.PI / 2);
  return g;
}
/** The two in-plane sizes of a plate whose thin side is `thin`, as the extrusion sees them. */
const plateSides = (size: Vec3, thin: number): [number, number] => (thin === 2 ? [size[0], size[1]] : thin === 1 ? [size[0], size[2]] : [size[2], size[1]]);

/** A plate with rounded corners (a phone body, a battery, a camera plateau, a pill), its edges eased. */
function roundedPlate(size: Vec3, r: number, thinAxis?: number): THREE.BufferGeometry {
  const thin = thinAxis ?? size.indexOf(Math.min(...size));
  const [w, h] = plateSides(size, thin), t = size[thin];
  const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01);
  const bevel = Math.max(0, Math.min(0.4, t * 0.24, rr * 0.5));
  const depth = Math.max(0.01, t - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(roundRect(w - 2 * bevel, h - 2 * bevel, rr - bevel), { depth, bevelEnabled: bevel > 0.02, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 12 });
  g.translate(0, 0, -depth / 2);
  return alongAxis(g, thin);
}

/** A housing tub with rounded corners: a rounded floor and a rounded wall ring, open on one side. */
function roundedTub(part: Part): THREE.BufferGeometry[] {
  const open = part.open ?? '+z';
  const ai = AXES.indexOf(open[1] as 'x' | 'y' | 'z');
  const sign = open[0] === '+' ? 1 : -1;
  const [w, h] = plateSides(part.size, ai), deep = part.size[ai];
  const wall = Math.max(0.4, Math.min(part.wall ?? 2, Math.min(w, h) / 3, deep * 0.8));
  const r = Math.min(part.round ?? 0, w / 2 - 0.01, h / 2 - 0.01);
  const shift = (g: THREE.BufferGeometry, d: number) => { const v: Vec3 = [0, 0, 0]; v[ai] = d; return g.translate(v[0], v[1], v[2]); };
  const floorSize: Vec3 = [...part.size];
  floorSize[ai] = wall;
  const floor = shift(roundedPlate(floorSize, r, ai), -sign * (deep / 2 - wall / 2));
  const ringShape = roundRect(w, h, r);
  ringShape.holes.push(roundRect(w - 2 * wall, h - 2 * wall, Math.max(0.05, r - wall)));
  const len = Math.max(0.01, deep - wall);
  const ring = new THREE.ExtrudeGeometry(ringShape, { depth: len, bevelEnabled: false, curveSegments: 12 });
  ring.translate(0, 0, -len / 2);
  return [floor, shift(alongAxis(ring, ai), (sign * wall) / 2)];
}

/** A flex cable: a thin flat ribbon swept through the points, bending smoothly as a real flex does. */
function ribbon(flex: NonNullable<Part['flex']>): THREE.BufferGeometry {
  const pts = flex.points.map((q) => new THREE.Vector3(q[0], q[1], q[2]));
  const width = Math.max(0.2, flex.width), thick = Math.max(0.08, flex.thickness ?? 0.15);
  // The ribbon lies flat facing one axis: the given one, else the axis the path moves along least. Its width
  // runs across the path in that plane, so it turns corners flat and steps up or down like a real flex.
  let fi = flex.faceAxis ? AXES.indexOf(flex.faceAxis) : -1;
  if (fi < 0) {
    const ext = [0, 1, 2].map((i) => Math.max(...pts.map((q) => q.getComponent(i))) - Math.min(...pts.map((q) => q.getComponent(i))));
    fi = [1, 0, 2].reduce((best, i) => (ext[i] < ext[best] - 1e-6 ? i : best), 1);
  }
  const face = new THREE.Vector3(fi === 0 ? 1 : 0, fi === 1 ? 1 : 0, fi === 2 ? 1 : 0);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.18);
  const n = Math.max(2, (pts.length - 1) * 10);
  const pos: number[] = [];
  let lastW = new THREE.Vector3(fi === 0 ? 0 : 1, 0, fi === 0 ? 1 : 0);
  const ring = (t: number) => {
    const c = curve.getPoint(t), T = curve.getTangent(t);
    const W = new THREE.Vector3().crossVectors(face, T);
    if (W.lengthSq() < 1e-4) W.copy(lastW); else { W.normalize(); if (W.dot(lastW) < 0) W.negate(); lastW = W.clone(); }
    const N = new THREE.Vector3().crossVectors(T, W).normalize();
    const a = W.clone().multiplyScalar(width / 2), b = N.multiplyScalar(thick / 2);
    return [c.clone().add(a).add(b), c.clone().sub(a).add(b), c.clone().sub(a).sub(b), c.clone().add(a).sub(b)];
  };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z); };
  let prev = ring(0);
  quad(prev[3], prev[2], prev[1], prev[0]);
  for (let i = 1; i <= n; i++) {
    const cur = ring(i / n);
    for (let k = 0; k < 4; k++) quad(prev[k], cur[k], cur[(k + 1) % 4], prev[(k + 1) % 4]);
    prev = cur;
  }
  quad(prev[0], prev[1], prev[2], prev[3]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function primGeometry(part: Part): THREE.BufferGeometry[] {
  if (part.flex && part.flex.points.length >= 2) {
    const g = ribbon(part.flex);
    g.userData.finish = part.finish ?? 'flex';
    g.userData.doubleSide = true;
    return [g];
  }
  const hr = housingRound(part);
  if (part.shape === 'shell' && hr > 0.2 && !(part.shapes && part.shapes.length >= 2)) return roundedTub({ ...part, round: hr });
  return partPrims(part).map((prim) => {
    const tint = prim.color;
    let g: THREE.BufferGeometry;
    const plain = !(part.shapes && part.shapes.length >= 2);
    const pr = prim.kind === 'box' ? ((prim.round ?? 0) > 0.2 ? (prim.round as number) : plain && part.shape === 'box' ? hr : 0) : 0;
    if (prim.kind === 'box' && pr > 0.2) {
      g = roundedPlate(prim.size, pr);
    } else if (prim.kind === 'box') {
      // Real parts have eased edges. A small radius is enough to catch the light.
      const r = Math.min(0.9, Math.min(...prim.size) * 0.16);
      g = r > 0.04 && part.category !== 'pcb'
        ? new RoundedBoxGeometry(prim.size[0], prim.size[1], prim.size[2], 2, r)
        : new THREE.BoxGeometry(prim.size[0], prim.size[1], prim.size[2]);
    } else {
      g = new THREE.CylinderGeometry(prim.radius, prim.radius, prim.length, 48);
      if (prim.axis === 'x') g.rotateZ(-Math.PI / 2);
      if (prim.axis === 'z') g.rotateX(Math.PI / 2);
    }
    g.translate(prim.center[0], prim.center[1], prim.center[2]);
    g.userData.tint = tint;
    g.userData.finish = prim.finish;
    return g;
  });
}

/** The corner radius to draw for a housing part the data left square: real mouldings and covers have eased corners. */
function housingRound(part: Part): number {
  if (part.category !== 'enclosure' || (part.round ?? 0) > 0) return part.round ?? 0;
  const thin = part.shape === 'shell' ? AXES.indexOf((part.open ?? '+z')[1] as 'x' | 'y' | 'z') : part.size.indexOf(Math.min(...part.size));
  const [w, h] = plateSides(part.size, thin);
  const small = Math.min(w, h);
  return small >= 12 ? Math.max(1.2, Math.min(5, small * 0.07)) : 0;
}

const AXES = ['x', 'y', 'z'] as const;

function boxAt(size: Vec3, center: Vec3): THREE.BufferGeometry {
  return new THREE.BoxGeometry(size[0], size[1], size[2]).translate(center[0], center[1], center[2]);
}

function cylAt(radius: number, length: number, axis: 0 | 1 | 2, center: Vec3): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radius, radius, length, 32);
  if (axis === 0) g.rotateZ(-Math.PI / 2);
  if (axis === 2) g.rotateX(Math.PI / 2);
  return g.translate(center[0], center[1], center[2]);
}

/** Small features that make a part read as what it is: leads, end caps, screw heads, cones. */
function detail(part: Part, parent: Part | undefined): { metal: THREE.BufferGeometry[]; dark: THREE.BufferGeometry[]; light: THREE.BufferGeometry[] } {
  const metal: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const light: THREE.BufferGeometry[] = [];
  const v3 = (pairs: [number, number][]): Vec3 => { const o: Vec3 = [0, 0, 0]; pairs.forEach(([i, x]) => { o[i] = x; }); return o; };

  if (part.shape === 'box' && parent?.category === 'pcb') {
    const n = parent.size.indexOf(Math.min(...parent.size)) as 0 | 1 | 2;
    const [a, b] = ([0, 1, 2] as const).filter((i) => i !== n);
    const [u, v] = part.size[a] >= part.size[b] ? [a, b] : [b, a];
    const down = part.position[n] >= parent.position[n] ? -1 : 1;
    const [L, W, H] = [part.size[u], part.size[v], part.size[n]];
    if ((part.category === 'ic' || part.category === 'power' || part.category === 'sensor') && L >= 2.5) {
      const count = Math.max(2, Math.min(16, Math.floor(L / 1.27)));
      const pitch = (L * 0.86) / count;
      const lh = Math.min(0.35, H * 0.3);
      for (let i = 0; i < count; i++) {
        for (const side of [-1, 1]) {
          metal.push(boxAt(
            v3([[u, pitch * 0.5], [v, 0.6], [n, lh]]),
            v3([[u, -((count - 1) * pitch) / 2 + i * pitch], [v, side * (W / 2 + 0.25)], [n, down * (H / 2 - lh / 2)]]),
          ));
        }
      }
      const r = Math.max(0.15, Math.min(0.5, W * 0.07));
      light.push(cylAt(r, 0.06, n, v3([[u, -L / 2 + r * 2.5], [v, -W / 2 + r * 2.5], [n, -down * (H / 2 + 0.02)]])));
    } else if (part.category === 'passive' && L <= 12) {
      for (const side of [-1, 1]) {
        metal.push(boxAt(v3([[u, L * 0.22], [v, W * 1.04], [n, H * 1.04]]), v3([[u, side * (L / 2 - L * 0.11)]])));
      }
    }
  }
  if (part.shape === 'cylinder') {
    const ax = AXES.indexOf(part.axis ?? 'z') as 0 | 1 | 2;
    const others = ([0, 1, 2] as const).filter((i) => i !== ax);
    const r = Math.max(part.size[others[0]], part.size[others[1]]) / 2;
    const len = part.size[ax];
    // The outward end is the one further from the middle of the product.
    const out = part.position[ax] >= 0 ? 1 : -1;
    if (part.category === 'fastener') {
      const hl = Math.min(len * 0.22, r * 1.4);
      metal.push(cylAt(r * 1.75, hl, ax, v3([[ax, out * (len / 2 + hl / 2)]])));
      dark.push(boxAt(v3([[ax, 0.12], [others[0], r * 2.2], [others[1], r * 0.35]]), v3([[ax, out * (len / 2 + hl + 0.03)]])));
    } else if (part.category === 'electromech' && r > 8) {
      dark.push(cylAt(r * 0.8, 0.5, ax, v3([[ax, out * (len / 2 + 0.2)]])));
      dark.push(cylAt(r * 0.3, 1.6, ax, v3([[ax, out * (len / 2 + 0.6)]])));
      metal.push(cylAt(r * 0.55, len * 0.3, ax, v3([[ax, -out * (len / 2 + len * 0.12)]])));
    } else if (part.category === 'battery') {
      metal.push(cylAt(r * 0.36, 1.2, ax, v3([[ax, len / 2 + 0.6]])));
      metal.push(cylAt(r * 0.92, 0.3, ax, v3([[ax, -len / 2 - 0.1]])));
    } else if (part.category === 'passive' && parent?.category === 'pcb') {
      light.push(cylAt(r * 0.92, 0.08, ax, v3([[ax, (part.position[ax] >= parent.position[ax] ? 1 : -1) * (len / 2 + 0.03)]])));
    }
  }
  return { metal, dark, light };
}

/** Where the camera was, kept across rebuilds while a teardown is being edited. */
let savedView: { key: string; position: THREE.Vector3; target: THREE.Vector3 } | null = null;

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return ((h >>> 0) % 1000) / 1000;
}

export default function Viewer3D(props: Props) {
  const { td, explode, selectedId, onSelect, kinds, showValues, xray, resetSignal, autoRotate = false, wires: showWires = false, studioBoards = false, activeIds, liveWires, keepView = false, cursors } = props;
  const motionRef = useRef(props.motion);
  motionRef.current = props.motion;
  const moves = Boolean(props.motion);
  const onPickRef = useRef(props.onPick);
  onPickRef.current = props.onPick;
  const screenFaceRef = useRef(props.screenFace);
  screenFaceRef.current = props.screenFace;
  const onScreenMountRef = useRef(props.onScreenMount);
  onScreenMountRef.current = props.onScreenMount;
  const screenPart = props.screenFace?.partId ?? '';
  const onMoveRef = useRef(props.onMovePart);
  onMoveRef.current = props.onMovePart;
  const hostRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  // The hover card shows money in the site's currency.
  const labMoney = useLabMoney();
  const moneyRef = useRef(labMoney.fmt);
  moneyRef.current = labMoney.fmt;
  const stageRef = useRef<Stage | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onHoverRef = useRef(props.onHover);
  onHoverRef.current = props.onHover;
  const labelsRef = useRef(props.labels);
  labelsRef.current = props.labels;
  const hiddenRef = useRef(props.hiddenIds);
  hiddenRef.current = props.hiddenIds;

  // Build the scene whenever the teardown changes.
  useEffect(() => {
    const host = hostRef.current!;
    const overlay = overlayRef.current!;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Lit like Board studio's 3D board: no filmic tone mapping (it greys the part colours), bright and even.
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 1, 10000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.zoomSpeed = 0.9;
    controls.autoRotate = autoRotate && !reduceMotion;
    controls.autoRotateSpeed = 0.6;
    // As in Board studio, the camera stays above the floor.
    controls.maxPolarAngle = Math.PI * 0.5;

    // Board studio's light: a bright ambient, one shadow-casting key from above, a cool rim and a soft light
    // from below, plus a faint room environment so metal still reads as metal.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.3;
    pmrem.dispose();
    const reachR = sceneRadius(td, 1) * 1.3;
    scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(0.55, 1, 0.65).multiplyScalar(reachR * 3);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = key.shadow.camera.bottom = -reachR;
    key.shadow.camera.right = key.shadow.camera.top = reachR;
    key.shadow.camera.near = reachR * 0.5;
    key.shadow.camera.far = reachR * 6;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.4;
    key.shadow.radius = 5;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xcfe8dd, 1.6);
    fill.position.set(-0.8, 0.5, -0.6).multiplyScalar(reachR * 3);
    scene.add(fill);
    const under = new THREE.DirectionalLight(0xdfe9e3, 0.9);
    under.position.set(0.2, -0.9, -0.4).multiplyScalar(reachR * 3);
    scene.add(under);

    // The teardown is Z-up; three.js is Y-up.
    const root = new THREE.Group();
    root.rotation.x = -Math.PI / 2;
    // The rig carries the whole product across the floor when it drives.
    const rig = new THREE.Group();
    rig.add(root);
    scene.add(rig);
    scene.add(key.target);
    let floor: THREE.GridHelper | null = null;
    if (moves) {
      const span = Math.max(2000, sceneRadius(td, 0) * 40);
      floor = new THREE.GridHelper(span, Math.round(span / 50), 0x9aa6b1, 0xc3ccd4);
      (floor.material as THREE.Material).transparent = true;
      (floor.material as THREE.Material).opacity = 0.55;
      scene.add(floor);
    }
    // A contact shadow on an invisible floor under the lowest point of the product, assembled or exploded,
    // as under the board in Board studio.
    {
      let low = Infinity;
      for (const part of td.parts) for (const c of instances(part)) for (const t of [0, 1]) low = Math.min(low, c[2] + part.explode[2] * t - part.size[2] / 2);
      if (Number.isFinite(low) && !moves) {
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(reachR * 8, reachR * 8), new THREE.ShadowMaterial({ opacity: 0.1 }));
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = low - reachR * 0.01;
        ground.receiveShadow = true;
        scene.add(ground);
      }
    }
    const keyBase = key.position.clone();
    const lastRig = new THREE.Vector3();

    const baseRadius = sceneRadius(td, 0);
    const wireScale = Math.min(6, Math.max(0.6, baseRadius / 90));

    const metalMat = new THREE.MeshStandardMaterial({ color: 0xc9cdd3, metalness: 0.85, roughness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.8 });
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.7 });
    const partById = new Map(td.parts.map((p) => [p.id, p]));

    const boardModels = new Map(boards(td).map((b) => [b.part.id, b]));

    const parts = new Map<string, PartObj>();
    for (const part of td.parts) {
      const look = surfaceOf(part);
      const material = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(part.color),
        roughness: look.roughness,
        metalness: look.metalness,
        clearcoat: look.clearcoat,
        clearcoatRoughness: 0.25,
      });
      applyFinish(material, finishOf(part));
      const edges = new THREE.LineBasicMaterial({ color: EDGE_COLOR, transparent: true, opacity: 0.16 });
      const face = boardModels.get(part.id);
      const geos = primGeometry(part);
      const extra = part.shapes?.length ? { metal: [], dark: [], light: [] } : detail(part, part.parentId ? partById.get(part.parentId) : undefined);
      const tintMats = new Map<string, THREE.MeshPhysicalMaterial>();
      // One material per colour and finish among the part's solids (a black glass lens in a steel ring).
      const tintFor = (c: string | undefined, f: Finish | undefined, both: boolean) => {
        const key = `${c ?? ''}|${f ?? ''}|${both ? 2 : 1}`;
        if (!tintMats.has(key)) { const m = material.clone(); if (c) m.color.set(c); applyFinish(m, f); if (both) m.side = THREE.DoubleSide; tintMats.set(key, m); }
        return tintMats.get(key)!;
      };
      const groups = instances(part).map((_c, index) => {
        const g = new THREE.Group();
        for (const geo of geos) {
          const ud = geo.userData as { tint?: string; finish?: Finish; doubleSide?: boolean };
          const mesh = new THREE.Mesh(geo, ud.tint || ud.finish || ud.doubleSide ? tintFor(ud.tint, ud.finish, Boolean(ud.doubleSide)) : material);
          mesh.userData.partId = part.id;
          mesh.userData.index = index;
          mesh.castShadow = part.category !== 'enclosure';
          mesh.receiveShadow = true;
          g.add(mesh);
          const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 50), edges);
          outline.visible = true;
          outline.userData.outline = true;
          g.add(outline);
        }
        if (face) {
          for (const side of ['top', 'bottom'] as const) {
            if (side === 'bottom' && !face.footprints.some((f) => f.side === 'bottom')) continue;
            const printed = boardFace(face, side);
            if (printed) {
              printed.traverse((c) => { c.userData.partId = part.id; c.userData.index = index; });
              g.add(printed);
            }
          }
        }
        for (const [list, mat] of [[extra.metal, metalMat], [extra.dark, darkMat], [extra.light, lightMat]] as const) {
          for (const geo of list) {
            const mesh = new THREE.Mesh(geo, mat);
            mesh.userData.partId = part.id;
            mesh.userData.index = index;
            mesh.castShadow = true;
            g.add(mesh);
          }
        }
        root.add(g);
        return g;
      });
      parts.set(part.id, { part, groups, material, tints: [...tintMats.values()], edges });
    }

    // Board studio's boards: each circuit board is written as KiCad (the Lab's writer), read back with Board
    // studio's reader and built with its builder, then set on the product's board. The writer draws the board
    // as seen from its top side (+n): KiCad x along u, KiCad y (down) along −sv·v, both centred on the board,
    // and Board studio keeps those axes (x, then y down as its z, its up the top side). So the board's own
    // axes, scaled back from Board studio's units, put every component where the product has it, never
    // mirrored. The Lab's own board and its components stay in the scene, hidden, so clicks still find them.
    let studio = false;
    // Components on a Board studio board, with that board: they stay seated on it when the product explodes.
    const seatedOn = new Map<string, Part>();
    if (studioBoards) {
      const files = new Map(boardFiles(td).map((f) => [f.id, f]));
      const axis = (i: number, k: number) => new THREE.Vector3(i === 0 ? k : 0, i === 1 ? k : 0, i === 2 ? k : 0);
      for (const [id, b] of boardModels) {
        const f = files.get(id), obj = parts.get(id);
        if (!f || !obj) continue;
        let model: { width: number; height: number; parts: unknown[] };
        try { model = parseBlueprint(f.text, f.fileName); } catch { continue; }
        // Each component as the product has it: its solids, colours, finishes and height.
        model.parts = withLooks(model.parts as { ref: string; h: number }[], f.looks);
        if (!model?.parts?.length || !(model.width > 0) || !(model.height > 0)) continue;
        const sc = Math.min(10 / model.width, 6.7 / model.height);
        const holder = new THREE.Group();
        // Board studio draws a bare board green; a board whose data says it is dark (a phone's black logic board)
        // is drawn in that colour instead.
        if (f.maskColor) (model as { maskColor?: string }).maskColor = f.maskColor;
        try { buildBoard(holder, model, model.parts, sc, {}); } catch { continue; }
        const { n, u, v, sv, sn } = b.axes;
        const kids = td.parts.filter((p) => p.parentId === id);
        const m = new THREE.Matrix4().makeBasis(axis(u, 1 / sc), axis(n, sn / sc), axis(v, -sv / sc));
        holder.matrixAutoUpdate = false;
        holder.matrix.copy(m);
        holder.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } });
        const hide = (g: THREE.Group) => g.children.forEach((c) => { c.visible = false; c.userData.studioHidden = true; });
        obj.groups.forEach(hide);
        for (const k of kids) {
          const o = parts.get(k.id);
          if (!o) continue;
          seatedOn.set(k.id, b.part);
          // The Lab's copy shows only as the selection outline, drawn over Board studio's body.
          o.edges.depthTest = false;
          o.groups.forEach((g) => {
            g.visible = false; g.userData.studioHidden = true; g.userData.studioKid = true;
            g.children.forEach((c) => { if (c.userData.outline) c.renderOrder = 10; });
          });
        }
        // Board studio's body of each component (the writer names copies U1, U1.2, …), lit as the part is.
        const byRef = new Map(kids.filter((k) => k.refDes).map((k) => [k.refDes as string, k.id]));
        for (const c of holder.children) {
          const ref = String((c.userData.part as { ref?: string } | undefined)?.ref ?? '');
          const o = parts.get(byRef.get(ref) ?? byRef.get(ref.replace(/\.\d+$/, '')) ?? '');
          if (!o) continue;
          const mats = (o.studio ??= []);
          c.traverse((m) => {
            const mm = (m as THREE.Mesh).material;
            for (const x of mm ? (Array.isArray(mm) ? mm : [mm]) : []) if ((x as THREE.MeshStandardMaterial).emissive && !mats.includes(x as THREE.MeshStandardMaterial)) mats.push(x as THREE.MeshStandardMaterial);
          });
        }
        obj.groups[0].add(holder);
        studio = true;
      }
    }

    const dotGeo = new THREE.SphereGeometry(1, 10, 8);
    const wires: WireObj[] = [];
    for (const conn of showWires ? td.connections : []) {
      if (!parts.has(conn.from) || !parts.has(conn.to)) continue;
      const w = connPower(conn) ?? 0;
      const radius =
        (conn.kind === 'power' ? 0.42 + Math.min(1.0, Math.sqrt(w) * 0.3) : conn.kind === 'ground' ? 0.45 : 0.32) *
        wireScale;
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(KIND_COLOR[conn.kind]),
        roughness: 0.45,
        transparent: true,
      });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      root.add(mesh);

      const dots: THREE.Mesh[] = [];
      const flows = conn.kind === 'power' || conn.kind === 'signal' || conn.kind === 'rf';
      if (flows && !reduceMotion) {
        const dotMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(KIND_COLOR[conn.kind]).lerp(new THREE.Color(0xffffff), 0.55),
          transparent: true,
        });
        for (let i = 0; i < 2; i++) {
          const dot = new THREE.Mesh(dotGeo, dotMat);
          dot.scale.setScalar(radius * 1.7);
          root.add(dot);
          dots.push(dot);
        }
      }

      let label: HTMLDivElement | null = null;
      const values = connValues(conn);
      if (conn.kind !== 'mechanical') {
        label = document.createElement('div');
        label.className = `wire-label kind-${conn.kind}`;
        const name = document.createElement('span');
        name.className = 'wire-label-name';
        name.textContent = conn.label;
        label.appendChild(name);
        if (values) {
          const val = document.createElement('span');
          val.className = 'wire-label-values';
          val.textContent = values;
          label.appendChild(val);
        }
        label.dataset.hasValues = values ? '1' : '';
        overlay.appendChild(label);
      }

      wires.push({
        conn, mesh, dots, radius, label,
        curve: new THREE.QuadraticBezierCurve3(),
        speed: conn.kind === 'power' ? 0.22 + Math.min(0.45, (conn.currentA ?? 0.2) * 0.22) : 0.45,
        bend: hash(conn.id),
      });
    }

    const partLabel = document.createElement('div');
    partLabel.className = 'part-label';
    overlay.appendChild(partLabel);
    const hoverLabel = document.createElement('div');
    hoverLabel.className = 'hover-label';
    overlay.appendChild(hoverLabel);

    const centre = (id: string, t: number): Vec3 => {
      const p = parts.get(id)!.part;
      return add(p.position, scale(p.explode, t));
    };

    const stage: Stage = {
      renderer, scene, camera, controls, root, parts, wires, studio,
      userMoved: false, partLabel, hoverLabel,
      explode: 0, selectedId: null,
      kinds: { power: true, ground: true, signal: true, rf: true, mechanical: false },
      showValues: true,
      active: new Set(),
      live: null,
      cursors: [],
      fit: () => {
        // Frame the corners of every part, so the model fills the stage.
        const t = stage.explode;
        root.updateMatrixWorld(true);
        const pts: THREE.Vector3[] = [];
        const box = new THREE.Box3();
        for (const { part } of parts.values()) {
          const [hx, hy, hz] = [part.size[0] / 2, part.size[1] / 2, part.size[2] / 2];
          for (const c of instances(part)) {
            const q = add(c, scale(part.explode, t));
            for (let i = 0; i < 8; i++) {
              const p = new THREE.Vector3(
                q[0] + (i & 1 ? hx : -hx), q[1] + (i & 2 ? hy : -hy), q[2] + (i & 4 ? hz : -hz),
              ).applyMatrix4(root.matrixWorld);
              pts.push(p);
              box.expandByPoint(p);
            }
          }
        }
        const dir = new THREE.Vector3(0.62, 0.48, 0.9).normalize();
        if (stage.userMoved) dir.copy(camera.position).sub(controls.target).normalize();
        else box.getCenter(controls.target);
        const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
        const up = new THREE.Vector3().crossVectors(dir, right);
        const tanV = Math.tan((camera.fov * Math.PI) / 360);
        const tanH = tanV * camera.aspect;
        const rel = new THREE.Vector3();
        let dist = 10;
        for (const p of pts) {
          rel.copy(p).sub(controls.target);
          dist = Math.max(dist, rel.dot(dir) + Math.max(Math.abs(rel.dot(right)) / tanH, Math.abs(rel.dot(up)) / tanV));
        }
        dist *= 1.14;
        camera.position.copy(controls.target).addScaledVector(dir, dist);
        camera.near = Math.max(0.5, dist / 200);
        camera.far = dist * 20;
        camera.updateProjectionMatrix();
      },
      look: (dir) => {
        stage.userMoved = false;
        stage.fit();
        const dist = camera.position.distanceTo(controls.target);
        camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(...dir).normalize(), dist);
        stage.userMoved = true;
        stage.fit();
        controls.update();
      },
      layout: () => {
        const t = stage.explode;
        for (const { part, groups } of parts.values()) {
          const explode = seatedOn.get(part.id)?.explode ?? part.explode;
          instances(part).forEach((c, i) => {
            const q = add(c, scale(explode, t));
            groups[i].position.set(q[0], q[1], q[2]);
          });
        }
        for (const w of wires) {
          const a = new THREE.Vector3(...centre(w.conn.from, t));
          const b = new THREE.Vector3(...centre(w.conn.to, t));
          const d = a.distanceTo(b);
          const mid = a.clone().add(b).multiplyScalar(0.5);
          // Bow each wire upward and a little sideways so parallel runs separate.
          const along = b.clone().sub(a).normalize();
          const side = new THREE.Vector3().crossVectors(along, new THREE.Vector3(0, 0, 1));
          if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
          side.normalize();
          mid.z += d * (0.12 + 0.1 * w.bend);
          mid.addScaledVector(side, d * (w.bend - 0.5) * 0.3);
          w.curve.v0.copy(a);
          w.curve.v1.copy(mid);
          w.curve.v2.copy(b);
          w.mesh.geometry.dispose();
          w.mesh.geometry = new THREE.TubeGeometry(w.curve, 28, w.radius, 8, false);
        }
        if (!stage.userMoved) stage.fit();
      },
      restyle: () => {
        const sel = stage.selectedId;
        for (const { part, material, tints, edges, studio: lit } of parts.values()) {
          const isSel = part.id === sel;
          const isOn = stage.active.has(part.id);
          if (isSel) {
            material.emissive.setHex(SELECT_COLOR);
            material.emissiveIntensity = 0.45;
          } else if (isOn) {
            // Running parts glow in their own colour; lamps and screens glow hardest.
            material.emissive.set(part.color).lerp(new THREE.Color(0xffffff), 0.35);
            material.emissiveIntensity = part.category === 'display' ? 1.6 : 0.4;
          } else {
            material.emissive.setHex(0x000000);
            material.emissiveIntensity = 0;
          }
          for (const t of [...tints, ...(lit ?? [])]) { t.emissive.copy(material.emissive); t.emissiveIntensity = material.emissiveIntensity; }
          // Every part keeps a faint outline (crisp edges, as on Board studio's boards); the selected one is violet.
          edges.color.setHex(isSel ? SELECT_COLOR : EDGE_COLOR);
          edges.opacity = isSel ? 1 : 0.16;
          parts.get(part.id)!.groups.forEach((g) => g.children.forEach((c) => { if (c.userData.outline && !c.userData.studioHidden) c.visible = true; }));
          // A component on a Board studio board: Board studio's body takes the glow above; the Lab's own copy
          // shows only its violet outline, when selected.
          for (const g of parts.get(part.id)!.groups) {
            if (!g.userData.studioKid) continue;
            g.visible = isSel;
            g.children.forEach((c) => { c.visible = Boolean(c.userData.outline); });
          }
        }
        for (const w of wires) {
          const visible = stage.kinds[w.conn.kind];
          const related = stage.live ? stage.live.has(w.conn.id) : !sel || w.conn.from === sel || w.conn.to === sel;
          w.mesh.visible = visible;
          w.mesh.material.opacity = related ? 1 : 0.14;
          w.mesh.material.depthWrite = related;
          w.dots.forEach((d) => { d.visible = visible && related; });
          if (w.label) {
            const show =
              visible &&
              (sel
                ? w.conn.from === sel || w.conn.to === sel
                : stage.showValues && w.conn.kind === 'power' && w.label.dataset.hasValues === '1');
            w.label.dataset.show = show ? '1' : '';
            w.label.classList.toggle('with-name', Boolean(sel));
          }
        }
        const p = sel ? parts.get(sel)?.part : null;
        partLabel.textContent = p ? (p.refDes ? `${p.refDes} · ${p.name}` : p.name) : '';
        partLabel.dataset.show = p ? '1' : '';
      },
    };
    stageRef.current = stage;
    // Development builds only: the tour recorder (docs/lab/video) turns the camera through this.
    if (import.meta.env.DEV) (window as unknown as { __tdStage?: Stage }).__tdStage = stage;

    // The live screen on the product's own glass: a DOM element placed on the display's outward face with CSS 3D
    // transforms that follow the camera, so it is the device's screen, not a panel beside it. It is hidden from
    // behind (backface) and takes clicks itself; the rest of the layer lets them through to the model.
    let css: CSS3DRenderer | null = null;
    let cssObj: CSS3DObject | null = null;
    let cssGroup: THREE.Group | null = null;
    const face = screenFaceRef.current;
    const faceObj = face ? parts.get(face.partId) : undefined;
    if (face && faceObj) {
      const SCREEN_PX = 320;
      const part = faceObj.part;
      const thin = part.size.indexOf(Math.min(...part.size)) as 0 | 1 | 2;
      // Outward: away from the middle of the product; a part on the centre plane faces the front (-Y).
      const sign = Math.abs(part.position[thin]) < 1e-6 ? -1 : Math.sign(part.position[thin]);
      const normal = new THREE.Vector3(thin === 0 ? sign : 0, thin === 1 ? sign : 0, thin === 2 ? sign : 0);
      const up = thin === 2 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
      const right = new THREE.Vector3().crossVectors(up, normal);
      const mount = document.createElement('div');
      mount.className = 'viewer-screen';
      mount.style.width = `${SCREEN_PX}px`;
      mount.style.height = `${Math.round((SCREEN_PX * face.height) / face.width)}px`;
      mount.style.backfaceVisibility = 'hidden';
      cssObj = new CSS3DObject(mount);
      cssObj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
      cssObj.position.copy(normal).multiplyScalar(part.size[thin] / 2 + 0.06);
      cssObj.scale.setScalar(face.width / SCREEN_PX);
      cssGroup = faceObj.groups[0];
      cssGroup.add(cssObj);
      css = new CSS3DRenderer();
      css.domElement.className = 'viewer-css3d';
      host.appendChild(css.domElement);
      css.setSize(host.clientWidth || 1, host.clientHeight || 1);
      onScreenMountRef.current?.(mount);
    }


    controls.addEventListener('start', () => {
      stage.userMoved = true;
      controls.autoRotate = false;
    });

    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      css?.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (!stage.userMoved) stage.fit();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    if (keepView && savedView?.key === td.product.name) {
      camera.position.copy(savedView.position);
      controls.target.copy(savedView.target);
      const dist = camera.position.distanceTo(controls.target);
      camera.near = Math.max(0.5, dist / 200);
      camera.far = dist * 20;
      camera.updateProjectionMatrix();
      stage.userMoved = true;
    }

    // Picking: a click that is not a drag selects the part under the pointer.
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pick = (ev: PointerEvent): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      // Positions may have changed since the last drawn frame.
      camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      raycaster.setFromCamera(pointer, camera);
      const meshes: THREE.Object3D[] = [];
      parts.forEach((o) => o.groups.forEach((g) => g.children.forEach((c) => {
        if ((c as THREE.Mesh).isMesh) meshes.push(c);
      })));
      const hits = raycaster.intersectObjects(meshes, false);
      // See-through housings should not block the parts inside them.
      const solid = hits.find((h) => !((h.object as THREE.Mesh).material as THREE.Material).transparent);
      const hit = solid ?? hits[0];
      lastIndex = hit ? ((hit.object.userData.index as number) ?? 0) : 0;
      return hit ? (hit.object.userData.partId as string) : null;
    };
    let lastIndex = 0;

    // Design editor: drag the selected part across a plane that faces the camera.
    const descendants = (id: string): string[] => {
      const kids = td.parts.filter((p) => p.parentId === id).map((p) => p.id);
      return [id, ...kids.flatMap(descendants)];
    };
    let drag: { id: string; ids: string[]; plane: THREE.Plane; start: THREE.Vector3; delta: Vec3; lock: number } | null = null;
    const planePoint = (ev: PointerEvent, plane: THREE.Plane): THREE.Vector3 | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
      return hit ? root.worldToLocal(hit) : null;
    };
    let down: { x: number; y: number } | null = null;
    const onDown = (ev: PointerEvent) => {
      down = { x: ev.clientX, y: ev.clientY };
      if (!onMoveRef.current || !stage.selectedId || !parts.has(stage.selectedId)) return;
      // The selected part can be grabbed even when another part is in front of it.
      pick(ev);
      const own: THREE.Object3D[] = [];
      parts.get(stage.selectedId)!.groups.forEach((g) => g.children.forEach((c) => { if ((c as THREE.Mesh).isMesh) own.push(c); }));
      if (raycaster.intersectObjects(own, false).length === 0) return;
      const p = parts.get(stage.selectedId)!.part;
      const c = centre(p.id, stage.explode);
      const world = root.localToWorld(new THREE.Vector3(c[0], c[1], c[2]));
      // Slide along the X, Y or Z plane that faces the camera most, so only two numbers change.
      const look = camera.getWorldDirection(new THREE.Vector3()).applyQuaternion(root.quaternion.clone().invert());
      const lock = [Math.abs(look.x), Math.abs(look.y), Math.abs(look.z)];
      const k = lock.indexOf(Math.max(...lock));
      const normal = new THREE.Vector3(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0).applyQuaternion(root.quaternion);
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, world);
      const start = planePoint(ev, plane);
      if (!start) return;
      drag = { id: p.id, ids: descendants(p.id), plane, start, delta: [0, 0, 0], lock: k };
      controls.enabled = false;
      renderer.domElement.setPointerCapture(ev.pointerId);
    };
    const onDrag = (ev: PointerEvent) => {
      if (!drag) return;
      const now = planePoint(ev, drag.plane);
      if (!now) return;
      const snap = (n: number) => Math.round(n * 2) / 2;
      drag.delta = [snap(now.x - drag.start.x), snap(now.y - drag.start.y), snap(now.z - drag.start.z)];
      drag.delta[drag.lock] = 0;
      for (const id of drag.ids) {
        const o = parts.get(id);
        if (!o) continue;
        instances(o.part).forEach((c, i) => {
          const q = add(add(c, scale(o.part.explode, stage.explode)), drag!.delta);
          o.groups[i].position.set(q[0], q[1], q[2]);
        });
      }
    };
    const onUp = (ev: PointerEvent) => {
      if (drag) {
        const { id, delta } = drag;
        drag = null;
        controls.enabled = true;
        down = null;
        if (delta.some((n) => n !== 0)) onMoveRef.current?.(id, delta);
        return;
      }
      if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 5) {
        const id = pick(ev);
        onSelectRef.current(id);
        if (id) onPickRef.current?.(id, lastIndex);
      }
      down = null;
    };
    let hoverQueued = false;
    let hoveredId: string | null = null;
    const onMove = (ev: PointerEvent) => {
      if (hoverQueued || ev.buttons) return;
      hoverQueued = true;
      requestAnimationFrame(() => {
        hoverQueued = false;
        const id = pick(ev);
        const p = id ? parts.get(id)?.part : null;
        renderer.domElement.style.cursor = p ? 'pointer' : 'grab';
        if ((p?.id ?? null) !== hoveredId) { hoveredId = p?.id ?? null; onHoverRef.current?.(hoveredId); }
        if (p && id !== stage.selectedId) {
          const rect = host.getBoundingClientRect();
          // Board studio's "Identify a component": what it is, the part it is bought as, and what it costs.
          const pn = (p.candidates ?? []).map((c) => String(c).trim()).find(Boolean) ?? '';
          const pieces = Math.max(1, p.qty || 1);
          const lines = [
            p.refDes ? `${p.refDes} · ${p.name}` : p.name,
            [pn || p.package, CATEGORY_LABEL[p.category]].filter(Boolean).join(' · '),
            [p.estCostUsd != null ? `${moneyRef.current(p.estCostUsd * pieces)}${pieces > 1 ? ` for ${pieces}` : ''}` : '', p.parentId ? `on ${parts.get(p.parentId)?.part.name ?? 'its board'}` : ''].filter(Boolean).join(' · '),
          ].filter(Boolean);
          hoverLabel.replaceChildren(...lines.map((t, i) => { const el = document.createElement(i ? 'span' : 'strong'); el.textContent = t; return el; }));
          hoverLabel.dataset.show = '1';
          // Beside the cursor, flipped to the other side near the right or bottom edge so it stays in the view.
          const cx = ev.clientX - rect.left, cy = ev.clientY - rect.top;
          const x = cx + 14 + hoverLabel.offsetWidth > rect.width ? cx - 14 - hoverLabel.offsetWidth : cx + 14;
          const y = cy + 14 + hoverLabel.offsetHeight > rect.height ? cy - 14 - hoverLabel.offsetHeight : cy + 14;
          hoverLabel.style.transform = `translate(${Math.max(4, x)}px, ${Math.max(4, y)}px)`;
        } else {
          hoverLabel.dataset.show = '';
        }
      });
    };
    const onLeave = () => { hoverLabel.dataset.show = ''; if (hoveredId) { hoveredId = null; onHoverRef.current?.(null); } };
    const el = renderer.domElement;
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointermove', onDrag);
    el.addEventListener('pointerleave', onLeave);

    // Labels are placed most-important first; one that would cover another
    // is nudged up or down, and hidden if there is still no room.
    const v = new THREE.Vector3();
    const taken: { x: number; y: number; w: number; h: number }[] = [];
    const sizes = new WeakMap<HTMLElement, { w: number; h: number; key: string }>();
    const place = (label: HTMLElement, local: THREE.Vector3, dy = 0): void => {
      v.copy(local);
      root.localToWorld(v);
      v.project(camera);
      if (v.z > 1 || v.z < -1) {
        label.style.visibility = 'hidden';
        return;
      }
      const key = `${label.className}|${label.textContent}`;
      let size = sizes.get(label);
      if (!size || size.key !== key) {
        size = { w: label.offsetWidth, h: label.offsetHeight, key };
        sizes.set(label, size);
      }
      const x = (v.x * 0.5 + 0.5) * host.clientWidth;
      const y0 = (-v.y * 0.5 + 0.5) * host.clientHeight + dy;
      for (const shift of [0, -1, 1, -2, 2, -3, 3]) {
        const y = y0 + shift * (size.h + 3);
        const clash = taken.some(
          (r) => Math.abs(r.x - x) < (r.w + size.w) / 2 + 4 && Math.abs(r.y - y) < (r.h + size.h) / 2 + 2,
        );
        if (clash) continue;
        taken.push({ x, y, w: size.w, h: size.h });
        label.style.visibility = '';
        label.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        return;
      }
      label.style.visibility = 'hidden';
    };

    // Parts that were not here last time pop in one after another.
    const known = drawn.get(td.product.name) ?? new Set<string>();
    const fresh = known.size ? td.parts.filter((p) => !known.has(p.id) && !p.id.startsWith('ghost-')).map((p) => p.id) : [];
    drawn.set(td.product.name, new Set(td.parts.map((p) => p.id)));
    const born = performance.now();
    if (!reduceMotion) fresh.forEach((id) => parts.get(id)?.groups.forEach((g) => g.scale.setScalar(0.001)));

    // Agent cursors: an arrow and a name tag each, placed every frame over the spot being worked on.
    const cursorEls = new Map<string, HTMLDivElement>();
    const cursorEl = (c: AgentCursor) => {
      let el = cursorEls.get(c.id);
      if (!el || !el.isConnected) {
        el = document.createElement('div');
        el.className = 'cur';
        el.innerHTML = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M2 1.5l11 5.2-4.6 1.5L6.6 13z" fill="currentColor" stroke="#fff" stroke-width="1" stroke-linejoin="round"/></svg><span></span><i></i>';
        overlay.appendChild(el);
        cursorEls.set(c.id, el);
      }
      el.style.setProperty('--c', c.color);
      el.dataset.mode = c.mode;
      (el.children[1] as HTMLElement).textContent = c.name;
      return el;
    };

    // Model view: a label beside each group of parts once the product is pulled apart, as Board studio names each
    // layer of a separated board. Beside the group's right edge on screen (its left edge when that runs into the
    // tools), with a short leader, kept from overlapping, faded in with the explode.
    const groupLabels = new Map<string, HTMLDivElement>();
    const gBox = new THREE.Box3();
    const corner = new THREE.Vector3();
    const drawGroupLabels = () => {
      const list = labelsRef.current;
      const k = Math.max(0, Math.min(1, (stage.explode - 0.2) / 0.3));
      if (!list?.length || k === 0) { for (const el of groupLabels.values()) el.dataset.show = ''; return; }
      const W = host.clientWidth;
      const H = host.clientHeight;
      const placed: { el: HTMLDivElement; x: number; y: number; h: number; left: boolean }[] = [];
      const keep = new Set<string>();
      for (const l of list) {
        keep.add(l.key);
        let el = groupLabels.get(l.key);
        if (!el) { el = document.createElement('div'); el.className = 'group-label'; overlay.appendChild(el); groupLabels.set(l.key, el); }
        if (el.textContent !== l.text) el.textContent = l.text;
        gBox.makeEmpty();
        for (const id of l.ids) for (const g of parts.get(id)?.groups ?? []) if (g.visible) gBox.expandByObject(g);
        if (gBox.isEmpty()) { el.dataset.show = ''; continue; }
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < 8; i++) {
          corner.set(i & 1 ? gBox.max.x : gBox.min.x, i & 2 ? gBox.max.y : gBox.min.y, i & 4 ? gBox.max.z : gBox.min.z).project(camera);
          const sx = (corner.x * 0.5 + 0.5) * W;
          const sy = (-corner.y * 0.5 + 0.5) * H;
          minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
        }
        el.dataset.show = '1';
        el.style.opacity = String(k);
        let size = sizes.get(el);
        if (!size || size.key !== l.text) { size = { w: el.offsetWidth, h: el.offsetHeight, key: l.text }; sizes.set(el, size); }
        const left = maxX + 28 + size.w > W - 60;
        placed.push({ el, x: left ? minX - 28 - size.w : maxX + 28, y: (minY + maxY) / 2 - size.h / 2, h: size.h, left });
      }
      for (const [key, el] of groupLabels) if (!keep.has(key)) { el.remove(); groupLabels.delete(key); }
      // Overlapping labels move apart both ways, so each stays as near its own group as the others allow.
      for (const side of [false, true]) {
        const col = placed.filter((p) => p.left === side).sort((a, b) => a.y - b.y);
        for (let pass = 0; pass < 40; pass++) {
          let moved = false;
          for (let i = 1; i < col.length; i++) {
            const over = col[i - 1].y + col[i - 1].h + 6 - col[i].y;
            if (over > 0.5) { col[i - 1].y -= over / 2; col[i].y += over / 2; moved = true; }
          }
          if (!moved) break;
        }
      }
      for (const p of placed) {
        p.el.classList.toggle('left', p.left);
        p.el.style.transform = `translate(${Math.round(Math.max(4, p.x))}px, ${Math.round(Math.max(4, Math.min(H - p.h - 4, p.y)))}px)`;
      }
    };

    const labelOrder = [...wires].sort((a, b) => (connPower(b.conn) ?? 0) - (connPower(a.conn) ?? 0));
    const clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const time = clock.getElapsedTime();
      controls.update();
      taken.length = 0;
      if (stage.selectedId && parts.has(stage.selectedId)) {
        const p = parts.get(stage.selectedId)!.part;
        const c = centre(p.id, stage.explode);
        tmp.set(c[0], c[1], c[2] + p.size[2] / 2);
        place(partLabel, tmp, -18);
      }
      for (const w of wires) {
        w.dots.forEach((dot, i) => {
          if (!dot.visible) return;
          w.curve.getPoint((time * w.speed + i / w.dots.length) % 1, tmp);
          dot.position.copy(tmp);
        });
      }
      const m = motionRef.current?.current;
      if (m) {
        // Product X is world X, product Y is world -Z, and heading turns about the vertical.
        rig.position.set(m.x, 0, -m.y);
        rig.rotation.y = m.heading;
        if (floor) { floor.visible = Number.isFinite(m.floorZ); floor.position.y = Number.isFinite(m.floorZ) ? m.floorZ : 0; }
        // The camera and the shadow light travel with the product, so it stays in view and lit.
        tmp.copy(rig.position).sub(lastRig);
        if (tmp.lengthSq() > 0) {
          camera.position.add(tmp);
          controls.target.add(tmp);
          lastRig.copy(rig.position);
        }
        key.position.copy(keyBase).add(rig.position);
        key.target.position.copy(rig.position);
        for (const [id, turn] of Object.entries(m.spin)) {
          parts.get(id)?.groups.forEach((g) => {
            g.rotation.set(0, 0, 0);
            g.rotation[turn.axis === 0 ? 'x' : turn.axis === 1 ? 'y' : 'z'] = turn.angle;
          });
        }
      }
      if (fresh.length && !reduceMotion) {
        const age = performance.now() - born;
        fresh.forEach((id, i) => {
          // Each part grows from nothing with a small overshoot, 45 ms after the one before.
          const k = Math.min(1, Math.max(0, (age - i * 45) / 420));
          const s = k >= 1 ? 1 : Math.max(0.001, 1 + 1.6 * Math.pow(k - 1, 3) + 0.6 * Math.pow(k - 1, 2));
          parts.get(id)?.groups.forEach((g) => g.scale.setScalar(s));
        });
        if (age > fresh.length * 45 + 500) fresh.length = 0;
      }
      for (const [id, el] of cursorEls) if (!stage.cursors.some((c) => c.id === id)) { el.remove(); cursorEls.delete(id); }
      stage.cursors.forEach((c, n) => {
        const el = cursorEl(c);
        const f = hash(c.id) * 6.28;
        let p: Vec3;
        if (c.mode === 'roam' && c.stops?.length) {
          // Hop from stop to stop, easing in and out.
          const beat = time / 1.1 + f;
          const i = Math.floor(beat) % c.stops.length;
          const k = beat - Math.floor(beat);
          const e = k * k * (3 - 2 * k);
          const a = c.stops[i];
          const b = c.stops[(i + 1) % c.stops.length];
          p = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
        } else if (c.mode === 'work') {
          // Busy: wander through the box on three unrelated rhythms.
          p = [
            c.center[0] + Math.sin(time * 1.9 + f) * c.size[0] * 0.38,
            c.center[1] + Math.sin(time * 1.3 + f * 2.1) * c.size[1] * 0.38,
            c.center[2] + Math.sin(time * 2.4 + f * 0.7) * c.size[2] * 0.38,
          ];
        } else {
          p = [c.center[0] + Math.sin(time * 0.6 + f) * c.size[0] * 0.08, c.center[1], c.center[2] + c.size[2] * 0.7];
        }
        tmp.set(p[0], p[1], p[2]);
        root.localToWorld(tmp);
        tmp.project(camera);
        const x = (tmp.x * 0.5 + 0.5) * host.clientWidth + (c.mode === 'work' ? 0 : (n % 2 ? 14 : -14));
        const y = (-tmp.y * 0.5 + 0.5) * host.clientHeight;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });

      // Running speakers, motors and buzzers shake a little, so you can see them work.
      if (!reduceMotion) {
        for (const o of parts.values()) {
          if (o.part.category !== 'electromech') continue;
          if (fresh.includes(o.part.id)) continue;
          const k = stage.active.has(o.part.id) ? 1 + Math.sin(time * 38 + o.part.position[0]) * 0.012 : 1;
          o.groups.forEach((g) => g.scale.setScalar(k));
        }
      }
      for (const w of labelOrder) {
        if (w.label && w.label.dataset.show === '1') {
          w.curve.getPoint(0.5, tmp);
          place(w.label, tmp);
        }
      }
      renderer.render(scene, camera);
      if (css && cssObj && cssGroup) { cssObj.visible = cssGroup.visible; css.render(scene, camera); }
      drawGroupLabels();
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointermove', onDrag);
      el.removeEventListener('pointerleave', onLeave);
      savedView = { key: td.product.name, position: camera.position.clone(), target: controls.target.clone() };
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      envTex.dispose();
      if (css) { onScreenMountRef.current?.(null); cssObj?.removeFromParent(); css.domElement.remove(); }
      renderer.dispose();
      renderer.domElement.remove();
      overlay.replaceChildren();
      stageRef.current = null;
    };
  }, [td, autoRotate, keepView, moves, showWires, studioBoards, screenPart]);

  useEffect(() => {
    const s = stageRef.current;
    if (!s) return;
    s.explode = explode;
    s.layout();
  }, [td, explode]);

  // Model view: assemblies switched off in the layer panel leave the view. Parts Board studio draws on its board
  // stay hidden as they are (their bodies ride on the board).
  const hiddenIds = props.hiddenIds;
  useEffect(() => {
    const s = stageRef.current;
    if (!s || !hiddenIds) return;
    for (const [id, o] of s.parts) for (const g of o.groups) if (!g.userData.studioKid) g.visible = !hiddenIds.has(id);
  }, [td, hiddenIds, studioBoards]);

  // Model view: the camera buttons and zoom of the tool column.
  const controlRef = props.controlRef;
  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = {
      look: (dir) => stageRef.current?.look(dir),
      zoom: (k) => {
        const s = stageRef.current;
        if (!s) return;
        s.camera.position.sub(s.controls.target).multiplyScalar(k).add(s.controls.target);
        s.userMoved = true;
        s.controls.update();
      },
    };
    return () => { controlRef.current = null; };
  }, [controlRef]);

  useEffect(() => {
    const s = stageRef.current;
    if (!s) return;
    s.selectedId = selectedId;
    s.kinds = kinds;
    s.showValues = showValues;
    s.active = activeIds ?? new Set();
    s.live = liveWires ?? null;
    s.cursors = cursors ?? [];
    for (const { part, material, tints } of s.parts.values()) {
      const see = xray && part.category === 'enclosure';
      for (const m of [material, ...tints]) {
        m.transparent = see;
        m.opacity = see ? 0.2 : 1;
        m.depthWrite = !see;
        m.needsUpdate = true;
      }
    }
    s.restyle();
  }, [td, selectedId, kinds, showValues, xray, activeIds, liveWires, cursors]);

  useEffect(() => {
    const s = stageRef.current;
    if (!s) return;
    s.userMoved = false;
    s.fit();
  }, [resetSignal]);

  // Board layers: show or hide each one, and lift them apart along the board normal.
  const layers = props.layers;
  useEffect(() => {
    const s = stageRef.current;
    if (!s || s.studio) return;
    const pcb = [...s.parts.values()].find((o) => o.part.category === 'pcb');
    if (!pcb) return;
    const size = pcb.part.size;
    const n = size.indexOf(Math.min(...size));
    const [a, b] = size.filter((_, i) => i !== n);
    const gap = layerGap({ width: a, height: b });
    const sn = boards(td).find((x) => x.part.id === pcb.part.id)?.axes.sn ?? 1;
    for (const o of s.parts.values()) {
      if (o.part === pcb.part) {
        for (const g of o.groups) {
          for (const c of g.children) if ((c as THREE.Mesh).isMesh) c.visible = layers ? layers.show.core : true;
          g.traverse((c) => {
            const key = c.userData.layer as LayerKey | undefined;
            if (!key) return;
            c.visible = layers ? layers.show[key] : true;
            c.position.setComponent(c.userData.normal as number, layers ? layers.spread * gap * (c.userData.step as number) * (c.userData.sign as number) : 0);
          });
        }
        // With the layers in view the core shows as bare FR-4, not as solder mask.
        o.material.color.set(layers ? FR4 : o.part.color);
      } else if (o.part.parentId === pcb.part.id) {
        const top = sn * (o.part.position[n] - pcb.part.position[n]) >= 0;
        for (const g of o.groups) g.visible = layers ? layers.show[top ? 'topParts' : 'bottomParts'] : true;
      }
    }
  }, [td, layers]);

  return (
    <div className="viewer">
      <div
        ref={hostRef}
        className="viewer-canvas"
        role="img"
        aria-label={`3D exploded view of ${td.product.name}. Use the parts list to select parts with the keyboard.`}
      />
      <div ref={overlayRef} className="viewer-overlay" aria-hidden="true" />
      {!autoRotate && !props.hideViewcube && (
        <div className="viewcube" role="group" aria-label="View from">
          {([['3D', [0.62, 0.48, 0.9]], ['Top', [0, 1, 0.001]], ['Front', [0, 0.02, 1]], ['Side', [1, 0.02, 0]]] as const).map(([label, dir]) => (
            <button key={label} type="button" onClick={() => stageRef.current?.look([...dir])}>{label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
