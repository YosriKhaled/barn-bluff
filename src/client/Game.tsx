import { useEffect, useMemo, useRef, useState } from "react";
import { ANIMALS, CLOCKS, FORCE_AFTER_MS, COUNT_FROM, VALUE, type AnimalId, type Beast } from "../game/config";
import { type Action, bestPayment, countAt, scores, setSize, sortCards, sum, tradeOptions, waitingFor, type EventView, type GameView, type Score, type TradeOption } from "../game/engine";
import { Animal, Bunting, GROUND, Hay, Icon, Paddle, Pet, Rosette, TagShape } from "./art";
import { Confetti, Effects } from "./fx";
import { useWakeLock, type RoomLink } from "./net";
import { play, useGameSounds, useMuted } from "./sound";
import { animalName, cap, cardsN, count, eventLine, lotName } from "./strings";
import { MoneyPicker, Notes, Purse, RulesSheet, Sheet } from "./ui";

type Ph<T extends GameView["phase"]["t"]> = Extract<GameView["phase"], { t: T }>;

export function Game({ link, exit }: { link: RoomLink; exit: () => void }) {
  useWakeLock();
  const room = link.room!, g = room.game!, ph = g.phase, me = g.me;
  const name = (i: number) => g.players[i]!.name;
  const [sheet, setSheet] = useState<null | "rules" | "log" | "trade" | "leave">(null);
  const [look, setLook] = useState<number | null>(null);
  const [counter, setCounter] = useState(false);
  const waiting = waitingFor(g);
  const mine = waiting === me;
  // One move per step, so a double tap isn't reported as a late move. Bids can repeat.
  const step = `${ph.t}${g.since}`;
  const sent = useRef({ step: "", at: 0 });
  const act = (a: Action) => {
    if (a.t !== "bid" && a.t !== "claim") {
      if (sent.current.step === step && Date.now() - sent.current.at < 1200) return;
      sent.current = { step, at: Date.now() };
    }
    link.send({ t: "act", a });
  };

  // Close half-finished choices when the game moves on.
  useEffect(() => { setCounter(false); setSheet((s) => (s === "trade" ? null : s)); }, [step]);
  useGameSounds(g);
  const [muted, toggleSound] = useMuted();
  const covered = room.seats[me]!.cover;

  // A trade result gives way as soon as there is an animal to bid on.
  const result = useTradeResult(g.events, ph.t === "bidding" && g.turn !== me);

  if (ph.t === "over") return <Results link={link} />;

  const picking = (ph.t === "pay" || ph.t === "reoffer" || ph.t === "rat") && mine && !covered;
  return (
    <main className={picking ? "game picking" : "game"}>
      <header>
        <span className="left"><i aria-hidden /><b>{g.deck}</b> {g.deck === 1 ? "card" : "cards"} left</span>
        <button className="tool" onClick={toggleSound} aria-label={muted ? "Turn sound on" : "Turn sound off"}><Icon name={muted ? "mute" : "sound"} /></button>
        <button className="tool" onClick={() => setSheet("log")} aria-label="History"><Icon name="log" /></button>
        <button className="tool" onClick={() => setSheet("rules")} aria-label="Rules"><Icon name="help" /></button>
        <button className="tool" onClick={() => setSheet("leave")} aria-label="Leave"><Icon name="leave" /></button>
      </header>

      <Rivals link={link} waiting={waiting} onLook={setLook} />
      <Stage g={g} skew={link.skew} name={name} mine={mine && !covered} />
      <News g={g} name={name} waitingOn={waiting !== null && !mine && !room.seats[waiting]!.online && !room.seats[waiting]!.cover ? name(waiting) : null} onOpen={() => setSheet("log")} />

      <footer>
        {!picking && <MyBarn g={g} onLook={() => setLook(me)} />}
        {covered
          ? <div className="actions"><p className="hint">The computer is playing for you.</p><button className="go" onClick={() => link.send({ t: "back" })}>Take over again</button></div>
          : <Actions g={g} name={name} act={act} skew={link.skew} warn={() => link.warn("outbid")} openTrade={() => setSheet("trade")} openCounter={() => setCounter(true)} />}
        {waiting !== null && !mine && !room.seats[waiting]!.cover && !g.players[waiting]!.bot && <Nudge since={g.since} skew={link.skew} who={name(waiting)} onForce={() => link.send({ t: "force" })} />}
        {!picking && <Purse money={g.money} />}
      </footer>

      <Effects g={g} />
      {sheet === "leave" && (
        <Sheet title="Leave the game?" onClose={() => setSheet(null)}>
          <p>The computer will play for you until you come back. You can return from the home screen on this phone.</p>
          <button className="go" onClick={() => setSheet(null)}>Keep playing</button>
          <button className="second" onClick={() => { link.send({ t: "leave" }); setTimeout(exit, 150); }}>Leave</button>
        </Sheet>
      )}
      {look !== null && <PlayerSheet g={g} seat={look} onClose={() => setLook(null)} />}
      {sheet === "rules" && <RulesSheet modes={g.modes} onClose={() => setSheet(null)} />}
      {sheet === "log" && <Sheet title="History" onClose={() => setSheet(null)}><ol className="log">{[...g.events].reverse().map((e) => <li key={e.id}>{eventLine(e, me, name)}</li>)}</ol></Sheet>}
      {sheet === "trade" && ph.t === "turn" && mine && <TradeSheet g={g} name={name} onClose={() => setSheet(null)} onOffer={(o, cards) => act({ t: "trade", to: o.to, animal: o.animal, cards })} />}
      {counter && ph.t === "reply" && mine && (
        <Sheet title="Your hidden offer" onClose={() => setCounter(false)}>
          <p>{name(ph.from)} put down {cardsN(ph.cards)}. {ph.animal === "rat" ? "Offer more than they did and they get your rats too. Offer less and you get theirs." : `Offer more than they did and you win ${count(ph.count, ph.animal)}.`}</p>
          <MoneyPicker money={g.money} table="You offer" confirm={(c) => `Offer ${cardsN(c.length)}`} onConfirm={(cards) => act({ t: "counter", cards })} />
        </Sheet>
      )}
      {result.event && (
        <Sheet title={resultTitle(result.event, me)} onClose={result.close}>
          <p>{eventLine({ ...result.event, mine: undefined }, me, name)}</p>
          <div className="reveal"><div className="pile"><p>You were handed <b>{sum(result.event.mine!.got)}</b></p><Notes cards={result.event.mine!.got} empty={result.event.k === "accept" ? "Nothing, they took your money" : "No cards"} /></div>
          <div className="pile"><p>You gave <b>{sum(result.event.mine!.gave)}</b></p><Notes cards={result.event.mine!.gave} empty="No cards" /></div></div>
          <button className="go" onClick={result.close}>Continue</button>
        </Sheet>
      )}
    </main>
  );
}

/** True while an auction is being rerun after a bluff was called. */
const bustNow = (g: GameView) => g.phase.t === "bidding" && g.phase.bid === 0 && g.events.at(-1)?.k === "bust";

const TRADE_ENDS = new Set(["accept", "win", "tie", "tieWin", "ratMoved"]);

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
  if (e.k === "ratMoved") return e.p === me ? "Your rats are gone" : "You got the rats";
  if (e.k === "accept") return e.p === me ? "Offer accepted" : "You took the money";
  return e.p === me ? `You won the ${animalName[e.animal!]}` : `You lost the ${animalName[e.animal!]}`;
}

function statusLine(g: GameView, name: (i: number) => string): string {
  const ph = g.phase, me = g.me, T = name(g.turn);
  switch (ph.t) {
    case "turn": return g.turn !== me ? `${T} is choosing` : ph.may ? "Run an auction too?" : ph.only ? "Turn over another card" : "Your turn";
    case "count": return g.turn === me ? "You're counting down" : `${T} is counting down`;
    case "rat": return ph.at === me ? "Take the rat, or pay?" : `Will ${name(ph.at)} take the rat?`;
    case "bidding":
      if (g.turn === me) return ph.bidder === null ? "You're selling. Wait for bids" : `${name(ph.bidder)} bids ${ph.bid}`;
      return ph.bidder === null ? `Bid for ${T}'s ${lotName(ph, "")}` : ph.bidder === me ? "You have the highest bid" : `${name(ph.bidder)} bids ${ph.bid}`;
    case "decide": return g.turn === me ? "Sell it or keep it?" : `${T} is deciding`;
    case "pay": return ph.payer === me ? `Pay ${name(ph.payee)} ${ph.premium ? cardsN(ph.amount) : ph.amount} for ${lotName(ph)}` : `${name(ph.payer)} is paying ${ph.payee === me ? "you" : name(ph.payee)}`;
    case "reoffer": return ph.from === me ? "Tied! Offer again" : `${name(ph.from)} is offering again`;
    case "reply": return ph.to === me ? (ph.animal === "rat" ? `${name(ph.from)} challenges you over rats` : `${name(ph.from)} wants your ${animalName[ph.animal]}`) : ph.from === me ? `Waiting for ${name(ph.to)}` : `${name(ph.from)} challenges ${name(ph.to)}`;
    default: return "";
  }
}

type Barn = Pick<GameView["players"][number], "herd" | "rats" | "premiums">;
const isEmpty = (p: Barn) => Object.keys(p.herd).length === 0 && p.rats === 0 && p.premiums.length === 0;

function Herd({ of, size, max = 99 }: { of: Barn; size: number; max?: number }) {
  const chips = [
    ...ANIMALS.filter((a) => of.herd[a.id]).reverse().map((a) => {
      const n = of.herd[a.id]!;
      return <span key={a.id} className={n === size ? "beast full" : "beast"} style={{ background: GROUND[a.id] }} role="img" aria-label={count(n, a.id)}><Animal id={a.id} size={26} /><i key={n}>{n}</i></span>;
    }),
    ...of.premiums.map((id) => <span key={`p${id}`} className="beast prize" style={{ background: GROUND[id] }} role="img" aria-label={`premium ${animalName[id]}`}><Animal id={id} size={26} /><i>★</i></span>),
    ...(of.rats ? [<span key="rat" className="beast" style={{ background: GROUND.rat }} role="img" aria-label={count(of.rats, "rat")}><Animal id="rat" size={26} /><i key={of.rats}>{of.rats}</i></span>] : []),
  ];
  const shown = chips.length > max ? chips.slice(0, max - 1) : chips;
  return <span className="herd">{shown}{chips.length > shown.length && <span className="beast more">+{chips.length - shown.length}</span>}</span>;
}

/** Everyone else, side by side in turn order, each holding up their auction paddle. */
function Rivals({ link, waiting, onLook }: { link: RoomLink; waiting: number | null; onLook: (i: number) => void }) {
  const { seats, game } = link.room!;
  const g = game!, ph = g.phase;
  const order = g.players.slice(1).map((_, i) => (g.me + 1 + i) % g.players.length);
  return (
    <ul className={`rivals n${order.length}`}>
      {order.map((i) => {
        const p = g.players[i]!, s = seats[i]!;
        const bid = (ph.t === "bidding" || ph.t === "decide") && ph.bidder === i ? ph.bid : null;
        const premium = ph.t === "decide" && ph.premium;
        return (
          <li key={i} className={`${waiting === i ? "active" : ""}${s.online || s.cover ? "" : " away"}`}>
            <button onClick={() => onLook(i)} aria-label={`Details for ${p.name}`}>
              <Paddle key={bid ?? "rest"} seat={i} text={bid === null ? [...p.name][0]!.toUpperCase() : premium ? `${bid}×` : String(bid)} up={bid !== null} />
              <span className="who"><b>{p.name}</b><small>{s.cover ? "computer" : s.online ? cardsN(p.cards) : "offline"}</small></span>
              <Herd of={p} size={setSize(g.modes)} max={order.length >= 4 ? 6 : order.length === 3 ? 8 : 14} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function MyBarn({ g, onLook }: { g: GameView; onLook: () => void }) {
  const mine = g.players[g.me]!;
  const ph = g.phase;
  const leading = (ph.t === "bidding" || ph.t === "decide") && ph.bidder === g.me;
  return (
    <button className="mybarn" onClick={onLook} aria-label="Your barn">
      <Paddle key={leading ? ph.bid : "rest"} seat={g.me} text={leading ? String(ph.bid) : "You"} up={leading} />
      {!isEmpty(mine) ? <Herd of={mine} size={setSize(g.modes)} /> : <span className="empty">Your barn is empty</span>}
    </button>
  );
}

const OUTCOMES = new Set(["sold", "bought", "free", "accept", "win", "tieWin", "ratTaken", "ratMoved", "premiumFree"]);

/** What just happened, shown while the next player decides. */
function outcome(g: GameView) {
  const i = g.events.map((e) => OUTCOMES.has(e.k)).lastIndexOf(true);
  if (i < 0) return null;
  return { event: g.events[i]!, set: g.events.slice(i + 1).some((e) => e.k === "set"), dove: g.events.slice(i + 1).some((e) => e.k === "dove") };
}

interface RingProps {
  animal: Beast | null; second?: AnimalId; premium?: boolean;
  /** Two of the same animal, as in a trade between pairs. */
  two?: boolean;
  plate?: string; sign: string; mine: boolean; onlookers?: boolean; children?: React.ReactNode;
}

/** The show ring: bunting, a sunburst in the animal's colour, hay, and the animal on its stand. */
function Ring({ animal, second, premium, two, plate, sign, mine, onlookers, children }: RingProps) {
  const pair = second ?? (two ? animal : null);
  return (
    <section className="ring" style={{ "--glow": animal ? GROUND[animal] : "#ffd65c" } as React.CSSProperties}>
      <div className="burst" aria-hidden />
      <Bunting />
      <div className="floor" aria-hidden />
      <Hay className="l" /><Hay className="r" />
      <h1 className={mine ? "sign mine" : "sign"} aria-live="polite"><span>{sign}</span></h1>
      <div className={children ? "show" : "show alone"}>
        <div className={pair ? "stand two" : "stand"} key={`${animal}${second ?? ""}${premium ? "p" : ""}`}>
          {onlookers ? <><Pet id="goat" /><Pet id="cow" /><Pet id="pig" /></>
            : animal && <><Pet id={animal} prize={premium} label={lotName({ animal, premium }, "")} />{pair && <Pet id={pair} label={second && animalName[second]} />}</>}
          {plate && <p className="plate">{plate}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

const STAMP: Partial<Record<EventView["k"], string>> = { sold: "Sold!", bought: "Sold!", free: "Free!", premiumFree: "Free!", accept: "Deal!", ratTaken: "Yuck!", ratMoved: "Rats!" };

function Pot({ cards, children }: { cards: number; children: React.ReactNode }) {
  return <div className="facedown"><div className="covers" aria-hidden>{Array.from({ length: Math.min(cards, 8) }, (_, i) => <span key={i} />)}</div><p>{children}</p></div>;
}

function Stage({ g, skew, name, mine }: { g: GameView; skew: number; name: (i: number) => string; mine: boolean }) {
  const ph = g.phase, sign = statusLine(g, name);
  if (ph.t === "over") return null;
  if (ph.t === "turn") {
    const o = outcome(g);
    if (!o) return <Ring animal={null} sign={sign} mine={mine} onlookers />;
    const e = o.event, trade = e.k === "accept" || e.k === "win" || e.k === "tieWin";
    return (
      <Ring animal={e.animal!} second={e.second} premium={e.premium} sign={sign} mine={mine} two={trade && e.n === 2}>
        <div className="news" key={e.id}>
          {o.set ? <Rosette text={String(setSize(g.modes))} /> : <b className="stamp">{STAMP[e.k] ?? "Won!"}</b>}
          <p>{eventLine({ ...e, mine: undefined }, g.me, name)}{o.set ? " Full set!" : ""}{o.dove ? " Dove bonus!" : ""}</p>
        </div>
      </Ring>
    );
  }
  if (ph.t === "rat") return (
    <Ring animal="rat" sign={sign} mine={mine} plate="Rat">
      <div className="side"><Pot cards={ph.pot}>{ph.pot ? <>Comes with <b>{cardsN(ph.pot)}</b></> : "Nothing paid yet"}</Pot></div>
    </Ring>
  );
  if (ph.t === "count") return (
    <Ring animal={ph.animal} premium sign={sign} mine={mine} plate={`Premium ${animalName[ph.animal]} +250`}>
      <div className="side"><Countdown ph={ph} skew={skew} /></div>
    </Ring>
  );
  const premium = "premium" in ph && ph.premium, second = "second" in ph ? ph.second : undefined;
  const bid = ph.t === "bidding" || ph.t === "decide" ? ph.bid : ph.t === "pay" ? ph.amount : null;
  const plate = premium ? `Premium ${animalName[ph.animal]} +250` : ph.animal === "rat" ? "Rats" : `${cap(animalName[ph.animal])} ${VALUE[ph.animal]}${second ? `, ${animalName[second]} ${VALUE[second]}` : ""}`;
  return (
    <Ring animal={ph.animal} second={second} premium={premium} sign={sign} mine={mine} two={"count" in ph && ph.animal !== "rat" && ph.count === 2} plate={plate}>
      <div className="side">
        {bid !== null && (
          <div className="tag bid" key={bid}>
            <TagShape />
            <b className={bid > 999 ? "long" : ""}>{bid}</b>
            {premium && <span className="unit">{bid === 1 ? "card" : "cards"}</span>}
            {ph.t === "bidding" && <Clock endsAt={ph.endsAt} skew={skew} total={ph.span ?? CLOCKS.normal.raise} called={ph.bid > 0} />}
          </div>
        )}
        {ph.t === "reply" && <Pot cards={ph.cards}>{ph.from === g.me ? "You" : name(ph.from)} put down <b>{cardsN(ph.cards)}</b></Pot>}
      </div>
    </Ring>
  );
}

/** The number being called right now, updated from the server's clock. */
function useCount(ph: Ph<"count">, skew: number) {
  const now = () => countAt(ph, Date.now() + skew);
  const [n, setN] = useState(now);
  useEffect(() => { setN(now()); const t = setInterval(() => setN(now()), 80); return () => clearInterval(t); }, [ph.startedAt, skew]);
  return n;
}

function Countdown({ ph, skew }: { ph: Ph<"count">; skew: number }) {
  const n = useCount(ph, skew);
  useEffect(() => { play("tick"); }, [n]);
  return <div className="tag bid" key={n}><TagShape /><b>{n}</b><span className="unit">{n === 1 ? "card" : "cards"}</span></div>;
}

function Claim({ ph, skew, cards, act }: { ph: Ph<"count">; skew: number; cards: number; act: (a: Action) => void }) {
  const n = useCount(ph, skew);
  const seen = useRef(n);
  return (
    <div className="actions">
      <button className="go claim" disabled={cards < n} onPointerDown={() => { seen.current = n; }} onClick={() => act({ t: "claim", auction: ph.auction, n: Math.max(seen.current, n) })}>
        {cards < n ? `You have ${cardsN(cards)}` : `Mine for ${cardsN(n)}!`}
      </button>
      <p className="hint">{n < COUNT_FROM || cards >= n ? "The price drops until someone calls. Any cards count, even zeros." : "Wait for the price to drop."}</p>
    </div>
  );
}

/** The strip under the scene: a big moment if there is one, otherwise the last two things that happened. */
function News({ g, name, waitingOn, onOpen }: { g: GameView; name: (i: number) => string; waitingOn: string | null; onOpen: () => void }) {
  const ph = g.phase;
  if (waitingOn) return <div className="notice"><p>{waitingOn} is offline. The computer will step in shortly.</p></div>;
  if ((ph.t === "pay" && ph.payer === g.me) || (ph.t === "rat" && ph.at === g.me) || (ph.t === "turn" && outcome(g))) return null;
  const bust = g.events.at(-1);
  if (bustNow(g) && bust) return (
    <div className="notice"><p>{bust.p === g.me ? "You" : name(bust.p!)} bid {bust.amount} but only had {sum(bust.cards!)}. Bid again!</p><Notes cards={bust.cards!} empty="No money at all" /></div>
  );
  const donkey = g.events.at(-2);
  if (ph.t === "bidding" && ph.bid === 0 && donkey?.k === "donkey") return (
    <div className="notice"><p>Donkey number {donkey.n}! Everyone gets {donkey.amount}</p></div>
  );
  return (
    <button className="last" onClick={onOpen} aria-label="Open the history">
      {g.events.slice(-2).map((e) => <span key={e.id}>{eventLine(e, g.me, name)}</span>)}
    </button>
  );
}

/** "820 × 3 + 250": how a score is made up. */
const sumText = (s: Score) => `${s.base}${s.times === 1 ? "" : ` × ${s.times}`}${s.bonus ? ` + ${s.bonus}` : ""}`;
const scoresOf = (g: GameView) => scores(g.players, { modes: g.modes, dove: g.dove, cash: g.players.map((p) => p.money ?? 0) });

function PlayerSheet({ g, seat, onClose }: { g: GameView; seat: number; onClose: () => void }) {
  const p = g.players[seat]!, size = setSize(g.modes);
  const score = scoresOf(g).find((x) => x.player === seat)!;
  return (
    <Sheet title={seat === g.me ? "Your barn" : `${p.name}'s barn`} onClose={onClose}>
      <p>{score.total ? `Score so far: ${score.total} (${sumText(score)}).` : "No points yet."} Holding {cardsN(p.cards)} of money.{g.dove === seat ? " Has the dove bonus." : ""}</p>
      <ul className="choices">
        {ANIMALS.filter((a) => p.herd[a.id]).reverse().map((a) => (
          <li key={a.id} className="owned">
            <span className="chip" style={{ background: GROUND[a.id] }}><Animal id={a.id} size={44} /></span>
            <span><b>{cap(count(p.herd[a.id]!, a.id))}</b><small>{score.dropped === a.id ? "Cancelled by the rats" : p.herd[a.id] === size ? `Full set, worth ${a.value}` : `${size - p.herd[a.id]!} more for ${a.value}`}</small></span>
            <span className="pips" aria-hidden>{Array.from({ length: size }, (_, i) => <i key={i} className={i < p.herd[a.id]! ? "on" : ""} />)}</span>
          </li>
        ))}
        {p.premiums.map((id) => (
          <li key={`p${id}`} className="owned"><span className="chip" style={{ background: GROUND[id] }}><Animal id={id} size={44} /></span><span><b>Premium {animalName[id]}</b><small>{score.sets.includes(id) ? "Adds 250 to the set" : "250, or more with the full set"}</small></span></li>
        ))}
        {p.rats > 0 && <li className="owned"><span className="chip" style={{ background: GROUND.rat }}><Animal id="rat" size={44} /></span><span><b>{cap(count(p.rats, "rat"))}</b><small>All {size} cancel a set</small></span><span className="pips" aria-hidden>{Array.from({ length: size }, (_, i) => <i key={i} className={i < p.rats ? "on" : ""} />)}</span></li>}
        {isEmpty(p) && <li>No animals yet.</li>}
      </ul>
    </Sheet>
  );
}

function Clock({ endsAt, skew, total, called }: { endsAt: number; skew: number; total: number; called: boolean }) {
  const left = () => Math.max(0, endsAt - (Date.now() + skew));
  const [ms, setMs] = useState(left);
  useEffect(() => { setMs(left()); const t = setInterval(() => setMs(left()), 200); return () => clearInterval(t); }, [endsAt, skew]);
  const s = Math.ceil(ms / 1000);
  useEffect(() => { if (s > 0 && s <= 3) play("tick"); }, [s]);
  const part = ms / total;
  return (
    <>
      <span className={ms < 3000 ? "clock soon" : "clock"}>
        <span className="bar"><span style={{ transform: `scaleX(${Math.min(1, part)})` }} /></span>
        <span role="timer">{s} s</span>
      </span>
      {called && part < 0.66 && ms > 0 && <span className="call" key={part < 0.33 ? 2 : 1}>{part < 0.33 ? "Going twice!" : "Going once"}</span>}
    </>
  );
}

function Actions({ g, name, act, skew, warn, openTrade, openCounter }: {
  g: GameView; name: (i: number) => string; act: (a: Action) => void; skew: number; warn: () => void; openTrade: () => void; openCounter: () => void;
}) {
  const ph = g.phase, me = g.me;
  const options = useMemo(() => tradeOptions(g.players, me, g.modes), [g.players, me, g.modes]);
  if (ph.t === "turn" && g.turn === me && ph.only) return (
    <div className="actions">
      <button className="go" onClick={() => act({ t: "auction" })}>{ph.may ? "Auction an animal" : "Turn over the next card"}</button>
      {ph.may && <button className="second" onClick={() => act({ t: "pass" })}>End my turn</button>}
    </div>
  );
  if (ph.t === "count" && g.turn !== me) return <Claim key={ph.auction} ph={ph} skew={skew} cards={g.money.length} act={act} />;
  if (ph.t === "rat" && ph.at === me) return (
    <div className="actions picker">
      <button className="go" onClick={() => act({ t: "takeRat" })}>Take the rat{ph.pot ? ` and ${cardsN(ph.pot)}` : ""}</button>
      <div className="pile"><p>{g.money.length ? "Or tap a card to pass it on" : "You have no cards to pay with"}</p><Notes cards={g.money} onTap={(card) => act({ t: "feedRat", card })} hint="Pay" empty="No money left" /></div>
    </div>
  );
  if (ph.t === "turn" && g.turn === me) return (
    <div className="actions">
      {g.deck > 0 && <button className="go" onClick={() => act({ t: "auction" })}>Auction an animal</button>}
      <button className={g.deck > 0 ? "second" : "go"} disabled={options.length === 0} onClick={openTrade}>{options.length ? "Challenge for a trade" : "No trades possible yet"}</button>
    </div>
  );
  if (ph.t === "bidding" && g.turn !== me) return <Bids ph={ph} me={me} act={act} warn={warn} />;
  if (ph.t === "decide" && g.turn === me) {
    const poor = (ph.premium ? g.money.length : sum(g.money)) < ph.bid, price = ph.premium ? cardsN(ph.bid) : ph.bid;
    return (
      <div className="actions">
        <button className="go" onClick={() => act({ t: "take" })}>Sell to {name(ph.bidder)} for {price}</button>
        <button className="second" disabled={poor} onClick={() => act({ t: "buy" })}>{poor ? `You can't afford ${price}` : `Keep ${ph.second ? "them" : "it"} and pay ${price}`}</button>
      </div>
    );
  }
  if (ph.t === "pay" && ph.payer === me) return <MoneyPicker key={g.since} money={g.money} need={ph.amount} byCount={ph.premium} start={ph.premium ? sortCards(g.money).slice(0, ph.amount) : bestPayment(g.money, ph.amount) ?? []} table="You pay" confirm={(c) => `Pay ${ph.premium ? cardsN(c.length) : sum(c)}`} onConfirm={(cards) => act({ t: "pay", cards })} />;
  if (ph.t === "reply" && ph.to === me) return (
    <div className="actions">
      <button className="go" onClick={openCounter}>Make a hidden offer</button>
      <button className="second" onClick={() => act({ t: "accept" })}>{ph.animal === "rat" ? `Take the money and ${count(ph.count, "rat")}` : `Accept and give up ${count(ph.count, ph.animal)}`}</button>
    </div>
  );
  if (ph.t === "reoffer" && ph.from === me) return <MoneyPicker key={g.since} money={g.money} table="You offer" confirm={(c) => `Offer ${cardsN(c.length)}`} onConfirm={(cards) => act({ t: "reoffer", cards })} />;
  return null;
}

function Bids({ ph, me, act, warn }: { ph: Ph<"bidding">; me: number; act: (a: Action) => void; warn: () => void }) {
  const cap = ph.caps[me];
  const leading = ph.bidder === me;
  // A new bid changes the prices under your thumb, so taps wait a moment and say why. A tap also only
  // counts if the price is still the one you saw when your finger went down; the server checks that too.
  const [settling, setSettling] = useState(false);
  const last = useRef(ph.bid);
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (last.current === ph.bid) return;
    last.current = ph.bid;
    setSettling(true);
    const t = setTimeout(() => setSettling(false), 400);
    return () => clearTimeout(t);
  }, [ph.bid]);
  const bid = (amount: number) => {
    const price = seen.current ?? ph.bid;
    seen.current = null;
    if (settling || price !== ph.bid) warn();
    else act({ t: "bid", auction: ph.auction, amount, on: ph.bid });
  };
  return (
    <div className="actions">
      <div className="bids">
        {[10, 50, 100].map((up) => {
          const amount = ph.bid + up;
          return <button key={up} className={`bidbtn b${up}${settling && !leading ? " wait" : ""}`} disabled={leading || (cap !== undefined && amount > cap)} onPointerDown={() => { seen.current = ph.bid; }} onClick={() => bid(amount)}><b>{amount}</b><span>+{up}</span></button>;
        })}
      </div>
      {cap !== undefined && <p className="hint">{cap ? `You can bid up to ${cap}.` : "You have no money to bid with."}</p>}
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
  return ready ? <button className="second" onClick={onForce}>{who} is taking a while. Let the computer play</button> : null;
}

function TradeSheet({ g, name, onClose, onOffer }: { g: GameView; name: (i: number) => string; onClose: () => void; onOffer: (o: TradeOption, cards: number[]) => void }) {
  const [pick, setPick] = useState<TradeOption | null>(null);
  const options = tradeOptions(g.players, g.me, g.modes);
  if (pick) return (
    <Sheet title={`Offer to ${name(pick.to)}`} onClose={onClose}>
      <p>{pick.animal === "rat" ? `Offer more than they do and they get your ${count(pick.count, "rat")}. Offer less and you get theirs.` : `For ${count(pick.count, pick.animal)}.`} They'll see how many cards you offer, but not what they're worth.</p>
      <MoneyPicker money={g.money} table="You offer" confirm={(c) => `Offer ${cardsN(c.length)}`} onConfirm={(cards) => onOffer(pick, cards)} />
      <button className="plain" onClick={() => setPick(null)}>Pick a different animal</button>
    </Sheet>
  );
  const groups = new Map<Beast, TradeOption[]>();
  for (const o of options) groups.set(o.animal, [...(groups.get(o.animal) ?? []), o]);
  return (
    <Sheet title="What do you want?" onClose={onClose}>
      <ul className="choices">
        {[...groups].reverse().flatMap(([animal, list]) => list.map((o) => (
          <li key={`${animal}${o.to}`}>
            <button onClick={() => setPick(o)}>
              <span className="chip" style={{ background: GROUND[animal] }}><Animal id={animal} size={44} /></span>
              {animal === "rat"
                ? <span><b>Pass your rats to {name(o.to)}</b><small>You have {o.count}, they have {g.players[o.to]!.rats}</small></span>
                : <span><b>{cap(count(o.count, animal))} from {name(o.to)}</b><small>You have {g.players[g.me]!.herd[animal]}, they have {g.players[o.to]!.herd[animal]}. Worth {VALUE[animal]} as a set</small></span>}
            </button>
          </li>
        )))}
      </ul>
    </Sheet>
  );
}

function resultText(s: Score, g: GameView): string {
  const p = g.players[s.player]!, parts: string[] = [];
  parts.push(s.sets.length ? `${sumText(s)}, from ${s.sets.length} ${s.sets.length === 1 ? "set" : "sets"}` : s.bonus ? `${s.bonus} in bonuses` : "No complete sets");
  if (p.premiums.length) parts.push(`${p.premiums.length} premium`);
  if (g.dove === s.player) parts.push("dove bonus");
  if (g.modes.cash) parts.push(`${p.money ?? 0} in money`);
  if (s.dropped) parts.push(`rats cancelled the ${animalName[s.dropped]} set`);
  return parts.join(", ");
}

function Results({ link }: { link: RoomLink }) {
  const room = link.room!, g = room.game!;
  const table = scoresOf(g);
  const top = table[0]!.total;
  const winners = table.filter((s) => s.total === top);
  const names = winners.map((w) => (w.player === g.me ? "You" : g.players[w.player]!.name));
  return (
    <main className="results">
      <Confetti count={70} />
      <div className="winner" aria-hidden>
        <div className="burst" />
        <Bunting />
        <div className="parade">{(table[0]!.sets.length ? table[0]!.sets.slice(-3) : (["cow"] as AnimalId[])).map((id) => <Pet key={id} id={id} />)}</div>
        <Rosette text="1" />
      </div>
      <h1>{names.length > 1 ? `${names.join(" and ")} share the win` : names[0] === "You" ? "You win!" : `${names[0]} wins!`}</h1>
      <ol>
        {table.map((s) => (
          <li key={s.player} className={s.total === top ? "won" : ""}>
            <div className="line"><Paddle seat={s.player} text={[...g.players[s.player]!.name][0]!.toUpperCase()} /><b>{s.player === g.me ? "You" : g.players[s.player]!.name}</b><strong>{s.total}</strong></div>
            <div className="herd">{[...s.sets, ...(s.dropped ? [s.dropped] : [])].map((id) => <span key={id} className={id === s.dropped ? "beast out" : "beast"} style={{ background: GROUND[id] }} role="img" aria-label={animalName[id]}><Animal id={id} size={34} /></span>)}</div>
            <small>{resultText(s, g)}</small>
          </li>
        ))}
      </ol>
      {room.me === room.host
        ? <button className="go" onClick={() => link.send({ t: "again" })}>Play again</button>
        : <p className="lede">{room.seats[room.host]?.name} can start another game.</p>}
    </main>
  );
}
