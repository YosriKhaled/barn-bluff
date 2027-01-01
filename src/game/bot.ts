/** Simple computer players. They only ever see a GameView, exactly like a person does. */
import { BID_STEP, VALUE, type AnimalId, type Beast } from "./config";
import { bestPayment, countAt, setSize, sortCards, sum, tradeOptions, type Action, type GameView, type Rnd } from "./engine";

/** Stable pseudo-random number in [0,1) so a bot does not change its mind mid-auction. */
function mood(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** What this animal is worth to me, as an amount of money. */
function worth(v: GameView, animal: Beast, seed: number): number {
  const total = sum(v.money);
  if (animal === "rat") return total * 0.08 * v.players[v.me]!.rats * (0.5 + mood(seed, v.me + 3));
  const owned = v.players[v.me]!.herd[animal] ?? 0;
  const share = 0.08 + (VALUE[animal] / 1000) * 0.3 + owned * (0.64 / setSize(v.modes));
  return total * Math.min(0.95, share) * (0.6 + 0.8 * mood(seed, v.me + 1));
}

/** One animal, or both halves of a double auction. */
const lotWorth = (v: GameView, lot: { animal: AnimalId; second?: AnimalId }, seed: number) =>
  Math.min(sum(v.money) * 0.95, worth(v, lot.animal, seed) + (lot.second ? worth(v, lot.second, seed + 5) : 0));

/** How many money cards a premium animal is worth to me. */
function premiumLimit(v: GameView, animal: AnimalId, seed: number): number {
  const owned = v.players[v.me]!.herd[animal] ?? 0;
  return Math.min(v.money.length - 2, Math.round(mood(seed, v.me + 7) * 3 + (owned / setSize(v.modes)) * 6));
}

/** Pick cards worth roughly `target`, padded with zeros to hide the amount. */
function hide(money: number[], target: number, rnd: Rnd): number[] {
  const cards: number[] = [];
  let left = target;
  for (const c of [...money].filter((x) => x > 0).sort((a, b) => b - a)) {
    if (c <= left) { cards.push(c); left -= c; }
  }
  const zeros = money.filter((x) => x === 0);
  return [...cards, ...zeros.slice(0, Math.floor(rnd() * (zeros.length + 1)))];
}

/** The bot's next action, or null when it has nothing to do. */
export function botAction(v: GameView, rnd: Rnd, now: number): Action | null {
  const ph = v.phase;
  const seed = v.deck * 7 + v.donkeys;
  switch (ph.t) {
    case "turn": {
      if (v.turn !== v.me) return null;
      if (ph.only) return { t: "auction" };
      const options = tradeOptions(v.players, v.me, v.modes)
        .map((o) => ({ ...o, w: (o.animal === "rat" ? 60 * o.count : VALUE[o.animal] * o.count * (1 + (v.players[v.me]!.herd[o.animal] ?? 0) / setSize(v.modes))) * (0.5 + rnd()) }))
        .sort((a, b) => b.w - a.w);
      const best = options[0];
      if (best && (v.deck === 0 || rnd() < 0.35)) {
        const target = rnd() < 0.2 ? 0 : worth(v, best.animal, seed + rnd()) * (best.animal === "rat" ? 1 : best.count);
        return { t: "trade", to: best.to, animal: best.animal, cards: hide(v.money, target, rnd) };
      }
      return { t: "auction" };
    }
    case "bidding": {
      if (v.turn === v.me || ph.bidder === v.me) return null;
      const limit = Math.min(lotWorth(v, ph, seed), ph.caps[v.me] ?? Infinity);
      const next = ph.bid + BID_STEP;
      if (next > limit) return null;
      const jump = limit - ph.bid > 150 ? 50 : BID_STEP;
      return { t: "bid", auction: ph.auction, amount: ph.bid + jump, on: ph.bid };
    }
    case "count": {
      const n = countAt(ph, now);
      return v.turn !== v.me && n <= premiumLimit(v, ph.animal, seed) ? { t: "claim", auction: ph.auction, n } : null;
    }
    case "rat": {
      if (ph.at !== v.me) return null;
      const keen = 0.06 + ph.pot * 0.11 - v.players[v.me]!.rats * 0.08;
      return v.money.length === 0 || rnd() < keen ? { t: "takeRat" } : { t: "feedRat", card: Math.min(...v.money) };
    }
    case "decide": {
      if (v.turn !== v.me) return null;
      if (ph.premium) return ph.bid < premiumLimit(v, ph.animal, seed) ? { t: "buy" } : { t: "take" };
      return ph.bid <= sum(v.money) && ph.bid * 1.15 < lotWorth(v, ph, seed) ? { t: "buy" } : { t: "take" };
    }
    case "pay":
      if (ph.payer !== v.me) return null;
      return { t: "pay", cards: ph.premium ? sortCards(v.money).slice(0, ph.amount) : bestPayment(v.money, ph.amount)! };
    case "reoffer":
      return ph.from === v.me ? { t: "reoffer", cards: hide(v.money, worth(v, ph.animal, seed + rnd()) * 1.2, rnd) } : null;
    case "reply": {
      if (ph.to !== v.me) return null;
      if (rnd() < 0.15 + ph.cards * 0.07) return { t: "accept" };
      return { t: "counter", cards: hide(v.money, worth(v, ph.animal, seed + rnd()) * (ph.animal === "rat" ? 1 : ph.count), rnd) };
    }
    default:
      return null;
  }
}
