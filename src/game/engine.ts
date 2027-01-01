/**
 * Pure rules engine: no network, no timers, no DOM.
 * `apply` and `tick` take a state and return a new one. Rule breaks throw RuleError.
 */
import {
  ANIMALS, BID_STEP, CLOCKS, COUNT_FROM, DONKEY_PAYOUTS, DOVE_PAIRS, DOVE_POINTS, MAX_BID, NO_MODES,
  PREMIUM_POINTS, SET_SIZE, STARTING_MONEY, VALUE, type AnimalId, type Beast, type Card, type Clock, type Modes,
} from "./config";

export type Rnd = () => number;
export type Herd = Partial<Record<AnimalId, number>>;

/** Everything a player has on the table. */
export interface Holding { herd: Herd; rats: number; premiums: AnimalId[] }
export interface Player extends Holding { name: string; bot: boolean; money: number[] }

/** What is being sold: one animal, two with double auctions, or a premium animal. */
export interface Lot { animal: AnimalId; second?: AnimalId; premium?: boolean }

export type Phase =
  /** only: must auction now (after a rat, or the extra auction after a trade). may: can also end the turn. */
  | { t: "turn"; only?: boolean; may?: boolean }
  | ({ t: "bidding"; auction: number; bid: number; bidder: number | null; endsAt: number; span: number; caps: Record<number, number> } & Lot)
  /** A countdown for a premium animal: the price is a number of money cards. */
  | { t: "count"; auction: number; animal: AnimalId; startedAt: number; step: number; endsAt: number }
  | ({ t: "decide"; bid: number; bidder: number; caps: Record<number, number> } & Lot)
  | ({ t: "pay"; amount: number; payer: number; payee: number } & Lot)
  /** A rat going round: `at` must take it, or add a money card to the pot to pass it on. */
  | { t: "rat"; at: number; pot: number[] }
  | { t: "reoffer"; from: number; to: number; animal: Beast; count: number }
  | { t: "reply"; from: number; to: number; animal: Beast; count: number; round: 1 | 2; offer: number[] }
  | { t: "over" };

export type EventKind =
  | "start" | "donkey" | "auction" | "sold" | "bought" | "free" | "bust"
  | "offer" | "accept" | "win" | "tie" | "tieWin" | "set" | "rat" | "ratPaid" | "ratTaken" | "ratMoved" | "premium" | "premiumFree" | "dove" | "cover" | "back" | "rejoin" | "over";

export interface GameEvent {
  id: number;
  k: EventKind;
  /** p acts or gains, q is the other side. */
  p?: number;
  q?: number;
  animal?: Beast;
  second?: AnimalId;
  premium?: boolean;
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
  deck: Card[];
  modes: Modes;
  /** Who earned the dove bonus. */
  dove: number | null;
  turn: number;
  donkeys: number;
  auctions: number;
  phase: Phase;
  /** When the current phase began, for the "play for them" button. */
  since: number;
  clock?: Clock;
  events: GameEvent[];
  nextEvent: number;
}

export type Action =
  | { t: "auction" }
  | { t: "bid"; auction: number; amount: number; on?: number }
  | { t: "take" }
  | { t: "buy" }
  | { t: "pay"; cards: number[] }
  | { t: "pass" }
  | { t: "claim"; auction: number; n: number }
  | { t: "takeRat" }
  | { t: "feedRat"; card: number }
  | { t: "trade"; to: number; animal: Beast; cards: number[] }
  | { t: "reoffer"; cards: number[] }
  | { t: "accept" }
  | { t: "counter"; cards: number[] };

export type RuleCode =
  | "not_now" | "outbid" | "bad_bid" | "own_bid" | "capped" | "no_cards"
  | "too_little" | "few_cards" | "no_trade" | "cant_afford";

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

export const setSize = (m: Modes) => (m.quick ? 2 : SET_SIZE);

export function newGame(players: { name: string; bot: boolean }[], rnd: Rnd, now: number, clock: Clock = CLOCKS.normal, modes: Modes = NO_MODES): GameState {
  const deck: Card[] = ANIMALS.flatMap((a) => Array<Card>(setSize(modes)).fill(a.id));
  if (modes.rats) deck.push(...Array<Card>(setSize(modes)).fill("rat"));
  if (modes.premium) deck.push(...ANIMALS.map((a): Card => `premium:${a.id}`));
  const s: GameState = {
    clock, modes, dove: null,
    players: players.map((p) => ({ name: p.name, bot: p.bot, money: [...STARTING_MONEY], herd: {}, rats: 0, premiums: [] })),
    deck: shuffle(deck, rnd),
    turn: Math.floor(rnd() * players.length),
    donkeys: 0, auctions: 0, phase: { t: "turn" }, since: now, events: [], nextEvent: 1,
  };
  log(s, { k: "start", p: s.turn });
  return s;
}

/** Fill in fields that did not exist when an older game was saved. */
export function upgrade(s: GameState): GameState {
  return {
    ...s, modes: { ...NO_MODES, ...s.modes }, dove: s.dove ?? null,
    clock: { ...CLOCKS.normal, ...s.clock },
    players: s.players.map((p) => ({ ...p, rats: p.rats ?? 0, premiums: p.premiums ?? [] })),
  };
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

export interface TradeOption { to: number; animal: Beast; count: number }

/** Every trade this player could propose. Rat trades come last; `count` is how many rats the challenger has. */
export function tradeOptions(all: Holding[], me: number, modes: Modes): TradeOption[] {
  const out: TradeOption[] = [];
  const size = setSize(modes), mine = all[me]!;
  for (const { id } of ANIMALS) {
    const a = mine.herd[id] ?? 0;
    if (a === 0 || a >= size) continue;
    all.forEach((h, to) => {
      const b = h.herd[id] ?? 0;
      if (to !== me && b > 0) out.push({ to, animal: id, count: a >= 2 && b >= 2 ? 2 : 1 });
    });
  }
  if (mine.rats > 0) all.forEach((h, to) => { if (to !== me && h.rats > 0) out.push({ to, animal: "rat", count: mine.rats }); });
  return out;
}
const animalTrades = (s: GameState, p: number) => tradeOptions(s.players, p, s.modes).filter((o) => o.animal !== "rat");

const clockOf = (s: GameState) => s.clock ?? CLOCKS.normal;

function giveAnimal(s: GameState, to: number, animal: AnimalId, n: number, from?: number) {
  if (from !== undefined) {
    const h = s.players[from]!.herd;
    const left = (h[animal] ?? 0) - n;
    if (left > 0) h[animal] = left; else delete h[animal];
  }
  const herd = s.players[to]!.herd, size = setSize(s.modes);
  herd[animal] = (herd[animal] ?? 0) + n;
  if (herd[animal] !== size) return;
  log(s, { k: "set", p: to, animal });
  const pair = DOVE_PAIRS.find((p) => p.includes(animal));
  if (s.modes.dove && s.dove === null && pair?.every((id) => herd[id] === size)) {
    s.dove = to;
    log(s, { k: "dove", p: to, animal: pair[0], second: pair[1] });
  }
}

function giveLot(s: GameState, to: number, lot: Lot) {
  if (lot.premium) { s.players[to]!.premiums.push(lot.animal); return; }
  giveAnimal(s, to, lot.animal, 1);
  if (lot.second) giveAnimal(s, to, lot.second, 1);
}

const lotOf = ({ animal, second, premium }: Lot): Lot => ({ animal, ...(second && { second }), ...(premium && { premium }) });

/** The loser of a rat trade is whoever offered less: the other side hands over all their rats. */
function moveRats(s: GameState, from: number, to: number, priv?: GameEvent["priv"]) {
  const n = s.players[from]!.rats;
  s.players[from]!.rats = 0;
  s.players[to]!.rats += n;
  log(s, { k: "ratMoved", p: from, q: to, animal: "rat", n, priv });
}

/** With the extra auction, a trade can be followed by an auction in the same turn. */
function afterTrade(s: GameState, now: number) {
  if (s.modes.extra && s.deck.length > 0) setPhase(s, { t: "turn", only: true, may: true }, now);
  else nextTurn(s, now);
}

function setPhase(s: GameState, phase: Phase, now: number) {
  s.phase = phase;
  s.since = now;
}

function nextTurn(s: GameState, now: number) {
  for (let i = 1; i <= s.players.length; i++) {
    const p = (s.turn + i) % s.players.length;
    if (s.deck.length > 0 || animalTrades(s, p).length > 0) {
      s.turn = p;
      setPhase(s, { t: "turn" }, now);
      return;
    }
  }
  setPhase(s, { t: "over" }, now);
  log(s, { k: "over" });
}

function startBidding(s: GameState, lot: Lot, caps: Record<number, number>, ms: number, now: number) {
  setPhase(s, { t: "bidding", auction: ++s.auctions, ...lotOf(lot), bid: 0, bidder: null, endsAt: now + ms, span: ms, caps }, now);
}

function payDonkey(s: GameState) {
  const amount = DONKEY_PAYOUTS[s.donkeys++]!;
  for (const p of s.players) p.money = sortCards([...p.money, amount]);
  log(s, { k: "donkey", n: s.donkeys, amount });
}

/** Turn over the top card and start whichever kind of auction it needs. */
function draw(s: GameState, now: number) {
  const card = s.deck.shift()!;
  if (card === "rat") {
    log(s, { k: "rat", p: s.turn, animal: "rat" });
    setPhase(s, { t: "rat", at: (s.turn + 1) % s.players.length, pot: [] }, now);
    return;
  }
  if (card.startsWith("premium:")) {
    const animal = card.slice(8) as AnimalId, step = clockOf(s).count;
    log(s, { k: "premium", p: s.turn, animal, premium: true });
    setPhase(s, { t: "count", auction: ++s.auctions, animal, startedAt: now, step, endsAt: now + step * COUNT_FROM }, now);
    return;
  }
  const animal = card as AnimalId;
  let second: AnimalId | undefined;
  if (s.modes.double) {
    // The next ordinary animal joins the lot. Rats and premium animals keep their place in the deck.
    const i = s.deck.findIndex((c) => c !== "rat" && !c.startsWith("premium:"));
    if (i >= 0) second = s.deck.splice(i, 1)[0] as AnimalId;
  }
  if (animal === "donkey") payDonkey(s);
  if (second === "donkey") payDonkey(s);
  log(s, { k: "auction", p: s.turn, animal, second });
  startBidding(s, { animal, second }, {}, clockOf(s).opening, now);
}

/** The price called at this moment of a countdown, in money cards. */
export const countAt = (ph: { startedAt: number; step: number }, now: number) =>
  Math.min(COUNT_FROM, Math.max(1, COUNT_FROM - Math.floor((now - ph.startedAt) / ph.step)));

/** Whose move is the game waiting for? Null while bidding or finished. */
export function waitingFor(s: { phase: Phase | PhaseView; turn: number }): number | null {
  switch (s.phase.t) {
    case "turn": case "decide": return s.turn;
    case "pay": return s.phase.payer;
    case "rat": return s.phase.at;
    case "reoffer": return s.phase.from;
    case "reply": return s.phase.to;
    default: return null;
  }
}

/** Close the auction if its clock has run out. Returns the same object if nothing changed. */
export function tick(state: GameState, now: number): GameState {
  if ((state.phase.t !== "bidding" && state.phase.t !== "count") || now < state.phase.endsAt) return state;
  const s = structuredClone(state), ph = s.phase;
  if (ph.t === "count") {
    log(s, { k: "premiumFree", p: s.turn, animal: ph.animal, premium: true });
    giveLot(s, s.turn, { animal: ph.animal, premium: true });
    nextTurn(s, now);
  } else if (ph.t === "bidding") {
    if (ph.bidder === null) {
      log(s, { k: "free", p: s.turn, ...lotOf(ph) });
      giveLot(s, s.turn, ph);
      nextTurn(s, now);
    } else setPhase(s, { t: "decide", ...lotOf(ph), bid: ph.bid, bidder: ph.bidder, caps: ph.caps }, now);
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
      draw(s, now);
      return s;
    }

    case "pass": {
      if (ph.t !== "turn" || !ph.may || s.turn !== me) return fail("not_now");
      nextTurn(s, now);
      return s;
    }

    case "claim": {
      if (ph.t !== "count" || ph.auction !== action.auction || me === s.turn || now >= ph.endsAt) return fail("not_now");
      const called = countAt(ph, now);
      // The number moves while the tap travels, so the one the player saw counts if it was only just called.
      if (!Number.isInteger(action.n) || Math.abs(action.n - called) > 1) fail("outbid");
      const bid = Math.max(action.n, called);
      if (my.money.length < bid) fail("few_cards");
      setPhase(s, { t: "decide", animal: ph.animal, premium: true, bid, bidder: me, caps: {} }, now);
      return s;
    }

    case "takeRat": {
      if (ph.t !== "rat" || ph.at !== me) return fail("not_now");
      my.rats += 1;
      my.money = sortCards([...my.money, ...ph.pot]);
      log(s, { k: "ratTaken", p: me, animal: "rat", n: ph.pot.length, priv: { [me]: { got: sortCards(ph.pot), gave: [] } } });
      // The same player turns over the next card.
      if (s.deck.length > 0) setPhase(s, { t: "turn", only: true }, now); else nextTurn(s, now);
      return s;
    }

    case "feedRat": {
      if (ph.t !== "rat" || ph.at !== me) return fail("not_now");
      my.money = take(my.money, [action.card]);
      log(s, { k: "ratPaid", p: me, animal: "rat" });
      setPhase(s, { t: "rat", at: (me + 1) % s.players.length, pot: [...ph.pot, action.card] }, now);
      return s;
    }

    case "bid": {
      if (ph.t !== "bidding" || ph.auction !== action.auction || me === s.turn || now >= ph.endsAt) return fail("not_now");
      const { amount } = action;
      if (!Number.isInteger(amount) || amount % BID_STEP !== 0 || amount < BID_STEP || amount > MAX_BID) fail("bad_bid");
      if (ph.bidder === me) fail("own_bid");
      // `on` is the price the player was looking at. If it has moved, they never meant this bid.
      if (amount <= ph.bid || (action.on !== undefined && action.on !== ph.bid)) fail("outbid");
      const cap = ph.caps[me];
      if (cap !== undefined && amount > cap) fail("capped");
      ph.bid = amount;
      ph.bidder = me;
      ph.span = clockOf(s).raise;
      ph.endsAt = now + ph.span;
      return s;
    }

    case "take": {
      if (ph.t !== "decide" || s.turn !== me) return fail("not_now");
      const bidder = s.players[ph.bidder]!;
      const total = sum(bidder.money);
      if (!ph.premium && total < ph.bid) {
        log(s, { k: "bust", p: ph.bidder, ...lotOf(ph), amount: ph.bid, cards: sortCards(bidder.money) });
        startBidding(s, ph, { ...ph.caps, [ph.bidder]: total }, clockOf(s).rerun, now);
      } else {
        setPhase(s, { t: "pay", ...lotOf(ph), amount: ph.bid, payer: ph.bidder, payee: me }, now);
      }
      return s;
    }

    case "buy": {
      if (ph.t !== "decide" || s.turn !== me) return fail("not_now");
      if ((ph.premium ? my.money.length : sum(my.money)) < ph.bid) fail("cant_afford");
      setPhase(s, { t: "pay", ...lotOf(ph), amount: ph.bid, payer: me, payee: ph.bidder }, now);
      return s;
    }

    case "pay": {
      if (ph.t !== "pay" || ph.payer !== me) return fail("not_now");
      const cards = checkCards(action.cards);
      const left = take(my.money, cards);
      if (ph.premium ? cards.length !== ph.amount : sum(cards) < ph.amount) fail("too_little");
      const payee = s.players[ph.payee]!;
      my.money = sortCards(left);
      payee.money = sortCards([...payee.money, ...cards]);
      log(s, {
        k: me === s.turn ? "bought" : "sold", p: me, q: ph.payee, ...lotOf(ph), amount: ph.amount, n: cards.length,
        priv: { [me]: { got: [], gave: sortCards(cards) }, [ph.payee]: { got: sortCards(cards), gave: [] } },
      });
      giveLot(s, me, ph);
      nextTurn(s, now);
      return s;
    }

    case "trade": {
      if (ph.t !== "turn" || ph.only || s.turn !== me) return fail("not_now");
      const opt = tradeOptions(s.players, me, s.modes).find((o) => o.to === action.to && o.animal === action.animal);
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
      if (ph.animal === "rat") {
        moveRats(s, ph.from, me, { [me]: { got: ph.offer, gave: [] }, [ph.from]: { got: [], gave: ph.offer } });
        afterTrade(s, now);
        return s;
      }
      log(s, {
        k: "accept", p: ph.from, q: me, animal: ph.animal, n: ph.count,
        priv: { [me]: { got: ph.offer, gave: [] }, [ph.from]: { got: [], gave: ph.offer } },
      });
      giveAnimal(s, ph.from, ph.animal, ph.count, me);
      afterTrade(s, now);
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
      if (ph.animal === "rat") moveRats(s, winner, loser, priv);
      else {
        log(s, { k: a === b ? "tieWin" : "win", p: winner, q: loser, ...base });
        giveAnimal(s, winner, ph.animal, ph.count, loser);
      }
      afterTrade(s, now);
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

export interface Score {
  player: number;
  sets: AnimalId[];
  /** The set cancelled by holding every rat. */
  dropped: AnimalId | null;
  /** Sets plus their premium animals, before multiplying. */
  base: number;
  times: number;
  /** Added after multiplying: spare premium animals, the dove, and money if it counts. */
  bonus: number;
  total: number;
}

export function scores(all: Holding[], rules: { modes: Modes; dove: number | null; cash?: number[] }): Score[] {
  const { modes } = rules, size = setSize(modes);
  const value = (h: Holding, player: number, sets: AnimalId[], dropped: AnimalId | null): Score => {
    const matched = h.premiums.filter((id) => sets.includes(id)).length;
    const base = sets.reduce((n, id) => n + VALUE[id], 0) + matched * PREMIUM_POINTS;
    const times = modes.plain ? 1 : sets.length;
    const bonus = (h.premiums.length - matched) * PREMIUM_POINTS + (rules.dove === player ? DOVE_POINTS : 0) + (modes.cash ? rules.cash?.[player] ?? 0 : 0);
    return { player, sets, dropped, base, times, bonus, total: base * times + bonus };
  };
  return all
    .map((h, player) => {
      const sets = ANIMALS.filter((a) => h.herd[a.id] === size).map((a) => a.id);
      if (!modes.rats || h.rats < size || sets.length === 0) return value(h, player, sets, null);
      // The player chooses which set the rats cancel, so take the choice that leaves the most points.
      return sets.map((out) => value(h, player, sets.filter((x) => x !== out), out)).reduce((a, b) => (b.total > a.total ? b : a));
    })
    .sort((a, b) => b.total - a.total);
}

/* ---------- What one player is allowed to see ---------- */

export type PhaseView =
  | Exclude<Phase, { t: "reply" | "rat" }>
  | { t: "rat"; at: number; pot: number }
  | { t: "reply"; from: number; to: number; animal: Beast; count: number; round: 1 | 2; cards: number };

export type EventView = Omit<GameEvent, "priv"> & { mine?: { got: number[]; gave: number[] } };

export interface GameView {
  me: number;
  money: number[];
  /** money: only filled in at the end, when money counts as points. */
  players: (Holding & { name: string; bot: boolean; cards: number; money?: number })[];
  modes: Modes;
  dove: number | null;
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
  } else if (s.phase.t === "rat") phase = { ...s.phase, pot: s.phase.pot.length };
  else phase = s.phase;
  const open = s.phase.t === "over" && s.modes.cash;
  return {
    me,
    money: s.players[me]!.money,
    players: s.players.map((p) => ({ name: p.name, bot: p.bot, herd: p.herd, rats: p.rats, premiums: p.premiums, cards: p.money.length, ...(open && { money: sum(p.money) }) })),
    modes: s.modes,
    dove: s.dove,
    deck: s.deck.length,
    donkeys: s.donkeys,
    turn: s.turn,
    phase,
    since: s.since,
    events: s.events.map(({ priv, ...e }) => (priv?.[me] ? { ...e, mine: priv[me] } : e)),
  };
}
