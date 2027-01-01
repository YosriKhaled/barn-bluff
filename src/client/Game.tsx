import { useEffect, useMemo, useRef, useState } from "react";
import { ANIMALS, FORCE_AFTER_MS, OPENING_MS, RAISE_MS, RERUN_MS, SET_SIZE, VALUE, type AnimalId } from "../game/config";
import { type Action, bestPayment, scores, sum, tradeOptions, waitingFor, type EventView, type GameView, type TradeOption } from "../game/engine";
import { Animal, Barn, GROUND, Hills, TagShape } from "./art";
import { useWakeLock, type RoomLink } from "./net";
import { animalName, cap, cardsN, count, eventLine } from "./strings";
import { MoneyPicker, Notes, Purse, RulesSheet, Sheet } from "./ui";

type Ph<T extends GameView["phase"]["t"]> = Extract<GameView["phase"], { t: T }>;

export function Game({ link }: { link: RoomLink }) {
  useWakeLock();
  const room = link.room!, g = room.game!, ph = g.phase, me = g.me;
  const name = (i: number) => g.players[i]!.name;
  const [sheet, setSheet] = useState<null | "rules" | "log" | "trade">(null);
  const [look, setLook] = useState<number | null>(null);
  const [counter, setCounter] = useState(false);
  const waiting = waitingFor(g);
  const mine = waiting === me;
  // One move per step, so a double tap isn't reported as a late move. Bids can repeat.
  const step = `${ph.t}${g.since}`;
  const sent = useRef({ step: "", at: 0 });
  const act = (a: Action) => {
    if (a.t !== "bid") {
      if (sent.current.step === step && Date.now() - sent.current.at < 2000) return;
      sent.current = { step, at: Date.now() };
    }
    link.send({ t: "act", a });
  };

  // Close half-finished choices when the game moves on.
  useEffect(() => { setCounter(false); setSheet((s) => (s === "trade" ? null : s)); }, [step]);
  useEffect(() => { if (mine) navigator.vibrate?.(60); }, [mine, step]);

  // A trade result gives way as soon as there is an animal to bid on.
  const result = useTradeResult(g.events, ph.t === "bidding" && g.turn !== me);

  if (ph.t === "over") return <Results link={link} />;

  return (
    <main className={(ph.t === "pay" || ph.t === "reoffer") && mine ? "game picking" : "game"}>
      <header>
        <span><b>{g.deck}</b> {g.deck === 1 ? "animal" : "animals"} left</span>
        <span className="row">
          <button className="plain" onClick={() => setSheet("log")}>History</button>
          <button className="plain" onClick={() => setSheet("rules")}>Rules</button>
        </span>
      </header>

      <Board link={link} waiting={waiting} onLook={setLook} />
      <h1 className={mine ? "status mine" : "status"} aria-live="polite">{statusLine(g, name)}</h1>

      <Stage g={g} skew={link.skew} name={name} />
      <News g={g} name={name} onOpen={() => setSheet("log")} />

      <footer>
        <Actions g={g} name={name} act={act} openTrade={() => setSheet("trade")} openCounter={() => setCounter(true)} />
        {waiting !== null && !mine && <Nudge since={g.since} skew={link.skew} who={name(waiting)} onForce={() => link.send({ t: "force" })} />}
        {!((ph.t === "pay" || ph.t === "reoffer") && mine) && <Purse money={g.money} />}
      </footer>

      {look !== null && <PlayerSheet g={g} seat={look} onClose={() => setLook(null)} />}
      {sheet === "rules" && <RulesSheet onClose={() => setSheet(null)} />}
      {sheet === "log" && <Sheet title="History" onClose={() => setSheet(null)}><ol className="log">{[...g.events].reverse().map((e) => <li key={e.id}>{eventLine(e, me, name)}</li>)}</ol></Sheet>}
      {sheet === "trade" && ph.t === "turn" && mine && <TradeSheet g={g} name={name} onClose={() => setSheet(null)} onOffer={(o, cards) => act({ t: "trade", to: o.to, animal: o.animal, cards })} />}
      {counter && ph.t === "reply" && mine && (
        <Sheet title="Your hidden offer" onClose={() => setCounter(false)}>
          <p>{name(ph.from)} put down {cardsN(ph.cards)}. Offer more than they did and you win {count(ph.count, ph.animal)}.</p>
          <MoneyPicker money={g.money} table="You offer" confirm={(c) => `Offer ${cardsN(c.length)}`} onConfirm={(cards) => act({ t: "counter", cards })} />
        </Sheet>
      )}
      {result.event && (
        <Sheet title={resultTitle(result.event, me)} onClose={result.close}>
          <p>{eventLine(result.event, me, name)}</p>
          <div className="pile"><p>You were handed <b>{sum(result.event.mine!.got)}</b></p><Notes cards={result.event.mine!.got} empty={result.event.k === "accept" ? "Nothing, they took your money" : "No cards"} /></div>
          <div className="pile"><p>You gave <b>{sum(result.event.mine!.gave)}</b></p><Notes cards={result.event.mine!.gave} empty="No cards" /></div>
          <button className="go" onClick={result.close}>Continue</button>
        </Sheet>
      )}
    </main>
  );
}

/** True while an auction is being rerun after a bluff was called. */
const bustNow = (g: GameView) => g.phase.t === "bidding" && g.phase.bid === 0 && g.events.at(-1)?.k === "bust";

const TRADE_ENDS = new Set(["accept", "win", "tie", "tieWin"]);

/** Newest trade result with private details that this player has not dismissed yet. */
function useTradeResult(events: EventView[], skip: boolean) {
  const [seen, setSeen] = useState(() => events.at(-1)?.id ?? 0);
  const newest = events.at(-1)?.id ?? 0;
  useEffect(() => { if (skip) setSeen(newest); }, [skip, newest]);
  const event = events.filter((e) => e.id > seen && e.mine && TRADE_ENDS.has(e.k)).at(-1);
  return { event, close: () => event && setSeen(event.id) };
}
function resultTitle(e: EventView, me: number) {
  if (e.k === "tie") return "It's a tie";
  if (e.k === "accept") return e.p === me ? "Offer accepted" : "You took the money";
  return e.p === me ? `You won the ${animalName[e.animal!]}` : `You lost the ${animalName[e.animal!]}`;
}

function statusLine(g: GameView, name: (i: number) => string): string {
  const ph = g.phase, me = g.me, T = name(g.turn);
  switch (ph.t) {
    case "turn": return g.turn === me ? "Your turn" : `${T} is choosing`;
    case "bidding":
      if (g.turn === me) return ph.bidder === null ? "You're selling. Wait for bids" : `${name(ph.bidder)} bids ${ph.bid}`;
      return ph.bidder === null ? `Bid for ${T}'s ${animalName[ph.animal]}` : ph.bidder === me ? "You have the highest bid" : `${name(ph.bidder)} bids ${ph.bid}`;
    case "decide": return g.turn === me ? "Sell it or keep it?" : `${T} is deciding`;
    case "pay": return ph.payer === me ? `Pay ${name(ph.payee)} ${ph.amount} for the ${animalName[ph.animal]}` : `${name(ph.payer)} is paying ${ph.payee === me ? "you" : name(ph.payee)}`;
    case "reoffer": return ph.from === me ? "Tied! Offer again" : `${name(ph.from)} is offering again`;
    case "reply": return ph.to === me ? `${name(ph.from)} wants your ${animalName[ph.animal]}` : ph.from === me ? `Waiting for ${name(ph.to)}` : `${name(ph.from)} challenges ${name(ph.to)}`;
    default: return "";
  }
}

function Board({ link, waiting, onLook }: { link: RoomLink; waiting: number | null; onLook: (i: number) => void }) {
  const { seats, game } = link.room!;
  const g = game!;
  // Me last, so my row sits next to my controls; everyone else in turn order after me.
  const order = g.players.map((_, i) => (g.me + 1 + i) % g.players.length);
  return (
    <ul className="board">
      {order.map((i) => {
        const p = g.players[i]!;
        return (
          <li key={i} className={`${waiting === i ? "active" : ""}${seats[i]?.online ? "" : " away"}`}>
            <button onClick={() => onLook(i)} aria-label={`Details for ${i === g.me ? "you" : p.name}`}>
            <span className="who"><span className={`dot p${i}`} /><b>{i === g.me ? "You" : p.name}</b><small>{seats[i]?.online ? cardsN(p.cards) : "offline"}</small></span>
            <span className="herd">
              {ANIMALS.filter((a) => p.herd[a.id]).map((a) => {
                const n = p.herd[a.id]!;
                return <span key={a.id} className={n === SET_SIZE ? "beast full" : "beast"} style={{ background: GROUND[a.id] }} role="img" aria-label={count(n, a.id)}><Animal id={a.id} size={26} /><i>{n}</i></span>;
              })}
              {Object.keys(p.herd).length === 0 && <small>No animals yet</small>}
            </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const OUTCOMES = new Set(["sold", "bought", "free", "accept", "win", "tieWin"]);

/** What just happened, shown while the next player decides. */
function outcome(g: GameView) {
  const i = g.events.findLastIndex((e) => OUTCOMES.has(e.k));
  if (i < 0) return null;
  return { event: g.events[i]!, set: g.events.slice(i + 1).some((e) => e.k === "set") };
}

function Stage({ g, skew, name }: { g: GameView; skew: number; name: (i: number) => string }) {
  const ph = g.phase;
  if (ph.t === "over") return null;
  if (ph.t === "turn") {
    const o = outcome(g);
    if (!o) return <section className="scene"><Barn className="barn" /><Hills /></section>;
    const e = o.event, animal = e.animal!;
    return (
      <section className="scene" style={{ background: GROUND[animal] }}>
        <Hills />
        <div className="lot">
          <figure><Animal id={animal} size={120} label={animalName[animal]} /></figure>
          <div className={o.set ? "news set" : "news"} key={e.id}>
            <p>{eventLine({ ...e, mine: undefined }, g.me, name)}</p>
            {o.set && <b>Full set!</b>}
          </div>
        </div>
      </section>
    );
  }
  const bid = ph.t === "bidding" || ph.t === "decide" ? ph.bid : ph.t === "pay" ? ph.amount : null;
  const two = "count" in ph && ph.count === 2;
  return (
    <section className="scene" style={{ background: GROUND[ph.animal] }}>
      <Hills />
      <div className="lot">
        <figure>
          <Animal id={ph.animal} size={120} label={animalName[ph.animal]} />
          <figcaption><b>{cap(two ? count(2, ph.animal) : animalName[ph.animal])}</b> {VALUE[ph.animal]}</figcaption>
        </figure>
        {bid !== null && (
          <div className="tag bid" key={bid}>
            <TagShape />
            <b>{bid}</b>
            {ph.t === "bidding" && <Clock endsAt={ph.endsAt} skew={skew} total={ph.bid > 0 ? RAISE_MS : bustNow(g) ? RERUN_MS : OPENING_MS} />}
          </div>
        )}
        {ph.t === "reply" && <div className="facedown"><div className="covers big" aria-hidden>{Array.from({ length: Math.min(ph.cards, 8) }, (_, i) => <span key={i} />)}</div><p>{ph.from === g.me ? "You" : name(ph.from)} put down <b>{cardsN(ph.cards)}</b></p></div>}
      </div>
    </section>
  );
}

/** The strip under the scene: a big moment if there is one, otherwise the last two things that happened. */
function News({ g, name, onOpen }: { g: GameView; name: (i: number) => string; onOpen: () => void }) {
  const ph = g.phase;
  if ((ph.t === "pay" && ph.payer === g.me) || (ph.t === "turn" && outcome(g))) return null;
  const bust = g.events.at(-1);
  if (bustNow(g) && bust) return (
    <div className="notice"><p>{bust.p === g.me ? "You" : name(bust.p!)} bid {bust.amount} but only had {sum(bust.cards!)}. Bid again!</p><Notes cards={bust.cards!} empty="No money at all" /></div>
  );
  const donkey = g.events.at(-2);
  if (ph.t === "bidding" && ph.bid === 0 && ph.animal === "donkey" && donkey?.k === "donkey") return (
    <div className="notice"><p>Donkey number {donkey.n}! Everyone gets {donkey.amount}</p></div>
  );
  return (
    <button className="last" onClick={onOpen} aria-label="Open the history">
      {g.events.slice(-2).map((e) => <span key={e.id}>{eventLine(e, g.me, name)}</span>)}
    </button>
  );
}

function PlayerSheet({ g, seat, onClose }: { g: GameView; seat: number; onClose: () => void }) {
  const p = g.players[seat]!;
  const score = scores(g.players.map((x) => x.herd)).find((x) => x.player === seat)!;
  const owned = ANIMALS.filter((a) => p.herd[a.id]);
  return (
    <Sheet title={seat === g.me ? "Your barn" : `${p.name}'s barn`} onClose={onClose}>
      <p>{score.sets.length ? `Score so far: ${score.total} (${score.base} × ${score.sets.length}).` : "No complete sets yet."} Holding {cardsN(p.cards)} of money.</p>
      <ul className="choices">
        {[...owned].reverse().map((a) => (
          <li key={a.id} className="owned">
            <span className="chip" style={{ background: GROUND[a.id] }}><Animal id={a.id} size={44} /></span>
            <span><b>{cap(count(p.herd[a.id]!, a.id))}</b><small>{p.herd[a.id] === SET_SIZE ? `Full set, worth ${a.value}` : `${SET_SIZE - p.herd[a.id]!} more for ${a.value}`}</small></span>
            <span className="pips" aria-hidden>{Array.from({ length: SET_SIZE }, (_, i) => <i key={i} className={i < p.herd[a.id]! ? "on" : ""} />)}</span>
          </li>
        ))}
        {owned.length === 0 && <li>No animals yet.</li>}
      </ul>
    </Sheet>
  );
}

function Clock({ endsAt, skew, total }: { endsAt: number; skew: number; total: number }) {
  const left = () => Math.max(0, endsAt - (Date.now() + skew));
  const [ms, setMs] = useState(left);
  useEffect(() => { setMs(left()); const t = setInterval(() => setMs(left()), 200); return () => clearInterval(t); }, [endsAt, skew]);
  return (
    <span className={ms < 3000 ? "clock soon" : "clock"}>
      <span className="bar"><span style={{ transform: `scaleX(${Math.min(1, ms / total)})` }} /></span>
      <span role="timer">{Math.ceil(ms / 1000)} s</span>
    </span>
  );
}

function Actions({ g, name, act, openTrade, openCounter }: {
  g: GameView; name: (i: number) => string; act: (a: Action) => void; openTrade: () => void; openCounter: () => void;
}) {
  const ph = g.phase, me = g.me;
  const options = useMemo(() => tradeOptions(g.players.map((p) => p.herd), me), [g.players, me]);
  if (ph.t === "turn" && g.turn === me) return (
    <div className="actions">
      {g.deck > 0 && <button className="go" onClick={() => act({ t: "auction" })}>Auction an animal</button>}
      <button className={g.deck > 0 ? "second" : "go"} disabled={options.length === 0} onClick={openTrade}>{options.length ? "Challenge for a trade" : "No trades possible yet"}</button>
    </div>
  );
  if (ph.t === "bidding" && g.turn !== me) return <Bids ph={ph} me={me} act={act} />;
  if (ph.t === "decide" && g.turn === me) {
    const poor = sum(g.money) < ph.bid;
    return (
      <div className="actions">
        <button className="go" onClick={() => act({ t: "take" })}>Sell to {name(ph.bidder)} for {ph.bid}</button>
        <button className="second" disabled={poor} onClick={() => act({ t: "buy" })}>{poor ? `You can't afford ${ph.bid}` : `Keep it and pay ${ph.bid}`}</button>
      </div>
    );
  }
  if (ph.t === "pay" && ph.payer === me) return <MoneyPicker key={g.since} money={g.money} need={ph.amount} start={bestPayment(g.money, ph.amount) ?? []} table="You pay" confirm={(c) => `Pay ${sum(c)}`} onConfirm={(cards) => act({ t: "pay", cards })} />;
  if (ph.t === "reply" && ph.to === me) return (
    <div className="actions">
      <button className="go" onClick={openCounter}>Make a hidden offer</button>
      <button className="second" onClick={() => act({ t: "accept" })}>Accept and give up {count(ph.count, ph.animal)}</button>
    </div>
  );
  if (ph.t === "reoffer" && ph.from === me) return <MoneyPicker key={g.since} money={g.money} table="You offer" confirm={(c) => `Offer ${cardsN(c.length)}`} onConfirm={(cards) => act({ t: "reoffer", cards })} />;
  return null;
}

function Bids({ ph, me, act }: { ph: Ph<"bidding">; me: number; act: (a: Action) => void }) {
  const cap = ph.caps[me];
  const leading = ph.bidder === me;
  // A new bid moves the numbers under your thumb, so pause the buttons for a moment.
  const [settling, setSettling] = useState(false);
  const last = useRef(ph.bid);
  useEffect(() => {
    if (last.current === ph.bid) return;
    last.current = ph.bid;
    setSettling(true);
    const t = setTimeout(() => setSettling(false), 350);
    return () => clearTimeout(t);
  }, [ph.bid]);
  return (
    <div className="actions">
      <div className="bids">
        {[10, 50, 100].map((up) => {
          const amount = ph.bid + up;
          return <button key={up} className="bidbtn" disabled={leading || settling || (cap !== undefined && amount > cap)} onClick={() => act({ t: "bid", auction: ph.auction, amount })}><b>{amount}</b><span>+{up}</span></button>;
        })}
      </div>
      {cap !== undefined && <p className="hint">{cap ? `You can bid up to ${cap}, the money you showed.` : "You showed you have no money, so you can't bid."}</p>}
    </div>
  );
}

function Nudge({ since, skew, who, onForce }: { since: number; skew: number; who: string; onForce: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    const t = setTimeout(() => setReady(true), Math.max(0, since + FORCE_AFTER_MS - (Date.now() + skew)) + 300);
    return () => clearTimeout(t);
  }, [since, skew]);
  return ready ? <button className="second" onClick={onForce}>{who} is taking a while. Play for them</button> : null;
}

function TradeSheet({ g, name, onClose, onOffer }: { g: GameView; name: (i: number) => string; onClose: () => void; onOffer: (o: TradeOption, cards: number[]) => void }) {
  const [pick, setPick] = useState<TradeOption | null>(null);
  const options = tradeOptions(g.players.map((p) => p.herd), g.me);
  if (pick) return (
    <Sheet title={`Offer to ${name(pick.to)}`} onClose={onClose}>
      <p>For {count(pick.count, pick.animal)}. They'll see how many cards you offer, but not what they're worth.</p>
      <MoneyPicker money={g.money} table="You offer" confirm={(c) => `Offer ${cardsN(c.length)}`} onConfirm={(cards) => onOffer(pick, cards)} />
      <button className="plain" onClick={() => setPick(null)}>Pick a different animal</button>
    </Sheet>
  );
  const groups = new Map<AnimalId, TradeOption[]>();
  for (const o of options) groups.set(o.animal, [...(groups.get(o.animal) ?? []), o]);
  return (
    <Sheet title="What do you want?" onClose={onClose}>
      <ul className="choices">
        {[...groups].reverse().flatMap(([animal, list]) => list.map((o) => (
          <li key={`${animal}${o.to}`}>
            <button onClick={() => setPick(o)}>
              <span className="chip" style={{ background: GROUND[animal] }}><Animal id={animal} size={44} /></span>
              <span><b>{cap(count(o.count, animal))} from {name(o.to)}</b><small>You have {g.players[g.me]!.herd[animal]}, they have {g.players[o.to]!.herd[animal]}. Worth {VALUE[animal]} as a set</small></span>
            </button>
          </li>
        )))}
      </ul>
    </Sheet>
  );
}

function Results({ link }: { link: RoomLink }) {
  const room = link.room!, g = room.game!;
  const table = scores(g.players.map((p) => p.herd));
  const top = table[0]!.total;
  const winners = table.filter((s) => s.total === top);
  const names = winners.map((w) => (w.player === g.me ? "You" : g.players[w.player]!.name));
  return (
    <main className="results">
      <div className="scene front" aria-hidden><Barn className="barn" /><Hills /><div className="parade">{(table[0]!.sets.length ? table[0]!.sets.slice(-4) : (["cow"] as AnimalId[])).map((id) => <Animal key={id} id={id} size={80} />)}</div></div>
      <h1>{names.length > 1 ? `${names.join(" and ")} share the win` : names[0] === "You" ? "You win!" : `${names[0]} wins!`}</h1>
      <ol>
        {table.map((s) => (
          <li key={s.player} className={s.total === top ? "won" : ""}>
            <div className="line"><span className={`dot p${s.player}`} /><b>{s.player === g.me ? "You" : g.players[s.player]!.name}</b><strong>{s.total}</strong></div>
            <div className="herd">{s.sets.map((id) => <span key={id} className="beast" style={{ background: GROUND[id] }} role="img" aria-label={animalName[id]}><Animal id={id} size={34} /></span>)}</div>
            <small>{s.sets.length ? `${s.base} × ${s.sets.length} ${s.sets.length === 1 ? "set" : "sets"}` : "No complete sets"}</small>
          </li>
        ))}
      </ol>
      {room.me === room.host
        ? <button className="go" onClick={() => link.send({ t: "again" })}>Play again</button>
        : <p className="lede">{room.seats[room.host]?.name} can start another game.</p>}
    </main>
  );
}
