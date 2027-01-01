import { useEffect, useMemo, useState } from "react";
import type { GameView } from "../game/engine";

const COLORS = ["#ffc61a", "#2d7fc2", "#fff", "#2f9a55", "#e07b9a", "#8b4fb8"];

/** Paper confetti. Pure CSS, removed when it lands. */
export function Confetti({ count = 46 }: { count?: number }) {
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => ({
    left: `${Math.random() * 100}%`, background: COLORS[i % COLORS.length],
    animationDelay: `${Math.random() * 0.6}s`, animationDuration: `${1.8 + Math.random() * 1.4}s`,
    "--x": `${Math.random() * 120 - 60}px`, "--r": `${Math.random() * 900 - 450}deg`,
  }) as React.CSSProperties), [count]);
  return <div className="confetti" aria-hidden>{bits.map((s, i) => <i key={i} style={s} />)}</div>;
}

/** Money falling for everyone when a donkey turns up. */
function Rain({ amount }: { amount: number }) {
  const bills = useMemo(() => Array.from({ length: 16 }, () => ({
    left: `${Math.random() * 92}%`, animationDelay: `${Math.random() * 0.7}s`, animationDuration: `${1.4 + Math.random() * 0.9}s`,
    "--x": `${Math.random() * 80 - 40}px`, "--r": `${Math.random() * 360 - 180}deg`,
  }) as React.CSSProperties), []);
  return <div className="confetti" aria-hidden>{bills.map((s, i) => <span key={i} className={`note v${amount}`} style={s}><b>{amount}</b></span>)}</div>;
}

/** Shows an effect for a few seconds when its event arrives. */
export function Effects({ g }: { g: GameView }) {
  const [seen, setSeen] = useState(() => g.events.at(-1)?.id ?? 0);
  const big = g.events.filter((e) => e.id > seen && (e.k === "set" || e.k === "donkey")).at(-1);
  useEffect(() => {
    if (!big) return;
    const t = setTimeout(() => setSeen((s) => Math.max(s, big.id)), 3800);
    return () => clearTimeout(t);
  }, [big?.id]);
  if (!big) return null;
  return big.k === "donkey" ? <Rain key={big.id} amount={big.amount!} /> : <Confetti key={big.id} />;
}
