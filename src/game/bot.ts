/** Simple computer players. They only ever see a GameView, exactly like a person does. */
import { BID_STEP, SET_SIZE, VALUE, type AnimalId } from "./config";
import { bestPayment, sum, tradeOptions, type Action, type GameView, type Rnd } from "./engine";

/** Stable pseudo-random number in [0,1) so a bot does not change its mind mid-auction. */
function mood(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** What this animal is worth to me, as an amount of money. */
function worth(v: GameView, animal: AnimalId, seed: number): number {
  const total = sum(v.money);
  const owned = v.players[v.me]!.herd[animal] ?? 0;
  const share = 0.08 + (VALUE[animal] / 1000) * 0.3 + owned * 0.16;
  return total * Math.min(0.95, share) * (0.6 + 0.8 * mood(seed, v.me + 1));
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
export function botAction(v: GameView, rnd: Rnd): Action | null {
  const ph = v.phase;
  const seed = v.deck * 7 + v.donkeys;
  switch (ph.t) {
    case "turn": {
      if (v.turn !== v.me) return null;
      const options = tradeOptions(v.players.map((p) => p.herd), v.me)
        .map((o) => ({ ...o, w: VALUE[o.animal] * o.count * (1 + (v.players[v.me]!.herd[o.animal] ?? 0) / SET_SIZE) * (0.5 + rnd()) }))
        .sort((a, b) => b.w - a.w);
      const best = options[0];
      if (best && (v.deck === 0 || rnd() < 0.35)) {
        const target = rnd() < 0.2 ? 0 : worth(v, best.animal, seed + rnd()) * best.count;
        return { t: "trade", to: best.to, animal: best.animal, cards: hide(v.money, target, rnd) };
      }
      return { t: "auction" };
    }
    case "bidding": {
      if (v.turn === v.me || ph.bidder === v.me) return null;
      const limit = Math.min(worth(v, ph.animal, seed), ph.caps[v.me] ?? Infinity);
      const next = ph.bid + BID_STEP;
      if (next > limit) return null;
      const jump = limit - ph.bid > 150 ? 50 : BID_STEP;
      return { t: "bid", auction: ph.auction, amount: ph.bid + jump, on: ph.bid };
    }
    case "decide": {
      if (v.turn !== v.me) return null;
      return ph.bid <= sum(v.money) && ph.bid * 1.15 < worth(v, ph.animal, seed) ? { t: "buy" } : { t: "take" };
    }
    case "pay":
      return ph.payer === v.me ? { t: "pay", cards: bestPayment(v.money, ph.amount)! } : null;
    case "reoffer":
      return ph.from === v.me ? { t: "reoffer", cards: hide(v.money, worth(v, ph.animal, seed + rnd()) * 1.2, rnd) } : null;
    case "reply": {
      if (ph.to !== v.me) return null;
      if (rnd() < 0.15 + ph.cards * 0.07) return { t: "accept" };
      return { t: "counter", cards: hide(v.money, worth(v, ph.animal, seed + rnd()) * ph.count, rnd) };
    }
    default:
      return null;
  }
}
