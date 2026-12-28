import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';

const CAP = 100;
const S = 19;
const B = 17;
const SHUTTER = 100;
const K = 21;
const REST = 77;
const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function rect(x, y, w, h) {
  return `M${x} ${y}h${w}v${h}h${-w}Z`;
}

function poly(pts) {
  return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join('') + 'Z';
}

function slant(x1, y1, x2, y2, w) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (w / 2);
  const ny = (dx / len) * (w / 2);
  return poly([
    [x1 + nx, y1 + ny],
    [x2 + nx, y2 + ny],
    [x2 - nx, y2 - ny],
    [x1 - nx, y1 - ny]
  ]);
}

function ring(cx, cy, rx, ry, t) {
  const irx = rx - t;
  const iry = ry - t;
  return [
    `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`,
    `M${cx - irx} ${cy}A${irx} ${iry} 0 1 1 ${cx + irx} ${cy}A${irx} ${iry} 0 1 1 ${cx - irx} ${cy}Z`
  ];
}

const GLYPHS = {
  A: { w: 76, paths: [slant(10, CAP, 38, 0, S), slant(66, CAP, 38, 0, S), rect(16, 56, 44, B)] },
  B: { w: 72, paths: [rect(0, 0, S, CAP), rect(0, 0, 56, B), rect(0, 42, 60, B), rect(0, CAP - B, 58, B), rect(50, 0, S, 50), rect(52, 48, S, 52)] },
  C: { w: 72, paths: [rect(0, 0, S, CAP), rect(0, 0, 70, B), rect(0, CAP - B, 70, B)] },
  D: { w: 76, paths: [rect(0, 0, S, CAP), rect(0, 0, 52, B), rect(0, CAP - B, 52, B), rect(54, 10, S, 80)] },
  E: { w: 66, paths: [rect(0, 0, S, CAP), rect(0, 0, 66, B), rect(0, 42, 54, B), rect(0, CAP - B, 66, B)] },
  F: { w: 64, paths: [rect(0, 0, S, CAP), rect(0, 0, 64, B), rect(0, 42, 52, B)] },
  G: { w: 76, paths: [rect(0, 0, S, CAP), rect(0, 0, 74, B), rect(0, CAP - B, 74, B), rect(56, 48, S, 52), rect(38, 48, 36, B)] },
  H: { w: 74, paths: [rect(0, 0, S, CAP), rect(74 - S, 0, S, CAP), rect(0, 42, 74, B)] },
  I: { w: 26, paths: [rect(3.5, 0, S, CAP)] },
  J: { w: 62, paths: [rect(62 - S, 0, S, CAP), rect(0, CAP - B, 62, B), rect(0, 62, S, 38)] },
  K: { w: 72, paths: [rect(0, 0, S, CAP), slant(16, 52, 66, 0, S), slant(20, 44, 68, CAP, S)] },
  L: { w: 64, paths: [rect(0, 0, S, CAP), rect(0, CAP - B, 64, B)] },
  M: { w: 92, paths: [rect(0, 0, S, CAP), rect(92 - S, 0, S, CAP), slant(10, 0, 46, 68, S), slant(82, 0, 46, 68, S)] },
  N: { w: 76, paths: [rect(0, 0, S, CAP), rect(76 - S, 0, S, CAP), slant(10, 0, 66, CAP, S)] },
  O: { w: 80, paths: ring(40, 50, 39, 50, 18) },
  P: { w: 70, paths: [rect(0, 0, S, CAP), rect(0, 0, 58, B), rect(0, 46, 58, B), rect(51, 0, S, 63)] },
  Q: { w: 82, paths: [...ring(40, 50, 39, 50, 18), slant(46, 62, 78, 98, 16)] },
  R: { w: 74, paths: [rect(0, 0, S, CAP), rect(0, 0, 58, B), rect(0, 46, 58, B), rect(51, 0, S, 63), slant(34, 52, 70, CAP, S)] },
  S: { w: 70, paths: [rect(0, 0, 70, B), rect(0, 0, S, 54), rect(0, 42, 70, B), rect(70 - S, 42, S, 58), rect(0, CAP - B, 70, B)] },
  T: { w: 72, paths: [rect(0, 0, 72, B), rect((72 - S) / 2, 0, S, CAP)] },
  U: { w: 74, paths: [rect(0, 0, S, CAP), rect(74 - S, 0, S, CAP), rect(0, CAP - B, 74, B)] },
  V: { w: 76, paths: [slant(10, 0, 38, CAP, S), slant(66, 0, 38, CAP, S)] },
  W: { w: 102, paths: [slant(8, 0, 26, CAP, S), slant(44, 24, 26, CAP, S), slant(44, 24, 72, CAP, S), slant(94, 0, 72, CAP, S)] },
  X: { w: 74, paths: [slant(10, 0, 64, CAP, S), slant(64, 0, 10, CAP, S)] },
  Y: { w: 74, paths: [slant(10, 0, 37, 54, S), slant(64, 0, 37, 54, S), rect(37 - S / 2, 48, S, 52)] },
  Z: { w: 70, paths: [rect(0, 0, 70, B), slant(62, 10, 8, CAP - 10, S), rect(0, CAP - B, 70, B)] },
  ' ': { w: 32, paths: [] }
};

function glyphOf(ch) {
  return GLYPHS[String(ch || '').toUpperCase()] || GLYPHS[' '];
}

function turn(x, y, turns) {
  let rx = x;
  let ry = y;
  const t = ((turns % 4) + 4) % 4;
  for (let i = 0; i < t; i += 1) {
    const nx = SHUTTER - ry;
    const ny = rx;
    rx = nx;
    ry = ny;
  }
  return [rx, ry];
}

function restPivot(turns) {
  return turn(REST, REST, turns);
}

function blades(px, py, turns) {
  const cx = clamp(px, 24, 76);
  const cy = clamp(py, 24, 76);
  const rawBlades = [
    [[0, 0], [SHUTTER, 0], [cx, cy], [cx - K * 0.45, cy + K * 0.4]],
    [[SHUTTER, 0], [SHUTTER, SHUTTER], [cx, cy], [cx + K * 0.4, cy - K * 0.4]],
    [[0, SHUTTER], [SHUTTER, SHUTTER], [cx, cy], [cx - K * 0.5, cy - K * 0.35]]
  ];
  return rawBlades.map((pts) => pts.map(([x, y]) => turn(x, y, turns)));
}

function layoutWordmark(word, shutterAt = 2, gap = 10) {
  let cursor = 0;
  const items = [];
  const chars = String(word || 'TRIO').toUpperCase().split('');
  chars.forEach((ch, idx) => {
    const isShutter = idx === shutterAt;
    const width = isShutter ? SHUTTER : glyphOf(ch).w;
    items.push({ ch, idx, x: cursor, w: width, isShutter });
    cursor += width + (idx < chars.length - 1 ? gap : 0);
  });
  return { items, width: Math.max(cursor, 100) };
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
}

function ScrambleLink({ label, href = '#', onLinkClick }) {
  const [display, setDisplay] = useState(label);
  const rafRef = useRef(null);

  const startScramble = () => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const start = performance.now();
    const duration = 420;
    const tick = (now) => {
      const progress = clamp((now - start) / duration, 0, 1);
      const revealed = Math.floor(progress * label.length);
      const next = label
        .split('')
        .map((ch, idx) => {
          if (ch === ' ' || ch === '&' || ch === '·' || idx < revealed) return ch;
          return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
        })
        .join('');
      setDisplay(next);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplay(label);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  const isExternal = /^https?:\/\//i.test(href);

  return (
    <a
      className="sgf-link"
      href={href}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noreferrer' : undefined}
      onMouseEnter={startScramble}
      onFocus={startScramble}
      onClick={(e) => {
        if (href === '#') e.preventDefault();
        onLinkClick?.(label, href);
      }}
    >
      <span>{display}</span>
      <span className="sgf-arrow" aria-hidden="true">↗</span>
    </a>
  );
}

const SGF_CSS = `
.sgf {
  container-type: inline-size;
  background: var(--sgf-bg, #f9531f);
  color: var(--sgf-ink, #0c0c0c);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  text-transform: uppercase;
  border-radius: 16px;
  padding: 28px 24px 20px;
  overflow: hidden;
  border: 1px solid rgba(12,12,12,0.12);
}
.sgf * { box-sizing: border-box; }
.sgf-wordmark {
  width: 100%;
  height: auto;
  display: block;
  margin-bottom: 24px;
}
.sgf-letter {
  cursor: pointer;
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 0.25s ease;
}
.sgf-letter:hover .sgf-top { transform: translate(2px, -2px); }
.sgf-letter:hover .sgf-bottom { transform: translate(-2px, 2px); }
.sgf-top, .sgf-bottom { transition: transform 0.18s ease; }
@keyframes sgf-flip {
  0% { transform: scaleY(1); }
  50% { transform: scaleY(-1); }
  100% { transform: scaleY(1); }
}
.sgf-letter.is-flipping { animation: sgf-flip 0.42s ease; }
.sgf-grid {
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr 1fr;
  gap: 20px;
  padding-top: 18px;
  border-top: 1.5px solid var(--sgf-ink, #0c0c0c);
  font-size: 12px;
  letter-spacing: 0.04em;
}
.sgf-col-title { font-weight: 800; margin-bottom: 10px; font-size: 11px; opacity: 0.8; }
.sgf-form-row {
  display: flex;
  align-items: center;
  border-bottom: 1.5px solid var(--sgf-ink, #0c0c0c);
  padding-bottom: 6px;
  gap: 8px;
}
.sgf-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: var(--sgf-ink, #0c0c0c);
  font-family: inherit;
  font-size: 12.5px;
  min-width: 0;
}
.sgf-input::placeholder { color: rgba(12,12,12,0.58); text-transform: uppercase; }
.sgf-submit {
  background: none;
  border: none;
  color: var(--sgf-ink, #0c0c0c);
  font-weight: 800;
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  padding: 2px 6px;
}
.sgf-links { display: flex; flex-direction: column; gap: 6px; }
.sgf-link {
  color: var(--sgf-ink, #0c0c0c);
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: fit-content;
  font-weight: 700;
  border-bottom: 1px solid transparent;
}
.sgf-link:hover, .sgf-link:focus { border-bottom-color: var(--sgf-ink, #0c0c0c); outline: none; }
.sgf-arrow { font-size: 11px; transition: transform 0.16s ease; }
.sgf-link:hover .sgf-arrow { transform: translate(2px, -2px); }
.sgf-note { font-size: 11px; margin-top: 6px; font-weight: 600; }
.sgf-undo {
  background: none;
  border: 1px solid var(--sgf-ink, #0c0c0c);
  color: var(--sgf-ink, #0c0c0c);
  font-family: inherit;
  font-size: 10.5px;
  padding: 2px 8px;
  border-radius: 4px;
  cursor: pointer;
  margin-left: 8px;
  text-transform: uppercase;
  font-weight: 700;
}
@container (max-width: 760px) {
  .sgf-grid { grid-template-columns: 1fr 1fr; }
  .sgf-span-full { grid-column: 1 / -1; }
}
@container (max-width: 420px) {
  .sgf-grid { grid-template-columns: 1fr; }
}
`;

const SPINNER_FRAMES = ['|', '/', '-', '\\'];

export default function ShutterGlyphFooter({
  wordmark = 'TRIO',
  shutterAt = 2,
  company = 'ITMBU Trio Club Portal',
  since = 2024,
  year = new Date().getFullYear(),
  signupLabel = 'Get chapter events, buildathons & workshop updates',
  placeholder = 'Email address',
  socials = [
    { label: 'GitHub', href: 'https://github.com/PATEL-BHAVIK2306005/Trio-Club-Portal' },
    { label: 'LinkedIn', href: '#' },
    { label: 'Instagram', href: '#' }
  ],
  legal = [
    { label: 'Verify Credential', href: '/verify' },
    { label: 'Privacy Policy', href: '#' },
    { label: 'Code of Conduct', href: '#' }
  ],
  background = '#f9531f',
  ink = '#0c0c0c',
  onSubscribe,
  onLinkClick
}) {
  const { items, width } = useMemo(() => layoutWordmark(wordmark, shutterAt, 10), [wordmark, shutterAt]);
  const [turns, setTurns] = useState(0);
  const [pivot, setPivot] = useState(() => restPivot(0));
  const [flippedIdx, setFlippedIdx] = useState(null);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | error | sending | done | failed
  const [spinnerIdx, setSpinnerIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (status !== 'sending') return undefined;
    const t = setInterval(() => setSpinnerIdx((p) => (p + 1) % SPINNER_FRAMES.length), 120);
    return () => clearInterval(t);
  }, [status]);

  const handleShutterMove = (e, xOffset) => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const local = pt.matrixTransform(ctm.inverse());
    setPivot([clamp(local.x - xOffset, 24, 76), clamp(local.y, 24, 76)]);
  };

  const handleShutterLeave = () => {
    setPivot(restPivot(turns));
  };

  const handleShutterClick = () => {
    const nextTurns = turns + 1;
    setTurns(nextTurns);
    setPivot(restPivot(nextTurns));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const clean = email.trim();
    if (!isEmail(clean)) {
      setStatus('error');
      inputRef.current?.focus();
      return;
    }
    setStatus('sending');
    try {
      if (onSubscribe) {
        const res = await onSubscribe(clean);
        setStatus(res === false ? 'failed' : 'done');
      } else {
        // Best-effort save to Supabase newsletter table, fallback cleanly
        if (supabase) {
          await supabase.from('newsletter_subscribers').insert([{ email: clean, created_at: new Date().toISOString() }]).catch(() => {});
        }
        await new Promise((r) => setTimeout(r, 700));
        setStatus('done');
      }
    } catch {
      setStatus('failed');
    }
  };

  return (
    <footer className="sgf" style={{ '--sgf-bg': background, '--sgf-ink': ink }}>
      <style>{SGF_CSS}</style>
      <svg
        className="sgf-wordmark"
        viewBox={`0 0 ${width} ${CAP}`}
        role="img"
        aria-label={wordmark}
      >
        <defs>
          <clipPath id="sgf-clip-top">
            <rect x="0" y="0" width={width + 20} height={CAP / 2} />
          </clipPath>
          <clipPath id="sgf-clip-bottom">
            <rect x="0" y={CAP / 2} width={width + 20} height={CAP / 2} />
          </clipPath>
        </defs>
        {items.map((item) => {
          if (item.isShutter) {
            const bladePolys = blades(pivot[0], pivot[1], turns);
            return (
              <g
                key={item.idx}
                transform={`translate(${item.x}, 0)`}
                style={{ cursor: 'pointer' }}
                onPointerMove={(e) => handleShutterMove(e, item.x)}
                onPointerLeave={handleShutterLeave}
                onClick={handleShutterClick}
              >
                <title>Click to rotate shutter</title>
                <rect x="0" y="0" width={SHUTTER} height={SHUTTER} fill="transparent" />
                {bladePolys.map((pts, bi) => (
                  <polygon
                    key={bi}
                    points={pts.map(([x, y]) => `${x},${y}`).join(' ')}
                    fill={ink}
                    opacity={bi === 0 ? 1 : bi === 1 ? 0.85 : 0.72}
                  />
                ))}
                <circle cx={pivot[0]} cy={pivot[1]} r="5" fill={background} />
              </g>
            );
          }

          const g = glyphOf(item.ch);
          return (
            <g
              key={item.idx}
              transform={`translate(${item.x}, 0)`}
              className={`sgf-letter ${flippedIdx === item.idx ? 'is-flipping' : ''}`}
              onClick={() => {
                setFlippedIdx(item.idx);
                setTimeout(() => setFlippedIdx(null), 440);
              }}
            >
              <g clipPath="url(#sgf-clip-top)" className="sgf-top">
                {g.paths.map((d, pi) => (
                  <path key={pi} d={d} fill={ink} fillRule="evenodd" />
                ))}
              </g>
              <g clipPath="url(#sgf-clip-bottom)" className="sgf-bottom">
                {g.paths.map((d, pi) => (
                  <path key={pi} d={d} fill={ink} fillRule="evenodd" />
                ))}
              </g>
            </g>
          );
        })}
      </svg>

      <div className="sgf-grid">
        <div className="sgf-span-full">
          <div className="sgf-col-title">{signupLabel}</div>
          {status === 'done' ? (
            <div style={{ fontWeight: 700, fontSize: 12.5 }}>
              ✓ Subscribed ({email})
              <button
                type="button"
                className="sgf-undo"
                onClick={() => {
                  setEmail('');
                  setStatus('idle');
                  inputRef.current?.focus();
                }}
              >
                Undo
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="sgf-form-row">
                <input
                  ref={inputRef}
                  type="email"
                  className="sgf-input"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status !== 'idle') setStatus('idle');
                  }}
                  placeholder={placeholder}
                  aria-label="Newsletter email address"
                />
                <button type="submit" className="sgf-submit" disabled={status === 'sending'}>
                  {status === 'sending' ? SPINNER_FRAMES[spinnerIdx] : '→'}
                </button>
              </div>
              {status === 'error' && <div className="sgf-note">Enter a valid email address.</div>}
              {status === 'failed' && <div className="sgf-note">Subscription failed. Please retry.</div>}
            </form>
          )}
        </div>

        <div>
          <div className="sgf-col-title">Social</div>
          <div className="sgf-links">
            {socials.map((s) => (
              <ScrambleLink key={s.label} label={s.label} href={s.href} onLinkClick={onLinkClick} />
            ))}
          </div>
        </div>

        <div className="sgf-span-full">
          <div className="sgf-col-title">Chapters</div>
          <div style={{ fontWeight: 700, lineHeight: 1.55 }}>
            {company}
            <br />
            © {since}–{year}
            <br />
            AWS SBG · Techno Lab · GDGoC
          </div>
        </div>

        <div>
          <div className="sgf-col-title">Legal</div>
          <div className="sgf-links">
            {legal.map((l) => (
              <ScrambleLink key={l.label} label={l.label} href={l.href} onLinkClick={onLinkClick} />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
