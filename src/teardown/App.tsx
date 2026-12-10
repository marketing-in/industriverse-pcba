import { apiFetch, setHosted } from './lib/api';
import {
  BookOpen, Box, ChevronDown, CircuitBoard, ClipboardList, Cpu, Download, FileUp, Gamepad2, Hammer, Info, ListTree, MessageSquare,
  Move3d, Network, Package, Pause, Play, Plus, RotateCcw, SlidersHorizontal, Table2, Trash2, Zap, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useTransition, type CSSProperties } from 'react';
import './styles.css';

import Agent, { type Project } from './components/Agent';
import type { ReaStatus } from './components/Firmware';
import type { TabId } from './components/Guide';
import Inspector from './components/Inspector';
import Intake from './components/Intake';
import { BoardPreview, Make, Plan, type ExportKind } from './components/Make';
import PartList from './components/PartList';

import Viewer3D, { type AgentCursor } from './components/Viewer3D';

// One colour per agent cursor. Distinct from the selection amber and the wire colours.
const AGENT_COLORS = ['#7c5cff', '#0f9d8a', '#e0457b', '#2f7de1', '#d9822b', '#5a9e2f'];
import { buildBlenderScript } from './lib/exportBlender';
import { boards } from './lib/board';
import { buildBoardComponentsCsv, buildBomCsv, buildComponentsCsv, download } from './lib/exportBom';
import { buildGerberSet, downloadBytes, zip } from './lib/exportGerber';
import { buildPcbProject } from './lib/exportPcbProject';
import { buildStep } from './lib/exportStep';
import { slug } from './lib/geometry';
import { SAMPLE, SPEAKER_SAMPLE } from './lib/sample';
import { validate, type Brief, type ImportedBoard } from './lib/validate';
import { boardDesign, guessLabel } from './lib/boardParts';

/** Draws an SVG to a PNG in the browser, so the model can look at the board. */
async function svgToPng(svg: string, maxEdge = 1600): Promise<string | null> {
  try {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = url; });
    const k = maxEdge / Math.max(img.naturalWidth || 800, img.naturalHeight || 600);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((img.naturalWidth || 800) * k);
    canvas.height = Math.round((img.naturalHeight || 600) * k);
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

interface Saved { id: string; title: string; prompt: string; mode: string; stage: 'plan' | 'design'; parts: number; updatedAt: string }
const PENDING = 'teardown-lab:building';
const newId = () => `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
import { type ConnectionKind, type Part, type Teardown, type Vec3 } from './lib/types';

interface Status { hasKey: boolean; model: string; stored?: number; hosted?: boolean; locked?: boolean; rea: ReaStatus }
type Tab = TabId;

// The work views load on first use, so the app opens fast; React keeps the current view on screen
// while the next one loads (see goTab), so switching never flashes an empty panel.
const Architecture = lazy(() => import('./components/Architecture'));
const BareBoard = lazy(() => import('./components/BareBoard'));
const BomTable = lazy(() => import('./components/BomTable'));
const Designer = lazy(() => import('./components/Designer'));
const Firmware = lazy(() => import('./components/Firmware'));
const FitMould = lazy(() => import('./components/FitMould'));
const Guide = lazy(() => import('./components/Guide'));
const PowerTree = lazy(() => import('./components/PowerTree'));
const Simulation = lazy(() => import('./components/Simulation'));
const Simulator = lazy(() => import('./components/Simulator'));

/** Shown only the first time a view's code loads. */
function ViewSkeleton() {
  return (
    <div className="view-skeleton" role="status" aria-label="Loading the view">
      <span /><span /><span />
    </div>
  );
}

/** The views, shown on the rail as an icon over a short name; the full name is the accessible label. */
const TABS: { id: Tab; label: string; short: string; icon: LucideIcon; group: number }[] = [
  { id: 'view', label: 'Exploded view', short: 'Model', icon: Box, group: 1 },
  { id: 'design', label: 'Design', short: 'Design', icon: Move3d, group: 1 },
  { id: 'run', label: 'Simulator', short: 'Operate', icon: Gamepad2, group: 1 },
  { id: 'arch', label: 'Architecture', short: 'Blocks', icon: Network, group: 2 },
  { id: 'board', label: 'Bare board', short: 'Board', icon: CircuitBoard, group: 2 },
  { id: 'fit', label: 'Fit and mould', short: 'Fit', icon: Package, group: 2 },
  { id: 'power', label: 'Power tree', short: 'Power', icon: Zap, group: 3 },
  { id: 'sim', label: 'Parameters', short: 'Params', icon: SlidersHorizontal, group: 3 },
  { id: 'bom', label: 'Bill of materials', short: 'BOM', icon: Table2, group: 3 },
  { id: 'firmware', label: 'Firmware', short: 'Code', icon: Cpu, group: 3 },
  { id: 'make', label: 'Make', short: 'Make', icon: Hammer, group: 4 },
  { id: 'guide', label: 'Guide', short: 'Guide', icon: BookOpen, group: 4 },
];

const DEFAULT_KINDS: Record<ConnectionKind, boolean> = {
  power: true, ground: true, signal: true, rf: true, mechanical: false,
};
const START_KINDS: Record<ConnectionKind, boolean> = { ...DEFAULT_KINDS, ground: false };

const EXAMPLES = [
  'I need a robot',
  'A plant monitor that beeps when the soil is dry',
  'A bedside sound machine with a volume knob',
  'A desk fan with a USB-C plug and one button',
];


/** A request to the Lab from Industriverse I to M: open a saved project (#project=<id>[:tab]), the sample
 *  (#sample[:tab]) or the start screen (#start). n counts up, so the same request can be made twice. */
export type LabRequest = { hash: string; n: number };
export type LabProps = {
  /** What to open. */
  request?: LabRequest;
  /** The view the site's Teardown tabs ask for (Model, Power, BOM…). */
  tab?: Tab;
  /** Counts up on every tab pick, so picking the tab already shown brings the Lab back to it. */
  tabKey?: number;
  /** Called when the Lab moves to another view itself (a link in the agent, the stages), so the site's tab follows. */
  onTab?: (tab: Tab) => void;
  /** False while another page of the site is showing: the Lab keeps its state but draws nothing. */
  active?: boolean;
  /** Told whenever the open teardown changes (opened, edited, closed), so the site can hand it on. */
  onOpen?: (open: LabOpen | null) => void;
  /** The Lab's own bar (product, stages, saved, Export, New project). Off inside the site, whose page heading
   *  and flow bar carry those; on when the Lab runs on a page of its own. */
  ownBar?: boolean;
  /** Told what the site can do with the open product: export it, start a new one, and its saved state. */
  onApi?: (api: LabApi) => void;
};
/** The open product's plan before it has a design: its title, whether it can be built now, and whether it is building. */
export type LabPlan = { title: string; ready: boolean; building: boolean; error: string };
export type LabApi = { exportAs: (kind: ExportKind) => void; newProject: () => void; saveNote: string; working: string; hasBoards: boolean; plan: LabPlan | null; build: () => void };
/** The teardown the Lab has open: a saved project's id, or 'sample' for the built-in sample. */
export type LabOpen = { id: string; title: string; mode: string; td: Teardown | null };

export default function App({ request, tab: askedTab, tabKey, onTab, active = true, onOpen, ownBar = false, onApi }: LabProps = {}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [statusFailed, setStatusFailed] = useState(false);
  const [td, setTd] = useState<Teardown | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('view');
  // A view switch is a transition: the rail answers at once, the old view stays until the new one is ready.
  const [switching, startSwitch] = useTransition();
  const [pendingTab, setPendingTab] = useState<Tab | null>(null);
  const goTab = useCallback((id: Tab) => {
    setPendingTab(id);
    startSwitch(() => setTab(id));
  }, []);
  const [explode, setExplode] = useState(0);
  const [playing, setPlaying] = useState(false);
  // The 3D model draws no wires (they cluttered it); the wire kinds and values stay for the views that read them.
  const [kinds] = useState(DEFAULT_KINDS);
  const [showValues] = useState(true);
  const [xray, setXray] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [project, setProject] = useState<Project | null>(null);
  const [mode, setMode] = useState<'design' | 'teardown' | 'board'>('design');
  const [importError, setImportError] = useState('');
  // The model as it stands while a team of agents is still building it.
  const [live, setLive] = useState<Teardown | null>(null);
  const [liveZones, setLiveZones] = useState<{ id: string; name: string; center: Vec3; size: Vec3 }[]>([]);
  const [side, setSide] = useState<'agent' | 'details' | 'tool'>('agent');
  const [partsOpen, setPartsOpen] = useState(false);
  const [toolSlot, setToolSlot] = useState<HTMLDivElement | null>(null);
  // The design editor and the simulator put their controls in the right panel, under a tab of their own.
  const toolTab = tab === 'design' ? 'Edit' : tab === 'run' ? 'Operate' : null;
  const toolRef = useRef(toolTab);
  toolRef.current = toolTab;
  useEffect(() => {
    if (toolTab) setSide('tool');
    else setSide((s) => (s === 'tool' ? 'agent' : s));
  }, [toolTab]);
  // Picking a part opens it in the right panel: its edit fields on those views, otherwise its details.
  const lastPicked = useRef<string | null>(null);
  useEffect(() => {
    if (selectedId && selectedId !== lastPicked.current) setSide(toolRef.current ? 'tool' : 'details');
    lastPicked.current = selectedId;
  }, [selectedId]);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [saveNote, setSaveNote] = useState('');
  const refreshSaved = useCallback(() => {
    apiFetch('/api/projects').then((r) => (r.ok ? r.json() : { projects: [] })).then((j) => setSaved(j.projects ?? [])).catch(() => {});
  }, []);
  useEffect(refreshSaved, [refreshSaved]);
  const patch = useCallback((p: Partial<Project>) => setProject((prev) => (prev ? { ...prev, ...p } : prev)), []);
  const [, setError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  // Design edits: the teardown as it was opened, and the steps back to it.
  const [original, setOriginal] = useState<Teardown | null>(null);
  const [history, setHistory] = useState<Teardown[]>([]);
  const exportRef = useRef<HTMLDivElement>(null);
  const explodeRef = useRef(explode);
  explodeRef.current = explode;

  // Ask the Lab's server whether the agent can run. Asked on load, again every 8 s while the server is not
  // answering (so starting it is enough, no reload), and again whenever Start is pressed while the agent is off.
  const checkStatus = useCallback(() => {
    apiFetch('/api/status')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((s: Status) => { setHosted(Boolean(s.hosted)); setStatus(s); setStatusFailed(false); if (s.hosted) refreshSaved(); })
      .catch(() => setStatusFailed(true));
  }, [refreshSaved]);
  useEffect(checkStatus, [checkStatus]);
  useEffect(() => {
    if (!statusFailed) return;
    const t = window.setInterval(checkStatus, 8000);
    return () => window.clearInterval(t);
  }, [statusFailed, checkStatus]);
  const wasFailed = useRef(false);
  useEffect(() => { if (wasFailed.current && !statusFailed) refreshSaved(); wasFailed.current = statusFailed; }, [statusFailed, refreshSaved]);

  // Animate the explode slider when Play is pressed.
  useEffect(() => {
    if (!playing) return;
    const from = explodeRef.current;
    const to = from > 0.5 ? 0 : 1;
    const t0 = performance.now();
    // Reduced motion: the model jumps straight to the end state.
    const dur = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1300;
    let raf = 0;
    const step = (now: number) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      const eased = 1 - Math.pow(2, -9 * k);
      setExplode(k >= 1 ? to : from + (to - from) * eased);
      if (k < 1) raf = requestAnimationFrame(step);
      else setPlaying(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => {
    if (!exportOpen) return;
    const close = (ev: Event) => {
      if (ev instanceof KeyboardEvent ? ev.key === 'Escape' : !exportRef.current?.contains(ev.target as Node)) {
        setExportOpen(false);
      }
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', close);
    };
  }, [exportOpen]);

  const edit = useCallback((next: Teardown) => {
    setTd((prev) => {
      if (prev && prev !== next) setHistory((h) => [...h.slice(-49), prev]);
      return next;
    });
  }, []);
  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length) setTd(h[h.length - 1]);
      return h.slice(0, -1);
    });
  }, []);

  const open = useCallback((next: Teardown) => {
    setTd(next);
    setOriginal(next);
    setHistory([]);
    setSelectedId(null);
    setTab('view');
    setExplode(0);
    setResetSignal((n) => n + 1);
    setPlaying(true);
  }, []);

  const post = useCallback(async (url: string, body: unknown) => {
    try {
      const res = await apiFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `The server answered ${res.status}.`);
      return json;
    } catch (err) {
      throw new Error(
        err instanceof TypeError
          ? 'The local server is not reachable. Start it with “npm run dev” and try again.'
          : err instanceof Error ? err.message : 'That did not work.',
      );
    }
  }, []);

  /** Swarm build: reads the stream of events and grows the live model as each agent finishes. */
  const buildWithSwarm = useCallback(async (description: string, title: string): Promise<{ teardown: Teardown; cached: boolean }> => {
    const res = await apiFetch('/api/build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description }) })
      .catch(() => { throw new Error('The local server is not reachable. Start it with “npm run dev” and try again.'); });
    if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error || `The server answered ${res.status}.`);
    type Zone = { id: string; name: string; center: Vec3; size: Vec3 };
    let zones: Zone[] = [];
    const done = new Map<string, Part[]>();
    let shell: Teardown | null = null;
    const redraw = () => {
      if (!shell) return;
      // A sub-assembly still being designed is drawn as a ghost box where it will go.
      const ghosts: Part[] = zones.filter((z) => !done.has(z.id)).map((z) => ({
        id: `ghost-${z.id}`, name: `${z.name} (being designed)`, category: 'enclosure', qty: 1, function: '', confidence: 'assumed',
        evidence: '', shape: 'box', size: z.size, position: z.center, explode: [0, 0, 0], color: '#8f8a7f',
      }));
      setLive({ ...shell, parts: [...[...done.values()].flat(), ...ghosts] });
    };
    const num3 = (v: unknown, d: Vec3): Vec3 => (Array.isArray(v) && v.length >= 3 && v.every((n) => Number.isFinite(n)) ? [v[0], v[1], v[2]] : d);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() ?? '';
      for (const chunk of chunks) {
        const line = chunk.split('\n').find((l) => l.startsWith('data: '));
        if (!line) continue;
        const ev = JSON.parse(line.slice(6));
        if (ev.type === 'status') patch({ note: ev.text });
        if (ev.type === 'layout') {
          zones = (ev.zones as Zone[]).map((z) => ({ ...z, center: num3(z.center, [0, 0, 0]), size: num3(z.size, [20, 20, 20]).map((n) => Math.max(1, Math.abs(n))) as Vec3 }));
          shell = {
            product: { name: title, category: '', summary: '', dimensionsMm: num3(ev.product?.dimensionsMm, [100, 100, 50]) },
            parts: [], connections: [], unknowns: [], verifySteps: [], safety: [],
            meta: { source: 'claude', createdAt: new Date().toISOString() },
          };
          setLiveZones(zones);
          patch({ zones: zones.map((z) => ({ id: z.id, name: z.name, status: 'wait', parts: 0 })), note: 'The agents have their briefs' });
          redraw();
        }
        if (ev.type === 'zone-start' || ev.type === 'zone-done' || ev.type === 'zone-failed') {
          if (ev.type === 'zone-done') { done.set(ev.id, ev.parts as Part[]); redraw(); }
          if (ev.type === 'zone-failed') { done.set(ev.id, []); redraw(); }
          const status = ev.type === 'zone-start' ? 'work' : ev.type === 'zone-done' ? 'done' : 'failed';
          setProject((prev) => (prev ? { ...prev, zones: prev.zones?.map((z) => (z.id === ev.id ? { ...z, status, parts: ev.parts?.length ?? z.parts } : z)) } : prev));
        }
        if (ev.type === 'error') throw new Error(ev.message);
        if (ev.type === 'done') return { teardown: ev.teardown as Teardown, cached: Boolean(ev.cached) };
      }
    }
    throw new Error('The connection closed before the build finished. Press “Try again”: the work so far is kept on the server.');
  }, [patch]);

  /** Design step: build the full model, from a plan or from photos of a real product. */
  const design = useCallback(async (p: Project) => {
    setBusy(true);
    setError('');
    setProject({ ...p, phase: 'designing', since: Date.now(), error: '', zones: undefined, note: undefined });
    setLive(null);
    // Remember the build in progress, so a reload or a closed tab picks it up again.
    try { localStorage.setItem(PENDING, JSON.stringify({ ...p, images: [], zones: undefined, note: undefined })); } catch { /* storage is optional */ }
    try {
      let description = p.prompt;
      let images = p.images;
      let board: unknown;
      if (p.board) {
        // The model gets the measured data as text and a picture of the board to read.
        const { svgTop, svgBottom, ...facts } = p.board;
        void svgBottom;
        // Claude gets the app's reading of each footprint; the raw pad lists stay here.
        board = { ...facts, components: facts.components.map(({ padList, ...c }) => { void padList; return { ...c, guess: guessLabel({ ...c, padList }, p.board!) }; }) };
        const png = svgTop ? await svgToPng(svgTop) : null;
        images = png ? [png] : [];
      }
      if (p.mode === 'design' && p.brief) {
        const b = p.brief;
        description = [
          `Idea: ${p.prompt}`,
          `Product: ${b.title}. ${b.understanding}`,
          'Choices made by the user:',
          ...b.questions.map((q) => `- ${q.question} ${p.answers[q.id] ?? q.assumed}`),
          'Requirements:', ...b.requirements.map((r) => `- ${r}`),
          'Blocks:', ...b.blocks.map((x) => `- ${x.name}: ${x.role}${x.parts ? ` (${x.parts})` : ''}`),
        ].join('\n');
      }
      // A new product is built by a team of agents in parallel. A real product or a board is one careful pass.
      const json = p.mode === 'design' && !p.board
        ? await buildWithSwarm(description, p.brief?.title ?? p.prompt.slice(0, 60))
        : await post('/api/analyze', { description, images, design: p.mode !== 'teardown', board });
      open(json.teardown as Teardown);
      setLive(null);
      patch({ phase: 'ready', fromStore: Boolean(json.cached) });
    } catch (err) {
      patch({ phase: 'error', error: (err as Error).message });
    } finally {
      try { localStorage.removeItem(PENDING); } catch { /* storage is optional */ }
      setBusy(false);
    }
  }, [buildWithSwarm, open, patch, post]);

  // A build that was running when the page closed or reloaded: join it again. The server kept
  // working, so this replays what is done and carries on, or returns the stored result at once.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !status?.hasKey) return;
    resumed.current = true;
    try {
      const raw = localStorage.getItem(PENDING);
      if (!raw) return;
      const p = JSON.parse(raw) as Project;
      if (p?.id && (p.brief || p.board || p.mode === 'teardown')) void design(p);
    } catch { /* nothing to resume */ }
  }, [status, design]);

  /** Brainstorm step: questions and a plan for a new idea. Photos mean a real product, so that goes straight to design. */
  const start = useCallback(async (text: string, images: string[], as: 'design' | 'teardown' | 'board' = mode) => {
    const p: Project = {
      id: newId(), mode: as, prompt: text, images, phase: 'briefing', brief: null, answers: {}, since: Date.now(), error: '', turns: [],
    };
    setTd(null);
    setSelectedId(null);
    setSide('agent');
    if (as === 'teardown' || images.length > 0) {
      void design({ ...p, mode: 'teardown' });
      return;
    }
    setProject(p);
    setBusy(true);
    try {
      const json = await post('/api/brief', { idea: text });
      patch({ phase: 'plan', brief: json.brief as Brief, fromStore: Boolean(json.cached) });
    } catch (err) {
      patch({ phase: 'error', error: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }, [design, mode, patch, post]);

  /** A Gerber set or KiCad board the user has: read it, then offer to design the housing. */
  const importBoard = useCallback(async (files: File[], note: string) => {
    if (!files.length) return;
    setBusy(true);
    setImportError('');
    try {
      const form = new FormData();
      files.forEach((f) => form.append('files', f, f.name));
      const res = await apiFetch('/api/board-import', { method: 'POST', body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `The server answered ${res.status}.`);
      const board = json.board as ImportedBoard;
      setSide('agent');
      setProject({
        id: newId(), mode: 'board', board, prompt: note || `Design a housing for my board (${board.name}).`, images: [],
        phase: 'plan', brief: null, answers: {}, since: Date.now(), error: '', turns: [],
      });
      // Every footprint becomes a 3D part straight away, recognised from its pads. No tokens.
      open(boardDesign(board));
    } catch (err) {
      setImportError(err instanceof TypeError ? 'The local server is not reachable. Start it with “npm run dev”.' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }, [open]);

  /** A change asked for in the chat, once a design exists. */
  const refine = useCallback(async (text: string, images: string[]) => {
    if (!td) return;
    const say = (who: 'you' | 'agent', line: string) => setProject((prev) => {
      const base: Project = prev ?? {
        id: newId(), mode: 'teardown', prompt: td.product.name, images: [], phase: 'ready', brief: null, answers: {}, since: Date.now(), error: '', turns: [],
      };
      return { ...base, since: who === 'you' ? Date.now() : base.since, turns: [...base.turns, { who, text: line }] };
    });
    say('you', text || 'See the photos.');
    setBusy(true);
    try {
      const json = await post('/api/analyze', { instruction: text, images, previous: { ...td, meta: undefined } });
      const next = { ...(json.teardown as Teardown), firmware: td.firmware };
      setTd(next);
      setOriginal(next);
      setHistory([]);
      setSelectedId((id) => (next.parts.some((x) => x.id === id) ? id : null));
      const diff = next.parts.length - td.parts.length;
      say('agent', `Done. The design now has ${next.parts.length} part lines${diff ? ` (${diff > 0 ? '+' : ''}${diff})` : ''} and ${next.connections.length} connections. The checks have been re-run.`);
    } catch (err) {
      say('agent', `That did not work: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }, [post, td]);

  const checks = useMemo(() => (td ? validate(td) : []), [td]);

  // A cursor for each agent in the swarm, over the piece it is building. When every builder is
  // done, an integrator cursor hops between the pieces while it wires them together.
  const zoneStates = project?.zones;
  const cursors = useMemo<AgentCursor[]>(() => {
    if (!live || !zoneStates?.length) return [];
    const short = (name: string) => name.split(/[\s,]+/).filter((w) => !/^(and|the|of|with|for|&)$/i.test(w)).slice(0, 2).join(' ');
    const list: AgentCursor[] = liveZones.flatMap((z, i) => {
      const st = zoneStates.find((s) => s.id === z.id)?.status ?? 'wait';
      if (st === 'done' || st === 'failed') return [];
      return [{ id: z.id, name: short(z.name), color: AGENT_COLORS[i % AGENT_COLORS.length], mode: st === 'work' ? 'work' as const : 'wait' as const, center: z.center, size: z.size }];
    });
    if (zoneStates.every((s) => s.status === 'done' || s.status === 'failed')) {
      list.push({ id: 'integrator', name: 'Wiring', color: '#c4421c', mode: 'roam', center: [0, 0, 0], size: [1, 1, 1], stops: liveZones.map((z) => z.center) });
    }
    return list;
  }, [live, liveZones, zoneStates]);

  // Save the project a moment after anything changes: plan, answers, design, edits, chat.
  // Photos are left out to keep the file small. Opening a project is not a change: what was
  // last loaded or saved is remembered, and the same content is never written again.
  const lastSaved = useRef('');
  const contentKey = (p: Project, t: Teardown | null, o: Teardown | null) =>
    JSON.stringify([p.id, p.prompt, p.brief, p.answers, p.turns, p.board?.name ?? null, t, o]);
  useEffect(() => {
    if (!project || (!project.brief && !project.board && !td) || project.phase === 'briefing' || project.phase === 'designing') return;
    const key = contentKey(project, td, original);
    if (key === lastSaved.current) return;
    const t = window.setTimeout(() => {
      lastSaved.current = key;
      setSaveNote('Saving…');
      apiFetch(`/api/projects/${project.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: td?.product.name ?? project.brief?.title ?? (project.board ? `Housing for ${project.board.name}` : project.prompt.slice(0, 60)),
          project: { ...project, images: [], error: '' },
          teardown: td,
          original,
        }),
      })
        .then((r) => setSaveNote(r.ok ? 'Saved' : 'Not saved'))
        .catch(() => setSaveNote('Not saved'));
    }, 700);
    return () => window.clearTimeout(t);
  }, [project, td, original]);

  const openSaved = useCallback(async (id: string) => {
    try {
      const res = await apiFetch(`/api/projects/${id}`);
      if (!res.ok) throw new Error();
      const doc = await res.json() as { project: Project | null; teardown: Teardown | null; original: Teardown | null };
      const next = doc.teardown;
      const loaded = doc.project ? { ...doc.project, id, images: [], phase: next ? 'ready' as const : 'plan' as const, error: '', fromStore: true } : null;
      if (loaded) lastSaved.current = contentKey(loaded, next, doc.original ?? next);
      setProject(loaded);
      setTd(next);
      setOriginal(doc.original ?? next);
      setHistory([]);
      setSelectedId(null);
      setExplode(0);
      setTab(next ? 'view' : 'plan');
      setSide('agent');
      setSaveNote('Saved');
    } catch {
      setSaveNote('That project could not be opened.');
    }
  }, []);

  // Requests from the site (its Teardowns page, Home, Search and jump): #project=<id>[:tab] opens a saved
  // project, #sample[:tab] the sample, #start the start screen. Followed once the API has answered, so a
  // hosted copy already knows to read projects from this browser.
  const statusKnown = Boolean(status) || statusFailed;
  const followed = useRef(-1);
  useEffect(() => {
    if (!statusKnown || !request || request.n === followed.current) return;
    followed.current = request.n;
    const tabOf = (t?: string) => { if (TABS.some((x) => x.id === t) || t === 'plan') goTab(t as Tab); };
    const project = /^#project=([a-z0-9][a-z0-9-]{5,63})(?::(\w+))?$/.exec(request.hash);
    const sample = /^#sample(-speaker)?(?::(\w+))?$/.exec(request.hash);
    if (project) {
      void openSaved(project[1]).then(() => tabOf(project[2]));
    } else if (sample) {
      setProject(null);
      setLive(null);
      setSaveNote('');
      open(sample[1] ? SPEAKER_SAMPLE : SAMPLE);
      tabOf(sample[2]);
    } else if (request.hash === '#start') {
      setTd(null);
      setLive(null);
      setProject(null);
      setSaveNote('');
      refreshSaved();
    }
  }, [statusKnown, request, openSaved, open, refreshSaved, goTab]);

  // The site's Teardown tabs are this app's views: a tab picked there opens here, and a view opened here
  // (from the agent, the stages or Make) moves the site's tab.
  useEffect(() => { if (askedTab && askedTab !== tab) goTab(askedTab); }, [askedTab, tabKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onTab?.(tab); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  // The open teardown, for the site's hand-offs (boards to Engineering, the BOM to Supply) and its Route chip.
  useEffect(() => {
    const id = project?.id ?? (td ? 'sample' : null);
    onOpen?.(id ? { id, title: td?.product.name ?? project?.brief?.title ?? 'New project', mode: project?.mode ?? 'teardown', td } : null);
  }, [td, project?.id, project?.brief?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  const closeProject = () => { setTd(null); setLive(null); setProject(null); setError(''); setSaveNote(''); refreshSaved(); };

  const [working, setWorking] = useState('');
  const exportAs = (kind: ExportKind) => {
    if (!td) return;
    const base = slug(td.product.name);
    if (kind === 'everything' || kind === 'report') {
      setExportOpen(false);
      if (working) return;
      // Loaded only when asked for: the PDF library is large.
      setWorking(kind === 'report' ? 'Writing the product report' : 'Preparing the download');
      void (async () => {
        try {
          if (kind === 'report') {
            const { buildReport } = await import('./lib/report');
            downloadBytes(`${base}-report.pdf`, await buildReport(td), 'application/pdf');
          } else {
            const { buildEverything } = await import('./lib/exportAll');
            const out = await buildEverything(td, setWorking);
            downloadBytes(out.name, out.bytes, 'application/zip');
          }
        } catch (err) {
          console.error('[export]', err);
          window.alert(`The download could not be made: ${(err as Error).message}`);
        } finally {
          setWorking('');
        }
      })();
      return;
    }
    if (kind === 'step') download(`${base}.step`, buildStep(td, 0), 'model/step');
    if (kind === 'step-exploded') download(`${base}-exploded.step`, buildStep(td, 1), 'model/step');
    if (kind === 'blender') download(`${base}-blender.py`, buildBlenderScript(td), 'text/x-python');
    if (kind === 'gerber') {
      const files = boards(td).flatMap((b, _i, all) =>
        buildGerberSet(b, td.product.name).map((f) => (all.length > 1 ? { ...f, name: `${slug(b.part.refDes ?? b.part.id)}/${f.name}` } : f)),
      );
      downloadBytes(`${base}-gerbers.zip`, zip(files), 'application/zip');
    }
    if (kind === 'pcb-project') downloadBytes(`${base}-pcb-project.zip`, zip(buildPcbProject(td, boards(td))), 'application/zip');
    if (kind === 'bom') download(`${base}-bom.csv`, buildBomCsv(td), 'text/csv');
    if (kind === 'components') download(`${base}-components.csv`, buildComponentsCsv(td), 'text/csv');
    if (kind === 'board-components') { const csv = buildBoardComponentsCsv(td); if (csv) download(`${base}-board-components.csv`, csv, 'text/csv'); }
    if (kind === 'bom-xlsx') {
      void import('./lib/exportXlsx').then(({ buildBomWorkbook }) => buildBomWorkbook(td)).then((bytes) =>
        downloadBytes(`${base}-bom.xlsx`, bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
    }
    if (kind === 'json') download(`${base}-teardown.json`, JSON.stringify(td, null, 2), 'application/json');
    setExportOpen(false);
  };

  // What the site can do with the open product (its page heading carries Export and the flow bar New).
  const agentOn = Boolean(status?.hasKey) && !status?.locked;
  const canBuild = Boolean(project?.brief) && (project?.phase === 'plan' || project?.phase === 'error') && agentOn;
  const buildPlan = () => { if (project && canBuild) void design(project); };
  const apiRef = useRef({ exportAs, closeProject, buildPlan });
  apiRef.current = { exportAs, closeProject, buildPlan };
  useEffect(() => {
    onApi?.({
      exportAs: (kind) => apiRef.current.exportAs(kind),
      newProject: () => apiRef.current.closeProject(),
      saveNote: td || project ? saveNote || (project ? 'Not saved yet' : 'Sample, not saved') : '',
      working,
      hasBoards: Boolean(td?.parts.some((p) => p.category === 'pcb')),
      plan: !td && project?.brief && ['plan', 'designing', 'error'].includes(project.phase)
        ? { title: project.brief.title, ready: canBuild, building: project.phase === 'designing', error: project.phase === 'error' ? project.error : '' }
        : null,
      build: () => apiRef.current.buildPlan(),
    });
  }, [td, project, saveNote, working, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const canAnalyse = agentOn;
  const onThisComputer = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
  // Why Start cannot run, said right under it (with the way on: the sample needs no agent).
  const sample = <button type="button" className="link-btn" onClick={() => open(SAMPLE)}>Open the sample</button>;
  const offReason = statusFailed
    ? (onThisComputer
      ? <>The agent is off: the Lab's server is not running on this computer. Stop the site and start it again with <code>npm run dev</code> (it now starts the server too), or run <code>npm run server</code> in a second terminal. Start works a few seconds after the server is up, no reload needed. {sample} works without it.</>
      : <>The agent is off: this site's API is not answering. {sample} works without it. If you run this site, check the deployment logs.</>)
    : !status
      ? <>Checking the agent…</>
      : status.locked
        ? <>The agent is off on this site: no access code is set, so nobody can spend its Claude credit. The owner adds <code>APP_PASSWORD</code> in the hosting settings and redeploys; visitors then enter that code once. {sample} or a saved project works now.</>
        : !status.hasKey
          ? (onThisComputer
            ? <>The agent is off: no Claude key is set. Put <code>LAB_ANTHROPIC_API_KEY=…</code> in <code>.env</code> and restart. {sample} works without it.</>
            : <>The agent is off: no Claude key is set on this site. The owner adds <code>LAB_ANTHROPIC_API_KEY</code> in the hosting settings and redeploys. {sample} works without it.</>)
          : null;

  // Another page of the site is showing: keep every bit of state above, draw nothing (no 3D loop, no keys).
  if (!active) return null;

  return (
    <div className={`app${ownBar && (td || project) ? '' : ' no-bar'}`}>
      {ownBar && (td || project) && (<header className="td-topbar">
        {(td || project) && (
          <p className="topbar-product" title={td?.product.name ?? project?.brief?.title}>{td?.product.name ?? project?.brief?.title ?? 'New project'}</p>
        )}
        {(td || project) && (
          <ol className="stages" aria-label="Stage">
            {([
              [project?.board ? 'Board' : 'Describe', !td, Boolean(project?.brief || project?.board), () => goTab('plan')],
              ['Design', Boolean(td) && tab !== 'make' && tab !== 'plan', Boolean(td), () => goTab('view')],
              ['Making cost', Boolean(td) && tab === 'make', Boolean(td), () => goTab('make')],
            ] as const).map(([label, current, enabled, go], i) => (
              <li key={label}>
                <button type="button" aria-current={current || (i === 0 && tab === 'plan') ? 'step' : undefined} disabled={!enabled || !td} onClick={go}>
                  <span className="td-num">{i + 1}</span>{label}
                </button>
              </li>
            ))}
          </ol>
        )}
        <div className="topbar-actions">
          {(td || project) && <span className="save-note" role="status">{saveNote || (project ? 'Not saved yet' : 'Sample, not saved')}</span>}
          {working && <span className="save-note" role="status">{working}…</span>}
          {td && (
            <div className="td-menu" ref={exportRef}>
              <button
                type="button"
                className="btn"
                aria-haspopup="menu"
                aria-expanded={exportOpen}
                onClick={() => setExportOpen((v) => !v)}
              >
                <Download size={15} />
                Export
                <ChevronDown size={14} />
              </button>
              {exportOpen && (
                <div className="menu-pop" role="menu">
                  <button type="button" role="menuitem" onClick={() => exportAs('everything')}>
                    <span><strong>Everything</strong>: report, CAD, boards, data</span><span className="ext">.zip</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => exportAs('report')}>
                    <span>Product report</span><span className="ext">.pdf</span>
                  </button>
                  <hr className="menu-rule" />
                  <button type="button" role="menuitem" onClick={() => exportAs('step')}>
                    <span>CAD model, assembled</span><span className="ext">.step</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => exportAs('step-exploded')}>
                    <span>CAD model, exploded</span><span className="ext">.step</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => exportAs('blender')}>
                    <span>Blender scene, realistic render</span><span className="ext">.py</span>
                  </button>
                  {td.parts.some((p) => p.category === 'pcb') && (
                    <button type="button" role="menuitem" onClick={() => exportAs('gerber')}>
                      <span>Gerber set, all boards</span><span className="ext">.zip</span>
                    </button>
                  )}
                  <button type="button" role="menuitem" onClick={() => exportAs('bom-xlsx')}>
                    <span>Bill of materials, all sheets</span><span className="ext">.xlsx</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => exportAs('bom')}>
                    <span>Bill of materials</span><span className="ext">.csv</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => exportAs('components')}>
                    <span>Component details</span><span className="ext">.csv</span>
                  </button>
                  {td.parts.some((p) => p.category === 'pcb') && (
                    <button type="button" role="menuitem" onClick={() => exportAs('board-components')}>
                      <span>Board components</span><span className="ext">.csv</span>
                    </button>
                  )}
                  <button type="button" role="menuitem" onClick={() => exportAs('json')}>
                    <span>Teardown data</span><span className="ext">.json</span>
                  </button>
                </div>
              )}
            </div>
          )}
          {(td || project) && (
            <button type="button" className="btn" onClick={closeProject} disabled={busy && !td}>
              <Plus size={15} />
              New project
            </button>
          )}
        </div>
      </header>)}

      {!td && !project ? (
        <main className="start">
          <section className="start-form">
            <h1>What do you want to build?</h1>
            <p className="start-lede">
              Say it in a sentence. The agent asks what it needs to know, plans it, designs the parts, the board and the
              housing, checks the result, and hands you the files to make it.
            </p>

            <div className="kinds" role="group" aria-label="What to do">
              <button type="button" className="td-chip" aria-pressed={mode === 'design'} onClick={() => setMode('design')}>Design something new</button>
              <button type="button" className="td-chip" aria-pressed={mode === 'teardown'} onClick={() => setMode('teardown')}>Take apart a product I have</button>
              <button type="button" className="td-chip" aria-pressed={mode === 'board'} onClick={() => setMode('board')}>Make a housing for my board</button>
            </div>

            {mode === 'board' && (
              <form
                className="intake intake-start"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const data = new FormData(ev.currentTarget);
                  void importBoard(data.getAll('files').filter((f): f is File => f instanceof File && f.size > 0), String(data.get('note') ?? '').trim());
                }}
              >
                <label className="field-label" htmlFor="board-files">Your board files</label>
                <input id="board-files" name="files" type="file" multiple required accept=".zip,.gbr,.ger,.pho,.art,.gtl,.gbl,.gts,.gbs,.gto,.gbo,.gtp,.gbp,.gko,.gm1,.gml,.cmp,.sol,.stc,.sts,.plc,.pls,.drd,.dri,.drl,.xln,.exc,.txt,.csv,.pos,.kicad_pcb" />
                <p className="hint">
                  A Gerber set (the files, or the .zip you would send to a board house) or a KiCad board file
                  (<code>.kicad_pcb</code>). A placement file in the same upload names the parts.
                </p>
                <label className="field-label" htmlFor="board-note">Anything the housing must do (optional)</label>
                <textarea id="board-note" name="note" rows={2} placeholder="For example: wall mounted, splash proof, the USB port must be reachable from the side." />
                <div className="intake-actions">
                  <span />
                  <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Reading…' : 'Read the board'}</button>
                </div>
                {importError && <p className="error" role="alert">{importError}</p>}
              </form>
            )}

            {mode !== 'board' && <Intake
              key={mode}
              variant="start"
              busy={busy}
              canAnalyse={canAnalyse}
              onSubmit={(t, imgs) => void start(t, imgs)}
              offReason={offReason}
              onAgentOff={checkStatus}
              labels={mode === 'design'
                ? { field: 'Your idea', placeholder: 'For example: I need a small robot that follows a line on the floor.', submit: 'Start', hint: 'No photos needed. Add them only if you have a sketch or a product to copy the shape of.' }
                : { submit: 'Take it apart' }}
            />}

            {mode === 'design' && (
              <div className="examples">
                <span className="hint">Or try one:</span>
                {EXAMPLES.map((e) => (
                  <button key={e} type="button" className="td-chip" disabled={!canAnalyse || busy} onClick={() => void start(e, [], 'design')}>{e}</button>
                ))}
              </div>
            )}

            <ol className="start-steps">
              <li><strong>Describe (Teardown).</strong> The agent asks a few questions with ready answers and writes a plan: requirements, blocks, parts, risks. Under a minute.</li>
              <li><strong>Design (Engineering).</strong> It builds the 3D model, the board, the wiring and the controls, then runs electrical, fit, heat and battery checks. Several minutes.</li>
              <li><strong>Making cost (Supply).</strong> Cost by group and the files to make it: KiCad, a board house, CAD and Blender. Edit anything by hand or by asking.</li>
              <li><strong>Kept.</strong> Every result is stored on this computer. Reopening a project or repeating a request costs nothing.</li>
            </ol>

            {saved.length > 0 && (
              <section className="saved" aria-label="Your projects">
                <h2>Your projects</h2>
                <p className="hint">Stored on this computer. Opening one uses no tokens.</p>
                <ul>
                  {saved.map((p) => (
                    <li key={p.id}>
                      <button type="button" className="saved-open" data-id={p.id} onClick={() => void openSaved(p.id)}>
                        <strong>{p.title}</strong>
                        <span className="hint">
                          {p.stage === 'design' ? `Design, ${p.parts} parts` : 'Plan only'} · {new Date(p.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Delete ${p.title}`}
                        onClick={() => {
                          if (window.confirm(`Delete “${p.title}” from this computer? This cannot be undone.`)) {
                            void apiFetch(`/api/projects/${p.id}`, { method: 'DELETE' }).then(refreshSaved);
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {status?.hosted && !status.locked && status.hasKey && (
              <p className="hint">This is a hosted copy. The agent asks for the access code once. Your projects are kept in this browser.</p>
            )}
          </section>

          <section className="start-sample" aria-label="Sample teardown">
            <div className="start-sample-view">
              <Viewer3D
                td={SAMPLE}
                explode={0.8}
                selectedId={null}
                onSelect={(id) => { if (id) open(SAMPLE); }}
                kinds={START_KINDS}
                showValues={false}
                studioBoards
                xray
                resetSignal={0}
                autoRotate
              />
            </div>
            <div className="start-sample-foot">
              <p>
                <strong>Sample.</strong> {SAMPLE.product.name}, a reference model from public teardown reports: {SAMPLE.parts.length} part lines,{' '}
                {SAMPLE.connections.length} connections, {SAMPLE.parts.filter((p) => p.flex).length} flex cables.
              </p>
              <button type="button" className="btn" onClick={() => open(SAMPLE)}>Open the sample</button>
            </div>
          </section>
        </main>
      ) : (
        <main className={`bench${td ? '' : ' is-planning'}${td && partsOpen ? ' has-parts' : ''}`}>
          {td && (
            <nav className="rail" aria-label="Views">
              <button type="button" className="rail-btn" aria-pressed={partsOpen} onClick={() => setPartsOpen((v) => !v)} title="Show or hide the parts list">
                <ListTree size={18} aria-hidden="true" />
                <span>Parts</span>
              </button>
              <div className="rail-rule" aria-hidden="true" />
              <div className="rail-tabs" role="tablist" aria-orientation="vertical" aria-label="Views">
                {(project?.brief
                  ? [{ id: 'plan' as Tab, label: 'Plan', short: 'Plan', icon: ClipboardList, group: 0 }, ...TABS]
                  : project?.board ? [{ id: 'plan' as Tab, label: 'Your board', short: 'Your file', icon: FileUp, group: 0 }, ...TABS] : TABS
                ).map((t, i, list) => {
                  const Icon = t.icon;
                  return [
                    i > 0 && list[i - 1].group !== t.group && <div key={`rule-${t.id}`} className="rail-rule" aria-hidden="true" />,
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      className="rail-btn"
                      id={`tab-${t.id}`}
                      aria-label={t.label}
                      title={t.label}
                      aria-selected={tab === t.id}
                      aria-controls={`panel-${t.id}`}
                      aria-busy={switching && pendingTab === t.id ? true : undefined}
                      onClick={() => goTab(t.id)}
                    >
                      <Icon size={18} aria-hidden="true" />
                      <span aria-hidden="true">{t.short}</span>
                    </button>,
                  ];
                })}
              </div>
            </nav>
          )}
          {td && partsOpen && (
            <aside className="tray-parts" aria-label="Parts">
              <PartList td={td} selectedId={selectedId} onSelect={setSelectedId} />
            </aside>
          )}

          {!td ? (
            <div className={`bench-main bench-plan${live ? ' is-live' : ''}`}>
              {live ? (
                <div className="live">
                  <Viewer3D
                    td={live}
                    explode={0}
                    selectedId={null}
                    onSelect={() => {}}
                    kinds={{ power: false, ground: false, signal: false, rf: false, mechanical: false }}
                    showValues={false}
                    xray
                    resetSignal={0}
                    keepView
                    cursors={cursors}
                  />
                  <p className="live-note" role="status">
                    <strong>Building.</strong>{' '}
                    {project?.zones ? `${project.zones.filter((z) => z.status === 'done').length} of ${project.zones.length} sub-assemblies done, ${live.parts.filter((x) => !x.id.startsWith('ghost-')).length} parts so far.` : ''}{' '}
                    Grey boxes are pieces still being designed.
                  </p>
                </div>
              ) : project?.board ? (
                <BoardPreview board={project.board} designing={project.phase === 'designing'} />
              ) : project?.brief ? (
                <Plan brief={project.brief} td={null} designing={project.phase === 'designing'} error={project.phase === 'error' ? project.error : ''} onBuild={canBuild ? () => void design(project) : undefined} />
              ) : (
                <div className="tab-empty">
                  <h2>{project?.phase === 'error' ? 'That did not work' : project?.mode === 'teardown' ? 'Taking it apart' : 'Planning'}</h2>
                  <p>
                    {project?.phase === 'error'
                      ? 'See the message on the left.'
                      : project?.mode === 'teardown'
                        ? 'The 3D model, board and simulator open here when the analysis is done. It takes several minutes.'
                        : 'The plan appears here in under a minute.'}
                  </p>
                </div>
              )}
            </div>
          ) : (
          <div className="bench-main">
            <div className="td-panel view-enter" key={tab} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
              <Suspense fallback={<ViewSkeleton />}>
              {tab === 'view' && (
                <div className="stage">
                  <Viewer3D
                    td={td}
                    explode={explode}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    kinds={kinds}
                    showValues={showValues}
                    studioBoards
                    xray={xray}
                    resetSignal={resetSignal}
                  />
                  <div className="stage-controls">
                    <div className="explode">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={playing ? 'Pause' : explode > 0.5 ? 'Assemble' : 'Explode'}
                        onClick={() => setPlaying((p) => !p)}
                      >
                        {playing ? <Pause size={16} /> : <Play size={16} />}
                      </button>
                      <label htmlFor="explode-range">Explode</label>
                      <input
                        id="explode-range"
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={explode}
                        style={{ '--fill': `${explode * 100}%` } as CSSProperties}
                        onChange={(ev) => { setPlaying(false); setExplode(Number(ev.target.value)); }}
                      />
                      <output htmlFor="explode-range" className="td-num">{Math.round(explode * 100)}%</output>
                    </div>


                    <div className="toggles">
                      <button type="button" className="td-chip" aria-pressed={xray} onClick={() => setXray((v) => !v)}>
                        See-through housing
                      </button>
                      <button type="button" className="icon-btn" aria-label="Reset the view" onClick={() => setResetSignal((n) => n + 1)}>
                        <RotateCcw size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {tab === 'design' && (
                <Designer
                  td={td}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onChange={edit}
                  onUndo={undo}
                  canUndo={history.length > 0}
                  onReset={() => { if (original) edit(original); }}
                  canReset={Boolean(original) && td !== original}
                  toolSlot={toolSlot}
                />
              )}
              {tab === 'run' && <Simulator td={td} selectedId={selectedId} onSelect={setSelectedId} toolSlot={toolSlot} />}
              {tab === 'plan' && project?.brief && <Plan brief={project.brief} td={td} designing={false} />}
              {tab === 'plan' && project?.board && <BoardPreview board={project.board} designing={false} />}
              {tab === 'plan' && !project?.brief && !project?.board && (
                <p className="plan-none">No plan for this one. A plan comes from a new idea (questions, requirements, blocks and risks) or from your own board file; a product taken apart from photos goes straight to the design. Model shows it.</p>
              )}
              {tab === 'make' && <Make td={td} checks={checks} onOpen={goTab} onExport={exportAs} working={working} />}
              {tab === 'guide' && <Guide td={td} onOpen={goTab} />}
              {tab === 'arch' && <Architecture td={td} selectedId={selectedId} onSelect={setSelectedId} />}
              {tab === 'board' && <BareBoard td={td} selectedId={selectedId} onSelect={setSelectedId} />}
              {tab === 'fit' && <FitMould td={td} selectedId={selectedId} onSelect={setSelectedId} />}
              {tab === 'sim' && <Simulation td={td} selectedId={selectedId} onSelect={setSelectedId} />}
              {tab === 'power' && <PowerTree td={td} selectedId={selectedId} onSelect={setSelectedId} />}
              {tab === 'bom' && <BomTable td={td} selectedId={selectedId} onSelect={setSelectedId} />}
              {tab === 'firmware' && <Firmware td={td} rea={status?.rea ?? null} canGenerate={canAnalyse} onFirmware={(fw) => edit({ ...td, firmware: fw })} />}
              </Suspense>
            </div>
          </div>

          )}

          <aside className="side" aria-label={side === 'details' && td ? 'Details' : 'Agent'}>
            {td && (
              <div className="side-tabs" role="tablist" aria-label="Right panel">
                {toolTab && (
                  <button type="button" role="tab" aria-selected={side === 'tool'} onClick={() => setSide('tool')}>
                    {tab === 'design' ? <Move3d size={14} aria-hidden="true" /> : <Gamepad2 size={14} aria-hidden="true" />}{toolTab}
                  </button>
                )}
                <button type="button" role="tab" aria-selected={side === 'agent'} onClick={() => setSide('agent')}><MessageSquare size={14} aria-hidden="true" />Agent</button>
                <button type="button" role="tab" aria-selected={side === 'details'} onClick={() => setSide('details')}><Info size={14} aria-hidden="true" />Details</button>
              </div>
            )}
            {td && <div ref={setToolSlot} className="side-tool" hidden={!toolTab || side !== 'tool'} />}
            {side === 'tool' && toolTab ? null : side === 'details' && td ? (
              <Inspector key="details" td={td} selectedId={selectedId} onSelect={setSelectedId} />
            ) : (
              <Agent
                project={project}
                td={td}
                checks={checks}
                busy={busy}
                canAnalyse={canAnalyse}
                onAnswer={(id, option) => setProject((p) => (p ? { ...p, answers: { ...p.answers, [id]: option } } : p))}
                onBuild={() => { if (project) void design(project); }}
                onRefine={(t, imgs) => void refine(t, imgs)}
                onOpen={goTab}
                onRetry={() => { if (project) void (project.brief || project.board || project.mode === 'teardown' ? design(project) : start(project.prompt, project.images, 'design')); }}
              />
            )}
          </aside>
        </main>
      )}
    </div>
  );
}
