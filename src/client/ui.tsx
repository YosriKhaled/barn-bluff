import { useEffect, useRef, useState, type ReactNode } from "react";
import { ANIMALS, MODE_IDS, type Modes } from "../game/config";
import { sortCards, sum } from "../game/engine";
import { Animal, GROUND } from "./art";
import { animalName, cap, cardsN, modeText } from "./strings";

export function Sheet({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus(); }, []);
  return (
    <div className="sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}
        onKeyDown={(e) => { if (e.key === "Escape") onClose?.(); }}>
        <div className="awning" aria-hidden />
        <div className="sheet-body">
          <div className="sheet-head">
            <h2>{title}</h2>
            {onClose && <button className="plain" onClick={onClose}>Close</button>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

const group = (cards: number[]) => {
  const m = new Map<number, number>();
  for (const c of sortCards(cards)) m.set(c, (m.get(c) ?? 0) + 1);
  return [...m];
};

export function Notes({ cards, onTap, hint, empty }: { cards: number[]; onTap?: (v: number) => void; hint?: string; empty: string }) {
  if (cards.length === 0) return <p className="notes-empty">{empty}</p>;
  return (
    <div className="notes">
      {group(cards).map(([v, n]) => {
        const body = <><b>{v}</b>{n > 1 && <i>×{n}</i>}</>;
        const cls = `note v${v}${n > 1 ? " stack" : ""}`;
        return onTap
          ? <button key={v} className={cls} onClick={() => onTap(v)} aria-label={`${hint} ${v}, ${n} available`}>{body}</button>
          : <span key={v} className={cls}>{body}</span>;
      })}
    </div>
  );
}

/** My money, covered by default: people play this sitting next to each other. Hold to look, or tap for a few seconds. */
export function Purse({ money }: { money: number[] }) {
  const [held, setHeld] = useState(false);
  const at = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = () => { clearTimeout(timer.current); at.current = Date.now(); setHeld(true); };
  const cover = () => { clearTimeout(timer.current); setHeld(false); };
  const hide = () => {
    clearTimeout(timer.current);
    if (Date.now() - at.current < 300) timer.current = setTimeout(() => setHeld(false), 3000); else setHeld(false);
  };
  useEffect(() => { window.addEventListener("blur", cover); return () => { window.removeEventListener("blur", cover); clearTimeout(timer.current); }; }, []);
  const fan = Math.min(money.length, 13);
  return (
    <button className={held ? "purse open" : "purse"} onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not supported */ } show(); }}
      onPointerUp={hide} onPointerCancel={cover} onLostPointerCapture={() => { if (Date.now() - at.current >= 300) cover(); }}
      onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) show(); } }} onKeyUp={hide} onBlur={cover}
      onContextMenu={(e) => e.preventDefault()}>
      {held
        ? <><span className="purse-total">You have <b>{sum(money)}</b></span><Notes cards={money} empty="No money left" /></>
        : <><span className="fan" aria-hidden>{Array.from({ length: fan }, (_, i) => <span key={i} style={{ "--i": i - (fan - 1) / 2 } as React.CSSProperties} />)}</span>
          <span className="purse-total">Tap or hold to see your money</span>
          <span className="purse-count">{cardsN(money.length)}</span></>}
    </button>
  );
}

/** Tap money across from your hand to the table, then confirm. */
export function MoneyPicker({ money, start = [], need, byCount, table, confirm, onConfirm }: {
  /** byCount: the price is a number of cards, not an amount. */
  money: number[]; start?: number[]; need?: number; byCount?: boolean; table: string; confirm: (cards: number[]) => string; onConfirm: (cards: number[]) => void;
}) {
  const [out, setOut] = useState<number[]>(start);
  const [sent, setSent] = useState(false);
  useEffect(() => { if (sent) { const t = setTimeout(() => setSent(false), 2500); return () => clearTimeout(t); } }, [sent]);
  const left = [...money];
  for (const c of out) { const i = left.indexOf(c); if (i >= 0) left.splice(i, 1); }
  const total = sum(out);
  const size = byCount ? out.length : total;
  const short = need !== undefined && size < need, over = need !== undefined && size > need;
  const back = (v: number) => { const o = [...out]; o.splice(o.indexOf(v), 1); setOut(o); };
  return (
    <div className="picker">
      <div className="pile table">
        <p>{table} <b>{byCount ? cardsN(out.length) : total}</b></p>
        <Notes cards={out} onTap={back} hint="Take back" empty="Tap your money below to add it here" />
      </div>
      <div className="pile">
        <p>Still in your hand <b>{sum(left)}</b></p>
        <Notes cards={left} onTap={(v) => setOut([...out, v])} hint="Add" empty="Nothing left in your hand" />
      </div>
      {over && <p className="warn">{byCount ? `That's ${cardsN(size - need!)} too many.` : `You're overpaying by ${size - need!}. There's no change.`}</p>}
      <button className="go" disabled={short || sent || (byCount && over)} onClick={() => { setSent(true); onConfirm(out); }}>
        {short ? (byCount ? `Add ${cardsN(need! - size)}` : `Add ${need! - size} more`) : confirm(out)}
      </button>
    </div>
  );
}

export function RulesSheet({ onClose, modes }: { onClose: () => void; modes?: Modes }) {
  const on = MODE_IDS.filter((m) => modes?.[m]);
  return (
    <Sheet title="How to play" onClose={onClose}>
      <div className="rules">
        {on.length > 0 && <div className="extras"><h3>Extra rules in this game</h3>{on.map((m) => <p key={m}><b>{modeText[m].name}.</b> {modeText[m].about}</p>)}</div>}
        <p>Collect complete sets of four matching animals. Only complete sets score.</p>
        <h3>On your turn</h3>
        <p><b>Run an auction.</b> The top animal is turned over and everyone else bids. When the clock runs out, take the winner's money or pay them that amount and keep the animal.</p>
        <p><b>Or challenge for a trade.</b> Pick a player who has an animal you also have, and offer hidden money. They can accept your money, or make a hidden offer back. The higher offer wins the animal, and you each keep the money you were handed.</p>
        <h3>Good to know</h3>
        <p>There's no change, so small cards are precious. Zeros are for bluffing: people see how many cards you offer, not what they're worth.</p>
        <p>You can bid more than you have. If you win and can't pay, everyone sees your money and the auction restarts.</p>
        <p>If you both hold two of an animal, the trade is for both. If offers tie, the challenger offers again. If they tie twice, the challenger wins.</p>
        <p>Each donkey gives everyone money: 50, then 100, 200 and 500.</p>
        <p>If you lose your connection or leave, the computer plays for you until you come back.</p>
        <h3>Scoring</h3>
        <p>Add up your sets, then multiply by how many sets you have. Leftover money is worth nothing.</p>
        <ul className="values">
          {ANIMALS.map((a) => <li key={a.id}><span className="chip" style={{ background: GROUND[a.id] }}><Animal id={a.id} size={30} /></span>{cap(animalName[a.id])}<b>{a.value}</b></li>)}
        </ul>
      </div>
    </Sheet>
  );
}
