import React from 'react';
import {AbsoluteFill, interpolate, staticFile, useCurrentFrame, Easing} from 'remotion';

// Overlay for the Industriverse PCBA Teardown tour (studio-tour-video-2k60, step 4). 2560x1440, 60 fps,
// 2640 frames, transparent. Text sits at the bottom (lower-thirds, end card); HUD chips bottom-right.
// Title : description = 14 : 11, set at 56 px / 44 px. Inter 600 / 400, JetBrains Mono for figures.
// Colours from the ui-ux-pro-max design system: navy panels, blue highlight #38BDF8, fg #F8FAFC,
// muted #CBD5E1; the product mark keeps its four line inks.

export const SHOTS = [
  {from: 0, to: 450}, {from: 450, to: 960}, {from: 960, to: 1500},
  {from: 1500, to: 2010}, {from: 2010, to: 2340}, {from: 2340, to: 2640},
];
const FG = '#F8FAFC', MUTED = '#CBD5E1', HI = '#38BDF8', CTA = '#0369A1';
const PANEL = 'rgba(8,13,26,.78)', EDGE = '1px solid rgba(255,255,255,.14)';
const INKS = ['#B9A2F5', '#52C5C7', '#EB8FC0', '#86ADF7']; // Teardown, Engineering, Supply, Production
const SANS = 'InterV, Inter, system-ui, sans-serif', MONO = 'JBM, ui-monospace, monospace';

const backOut = (t: number, s = 1.4) => {const c3 = s + 1; return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);};
const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
const appear = (f: number, at: number, len = 22) => interpolate(f, [at, at + len], [0, 1], clamp);

const Fonts: React.FC = () => (
  <style>{`
@font-face{font-family:InterV;font-weight:400;src:url(${staticFile('inter-latin-400-normal.woff2')}) format('woff2')}
@font-face{font-family:InterV;font-weight:500;src:url(${staticFile('inter-latin-500-normal.woff2')}) format('woff2')}
@font-face{font-family:InterV;font-weight:600;src:url(${staticFile('inter-latin-600-normal.woff2')}) format('woff2')}
@font-face{font-family:JBM;font-weight:500;src:url(${staticFile('jetbrains-mono-latin-500-normal.woff2')}) format('woff2')}`}</style>
);

const RouteMark: React.FC<{size?: number; lit?: number}> = ({size = 40, lit = 4}) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
    <path d="M1 14h26" stroke="rgba(248,250,252,.55)" strokeWidth="1.5" />
    {[1, 8, 15, 22].map((x, i) => <rect key={x} x={x} y="11.5" width="5" height="5" rx="1.25" fill={i < lit ? INKS[i] : 'rgba(248,250,252,.18)'} />)}
  </svg>
);

// Top-left wordmark, top-right pill, 6 px progress line.
const Chrome: React.FC = () => {
  const f = useCurrentFrame();
  const a = appear(f, 10, 30) * interpolate(f, [2590, 2640], [1, 0], clamp);
  return (
    <AbsoluteFill style={{opacity: a}}>
      <div style={{position: 'absolute', left: 120, top: 84, display: 'flex', alignItems: 'center', gap: 22}}>
        <RouteMark size={64} />
        <div>
          <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 34, color: FG, letterSpacing: 0.5}}>Industriverse PCBA</div>
          <div style={{fontFamily: SANS, fontWeight: 500, fontSize: 22, color: MUTED, letterSpacing: 5, textTransform: 'uppercase', marginTop: 4}}>Teardown</div>
        </div>
      </div>
      <div style={{position: 'absolute', right: 120, top: 96, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px', borderRadius: 999, background: PANEL, border: EDGE, fontFamily: MONO, fontSize: 24, color: MUTED}}>
        <span style={{width: 12, height: 12, borderRadius: 6, background: HI, opacity: 0.55 + 0.45 * Math.sin(f / 9)}} />LIVE 3D · 2560×1440 · 60 fps
      </div>
      <div style={{position: 'absolute', left: 0, bottom: 0, height: 6, width: `${(f / 2639) * 100}%`, background: `linear-gradient(90deg, ${CTA}, ${HI})`}} />
    </AbsoluteFill>
  );
};

// Vignette, top and bottom gradients; at every cut a 9-frame dark dip and a 26-frame skewed light sweep;
// 36-frame fade-in, 50-frame fade-out.
const Grade: React.FC = () => {
  const f = useCurrentFrame();
  const cuts = SHOTS.slice(1).map((s) => s.from);
  const dip = Math.max(0, ...cuts.map((c) => 1 - Math.abs(f - c) / 4.5)) * 0.85;
  const sweep = cuts.map((c) => (f >= c && f < c + 26 ? (f - c) / 26 : -1)).find((x) => x >= 0) ?? -1;
  const fade = Math.max(interpolate(f, [0, 36], [1, 0], clamp), interpolate(f, [2590, 2640], [0, 1], clamp));
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(5,7,12,.55) 0%, rgba(5,7,12,0) 18%, rgba(5,7,12,0) 62%, rgba(5,7,12,.78) 100%)'}} />
      {sweep >= 0 && (
        <AbsoluteFill style={{background: `linear-gradient(105deg, rgba(56,189,248,0) ${sweep * 140 - 30}%, rgba(56,189,248,.22) ${sweep * 140 - 12}%, rgba(255,255,255,.18) ${sweep * 140 - 8}%, rgba(56,189,248,0) ${sweep * 140 + 6}%)`, opacity: 1 - sweep}} />
      )}
      <AbsoluteFill style={{background: '#000', opacity: Math.min(1, dip + fade)}} />
    </AbsoluteFill>
  );
};

const LowerThird: React.FC<{from: number; to: number; kicker: string; title: string; desc: string}> = ({from, to, kicker, title, desc}) => {
  const f = useCurrentFrame() - from;
  if (f < 0 || f > to - from) return null;
  const out = interpolate(f, [to - from - 18, to - from], [1, 0], clamp);
  const panel = appear(f, 8, 20);
  const words = title.split(' ');
  return (
    <div style={{position: 'absolute', left: 120, bottom: 150, maxWidth: 1580, opacity: out}}>
      <div style={{display: 'flex', background: PANEL, border: EDGE, borderRadius: 18, overflow: 'hidden', opacity: panel, transform: `translateY(${(1 - panel) * 24}px)`, boxShadow: '0 30px 80px -30px rgba(0,0,0,.7)'}}>
        <div style={{width: 6, background: `linear-gradient(180deg, ${HI}, ${CTA})`}} />
        <div style={{padding: '34px 48px 38px 40px'}}>
          <div style={{fontFamily: SANS, fontWeight: 500, fontSize: 24, letterSpacing: 3, textTransform: 'uppercase', color: HI, opacity: appear(f, 12, 16)}}>{kicker}</div>
          <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 56, lineHeight: 1.15, color: FG, marginTop: 12, display: 'flex', flexWrap: 'wrap', columnGap: 16}}>
            {words.map((w, i) => {
              const t = interpolate(f, [16 + i * 4, 16 + i * 4 + 22], [0, 1], clamp);
              return <span key={i} style={{display: 'inline-block', opacity: Math.min(1, t * 1.4), transform: `translateY(${(1 - backOut(t)) * 34}px)`}}>{w}</span>;
            })}
          </div>
          <div style={{fontFamily: SANS, fontWeight: 400, fontSize: 44, lineHeight: 1.3, color: MUTED, marginTop: 14, opacity: appear(f, 34, 24), transform: `translateY(${(1 - appear(f, 34, 24)) * 16}px)`}}>{desc}</div>
        </div>
      </div>
    </div>
  );
};

// HUD stack, bottom-right.
const Hud: React.FC<{from: number; to: number; at?: number; children: React.ReactNode}> = ({from, to, at = 40, children}) => {
  const f = useCurrentFrame() - from;
  if (f < 0 || f > to - from) return null;
  const items = React.Children.toArray(children);
  const out = interpolate(f, [to - from - 18, to - from], [1, 0], clamp);
  return (
    <div style={{position: 'absolute', right: 120, bottom: 150, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 16, opacity: out}}>
      {items.map((c, i) => {
        const t = interpolate(f, [at + i * 10, at + i * 10 + 22], [0, 1], clamp);
        return <div key={i} style={{opacity: t, transform: `translateX(${(1 - backOut(t)) * 40}px)`}}>{c}</div>;
      })}
    </div>
  );
};
const Card: React.FC<{label: string; value: string; dot?: string}> = ({label, value, dot = HI}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 18, padding: '18px 28px', background: PANEL, border: EDGE, borderRadius: 14, minWidth: 560}}>
    <span style={{width: 14, height: 14, borderRadius: 7, background: dot, boxShadow: `0 0 14px ${dot}`}} />
    <span style={{fontFamily: SANS, fontWeight: 500, fontSize: 28, color: MUTED, flex: 1}}>{label}</span>
    <span style={{fontFamily: MONO, fontWeight: 500, fontSize: 30, color: FG}}>{value}</span>
  </div>
);
const Chip: React.FC<{children: React.ReactNode; on?: boolean}> = ({children, on}) => (
  <div style={{display: 'inline-flex', alignItems: 'center', gap: 14, padding: '14px 26px', borderRadius: 999, background: on ? 'rgba(3,105,161,.55)' : PANEL, border: on ? `1px solid ${HI}` : EDGE, fontFamily: SANS, fontWeight: 500, fontSize: 28, color: FG}}>{children}</div>
);
const Disc: React.FC<{k: 'full' | 'half' | 'empty'}> = ({k}) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
    <circle cx="13" cy="13" r="10" fill={k === 'full' ? FG : 'none'} stroke={FG} strokeWidth="2.4" />
    {k === 'half' && <path d="M13 3a10 10 0 0 1 0 20z" fill={FG} />}
  </svg>
);

// s2: the explode gauge follows the model (Explode pressed at frame 90 of the shot, 1.3 s ease-out).
const Explode: React.FC = () => {
  const f = useCurrentFrame() - 450;
  const k = Math.min(1, Math.max(0, (f - 90) / 78));
  const v = Math.round((1 - Math.pow(2, -9 * k)) * 100);
  return (
    <Chip on={v > 0 && v < 100}>
      <span style={{fontFamily: SANS}}>Explode</span>
      <span style={{width: 260, height: 8, borderRadius: 4, background: 'rgba(248,250,252,.18)', overflow: 'hidden'}}><span style={{display: 'block', height: '100%', width: `${v}%`, background: `linear-gradient(90deg, ${CTA}, ${HI})`}} /></span>
      <span style={{fontFamily: MONO, minWidth: 96, textAlign: 'right'}}>{v}%</span>
    </Chip>
  );
};

// s5: the Route lights up line by line, above the lower-third.
const RouteTicker: React.FC = () => {
  const f = useCurrentFrame() - 2010;
  if (f < 0 || f > 330) return null;
  const names = ['Teardown', 'Engineering', 'Supply', 'Production'];
  const lit = Math.min(4, Math.floor(interpolate(f, [30, 170], [1, 4.99], clamp)));
  const out = interpolate(f, [312, 330], [1, 0], clamp);
  return (
    <div style={{position: 'absolute', left: 120, bottom: 430, display: 'flex', alignItems: 'center', gap: 18, opacity: appear(f, 14, 20) * out}}>
      {names.map((n, i) => (
        <React.Fragment key={n}>
          {i > 0 && <span style={{width: 60, height: 3, background: i < lit ? INKS[i] : 'rgba(248,250,252,.2)'}} />}
          <span style={{display: 'flex', alignItems: 'center', gap: 12, padding: '12px 22px', borderRadius: 12, background: i < lit ? 'rgba(8,13,26,.9)' : PANEL, border: `1px solid ${i < lit ? INKS[i] : 'rgba(255,255,255,.14)'}`, fontFamily: SANS, fontWeight: 500, fontSize: 30, color: i < lit ? FG : MUTED}}>
            <span style={{width: 18, height: 18, borderRadius: 4, background: i < lit ? INKS[i] : 'transparent', border: `2px solid ${INKS[i]}`}} />{n}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
};

const EndCard: React.FC = () => {
  const f = useCurrentFrame() - 2340;
  if (f < 0) return null;
  const a = appear(f, 20, 26);
  const words = 'Take it apart. Build it on your line.'.split(' ');
  return (
    <div style={{position: 'absolute', left: 120, right: 120, bottom: 150, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between'}}>
      <div>
        <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 56, color: FG, display: 'flex', columnGap: 16, flexWrap: 'wrap'}}>
          {words.map((w, i) => {const t = interpolate(f, [24 + i * 4, 46 + i * 4], [0, 1], clamp); return <span key={i} style={{display: 'inline-block', opacity: Math.min(1, t * 1.4), transform: `translateY(${(1 - backOut(t)) * 34}px)`}}>{w}</span>;})}
        </div>
        <div style={{fontFamily: SANS, fontWeight: 400, fontSize: 44, color: MUTED, marginTop: 14, opacity: appear(f, 60, 24)}}>Teardown, Engineering, Supply and Production in one workspace</div>
      </div>
      <div style={{display: 'flex', alignItems: 'center', gap: 22, padding: '22px 34px', borderRadius: 18, background: PANEL, border: EDGE, opacity: a, transform: `translateY(${(1 - a) * 20}px)`}}>
        <RouteMark size={72} />
        <div>
          <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 40, color: FG}}>Industriverse PCBA</div>
          <div style={{fontFamily: MONO, fontWeight: 500, fontSize: 26, color: HI, marginTop: 6}}>industriversepcba.vercel.app</div>
        </div>
      </div>
    </div>
  );
};

export const Overlay: React.FC = () => {
  const [s1, s2, s3, s4, s5] = SHOTS;
  return (
    <AbsoluteFill>
      <Fonts />
      <Grade />
      <Chrome />
      <LowerThird {...s1} kicker="Industriverse PCBA · Teardown" title="Take a product apart" desc="An AI sports camera, read from its photos" />
      <Hud {...s1} at={60}><Chip>40 parts</Chip><Chip>31 connections</Chip><Chip>4 circuit boards</Chip></Hud>
      <LowerThird {...s2} kicker="Exploded 3D model" title="Every part, named and placed" desc="Housings, boards, chips, cells and fasteners" />
      <Hud {...s2} at={70}><Explode /></Hud>
      <LowerThird {...s3} kicker="Power on every path" title="Volts, amps and watts" desc="Traced from the charging port to each load" />
      <Hud {...s3} at={50}>
        <Card label="USB-C charging" value="5 V · 2 A · 10 W" dot="#e0603a" />
        <Card label="Battery rail" value="7.4 V · 950 mA · 7 W" dot="#e0603a" />
        <Card label="Vision processor" value="3.3 V · 1 A · 3.3 W" dot="#3d8bfd" />
      </Hud>
      <LowerThird {...s4} kicker="Evidence on every part" title="How sure, part by part" desc="Main processor board: what it does, and what to measure" />
      <Hud {...s4} at={50}><Chip><Disc k="full" />Seen</Chip><Chip><Disc k="half" />Inferred</Chip><Chip on><Disc k="empty" />Assumed</Chip></Hud>
      <RouteTicker />
      <LowerThird {...s5} kicker="One workspace" title="Boards to Engineering, parts to Supply" desc="Priced with your suppliers, built on your line" />
      <EndCard />
    </AbsoluteFill>
  );
};

export const ease = Easing.out(Easing.cubic);
