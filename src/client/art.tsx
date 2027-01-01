import type { AnimalId, Beast } from "../game/config";

const INK = "#14284b";
const eyes = (x1: number, x2: number, y: number, r = 2.6) => (
  <g fill={INK} className="eyes"><circle cx={x1} cy={y} r={r} /><circle cx={x2} cy={y} r={r} /></g>
);

/** Ground colour behind each animal. */
export const GROUND: Record<Beast, string> = {
  rat: "#b9c0cf",
  rooster: "#f7a48b", goose: "#8fc7e8", cat: "#c9b6ec", dog: "#9ed8b4", sheep: "#7fb8d9",
  goat: "#e9b872", donkey: "#c5e27d", pig: "#a9d6d0", cow: "#8ecb8a", horse: "#f2b5c4",
};

const FACE: Record<Beast, React.ReactNode> = {
  rat: <>
    <circle cx="14" cy="20" r="12" fill="#8c7f86" /><circle cx="50" cy="20" r="12" fill="#8c7f86" />
    <circle cx="14" cy="20" r="7" fill="#f2a7b5" /><circle cx="50" cy="20" r="7" fill="#f2a7b5" />
    <path d="M14 30c2-14 34-14 36 0 1 12-10 28-18 30-8-2-19-18-18-30z" fill="#8c7f86" />
    <path d="M23 44h-14M24 48l-13 5M41 44h14M40 48l13 5" stroke="#14284b" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M28 55h8v6h-8z" fill="#fff" /><path d="M32 55v6" stroke="#14284b" strokeWidth="1" />
    <circle cx="32" cy="51" r="4.500" fill="#e57f98" />
    <path d="M18 27l9 4M46 27l-9 4" stroke="#14284b" strokeWidth="2.600" strokeLinecap="round" />
    {eyes(25, 39, 35, 3)}
  </>,
  rooster: <>
    <path d="M22 20c-4-8 3-13 7-8 0-8 8-9 9-2 5-5 11 1 6 10z" fill="#d23b2a" />
    <path d="M18 60c-2-22 2-44 15-44s17 22 14 44z" fill="#fff" />
    <path d="M18 60c0-9 3-13 7-10 3-5 8-5 11 0 5-4 11 0 11 10z" fill="#d98a2b" />
    <path d="M27 33l6-3 6 3-6 8z" fill="#ffb41f" />
    <path d="M30 40c-3 6-1 9 3 9s6-3 3-9l-3 3z" fill="#d23b2a" />
    {eyes(25, 41, 28)}
  </>,
  goose: <>
    <path d="M22 60c4-12 2-20 1-30C22 17 27 10 34 10s12 7 11 18c-1 12-2 20 3 32z" fill="#fff" />
    <path d="M25 34c4-5 14-5 18 0 1 7-4 11-9 11s-10-4-9-11z" fill="#f58220" />
    <path d="M26 37c5 2 11 2 16 0" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
    {eyes(28, 40, 25)}
  </>,
  cat: <>
    <path d="M12 12l14 8h12l14-8 1 26c0 12-9 19-21 19s-21-7-21-19z" fill="#5b5f73" />
    <path d="M16 19l7 5-6 5zM48 19l-7 5 6 5z" fill="#f2a7b5" />
    <path d="M32 40c7-4 13 0 12 7-2 6-7 9-12 9s-10-3-12-9c-1-7 5-11 12-7z" fill="#fff" />
    <path d="M29 41h6l-3 4z" fill="#f2a7b5" />
    <path d="M32 45v3m0 0c-1 3-5 3-6 1m6-1c1 3 5 3 6 1" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <g fill="#ffd34d"><ellipse cx="23" cy="34" rx="4.6" ry="4" /><ellipse cx="41" cy="34" rx="4.6" ry="4" /></g>
    <g fill={INK}><ellipse cx="23" cy="34" rx="1.5" ry="3.6" /><ellipse cx="41" cy="34" rx="1.5" ry="3.6" /></g>
  </>,
  dog: <>
    <path d="M17 18c4-7 26-7 30 0 4 8 4 20 2 28-2 7-8 11-17 11s-15-4-17-11c-2-8-2-20 2-28z" fill="#fff" />
    <path d="M32 13c9 0 14 3 16 8 2 7 0 16-6 17-8 0-10-10-10-25z" fill="#b8703a" />
    <path d="M18 16C9 15 6 26 8 36c1 7 8 7 10 0zM46 16c9-1 12 10 10 20-1 7-8 7-10 0z" fill="#8a4f26" />
    <path d="M27 39c0-4 10-4 10 0 0 3-3 5-5 5s-5-2-5-5z" fill={INK} />
    <path d="M32 44v4m0 0c-2 3-6 3-7 0m7 0c2 3 6 3 7 0" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
    {eyes(24, 40, 30, 3)}
  </>,
  sheep: <>
    <g fill="#fff"><circle cx="20" cy="22" r="10" /><circle cx="32" cy="16" r="11" /><circle cx="44" cy="22" r="10" /><circle cx="15" cy="36" r="9" /><circle cx="49" cy="36" r="9" /><circle cx="20" cy="49" r="9" /><circle cx="44" cy="49" r="9" /><circle cx="32" cy="38" r="18" /></g>
    <path d="M10 32c4-4 9-2 11 2-3 4-9 4-11-2zM54 32c-4-4-9-2-11 2 3 4 9 4 11-2z" fill="#3d4358" />
    <path d="M22 28c4-4 16-4 20 0 2 10-1 26-10 26S20 38 22 28z" fill="#3d4358" />
    <g fill="#fff"><circle cx="27" cy="36" r="3.4" /><circle cx="37" cy="36" r="3.4" /></g>{eyes(27.4, 36.6, 36.4, 1.8)}
    <path d="M29 46l3 2 3-2" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </>,
  goat: <>
    <path d="M25 22C22 12 15 7 9 8c5 3 8 9 9 18zM39 22c3-10 10-15 16-14-5 3-8 9-9 18z" fill="#7a6a58" />
    <path d="M20 26C12 24 6 28 5 33c6 3 12 2 16-2zM44 26c8-2 14 2 15 7-6 3-12 2-16-2z" fill="#e8dfd0" />
    <path d="M20 22c5-5 19-5 24 0 2 10 0 28-12 28S18 32 20 22z" fill="#fff" />
    <path d="M26 48c2 3 4 10 6 12 2-2 4-9 6-12z" fill="#e8dfd0" />
    <path d="M27 40c2-2 8-2 10 0-1 4-3 5-5 5s-4-1-5-5z" fill="#f0a9a0" />
    <g fill={INK}><rect x="22.5" y="29" width="6" height="3.6" rx="1.6" /><rect x="35.5" y="29" width="6" height="3.6" rx="1.6" /></g>
  </>,
  donkey: <>
    <path d="M22 26C14 20 11 9 15 3c8 3 12 12 13 21zM42 26c8-6 11-17 7-23-8 3-12 12-13 21z" fill="#6f7a90" />
    <path d="M22 21c-4-4-6-9-5-13 4 3 6 8 7 13zM42 21c4-4 6-9 5-13-4 3-6 8-7 13z" fill="#f2b7b0" />
    <path d="M20 26c4-7 20-7 24 0 2 8 3 16 2 23-2 8-7 11-14 11s-12-3-14-11c-1-7 0-15 2-23z" fill="#6f7a90" />
    <path d="M28 12c2-3 6-3 8 0l1 14c-3 4-7 4-10 0z" fill="#2f3750" />
    <path d="M18 47c2-7 26-7 28 0 0 8-6 13-14 13s-14-5-14-13z" fill="#f1efe9" />
    <g fill={INK}><ellipse cx="27" cy="48" rx="1.7" ry="2.4" /><ellipse cx="37" cy="48" rx="1.7" ry="2.4" /></g>
    <path d="M27 54c3 2 7 2 10 0" stroke={INK} strokeWidth="1.7" fill="none" strokeLinecap="round" />
    <g fill="#f1efe9"><circle cx="25" cy="34" r="4" /><circle cx="39" cy="34" r="4" /></g>{eyes(25, 39, 34.5)}
  </>,
  pig: <>
    <path d="M12 12c6-1 13 3 15 8l-9 10c-6-4-9-12-6-18zM52 12c-6-1-13 3-15 8l9 10c6-4 9-12 6-18z" fill="#e57f98" />
    <circle cx="32" cy="37" r="21" fill="#f7a8ba" />
    <ellipse cx="32" cy="43" rx="10" ry="7.5" fill="#e57f98" />
    <g fill={INK}><ellipse cx="28.5" cy="43" rx="1.8" ry="2.8" /><ellipse cx="35.5" cy="43" rx="1.8" ry="2.8" /></g>
    {eyes(23, 41, 32)}
  </>,
  cow: <>
    <path d="M17 18c-6 0-9-5-7-11 3 4 6 5 11 6zM47 18c6 0 9-5 7-11-3 4-6 5-11 6z" fill="#f3e2b8" />
    <path d="M18 22C10 18 4 21 3 26c5 5 12 5 16 2zM46 22c8-4 14-1 15 4-5 5-12 5-16 2z" fill={INK} />
    <path d="M18 18c5-6 23-6 28 0 3 9 3 20 0 28-3 6-8 9-14 9s-11-3-14-9c-3-8-3-19 0-28z" fill="#fff" />
    <path d="M18 18c3-4 8-5 12-5 1 9-1 20-7 22-5 0-7-10-5-17zM46 18c-2-2-5-4-8-4 0 7 1 11 5 12 3 0 4-4 3-8z" fill={INK} />
    <path d="M16 46c0-9 32-9 32 0 0 8-7 13-16 13s-16-5-16-13z" fill="#f4a9b4" />
    <g fill={INK}><ellipse cx="26" cy="47" rx="2" ry="2.6" /><ellipse cx="38" cy="47" rx="2" ry="2.6" /></g>
    <circle cx="24.5" cy="30" r="4" fill="#fff" />{eyes(24.5, 39.5, 30)}
  </>,
  horse: <>
    <path d="M20 22c-3-7-2-13 1-17 4 2 7 7 7 13zM44 22c3-7 2-13-1-17-4 2-7 7-7 13z" fill="#8a4a2b" />
    <path d="M20 21c5-6 19-6 24 0 2 9 1 17-1 25-1 9-5 14-11 14s-10-5-11-14c-2-8-3-16-1-25z" fill="#a85c34" />
    <path d="M29 20h6l2 24c-3 3-7 3-10 0z" fill="#fff" />
    <path d="M24 9c4-5 12-5 16 0 2 6-1 14-6 19-1-5-3-8-7-9-3-2-4-6-3-10z" fill="#3a2419" />
    <path d="M21 48c1-6 21-6 22 0 0 8-5 12-11 12s-11-4-11-12z" fill="#6d3820" />
    <g fill="#fff"><ellipse cx="27.5" cy="50" rx="1.8" ry="2.3" /><ellipse cx="36.5" cy="50" rx="1.8" ry="2.3" /></g>
    {eyes(23.5, 40.5, 32, 2.8)}
  </>,
};

export function Animal({ id, size = 64, label }: { id: Beast; size?: number; label?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {FACE[id]}
    </svg>
  );
}

/* ---------- Full-body animals ---------- */

interface Build { body: string; dark: string; belly: string; hoof: string; size: number; tail: React.ReactNode; extra?: React.ReactNode }

const curl = (d: string, color: string, w = 5) => <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" />;

const BUILD: Record<Exclude<Beast, "rooster" | "goose">, Build> = {
  rat: { body: "#8c7f86", dark: "#6f646b", belly: "#c9bfc4", hoof: "#f2a7b5", size: 0.78, tail: curl("M88 104c26 8 34-10 20-20-9-7-4-18 8-16", "#e59aa8", 5) },
  cat: { body: "#5b5f73", dark: "#474a5c", belly: "#fff", hoof: "#fff", size: 0.84, tail: curl("M88 108c20 2 22-18 14-28-5-7-2-15 5-16", "#5b5f73", 8) },
  dog: { body: "#fff", dark: "#dcd3c8", belly: "#f6efe6", hoof: "#b8703a", size: 0.88, tail: curl("M88 92c12-2 18-12 17-22", "#b8703a", 8), extra: <path d="M88 74c6 8 8 20 4 28-10 2-16-6-15-15 1-7 5-12 11-13z" fill="#b8703a" /> },
  sheep: { body: "#fff", dark: "#2c3144", belly: "#fff", hoof: "#1f2333", size: 0.95, tail: <circle cx="96" cy="84" r="8" fill="#f2eee6" />,
    extra: <g fill="#fff"><circle cx="32" cy="70" r="12" /><circle cx="27" cy="88" r="12" /><circle cx="36" cy="103" r="12" /><circle cx="52" cy="109" r="11" /><circle cx="69" cy="109" r="11" /><circle cx="84" cy="103" r="12" /><circle cx="93" cy="88" r="12" /><circle cx="88" cy="70" r="12" /><path d="M40 60h40v48H40z" /></g> },
  goat: { body: "#fff", dark: "#d9cfbf", belly: "#f3ece0", hoof: "#7a6a58", size: 0.95, tail: curl("M88 80c8-2 11-8 10-14", "#fff", 7) },
  donkey: { body: "#6f7a90", dark: "#566077", belly: "#e9e6df", hoof: "#2f3750", size: 1, tail: <>{curl("M90 78c10 4 12 16 10 26", "#6f7a90", 5)}<path d="M96 102h9l-1 13c-3 3-6 2-7-1z" fill="#2f3750" /></> },
  pig: { body: "#f7a8ba", dark: "#e07f97", belly: "#fbc3cf", hoof: "#b9566f", size: 0.95, tail: curl("M92 84c9 1 12-7 6-9-6-1-7 8 1 9 7 1 11-3 11-8", "#e57f98", 4) },
  cow: { body: "#fff", dark: "#d5dbe4", belly: "#fff", hoof: "#14284b", size: 1.04, tail: <>{curl("M90 76c12 4 13 18 11 30", "#fff", 5)}<path d="M97 104h9l-1 13c-3 3-6 2-7-1z" fill="#14284b" /></>,
    extra: <><path d="M26 84c8-3 15 3 14 12-1 8-7 12-12 12-3-6-4-16-2-24zM80 64c8 4 13 12 14 22-7 3-16 0-18-8-1-6 0-11 4-14z" fill="#14284b" /><path d="M50 110h20c0 7-4 10-10 10s-10-3-10-10z" fill="#f4a9b4" /></> },
  horse: { body: "#a85c34", dark: "#84431f", belly: "#b96b41", hoof: "#3a2419", size: 1.08, tail: <path d="M88 72c14 0 18 14 14 40-3 4-7 3-9-1 2-16 0-24-8-29z" fill="#3a2419" /> },
};

function Quad({ b }: { b: Build }) {
  const leg = (x: number, c: string, y = 92) => <g key={x}><rect x={x} y={y} width="14" height={126 - y} rx="6" fill={c} /><path d={`M${x} 119h14v4a5 5 0 01-5 5h-4a5 5 0 01-5-5z`} fill={b.hoof} /></g>;
  const legs = b.hoof === "#1f2333" ? "#2c3144" : b.body === "#fff" ? "#f1ece4" : b.body;
  return (
    <>
      <g className="tail">{b.tail}</g>
      {leg(27, b.dark)}{leg(79, b.dark)}
      <path d="M60 46c26 0 36 20 36 40 0 18-13 27-36 27S24 104 24 86c0-20 10-40 36-40z" fill={b.body} />
      {b.extra}
      {!b.extra && <ellipse cx="60" cy="92" rx="19" ry="17" fill={b.belly} />}
      {leg(42, legs, 98)}{leg(64, legs, 98)}
    </>
  );
}

const foot = (x: number) => <path d={`M${x} 104v16m0 0l-8 6m8-6v7m0-7l8 6`} stroke="#f58220" strokeWidth="4.5" strokeLinecap="round" fill="none" />;

/** A whole animal, standing. Head, tail and eyes move with CSS. */
export function Pet({ id, label, className = "", prize }: { id: Beast; label?: string; className?: string; prize?: boolean }) {
  const size = id === "rooster" ? 0.84 : id === "goose" ? 0.9 : BUILD[id].size;
  return (
    <svg className={`pet ${className}`} viewBox="0 -10 120 142" preserveAspectRatio="xMidYMax meet" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g transform={`translate(${60 * (1 - size)} ${128 * (1 - size)}) scale(${size})`}>
        {id === "rooster" ? <>
          <g className="tail"><path d="M80 92c8-26 20-36 34-32-6 4-8 8-8 13 6-2 10 0 12 4-8 0-11 4-12 9 4 0 7 2 8 6-12 8-24 10-34 0z" fill="#1f6b5c" /><path d="M82 94c6-16 14-22 22-22-6 6-7 16-10 24z" fill="#2f9a80" /></g>
          {foot(50)}{foot(70)}
          <path d="M60 54c24 0 36 14 36 32 0 16-14 24-36 24S24 102 24 86c0-18 12-32 36-32z" fill="#d98a2b" />
          <path d="M28 82c8-4 18 0 20 10-6 8-16 8-22 2zM92 82c-8-4-18 0-20 10 6 8 16 8 22 2z" fill="#a8561b" />
        </> : id === "goose" ? <>
          <g className="tail"><path d="M88 84c8-2 16-10 20-18 4 14 0 28-14 34z" fill="#e6edf2" /></g>
          {foot(50)}{foot(70)}
          <path d="M60 54c24 0 38 14 38 32 0 16-16 24-38 24S22 102 22 86c0-18 14-32 38-32z" fill="#fff" />
          <path d="M26 80c9-5 20 0 22 11-7 9-18 9-24 2zM94 80c-9-5-20 0-22 11 7 9 18 9 24 2z" fill="#d3dfe7" />
        </> : <Quad b={BUILD[id]} />}
        <g className="head"><g transform="translate(28 1)">{FACE[id]}</g></g>
        {prize && <g transform="translate(60 84)"><path d="M-8 8l-5 22 8-4 5 6 5-6 8 4-5-22z" fill="#2d7fc2" />{Array.from({ length: 12 }, (_, i) => <ellipse key={i} cy="-13" rx="5" ry="7" fill="#2d7fc2" transform={`rotate(${i * 30})`} />)}<circle r="12" fill="#fff" /><path d="M0-9l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L0 4l-5.600 3 1.200-6.200L-9-3.500l6.300-.8z" fill="#ffb41f" /></g>}
      </g>
    </svg>
  );
}

/* ---------- Fairground ---------- */

export function Barn({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 170" aria-hidden>
      <path d="M20 170V82l22-42 58-28 58 28 22 42v88z" fill="#c8402c" />
      <path d="M36 170V80M52 170V52M148 170V52M164 170V80" stroke="#a42a1c" strokeWidth="2" />
      <path d="M8 88l28-54L100 2l64 32 28 54-11 6-26-48-55-27-55 27-26 48z" fill="#14284b" />
      <path d="M58 170V98h84v72z" fill="#fff" /><path d="M65 170v-65h70v65z" fill="#4a1210" />
      <path d="M58 98h-32v72h32zM142 98h32v72h-32z" fill="#a42a1c" /><path d="M28 101h28v67H28zM144 101h28v67h-28zM28 101l28 67M56 101l-28 67M144 101l28 67M172 101l-28 67" stroke="#fff" strokeWidth="4" fill="none" />
      <circle cx="100" cy="62" r="17" fill="#fff" /><circle cx="100" cy="62" r="12" fill="#14284b" /><path d="M100 50v24M88 62h24" stroke="#fff" strokeWidth="3" />
    </svg>
  );
}

const FLAGS = ["#ffc61a", "#2d7fc2", "#fff", "#2f9a55", "#e07b9a"];
/** A string of pennants across the top of a scene. */
export function Bunting() {
  const n = 11, w = 400 / n;
  const sag = (x: number) => 4 + 26 * (1 - ((x - 200) / 200) ** 2);
  return (
    <svg className="bunting" viewBox="0 0 400 66" preserveAspectRatio="xMidYMin slice" aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const a = i * w + 3, b = (i + 1) * w - 3, m = (a + b) / 2;
        return <path key={i} d={`M${a} ${sag(a)}L${b} ${sag(b)}L${m} ${sag(m) + 31}z`} fill={FLAGS[i % FLAGS.length]} />;
      })}
      <path d="M0 4Q200 56 400 4" stroke="#14284b" strokeWidth="3" fill="none" />
    </svg>
  );
}

export function Hay({ className = "" }: { className?: string }) {
  return (
    <svg className={`hay ${className}`} viewBox="0 0 90 60" aria-hidden>
      <path d="M6 14l12-10h66l-8 10z" fill="#ffdf7e" /><path d="M76 14l8-10v42l-8 12z" fill="#c98f1f" />
      <rect x="6" y="14" width="70" height="44" rx="3" fill="#f2b83b" />
      <path d="M14 22h14M34 28h16M56 20h12M12 36h18M42 40h14M62 34h8M18 50h16M48 52h18" stroke="#c98f1f" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M24 14v44M58 14v44" stroke="#a42a1c" strokeWidth="3" />
    </svg>
  );
}

/** Yellow livestock ear tag: the shape that carries bids and room codes. */
export function TagShape() {
  return (
    <svg className="tag-shape" viewBox="0 0 200 190" overflow="visible" preserveAspectRatio="none" aria-hidden>
      <path fillRule="evenodd" transform="translate(0 7)" fillOpacity=".22" d="M82 4h36c7 0 11 5 12 12l4 26c1 6 4 9 10 10l36 6c9 2 14 8 14 17v95c0 10-7 16-16 16H22c-9 0-16-6-16-16V75c0-9 5-15 14-17l36-6c6-1 9-4 10-10l4-26c1-7 5-12 12-12zM100 17a10 10 0 100 20 10 10 0 000-20z" />
      <path fillRule="evenodd" d="M82 4h36c7 0 11 5 12 12l4 26c1 6 4 9 10 10l36 6c9 2 14 8 14 17v95c0 10-7 16-16 16H22c-9 0-16-6-16-16V75c0-9 5-15 14-17l36-6c6-1 9-4 10-10l4-26c1-7 5-12 12-12zM100 17a10 10 0 100 20 10 10 0 000-20z" fill="var(--tag)" />
      <path d="M16 160V77c0-6 3-9 8-10l34-6c9-2 14-7 15-15l4-25c1-5 3-7 7-7h32c4 0 6 2 7 7l4 25c1 8 6 13 15 15l34 6c5 1 8 4 8 10v83" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Prize ribbon. */
export function Rosette({ text, color = "#2d7fc2" }: { text: string; color?: string }) {
  const petals = Array.from({ length: 16 }, (_, i) => `rotate(${i * 22.5} 50 46)`);
  return (
    <svg className="rosette" viewBox="0 0 100 130" aria-hidden>
      <path d="M36 74L22 126l16-8 10 10 6-50zM64 74l14 52-16-8-10 10-6-50z" fill={color} /><path d="M36 74L22 126l16-8 10 10 6-50z" fill="#14284b" fillOpacity=".22" />
      {petals.map((t) => <ellipse key={t} cx="50" cy="12" rx="10" ry="13" fill={color} transform={t} />)}
      <circle cx="50" cy="46" r="31" fill="#fff" /><circle cx="50" cy="46" r="26" fill="#ffc61a" />
      <text x="50" y="57" textAnchor="middle" fontSize="32" fontFamily="var(--display)" fill={INK}>{text}</text>
    </svg>
  );
}

const PADDLE = ["#2d7fc2", "#d8452f", "#2f9a55", "#8b4fb8", "#e5801a", "#16857f"];
/** Each player's auction paddle. Shows their initial, or their bid while it stands. */
export function Paddle({ seat, text, up }: { seat: number; text: string; up?: boolean }) {
  return (
    <span className={up ? "paddle up" : "paddle"} style={{ "--c": PADDLE[seat % PADDLE.length] } as React.CSSProperties} aria-hidden>
      <b className={text.length > 3 ? "tiny" : text.length > 2 ? "small" : ""}>{text}</b>
    </span>
  );
}

const ICONS = {
  sound: <><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" /><path d="M16 9c2 2 2 4 0 6M18.500 6.500c4 3.500 4 7.500 0 11" /></>,
  mute: <><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" /><path d="M16.500 9.500l5 5M21.500 9.500l-5 5" /></>,
  log: <path d="M5 6h14M5 12h14M5 18h9" />,
  help: <><path d="M8.500 9c0-5 7.500-5 7.500-.5 0 3-3.700 3-3.700 6" /><path d="M12.300 19v.1" strokeWidth="3.200" /></>,
  leave: <><path d="M13 4H5v16h8M10 12h11M17 8l4 4-4 4" /></>,
};
export function Icon({ name }: { name: keyof typeof ICONS }) {
  return <svg className="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[name]}</svg>;
}
