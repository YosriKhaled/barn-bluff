import type { AnimalId } from "../game/config";

const INK = "#14284b";
const eyes = (x1: number, x2: number, y: number, r = 2.6) => (
  <g fill={INK}><circle cx={x1} cy={y} r={r} /><circle cx={x2} cy={y} r={r} /></g>
);

/** Ground colour behind each animal. */
export const GROUND: Record<AnimalId, string> = {
  rooster: "#f7a48b", goose: "#8fc7e8", cat: "#c9b6ec", dog: "#9ed8b4", sheep: "#7fb8d9",
  goat: "#e9b872", donkey: "#c5e27d", pig: "#a9d6d0", cow: "#8ecb8a", horse: "#f2b5c4",
};

const FACE: Record<AnimalId, React.ReactNode> = {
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

export function Animal({ id, size = 64, label }: { id: AnimalId; size?: number; label?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {FACE[id]}
    </svg>
  );
}

/** Yellow livestock ear tag: the shape that carries bids and room codes. */
export function TagShape() {
  return (
    <svg className="tag-shape" viewBox="0 0 200 190" preserveAspectRatio="none" aria-hidden>
      <path fillRule="evenodd" d="M82 4h36c7 0 11 5 12 12l4 26c1 6 4 9 10 10l36 6c9 2 14 8 14 17v95c0 10-7 16-16 16H22c-9 0-16-6-16-16V75c0-9 5-15 14-17l36-6c6-1 9-4 10-10l4-26c1-7 5-12 12-12zM100 17a10 10 0 100 20 10 10 0 000-20z" fill="var(--tag)" />
    </svg>
  );
}

export function Barn({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 130" aria-hidden>
      <path d="M14 130V62l20-34 46-22 46 22 20 34v68z" fill="#c8402c" />
      <path d="M6 66l24-42L80 0l50 24 24 42-9 5-22-38L80 13 37 33 15 71z" fill="#14284b" />
      <path d="M50 130V76h60v54z" fill="#fff" />
      <path d="M55 130V81h23v49zM82 130V81h23v49z" fill="#a8301f" />
      <path d="M55 81l23 49M78 81l-23 49M82 81l23 49M105 81l-23 49" stroke="#fff" strokeWidth="4" />
      <path d="M68 34h24v24H68z" fill="#fff" /><path d="M72 38h16v16H72z" fill="#14284b" />
    </svg>
  );
}

/** Two rolling hills along the bottom of a scene. */
export function Hills() {
  return (
    <svg className="hills" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden>
      <path d="M0 42C90 4 190 8 270 34s100 18 130 4v62H0z" fill="#8cc685" />
      <path d="M0 66c110-30 210-22 400-2v36H0z" fill="#6db269" />
    </svg>
  );
}
