/**
 * Pure rules engine: no network, no timers, no DOM.
 * `apply` and `tick` take a state and return a new one. Rule breaks throw RuleError.
 */
import {
  ANIMALS, BID_STEP, DONKEY_PAYOUTS, MAX_BID, OPENING_MS, RAISE_MS, RERUN_MS,
  SET_SIZE, STARTING_MONEY, VALUE, type AnimalId,
} from "./config";

export type Rnd = () => number;
export type Herd = Partial<Record<AnimalId, number>>;

export interface Player { name: string; bot: boolean; money: number[]; herd: Herd }

export type Phase =
  | { t: "turn" }
  | { t: "bidding"; auction: number; animal: AnimalId; bid: number; bidder: number | null; endsAt: number; caps: Record<number, number> }
  | { t: "decide"; animal: AnimalId; bid: number; bidder: number; caps: Record<number, number> }
  | { t: "pay"; animal: AnimalId; amount: number; payer: number; payee: number }
  | { t: "reoffer"; from: number; to: number; animal: AnimalId; count: number }
  | { t: "reply"; from: number; to: number; animal: AnimalId; count: number; round: 1 | 2; offer: number[] }
  | { t: "over" };

export type EventKind =
  | "start" | "donkey" | "auction" | "sold" | "bought" | "free" | "bust"
  | "offer" | "accept" | "win" | "tie" | "tieWin" | "set" | "forced" | "rejoin" | "over";

export interface GameEvent {
  id: number;
  k: EventKind;
  /** p acts or gains, q is the other side. */
  p?: number;
  q?: number;
  animal?: AnimalId;
  /** Animals moved, or cards offered. */
  n?: number;
  amount?: number;
  /** Only ever set for a bust, when the hand is shown to everyone. */
  cards?: number[];
  /** Private details, keyed by player. Stripped for everyone else. */
  priv?: Record<number, { got: number[]; gave: number[] }>;
}

export interface GameState {
  players: Player[];
  deck: AnimalId[];
  turn: number;
  donkeys: number;
  auctions: number;
  phase: Phase;
  /** When the current phase began, for the "play for them" button. */
  since: number;
  events: GameEvent[];
  nextEvent: number;
}

export type Action =
  | { t: "auction" }
  | { t: "bid"; auction: number; amount: number }
  | { t: "take" }
  | { t: "buy" }
  | { t: "pay"; cards: number[] }
  | { t: "trade"; to: number; animal: AnimalId; cards: number[] }
  | { t: "reoffer"; cards: number[] }
  | { t: "accept" }
  | { t: "counter"; cards: number[] };

export type RuleCode =
  | "not_now" | "outbid" | "bad_bid" | "own_bid" | "capped" | "no_cards"
  | "too_little" | "no_trade" | "cant_afford";

export class RuleError extends Error {
  constructor(public code: RuleCode) { super(code); }
}
const fail = (code: RuleCode): never => { throw new RuleError(code); };

export const sum = (cards: number[]) => cards.reduce((a, b) => a + b, 0);
export const sortCards = (cards: number[]) => [...cards].sort((a, b) => a - b);

function shuffle<T>(items: T[], rnd: Rnd): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function newGame(players: { name: string; bot: boolean }[], rnd: Rnd, now: number): GameState {
  const s: GameState = {
    players: players.map((p) => ({ name: p.name, bot: p.bot, money: [...STARTING_MONEY], herd: {} })),
    deck: shuffle(ANIMALS.flatMap((a) => Array<AnimalId>(SET_SIZE).fill(a.id)), rnd),
    turn: Math.floor(rnd() * players.length),
    donkeys: 0, auctions: 0, phase: { t: "turn" }, since: now, events: [], nextEvent: 1,
  };
  log(s, { k: "start", p: s.turn });
  return s;
}

function log(s: GameState, e: Omit<GameEvent, "id">) {
  s.events.push({ id: s.nextEvent++, ...e });
  if (s.events.length > 60) s.events.shift();
}

export function addEvent(state: GameState, e: Omit<GameEvent, "id">): GameState {
  const s = structuredClone(state);
  log(s, e);
  return s;
}

/** Remove exact cards from a hand; throws if the player does not hold them. */
function take(hand: number[], cards: number[]): number[] {
  const left = [...hand];
  for (const c of cards) {
    const i = left.indexOf(c);
    if (i < 0) fail("no_cards");
    left.splice(i, 1);
  }
  return left;
}

function checkCards(cards: unknown): number[] {
  if (!Array.isArray(cards) || cards.length > 60 || !cards.every((c) => typeof c === "number")) fail("no_cards");
  return cards as number[];
}

export interface TradeOption { to: number; animal: AnimalId; count: number }

export function tradeOptions(herds: Herd[], me: number): TradeOption[] {
  const out: TradeOption[] = [];
  const mine = herds[me] ?? {};
  for (const { id } of ANIMALS) {
    const a = mine[id] ?? 0;
    if (a === 0 || a === SET_SIZE) continue;
    herds.forEach((h, to) => {
      const b = h[id] ?? 0;
      if (to !== me && b > 0) out.push({ to, animal: id, count: a >= 2 && b >= 2 ? 2 : 1 });
    });
  }
  return out;
}

const herdsOf = (s: GameState) => s.players.map((p) => p.herd);

function giveAnimal(s: GameState, to: number, animal: AnimalId, n: number, from?: number) {
  if (from !== undefined) {
    const h = s.players[from]!.herd;
    const left = (h[animal] ?? 0) - n;
    if (left > 0) h[animal] = left; else delete h[animal];
  }
  const herd = s.players[to]!.herd;
  herd[animal] = (herd[animal] ?? 0) + n;
  if (herd[animal] === SET_SIZE) log(s, { k: "set", p: to, animal });
}

function setPhase(s: GameState, phase: Phase, now: number) {
  s.phase = phase;
  s.since = now;
}

function nextTurn(s: GameState, now: number) {
  for (let i = 1; i <= s.players.length; i++) {
    const p = (s.turn + i) % s.players.length;
    if (s.deck.length > 0 || tradeOptions(herdsOf(s), p).length > 0) {
      s.turn = p;
      setPhase(s, { t: "turn" }, now);
      return;
    }
  }
  setPhase(s, { t: "over" }, now);
  log(s, { k: "over" });
}

function startBidding(s: GameState, animal: AnimalId, caps: Record<number, number>, ms: number, now: number) {
  setPhase(s, { t: "bidding", auction: ++s.auctions, animal, bid: 0, bidder: null, endsAt: now + ms, caps }, now);
}

/** Whose move is the game waiting for? Null while bidding or finished. */
export function waitingFor(s: { phase: Phase | PhaseView; turn: number }): number | null {
  switch (s.phase.t) {
    case "turn": case "decide": return s.turn;
    case "pay": return s.phase.payer;
    case "reoffer": return s.phase.from;
    case "reply": return s.phase.to;
    default: return null;
  }
}

/** Close the auction if its clock has run out. Returns the same object if nothing changed. */
export function tick(state: GameState, now: number): GameState {
  if (state.phase.t !== "bidding" || now < state.phase.endsAt) return state;
  const s = structuredClone(state);
  const ph = s.phase as Extract<Phase, { t: "bidding" }>;
  if (ph.bidder === null) {
    log(s, { k: "free", p: s.turn, animal: ph.animal });
    giveAnimal(s, s.turn, ph.animal, 1);
    nextTurn(s, now);
  } else {
    setPhase(s, { t: "decide", animal: ph.animal, bid: ph.bid, bidder: ph.bidder, caps: ph.caps }, now);
  }
  return s;
}

export function apply(state: GameState, me: number, action: Action, now: number): GameState {
  const s = structuredClone(state);
  const ph = s.phase;
  const my = s.players[me] ?? fail("not_now");

  switch (action.t) {
    case "auction": {
      if (ph.t !== "turn" || s.turn !== me || s.deck.length === 0) return fail("not_now");
      const animal = s.deck.shift()!;
      if (animal === "donkey") {
        const amount = DONKEY_PAYOUTS[s.donkeys++]!;
        for (const p of s.players) p.money = sortCards([...p.money, amount]);
        log(s, { k: "donkey", n: s.donkeys, amount });
      }
      log(s, { k: "auction", p: me, animal });
      startBidding(s, animal, {}, OPENING_MS, now);
      return s;
    }

    case "bid": {
      if (ph.t !== "bidding" || ph.auction !== action.auction || me === s.turn || now >= ph.endsAt) return fail("not_now");
      const { amount } = action;
      if (!Number.isInteger(amount) || amount % BID_STEP !== 0 || amount < BID_STEP || amount > MAX_BID) fail("bad_bid");
      if (ph.bidder === me) fail("own_bid");
      if (amount <= ph.bid) fail("outbid");
      const cap = ph.caps[me];
      if (cap !== undefined && amount > cap) fail("capped");
      ph.bid = amount;
      ph.bidder = me;
      ph.endsAt = now + RAISE_MS;
      return s;
    }

    case "take": {
      if (ph.t !== "decide" || s.turn !== me) return fail("not_now");
      const bidder = s.players[ph.bidder]!;
      const total = sum(bidder.money);
      if (total < ph.bid) {
        log(s, { k: "bust", p: ph.bidder, animal: ph.animal, amount: ph.bid, cards: sortCards(bidder.money) });
        startBidding(s, ph.animal, { ...ph.caps, [ph.bidder]: total }, RERUN_MS, now);
      } else {
        setPhase(s, { t: "pay", animal: ph.animal, amount: ph.bid, payer: ph.bidder, payee: me }, now);
      }
      return s;
    }

    case "buy": {
      if (ph.t !== "decide" || s.turn !== me) return fail("not_now");
      if (sum(my.money) < ph.bid) fail("cant_afford");
      setPhase(s, { t: "pay", animal: ph.animal, amount: ph.bid, payer: me, payee: ph.bidder }, now);
      return s;
    }

    case "pay": {
      if (ph.t !== "pay" || ph.payer !== me) return fail("not_now");
      const cards = checkCards(action.cards);
      const left = take(my.money, cards);
      if (sum(cards) < ph.amount) fail("too_little");
      const payee = s.players[ph.payee]!;
      my.money = sortCards(left);
      payee.money = sortCards([...payee.money, ...cards]);
      log(s, {
        k: me === s.turn ? "bought" : "sold", p: me, q: ph.payee, animal: ph.animal, amount: ph.amount, n: cards.length,
        priv: { [me]: { got: [], gave: sortCards(cards) }, [ph.payee]: { got: sortCards(cards), gave: [] } },
      });
      giveAnimal(s, me, ph.animal, 1);
      nextTurn(s, now);
      return s;
    }

    case "trade": {
      if (ph.t !== "turn" || s.turn !== me) return fail("not_now");
      const opt = tradeOptions(herdsOf(s), me).find((o) => o.to === action.to && o.animal === action.animal);
      if (!opt) return fail("no_trade");
      const cards = checkCards(action.cards);
      my.money = sortCards(take(my.money, cards));
      log(s, { k: "offer", p: me, q: opt.to, animal: opt.animal, n: cards.length });
      setPhase(s, { t: "reply", from: me, to: opt.to, animal: opt.animal, count: opt.count, round: 1, offer: sortCards(cards) }, now);
      return s;
    }

    case "reoffer": {
      if (ph.t !== "reoffer" || ph.from !== me) return fail("not_now");
      const cards = checkCards(action.cards);
      my.money = sortCards(take(my.money, cards));
      log(s, { k: "offer", p: me, q: ph.to, animal: ph.animal, n: cards.length });
      setPhase(s, { t: "reply", from: me, to: ph.to, animal: ph.animal, count: ph.count, round: 2, offer: sortCards(cards) }, now);
      return s;
    }

    case "accept": {
      if (ph.t !== "reply" || ph.to !== me) return fail("not_now");
      my.money = sortCards([...my.money, ...ph.offer]);
      log(s, {
        k: "accept", p: ph.from, q: me, animal: ph.animal, n: ph.count,
        priv: { [me]: { got: ph.offer, gave: [] }, [ph.from]: { got: [], gave: ph.offer } },
      });
      giveAnimal(s, ph.from, ph.animal, ph.count, me);
      nextTurn(s, now);
      return s;
    }

    case "counter": {
      if (ph.t !== "reply" || ph.to !== me) return fail("not_now");
      const cards = sortCards(checkCards(action.cards));
      const left = take(my.money, cards);
      const from = s.players[ph.from]!;
      // The money always changes hands, whoever wins.
      my.money = sortCards([...left, ...ph.offer]);
      from.money = sortCards([...from.money, ...cards]);
      const a = sum(ph.offer), b = sum(cards);
      const priv = { [me]: { got: ph.offer, gave: cards }, [ph.from]: { got: cards, gave: ph.offer } };
      const base = { animal: ph.animal, n: ph.count, priv };
      if (a === b && ph.round === 1) {
        log(s, { k: "tie", p: ph.from, q: me, ...base });
        setPhase(s, { t: "reoffer", from: ph.from, to: me, animal: ph.animal, count: ph.count }, now);
        return s;
      }
      const [winner, loser] = a >= b ? [ph.from, me] : [me, ph.from];
      log(s, { k: a === b ? "tieWin" : "win", p: winner, q: loser, ...base });
      giveAnimal(s, winner, ph.animal, ph.count, loser);
      nextTurn(s, now);
      return s;
    }
    default:
      return fail("not_now");
  }
}

/** Cheapest way to cover an amount: least overpaid, then fewest cards. Null if impossible. */
export function bestPayment(hand: number[], amount: number): number[] | null {
  const best = new Map<number, number[]>([[0, []]]);
  for (const c of hand.filter((x) => x > 0)) {
    for (const [total, cards] of [...best]) {
      const t = total + c;
      const known = best.get(t);
      if (!known || known.length > cards.length + 1) best.set(t, [...cards, c]);
    }
  }
  let pick: number | null = null;
  for (const t of best.keys()) if (t >= amount && (pick === null || t < pick)) pick = t;
  return pick === null ? null : sortCards(best.get(pick)!);
}

/** A neutral move for a player who has gone quiet. */
export function defaultMove(s: GameState): { seat: number; action: Action } | null {
  const seat = waitingFor(s);
  if (seat === null) return null;
  const ph = s.phase;
  switch (ph.t) {
    case "turn": {
      if (s.deck.length > 0) return { seat, action: { t: "auction" } };
      const o = tradeOptions(herdsOf(s), seat)[0]!;
      return { seat, action: { t: "trade", to: o.to, animal: o.animal, cards: [] } };
    }
    case "decide": return { seat, action: { t: "take" } };
    case "pay": return { seat, action: { t: "pay", cards: bestPayment(s.players[seat]!.money, ph.amount)! } };
    case "reoffer": return { seat, action: { t: "reoffer", cards: [] } };
    case "reply": return { seat, action: { t: "accept" } };
    default: return null;
  }
}

export interface Score { player: number; sets: AnimalId[]; base: number; total: number }

export function scores(herds: Herd[]): Score[] {
  return herds
    .map((h, player) => {
      const sets = ANIMALS.filter((a) => h[a.id] === SET_SIZE).map((a) => a.id);
      const base = sets.reduce((n, id) => n + VALUE[id], 0);
      return { player, sets, base, total: base * sets.length };
    })
    .sort((a, b) => b.total - a.total);
}

/* ---------- What one player is allowed to see ---------- */

export type PhaseView =
  | Exclude<Phase, { t: "reply" }>
  | { t: "reply"; from: number; to: number; animal: AnimalId; count: number; round: 1 | 2; cards: number };

export type EventView = Omit<GameEvent, "priv"> & { mine?: { got: number[]; gave: number[] } };

export interface GameView {
  me: number;
  money: number[];
  players: { name: string; bot: boolean; herd: Herd; cards: number }[];
  deck: number;
  donkeys: number;
  turn: number;
  phase: PhaseView;
  since: number;
  events: EventView[];
}

export function viewFor(s: GameState, me: number): GameView {
  let phase: PhaseView;
  if (s.phase.t === "reply") {
    const { offer, ...rest } = s.phase;
    phase = { ...rest, cards: offer.length };
  } else phase = s.phase;
  return {
    me,
    money: s.players[me]!.money,
    players: s.players.map((p) => ({ name: p.name, bot: p.bot, herd: p.herd, cards: p.money.length })),
    deck: s.deck.length,
    donkeys: s.donkeys,
    turn: s.turn,
    phase,
    since: s.since,
    events: s.events.map(({ priv, ...e }) => (priv?.[me] ? { ...e, mine: priv[me] } : e)),
  };
}
