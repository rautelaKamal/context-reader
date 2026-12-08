import React, { useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C, SANS, SERIF } from '../theme';
import { COPY, Lang, STORE } from '../copy';
import { excerpt, out, section } from '../data';
import { Browser, Caption, Card, Cursor, IconTile, Mark, Pill, Serif, useSp, lerp } from '../components/ui';

export type Props = { v: boolean; lang: Lang };

/* ---------- the editorial, taken apart from the saved request, never retyped ---------- */
const ED = out('editorial');
const [BEFORE, REST] = ED.request.markedParagraph!.split('«');
const [SELECTION, AFTER] = REST.split('»');
const Q1 = 'would not be unfair to say';
const Q2 = 'an apology written in advance';
const PULSES = [Q1, Q2];
/** The hardest run of the sentence, which the hook marks: the answer goes on to quote its end. */
const HARD = 'less a strategy than an apology written in advance';
if (!SELECTION.includes(HARD)) throw new Error('the hook phrase is not in the saved selection');

/** The selected sentence, with the two quoted phrases addressable for the pulse. */
const Selection: React.FC<{ progress: number; pale?: boolean; pulse?: number; edge: number }> = ({ progress, pale, pulse = 0, edge }) => {
  const parts = SELECTION.split(new RegExp(`(${Q1}|${Q2})`));
  return (
    <Mark progress={progress} pale={pale} edge={edge}>
      {parts.map((p, i) => PULSES.includes(p) && pulse > 0
        ? <Mark key={i} progress={1} pulse={pulse} edge={edge}>{p}</Mark>
        : <React.Fragment key={i}>{p}</React.Fragment>)}
    </Mark>
  );
};

/* ---------- the page ---------- */
/**
 * Sizes are in output pixels so phone legibility is set directly: passage text
 * stays at 36px or more at 1080p, card body text at 30px or more.
 */
const PAD = (v: boolean) => (v ? 46 : 54);
type Pt = { x: number; y: number };
/** Offset of `el` inside `root`, summed through offset parents (transforms don't affect it). */
const offsetIn = (el: HTMLElement | null, root: HTMLElement | null): Pt => {
  let x = 0, y = 0, n: HTMLElement | null = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
  return { x, y };
};

/**
 * The article page inside the browser. Pill and card overlay it below the selection,
 * as in the product. The cursor lives in the page too, placed from measured text
 * positions: `cursorAt` 0 is the selection start, 1 its end, 2 the pill.
 */
export const Page: React.FC<{
  v: boolean; fs: number; bw: number; bh: number; x?: number; y: number;
  select: number; reread?: number; pale?: boolean; pulse?: number;
  overlay?: React.ReactNode; tilt: number; zoom: number; origin: string;
  scrollToMarked?: boolean; cursorAt?: number; press?: number; pad?: number; scrollExtra?: number;
  /** 0 to 1: how far the page has scrolled towards the marked paragraph. */
  scrollMix?: number;
}> = ({ v, fs, bw, bh, x, y, select, reread = -1, pale, pulse, overlay, tilt, zoom, origin, scrollToMarked, cursorAt, press = 0, pad: padIn, scrollExtra = 0, scrollMix = 1 }) => {
  const W = v ? 1080 : 1920, pad = padIn ?? PAD(v);
  const root = useRef<HTMLDivElement>(null), a = useRef<HTMLSpanElement>(null), b = useRef<HTMLSpanElement>(null);
  const marked = useRef<HTMLDivElement>(null), anchor = useRef<HTMLDivElement>(null);
  const [m, setM] = useState<{ a: Pt; b: Pt; pill: Pt; top: number } | null>(null);
  useLayoutEffect(() => {
    const next = { a: offsetIn(a.current, root.current), b: offsetIn(b.current, root.current), pill: offsetIn(anchor.current, root.current), top: offsetIn(marked.current, root.current).y };
    if (JSON.stringify(next) !== JSON.stringify(m)) setM(next);
  });
  const scroll = scrollToMarked && m ? (m.top - pad + scrollExtra) * scrollMix : 0;
  let cur: Pt | null = null;
  if (cursorAt !== undefined && m) {
    const pill = { x: m.pill.x + fs * 1.1, y: m.pill.y + fs * 0.75 };
    const [p, q, t] = cursorAt <= 1 ? [m.a, m.b, cursorAt] : [m.b, pill, cursorAt - 1];
    // While dragging, the pointer sits on the text line, not above it.
    const lift = cursorAt <= 1 ? fs * 0.55 : 0;
    cur = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t + lift * (1 - Math.max(0, cursorAt - 1)) };
  }
  return (
    <div style={{ position: 'absolute', left: x ?? (W - bw) / 2, top: y, perspective: 2400, transform: `scale(${zoom})`, transformOrigin: origin }}>
      <div style={{ transform: `rotateX(${tilt * 7}deg) rotateY(${tilt * -9}deg) rotateZ(${tilt * 0.6}deg)`, transformStyle: 'preserve-3d' }}>
        <Browser w={bw} h={bh} s={1.1} url="example.org/opinion/a-plan-for-last-summer">
          {/* A scrolled page clips at the browser edge, like a real tab. */}
          <div style={{ height: '100%', overflow: scrollToMarked ? 'hidden' : 'visible' }}>
            <div ref={root} style={{ position: 'relative', padding: `${pad}px`, transform: `translateY(${-scroll}px)` }}>
              <Serif size={fs} style={{ color: C.inkSoft, marginBottom: fs * 0.9, opacity: scrollToMarked ? 1 - scrollMix : 1 }}>{ED.request.precedingParagraph}</Serif>
              <Serif size={fs}>
                <div ref={marked} style={{ position: 'relative' }}>
                  {/* Rereading: a soft band sweeps across the paragraph. */}
                  {reread >= 0 && <div style={{
                    position: 'absolute', inset: '-0.1em -0.25em', borderRadius: 8, pointerEvents: 'none',
                    background: `linear-gradient(90deg, rgba(20,33,61,0) ${reread * 100 - 16}%, rgba(20,33,61,0.075) ${reread * 100}%, rgba(20,33,61,0) ${reread * 100 + 16}%)`,
                  }} />}
                  {BEFORE}
                  <span ref={a} />
                  <Selection progress={select} pale={pale} pulse={pulse} edge={Math.max(3, fs * 0.11)} />
                  <span ref={b} />
                </div>
              </Serif>
              <div style={{ position: 'relative', height: 0, zIndex: 10 }}>
                <div ref={anchor} style={{ position: 'absolute', top: fs * 0.3, left: 0 }}>{overlay}</div>
              </div>
              <Serif size={fs} style={{ marginTop: fs * 0.9, color: C.inkSoft }}>{AFTER.trim()}</Serif>
              {cur && <Cursor x={cur.x} y={cur.y} s={fs / 22} press={press} />}
            </div>
          </div>
        </Browser>
      </div>
    </div>
  );
};

/* ---------- 1. hook ---------- */
export const Hook: React.FC<Props> = ({ v, lang }) => {
  const show = useSp(0, 16);
  const sweep = useSp(8, 26);
  const [pre, post] = SELECTION.trim().split(HARD);
  // The real sentence, readable, with the marker sweeping its hardest run; the headline comes after.
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <div style={{
        position: 'absolute', left: v ? 70 : 150, right: v ? 70 : 150, top: v ? 300 : 110,
        fontFamily: SERIF, color: C.ink, fontSize: v ? 54 : 60, lineHeight: 1.4,
        opacity: Math.min(1, show * 1.4), transform: `translateY(${(1 - show) * 20}px)`,
      }}>{pre}<Mark progress={sweep} edge={6}>{HARD}</Mark>{post}</div>
      <AbsoluteFill style={{ justifyContent: 'center', padding: v ? '520px 70px 0' : '330px 0 0' }}>
        <Caption lines={COPY[lang].hook} at={[40, 62]} size={v ? 104 : 112} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 2. struggle (16:9 only) ---------- */
export const Struggle: React.FC<Props> = ({ v, lang }) => {
  const f = useCurrentFrame();
  const enter = useSp(0, 16, 0.9);
  // Reread: across, back, across again.
  const reread = f < 8 ? -1 : f < 28 ? lerp(f, [8, 28], [0, 1]) : f < 40 ? lerp(f, [28, 40], [1, 0]) : lerp(f, [40, 67], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <Page v={v} fs={41} bw={1580} bh={600} y={300 + (1 - enter) * 220} select={0} reread={reread}
        tilt={1 - enter * 0.4} zoom={0.92 + enter * 0.06} origin="50% 30%" />
      <Caption lines={COPY[lang].struggle} at={[4, 22]} size={70}
        style={{ position: 'absolute', left: 0, right: 0, top: 100 }} />
    </AbsoluteFill>
  );
};

/* ---------- 3. aha ---------- */
export const Aha: React.FC<Props> = ({ v, lang }) => {
  const f = useCurrentFrame();
  const drag = useSp(6, 26);
  const pill = useSp(40, 11, 0.6);
  const press = f >= 64 && f < 74 ? Math.sin(((f - 64) / 10) * Math.PI) : 0;
  const push = useSp(70, 22);
  const fs = v ? 38 : 40;
  const cursorAt = f < 40 ? drag : 1 + lerp(f, [40, 62], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <Page v={v} fs={fs} bw={v ? 960 : 1580} bh={v ? 820 : 640} y={v ? 330 : 230} select={drag}
        tilt={0.6 - push * 0.45} zoom={0.94 + push * (v ? 0.1 : 0.14)} origin={v ? '30% 55%' : '28% 60%'}
        cursorAt={cursorAt} press={press}
        overlay={pill > 0.01 ? <div style={{ opacity: Math.min(1, pill * 1.5), transform: `translateY(${(1 - pill) * 10}px) scale(${0.85 + pill * 0.15})`, transformOrigin: 'left top' }}><Pill s={fs / 15} press={press} /></div> : null} />
      <Caption lines={COPY[lang].aha} at={[18]} size={v ? 92 : 88}
        style={{ position: 'absolute', left: 0, right: 0, top: v ? 1340 : 100 }} />
    </AbsoluteFill>
  );
};

/* ---------- 4. the answer ---------- */
/**
 * When things happen in the answer, in frames: the summary holds four seconds,
 * then the card scrolls to "Their position" and its quote pulses, then on to
 * the next section, which the cut leaves half read.
 */
const BEATS = { wide: { toPosition: 150, pulse: 190, toNext: 245 }, tall: { toPosition: 140, pulse: 175, toNext: 235 } };

export const Answer: React.FC<Props & { sectionsShown?: number }> = ({ v, lang, sectionsShown = 3 }) => {
  const f = useCurrentFrame();
  const r = ED.response;
  const t = v ? BEATS.tall : BEATS.wide;
  const sections = r.sections.slice(0, sectionsShown);
  const rise = useSp(0, 18);
  const loaded = f >= 16;
  const shown = useSp(56);
  const reveals = [useSp(20), shown, shown, shown];
  // Scroll the body the way the real card does once its content outgrows it.
  const scroll = useSp(t.toPosition, 26) + useSp(t.toNext, 26);
  const pulse = f < t.pulse ? 0 : 0.5 + 0.5 * Math.sin(((f - t.pulse) / 22) * Math.PI * 2 - Math.PI / 2);
  const enter = { opacity: Math.min(1, rise * 1.4), transform: `translateY(${(1 - rise) * 40}px)` };
  const card = (sz: { s: number; ui?: number; width: number; maxH: number }) => (
    <Card {...sz} scrollTo={scroll} mode={r.mode} loading={!loaded}
      summary={r.summary} sections={sections} reveal={reveals} pulses={PULSES} pulse={pulse} left="29 left today" />
  );
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      {v ? (
        <>
          {/* On a phone the card is the picture: full width, body text 56px, over the page it came from. */}
          <Page v fs={37} bw={960} bh={1130} y={470} select={1} pale={f >= t.pulse - 8} pulse={pulse}
            tilt={0.1} zoom={1} origin="30% 30%" scrollToMarked />
          <div style={{ position: 'absolute', left: 40, top: 500, ...enter }}>{card({ s: 4, ui: 2.6, width: 1000, maxH: 1036 })}</div>
          <Caption lines={COPY[lang].answer} at={[28]} size={80}
            style={{ position: 'absolute', left: 70, right: 70, top: 292 }} />
        </>
      ) : (
        <>
          <Page v={false} fs={38} bw={1160} bh={1060} x={56} y={60} select={1} pale={f >= t.pulse - 8} pulse={pulse}
            tilt={0.1} zoom={1} origin="20% 30%" scrollToMarked overlay={<div style={enter}>{card({ s: 2.2, width: 940, maxH: 610 })}</div>} />
          <Caption lines={COPY[lang].answer} at={[28]} size={80} align="left"
            style={{ position: 'absolute', left: 1260, width: 470, top: 330 }} />
        </>
      )}
    </AbsoluteFill>
  );
};

/* ---------- 5. any hard reading (16:9 only) ---------- */
export const ANY = [
  { id: 'poem', verse: true, source: excerpt('poem', 'Bare ruin', 'birds sang.'), label: "Bare ruin'd choirs, where late the sweet birds sang.", kind: STORE.sources.poem },
  { id: 'research', verse: false, source: `${excerpt('research', 'It may be said', 'every variation')}…`, label: 'natural selection', kind: STORE.sources.research },
  { id: 'legal', verse: false, source: `…${excerpt('legal', 'the court must determine', 'governs the case.')}`, label: null, kind: STORE.sources.legal },
];
/** Five beats a reading; "Anything." lands two beats before the cut. */
const SLOT = 83;
const LINES_AT = [6, 89, 173, 233];
export const AnyReading: React.FC<Props> = ({ lang }) => {
  const f = useCurrentFrame();
  const slot = Math.min(2, Math.floor(f / SLOT));
  const item = ANY[slot];
  const o = out(item.id);
  const p = useSp(slot * SLOT, 20);
  const sec = item.label ? section(item.id, item.label) : null;
  // Two columns: the reading on the left, the label in its own column on the right.
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <div style={{
        position: 'absolute', left: 140, width: 1110, top: 150,
        opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 40}px) scale(${0.97 + p * 0.03})`, transformOrigin: 'left top',
      }}>
        <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 32, color: C.inkSoft, marginBottom: 14 }}>{item.kind}</div>
        <Serif size={42} style={{ marginBottom: 30 }}><Mark progress={1} pale edge={5}>{item.source}</Mark></Serif>
        <Card s={2.2} width={1110} mode={o.response.mode} verse={item.verse}
          summary={sec ? undefined : o.response.summary} sections={sec ? [sec] : []} left="ContextReader" />
      </div>
      <Caption lines={COPY[lang].any.slice(0, slot + 1 + (f >= LINES_AT[3] ? 1 : 0))}
        at={LINES_AT} size={80} align="left"
        style={{ position: 'absolute', left: 1300, top: 300 }} />
    </AbsoluteFill>
  );
};

/* ---------- 6. trust ---------- */
export const Trust: React.FC<Props & { gap?: number }> = ({ v, lang, gap = 33 }) => (
  <AbsoluteFill style={{ background: C.paper, justifyContent: 'center' }}>
    <Caption lines={COPY[lang].trust} at={[8, 8 + gap, 8 + gap * 2]} size={v ? 104 : 104} color={C.blue}
      style={{ padding: v ? '0 70px' : 0 }} />
  </AbsoluteFill>
);

/* ---------- 7. end ---------- */
export const End: React.FC<Props> = ({ v, lang }) => {
  const icon = useSp(4, 14, 0.7);
  const cta = useSp(30, 18, 0.7);
  const sweep = useSp(40, 26);
  const t = COPY[lang];
  return (
    <AbsoluteFill style={{ background: C.paper, justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: v ? 34 : 26, padding: v ? '0 70px' : 0 }}>
        {/* The real store icon, unchanged, on a white tile of its own shape so its colours sit apart from the film's palette. */}
        <IconTile size={v ? 236 : 184} style={{ transform: `scale(${0.6 + icon * 0.4})`, opacity: Math.min(1, icon * 1.5) }} />
        <Caption lines={['ContextReader']} at={[10]} size={v ? 104 : 92} />
        <Caption lines={[t.addOn]} at={[20]} size={v ? 48 : 46} color={C.inkSoft} style={{ fontWeight: 500 }} />
        <div style={{ height: v ? 40 : 22 }} />
        {/* The call to action arrives after the name, like every other line, then the marker sweeps it. */}
        <div style={{
          fontFamily: SANS, fontWeight: 800, letterSpacing: '-0.03em', fontSize: v ? 76 : 72, color: C.ink, textAlign: 'center', lineHeight: 1.2,
          opacity: Math.min(1, cta * 1.4), transform: `translateY(${(1 - cta) * 30}px)`,
        }}>
          <Mark progress={sweep} edge={6}>{t.cta}</Mark>
        </div>
        <Caption lines={[t.search]} at={[52]} size={v ? 40 : 40} color={C.inkSoft} />
      </div>
    </AbsoluteFill>
  );
};
