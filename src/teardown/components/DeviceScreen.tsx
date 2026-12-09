import { BatteryFull, Calculator, Camera, ChevronLeft, Clock, Cpu, Flashlight, Lock, Music, NotebookPen, Pause, Play, Send, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { deviceFacts, type ScreenAbility } from '../lib/abilities';
import { apiFetch } from '../lib/api';
import type { Teardown } from '../lib/types';

// The product's own screen, working, in the simulator: for a product that is used through a touchscreen (a phone,
// a tablet, a watch, a handheld) Operate draws this on the glass of the 3D model itself (Viewer3D pins the
// element to the display's face), with what such a device runs. Nothing runs by itself: the camera shows only
// in the Camera app and the speaker plays only when the Sound app (or the assistant) starts it. It is a generic environment drawn for this tool, not a copy of any vendor's
// system: a lock screen, a home screen, and apps that work on the simulated hardware (the torch lights the
// product's flash LED in 3D, the volume is the simulator's level, the side button on the model wakes and
// sleeps it). The assistant app is Claude, through the Lab's own server (server/teardown/assistant.mjs): it
// answers on the screen, knows the device's hardware from the teardown, and can operate the device.

export type AppId = 'home' | 'assistant' | 'camera' | 'calculator' | 'notes' | 'clock' | 'torch' | 'sound' | 'device' | 'battery';
export interface DeviceAction { action: 'open_app' | 'torch' | 'sound' | 'volume' | 'add_note' | 'lock'; app?: AppId; on?: boolean; level?: number; text?: string }

interface Props {
  td: Teardown;
  screen: ScreenAbility;
  on: boolean;
  /** 0 to 1: the simulator's level, which is this device's volume. */
  level: number;
  /** What the product draws now, in watts, from the simulator. */
  drawW: number;
  torch: boolean;
  /** The speaker is playing (started here or by the assistant), and whether the product has a speaker at all. */
  playing: boolean;
  canPlay: boolean;
  onPlay: (on: boolean) => void;
  onPower: (on: boolean) => void;
  onLevel: (level: number) => void;
  onTorch: (on: boolean) => void;
}

const APPS: { id: Exclude<AppId, 'home'>; label: string; icon: typeof Clock; tint: string }[] = [
  { id: 'assistant', label: 'Assistant', icon: Sparkles, tint: '#7a55e8' },
  { id: 'camera', label: 'Camera', icon: Camera, tint: '#3b4250' },
  { id: 'calculator', label: 'Calculator', icon: Calculator, tint: '#c8641e' },
  { id: 'notes', label: 'Notes', icon: NotebookPen, tint: '#b8911a' },
  { id: 'clock', label: 'Clock', icon: Clock, tint: '#1f2937' },
  { id: 'torch', label: 'Torch', icon: Flashlight, tint: '#0f766e' },
  { id: 'sound', label: 'Sound', icon: Music, tint: '#be185d' },
  { id: 'device', label: 'Device', icon: Cpu, tint: '#2563eb' },
  { id: 'battery', label: 'Battery', icon: BatteryFull, tint: '#2d7a4c' },
];
const pad = (n: number) => String(n).padStart(2, '0');

/** A four-function calculator on a display string, without eval. */
export function calcPress(state: { shown: string; acc: number | null; op: string | null; fresh: boolean }, key: string) {
  const s = { ...state };
  const apply = (a: number, b: number, op: string) => (op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b === 0 ? NaN : a / b);
  const show = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 1e9) / 1e9) : 'Cannot divide by 0');
  if (/^\d$/.test(key)) { s.shown = s.fresh || s.shown === '0' ? key : (s.shown + key).slice(0, 12); s.fresh = false; return s; }
  if (key === '.') { if (s.fresh) { s.shown = '0.'; s.fresh = false; } else if (!s.shown.includes('.')) s.shown += '.'; return s; }
  if (key === 'C') return { shown: '0', acc: null, op: null, fresh: true };
  const cur = Number(s.shown);
  if (['+', '−', '×', '÷'].includes(key)) {
    if (s.op && s.acc != null && !s.fresh) { const r = apply(s.acc, cur, s.op); s.acc = Number.isFinite(r) ? r : null; s.shown = show(r); } else if (Number.isFinite(cur)) s.acc = cur;
    s.op = key; s.fresh = true; return s;
  }
  if (key === '=' && s.op && s.acc != null) { const r = apply(s.acc, cur, s.op); return { shown: show(r), acc: null, op: null, fresh: true }; }
  return s;
}

/** Capacity and energy read from the battery part's name ("3349 mAh, 3.87 V (12.98 Wh)"). */
export function batteryOf(td: Teardown): { name: string; mAh: number | null; wh: number | null } | null {
  const b = td.parts.find((p) => p.category === 'battery');
  if (!b) return null;
  const t = `${b.name} ${b.package ?? ''} ${b.function ?? ''}`;
  const mAh = Number(/(\d[\d,.]*)\s*mAh/i.exec(t)?.[1]?.replace(/,/g, '')) || null;
  const v = Number(/(\d+(?:\.\d+)?)\s*V\b/.exec(t)?.[1]) || null;
  const wh = Number(/(\d+(?:\.\d+)?)\s*Wh/i.exec(t)?.[1]) || (mAh && v ? Math.round(mAh * v) / 1000 : null);
  return { name: b.name, mAh, wh };
}

export default function DeviceScreen({ td, screen, on, level, drawW, torch, playing, canPlay, onPower, onLevel, onTorch, onPlay }: Props) {
  const [view, setView] = useState<'lock' | AppId>('lock');
  const [now, setNow] = useState(() => new Date());
  const notesKey = `teardown-lab:device-notes:${td.product.name}`;
  const [notes, setNotes] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(notesKey) || '[]'); } catch { return []; } });
  const [draft, setDraft] = useState('');
  const [calc, setCalc] = useState({ shown: '0', acc: null as number | null, op: null as string | null, fresh: true });
  const [watch, setWatch] = useState({ running: false, ms: 0 });
  const [chat, setChat] = useState<{ role: 'user' | 'assistant'; text: string; did?: string[]; error?: boolean }[]>([]);
  const [ask, setAsk] = useState('');
  const [thinking, setThinking] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<'idle' | 'live' | 'denied'>('idle');
  const facts = useMemo(() => deviceFacts(td), [td]);
  const battery = useMemo(() => batteryOf(td), [td]);

  // The side button: off is a dark screen, on wakes to the lock screen.
  useEffect(() => { if (!on) setView('lock'); }, [on]);
  useEffect(() => { if (!on) return; const t = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(t); }, [on]);
  useEffect(() => { try { localStorage.setItem(notesKey, JSON.stringify(notes.slice(0, 50))); } catch { /* storage is optional */ } }, [notes, notesKey]);
  useEffect(() => {
    if (!watch.running) return;
    const start = performance.now() - watch.ms;
    const t = window.setInterval(() => setWatch({ running: true, ms: performance.now() - start }), 50);
    return () => window.clearInterval(t);
  }, [watch.running]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: 'nearest' }); }, [chat, thinking]);
  // The camera app shows this computer's camera only after its button is pressed, and lets go of it on leaving.
  const stopCam = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCam((c) => (c === 'live' ? 'idle' : c)); }, []);
  useEffect(() => { if (view !== 'camera' || !on) stopCam(); }, [view, on, stopCam]);
  useEffect(() => stopCam, [stopCam]);
  const startCam = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      stream.current = s;
      if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
      setCam('live');
    } catch { setCam('denied'); }
  };

  /** Carry out one thing on the device: from a tap, or from the assistant. Returns what was done, in words. */
  const run = useCallback((a: DeviceAction): string => {
    if (a.action === 'open_app' && a.app) { setView(a.app); return a.app === 'home' ? 'Went home' : `Opened ${APPS.find((x) => x.id === a.app)?.label ?? a.app}`; }
    if (a.action === 'torch') { onTorch(Boolean(a.on)); return `Torch ${a.on ? 'on' : 'off'}`; }
    if (a.action === 'sound') { if (canPlay) onPlay(Boolean(a.on)); return canPlay ? `Sound ${a.on ? 'playing' : 'stopped'}` : 'No speaker'; }
    if (a.action === 'volume') { onLevel(Math.max(0, Math.min(100, a.level ?? 50)) / 100); return `Volume ${Math.round(a.level ?? 50)}%`; }
    if (a.action === 'add_note' && a.text) { setNotes((n) => [a.text as string, ...n]); return 'Note saved'; }
    if (a.action === 'lock') { setView('lock'); return 'Locked'; }
    return '';
  }, [onLevel, onTorch, onPlay, canPlay]);

  const send = async () => {
    const text = ask.trim();
    if (!text || thinking) return;
    const history = [...chat.filter((m) => !m.error), { role: 'user' as const, text }];
    setChat((c) => [...c, { role: 'user', text }]);
    setAsk('');
    setThinking(true);
    try {
      const r = await apiFetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device: { name: td.product.name, category: td.product.category, facts }, messages: history.map((m) => ({ role: m.role, text: m.text })) }) });
      const j = await r.json().catch(() => ({})) as { text?: string; actions?: DeviceAction[]; error?: string };
      if (!r.ok) throw new Error(j.error || (r.status === 401 ? 'The access code is needed to use the assistant.' : 'The assistant could not answer.'));
      const did = (j.actions ?? []).map(run).filter(Boolean);
      setChat((c) => [...c, { role: 'assistant', text: j.text || (did.length ? 'Done.' : 'I have nothing to add.'), did }]);
    } catch (err) {
      setChat((c) => [...c, { role: 'assistant', text: (err as Error).message || 'The assistant could not answer.', error: true }]);
    } finally { setThinking(false); }
  };

  // The glass at its real proportions; every length inside is relative to its width.
  const style = { '--dev-ratio': `${screen.width} / ${screen.height}`, '--dev-radius': `${((screen.radius / screen.width) * 100).toFixed(2)}% / ${((screen.radius / screen.height) * 100).toFixed(2)}%` } as CSSProperties;
  const island = screen.island ? { width: `${(screen.island.width / screen.width) * 100}%`, height: `${(screen.island.height / screen.height) * 100}%`, left: `${50 + (screen.island.x / screen.width) * 100}%`, top: `${50 - (screen.island.up / screen.height) * 100}%` } : null;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const title = view === 'lock' || view === 'home' ? '' : APPS.find((a) => a.id === view)?.label ?? '';
  const hours = battery?.wh && drawW > 0.05 ? battery.wh / drawW : null;

  let body: ReactNode = null;
  if (view === 'home') body = (
    <div className="dev-home">
      <ul className="dev-grid">
        {APPS.map((a) => { const Icon = a.icon; return (
          <li key={a.id}><button type="button" onClick={() => setView(a.id)}><span className="dev-icon" style={{ background: a.tint }}><Icon size={20} aria-hidden="true" /></span><span>{a.label}</span></button></li>
        ); })}
      </ul>
    </div>
  );
  if (view === 'assistant') body = (
    <div className="dev-chat">
      <div className="dev-chat-log" aria-live="polite">
        {chat.length === 0 && <p className="dev-hint">Ask about this device, or ask it to do something: “turn on the torch”, “what chip is inside?”, “note: buy a case”. Answers come from Claude through this site’s server; each message uses a little of its credit.</p>}
        {chat.map((m, i) => (
          <div key={i} className={`dev-msg ${m.role}${m.error ? ' error' : ''}`}>
            <p>{m.text}</p>
            {m.did && m.did.length > 0 && <p className="dev-did">{m.did.join(' · ')}</p>}
          </div>
        ))}
        {thinking && <div className="dev-msg assistant"><p className="dev-typing" aria-label="The assistant is answering"><i /><i /><i /></p></div>}
        <div ref={chatEnd} />
      </div>
      <form className="dev-ask" onSubmit={(ev) => { ev.preventDefault(); void send(); }}>
        <label className="sr-only" htmlFor="dev-ask">Message the assistant</label>
        <input id="dev-ask" value={ask} onChange={(ev) => setAsk(ev.target.value)} placeholder="Ask the assistant" maxLength={600} autoComplete="off" />
        <button type="submit" aria-label="Send" disabled={!ask.trim() || thinking}><Send size={15} /></button>
      </form>
    </div>
  );
  if (view === 'camera') body = (
    <div className="dev-camera">
      <video ref={video} playsInline muted hidden={cam !== 'live'} />
      {cam !== 'live' && (
        <div className="dev-viewfinder">
          <p>{cam === 'denied' ? 'This computer’s camera could not be used.' : 'The viewfinder of the simulated camera.'}</p>
          <button type="button" className="dev-pill" onClick={() => void startCam()}>Use this computer’s camera</button>
          <p className="dev-hint">The picture stays in this browser.</p>
        </div>
      )}
      <span className="dev-shutter" aria-hidden="true" />
    </div>
  );
  if (view === 'calculator') body = (
    <div className="dev-calc">
      <output className="dev-calc-out">{calc.shown}</output>
      <div className="dev-keys">
        {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', 'C', '0', '.', '+'].map((k) => <button key={k} type="button" className={/\d|\./.test(k) ? '' : 'op'} onClick={() => setCalc((s) => calcPress(s, k))}>{k}</button>)}
        <button type="button" className="eq" onClick={() => setCalc((s) => calcPress(s, '='))}>=</button>
      </div>
    </div>
  );
  if (view === 'notes') body = (
    <div className="dev-notes">
      <form onSubmit={(ev) => { ev.preventDefault(); if (draft.trim()) { setNotes((n) => [draft.trim(), ...n]); setDraft(''); } }}>
        <label className="sr-only" htmlFor="dev-note">New note</label>
        <input id="dev-note" value={draft} onChange={(ev) => setDraft(ev.target.value)} placeholder="Write a note" maxLength={600} autoComplete="off" />
        <button type="submit" className="dev-pill" disabled={!draft.trim()}>Save</button>
      </form>
      {notes.length ? <ul>{notes.map((n, i) => <li key={i}><span>{n}</span><button type="button" aria-label="Delete note" onClick={() => setNotes((all) => all.filter((_, j) => j !== i))}><Trash2 size={13} /></button></li>)}</ul> : <p className="dev-hint">No notes yet. The assistant can write one for you.</p>}
    </div>
  );
  if (view === 'clock') body = (
    <div className="dev-clock">
      <p className="dev-clock-time">{time}<small>:{pad(now.getSeconds())}</small></p>
      <p className="dev-hint">{date}</p>
      <p className="dev-watch">{pad(Math.floor(watch.ms / 60000))}:{pad(Math.floor(watch.ms / 1000) % 60)}.{pad(Math.floor(watch.ms / 10) % 100)}</p>
      <div className="dev-row"><button type="button" className="dev-pill" onClick={() => setWatch((w) => ({ ...w, running: !w.running }))}>{watch.running ? 'Stop' : 'Start'}</button><button type="button" className="dev-pill ghost" onClick={() => setWatch({ running: false, ms: 0 })}>Reset</button></div>
    </div>
  );
  if (view === 'torch') body = (
    <div className={`dev-torch${torch ? ' is-on' : ''}`}>
      <button type="button" aria-pressed={torch} onClick={() => onTorch(!torch)}><Flashlight size={30} aria-hidden="true" /><span>{torch ? 'On' : 'Off'}</span></button>
      <p className="dev-hint">{screen.torch ? `Lights the ${screen.torch.name.toLowerCase()} on the model.` : 'This product has no flash LED in its parts.'}</p>
    </div>
  );
  if (view === 'sound') body = (
    <div className={`dev-torch${playing ? ' is-on' : ''}`}>
      <button type="button" aria-pressed={playing} disabled={!canPlay} onClick={() => onPlay(!playing)}>{playing ? <Pause size={30} aria-hidden="true" /> : <Play size={30} aria-hidden="true" />}<span>{playing ? 'Playing' : 'Play'}</span></button>
      <label className="dev-vol">Volume<input type="range" min={0} max={100} value={Math.round(level * 100)} onChange={(ev) => onLevel(Number(ev.target.value) / 100)} /></label>
      <p className="dev-hint">{canPlay ? 'Plays a test tune through the product’s speaker. It is silent until you press Play.' : 'This product has no speaker in its parts.'}</p>
    </div>
  );
  if (view === 'device') body = (
    <div className="dev-about">
      <h4>{td.product.name}</h4>
      <p className="dev-hint">{td.product.category} · {td.product.dimensionsMm.join(' × ')} mm</p>
      <dl>{facts.slice(1, 14).map((f, i) => { const [k, ...rest] = f.split(': '); return <div key={i}><dt>{k.replace(/ \[likely part: .*\]/, '')}</dt><dd>{/\[likely part: (.*?)\]/.exec(k)?.[1] ?? rest.join(': ').replace(/ \((observed|inferred|assumed)\)$/, '').slice(0, 90)}</dd></div>; })}</dl>
      <p className="dev-hint">From this product’s teardown data. Likely parts are not confirmed.</p>
    </div>
  );
  if (view === 'battery') body = (
    <div className="dev-about">
      <h4>Battery</h4>
      {battery ? <dl>
        <div><dt>Cell</dt><dd>{battery.name}</dd></div>
        {battery.mAh && <div><dt>Capacity</dt><dd>{battery.mAh.toLocaleString('en-IN')} mAh</dd></div>}
        {battery.wh && <div><dt>Energy</dt><dd>{battery.wh} Wh</dd></div>}
        <div><dt>Drawing now</dt><dd>{drawW >= 0.01 ? `${drawW.toFixed(2)} W` : 'Idle'}</dd></div>
        {hours && <div><dt>At this draw</dt><dd>about {hours >= 1 ? `${hours.toFixed(1)} hours` : `${Math.round(hours * 60)} minutes`}</dd></div>}
      </dl> : <p className="dev-hint">No battery in this product’s parts.</p>}
      <p className="dev-hint">The draw comes from the simulator’s power figures; it is an estimate.</p>
    </div>
  );

  return (
    <aside className={`dev${on ? '' : ' is-off'} dev-${screen.kind}`} style={style} aria-label={`${td.product.name} screen, on the model`}>
      <div className="dev-glass">
        {island && <span className="dev-island" style={island} aria-hidden="true" />}
        {!on ? (
          <button type="button" className="dev-wake" onClick={() => onPower(true)}><span>Press to wake</span><small>or press the power button on the model</small></button>
        ) : (
          <>
            <div className="dev-status"><span className="tnum">{time}</span><span className="dev-status-right"><span>Vol {Math.round(level * 100)}%</span>{playing && <Music size={11} aria-label="Sound playing" />}{torch && <Flashlight size={11} aria-label="Torch on" />}<BatteryFull size={14} aria-hidden="true" /></span></div>
            {view === 'lock' ? (
              <button type="button" className="dev-lock" onClick={() => setView('home')}>
                <Lock size={14} aria-hidden="true" />
                <span className="dev-lock-time tnum">{time}</span>
                <span className="dev-lock-date">{date}</span>
                <span className="dev-lock-hint">Tap to open</span>
              </button>
            ) : (
              <div className="dev-app">
                {title && <div className="dev-bar"><button type="button" aria-label="Back to home" onClick={() => setView('home')}><ChevronLeft size={16} /></button><strong>{title}</strong></div>}
                <div className="dev-body">{body}</div>
                <button type="button" className="dev-homebar" aria-label="Home" onClick={() => setView('home')}><i /></button>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
