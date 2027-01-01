import { describe, expect, it } from "vitest";
import { ANIMALS, CLOCKS, MODE_IDS, NO_MODES, withModes, type Card, type Modes } from "../src/game/config";
import { apply, bestPayment, newGame, scores, sum, tick, viewFor, waitingFor, type GameState, type Phase } from "../src/game/engine";
import { botAction } from "../src/game/bot";

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RAISE_MS = CLOCKS.normal.raise;
const game = (n = 3, seed = 1): GameState => {
  const s = newGame(Array.from({ length: n }, (_, i) => ({ name: `P${i}`, bot: false })), rng(seed), 0);
  s.turn = 0;
  return s;
};
const withDeck = (deck: Card[], n = 3, modes: Modes = NO_MODES) => ({ ...game(n), deck, modes });
const holding = (herd = {}, rats = 0, premiums: never[] | string[] = []) => ({ herd, rats, premiums: premiums as never[] });
const code = (fn: () => unknown) => { try { fn(); return "ok"; } catch (e) { return (e as { code: string }).code; } };
const auctionId = (s: GameState) => (s.phase as Extract<Phase, { t: "bidding" }>).auction;
const bid = (s: GameState, p: number, amount: number, now: number) => apply(s, p, { t: "bid", auction: auctionId(s), amount }, now);

describe("setup", () => {
  it("deals 40 animals and 90 in money", () => {
    const s = game(5);
    expect(s.deck).toHaveLength(40);
    for (const p of s.players) expect(sum(p.money)).toBe(90);
  });
});

describe("auction", () => {
  it("sells to the highest bidder, who pays the auctioneer", () => {
    let s = apply(withDeck(["cow", "pig"]), 0, { t: "auction" }, 0);
    s = bid(s, 1, 20, 100);
    s = bid(s, 2, 30, 200);
    s = tick(s, 200 + RAISE_MS);
    expect(s.phase.t).toBe("decide");
    s = apply(s, 0, { t: "take" }, 6000);
    expect(waitingFor(s)).toBe(2);
    expect(code(() => apply(s, 2, { t: "pay", cards: [10, 10] }, 6000))).toBe("too_little");
    expect(code(() => apply(s, 2, { t: "pay", cards: [500] }, 6000))).toBe("no_cards");
    s = apply(s, 2, { t: "pay", cards: [50] }, 6000); // overpaid, no change
    expect(s.players[2]!.herd.cow).toBe(1);
    expect(sum(s.players[2]!.money)).toBe(40);
    expect(sum(s.players[0]!.money)).toBe(140);
    expect(s.turn).toBe(1);
  });
  it("lets the auctioneer buy by paying the bidder", () => {
    let s = apply(withDeck(["cow", "pig"]), 0, { t: "auction" }, 0);
    s = tick(bid(s, 1, 20, 100), 9000);
    s = apply(s, 0, { t: "buy" }, 9000);
    s = apply(s, 0, { t: "pay", cards: [10, 10] }, 9000);
    expect(s.players[0]!.herd.cow).toBe(1);
    expect(sum(s.players[1]!.money)).toBe(110);
  });
  it("blocks bids from the auctioneer, late bids, low bids and self-raises", () => {
    let s = apply(withDeck(["cow"]), 0, { t: "auction" }, 0);
    expect(code(() => bid(s, 0, 10, 1))).toBe("not_now");
    s = bid(s, 1, 50, 100);
    expect(code(() => bid(s, 2, 50, 200))).toBe("outbid");
    expect(code(() => bid(s, 1, 60, 200))).toBe("own_bid");
    expect(code(() => bid(s, 2, 55, 200))).toBe("bad_bid");
    expect(code(() => bid(s, 2, 60, 100 + RAISE_MS))).toBe("not_now");
  });
  it("refuses a bid made on a price that has since moved", () => {
    const s = bid(apply(withDeck(["cow"]), 0, { t: "auction" }, 0), 1, 10, 100);
    const id = auctionId(s);
    expect(code(() => apply(s, 2, { t: "bid", auction: id, amount: 100, on: 0 }, 200))).toBe("outbid");
    expect(code(() => apply(s, 2, { t: "bid", auction: id, amount: 110, on: 10 }, 200))).toBe("ok");
  });
  it("uses the speed the host chose", () => {
    const base = { ...newGame([0, 1, 2].map((i) => ({ name: `P${i}`, bot: false })), rng(1), 0, CLOCKS.relaxed), turn: 0 };
    let s = apply(base, 0, { t: "auction" }, 0);
    expect(s.phase).toMatchObject({ endsAt: CLOCKS.relaxed.opening, span: CLOCKS.relaxed.opening });
    s = bid(s, 1, 10, 1000);
    expect(s.phase).toMatchObject({ endsAt: 1000 + CLOCKS.relaxed.raise, span: CLOCKS.relaxed.raise });
  });
  it("gives the animal away free when nobody bids", () => {
    const s = tick(apply(withDeck(["cow", "pig"]), 0, { t: "auction" }, 0), 20000);
    expect(s.players[0]!.herd.cow).toBe(1);
    expect(s.turn).toBe(1);
  });
  it("shows a bluffing bidder's hand and reruns with a cap", () => {
    let s = apply(withDeck(["cow", "pig"]), 0, { t: "auction" }, 0);
    s = tick(bid(s, 1, 500, 100), 9000);
    s = apply(s, 0, { t: "take" }, 9000);
    expect(s.phase.t).toBe("bidding");
    expect(s.events.at(-1)).toMatchObject({ k: "bust", p: 1, cards: [0, 0, 10, 10, 10, 10, 50] });
    expect(code(() => bid(s, 1, 100, 9100))).toBe("capped");
    expect(bid(s, 1, 90, 9100).phase).toMatchObject({ bid: 90, bidder: 1 });
  });
  it("pays everyone for each donkey: 50, 100, 200, 500", () => {
    let s = withDeck(["donkey", "donkey", "donkey", "donkey"]);
    const totals = [];
    for (let i = 0; i < 4; i++) {
      s = apply(s, s.turn, { t: "auction" }, i * 20000);
      totals.push(sum(s.players[1]!.money));
      s = tick(s, i * 20000 + 15000);
    }
    expect(totals).toEqual([140, 240, 440, 940]);
  });
});

describe("cow trade", () => {
  const setup = (a: number, b: number) => {
    const s = withDeck(["pig"]);
    s.players[0]!.herd = { cow: a };
    s.players[1]!.herd = { cow: b };
    return s;
  };
  it("accepting hands over the animal and keeps the money", () => {
    let s = apply(setup(1, 1), 0, { t: "trade", to: 1, animal: "cow", cards: [0, 0] }, 0);
    s = apply(s, 1, { t: "accept" }, 0);
    expect(s.players[0]!.herd.cow).toBe(2);
    expect(s.players[1]!.herd.cow).toBeUndefined();
    expect(s.players[1]!.money).toHaveLength(9);
  });
  it("higher offer wins and both keep what they were handed", () => {
    let s = apply(setup(1, 1), 0, { t: "trade", to: 1, animal: "cow", cards: [50] }, 0);
    s = apply(s, 1, { t: "counter", cards: [10, 10] }, 0);
    expect(s.players[0]!.herd.cow).toBe(2);
    expect(sum(s.players[0]!.money)).toBe(60);
    expect(sum(s.players[1]!.money)).toBe(120);
  });
  it("trades two cards only when both hold two", () => {
    let s = apply(setup(2, 2), 0, { t: "trade", to: 1, animal: "cow", cards: [10] }, 0);
    s = apply(s, 1, { t: "counter", cards: [50] }, 0);
    expect(s.players[1]!.herd.cow).toBe(4);
    const t = apply(setup(3, 1), 0, { t: "trade", to: 1, animal: "cow", cards: [] }, 0);
    expect(t.phase).toMatchObject({ count: 1 });
  });
  it("a tie asks for a new offer, a second tie goes to the challenger", () => {
    let s = apply(setup(1, 1), 0, { t: "trade", to: 1, animal: "cow", cards: [10] }, 0);
    s = apply(s, 1, { t: "counter", cards: [10] }, 0);
    expect(waitingFor(s)).toBe(0);
    s = apply(s, 0, { t: "reoffer", cards: [50] }, 0);
    s = apply(s, 1, { t: "counter", cards: [10, 10, 10, 10, 0].slice(0, 5).concat([]) }, 0);
    expect(s.players[0]!.herd.cow).toBe(2);
    let u = apply(setup(1, 1), 0, { t: "trade", to: 1, animal: "cow", cards: [] }, 0);
    u = apply(u, 1, { t: "counter", cards: [0] }, 0);
    u = apply(u, 0, { t: "reoffer", cards: [50] }, 0);
    u = apply(u, 1, { t: "counter", cards: [50] }, 0);
    expect(u.players[0]!.herd.cow).toBe(2);
    expect(u.events.some((e) => e.k === "tieWin")).toBe(true);
  });
  it("refuses trades without a shared animal", () => {
    expect(code(() => apply(setup(1, 1), 0, { t: "trade", to: 2, animal: "cow", cards: [] }, 0))).toBe("no_trade");
  });
});

describe("helpers", () => {
  it("finds the cheapest payment", () => {
    expect(bestPayment([0, 10, 10, 50, 100], 60)).toEqual([10, 50]);
    expect(bestPayment([0, 50, 100], 20)).toEqual([50]);
    expect(bestPayment([10], 20)).toBeNull();
  });
  it("scores the rulebook example: pigs, dogs and roosters make 2460", () => {
    expect(scores([holding({ pig: 4, dog: 4, rooster: 4, cow: 3 })], { modes: NO_MODES, dove: null })[0]).toMatchObject({ base: 820, total: 2460 });
  });
});

describe("hidden information", () => {
  it("never leaks another hand, an offer or private event details", () => {
    let s = withDeck(["pig"]);
    s.players[0]!.herd = { cow: 1 }; s.players[1]!.herd = { cow: 1 };
    s.players[0]!.money = [0, 100, 200]; s.players[1]!.money = [500]; s.players[2]!.money = [10];
    s = apply(s, 0, { t: "trade", to: 1, animal: "cow", cards: [0, 200] }, 0);
    for (const p of [1, 2]) {
      const v = JSON.stringify(viewFor(s, p));
      expect(v).not.toContain("offer\":[");
      expect(v).not.toContain("200");
      expect(viewFor(s, p).phase).toMatchObject({ cards: 2 });
    }
    s = apply(s, 1, { t: "counter", cards: [500] }, 0);
    const v = JSON.stringify(viewFor(s, 2));
    expect(v).not.toContain("500");
    expect(v).not.toContain("priv");
    expect(viewFor(s, 1).events.find((e) => e.k === "win")!.mine).toEqual({ got: [0, 200], gave: [500] });
  });
});

describe("modes", () => {
  it("quick game: two of each, no 200 or 500, pairs score", () => {
    const s = newGame([0, 1, 2].map((i) => ({ name: `P${i}`, bot: false })), rng(3), 0, CLOCKS.normal, withModes("quick"));
    expect(s.deck).toHaveLength(20);
    expect(scores([holding({ cow: 2, pig: 2 })], { modes: s.modes, dove: null })[0]).toMatchObject({ total: 2900 });
  });
  it("double auctions sell two animals for one price and skip over special cards", () => {
    let s = apply(withDeck(["cow", "rat", "premium:cat", "donkey", "pig"], 3, withModes("double", "rats", "premium")), 0, { t: "auction" }, 0);
    expect(s.phase).toMatchObject({ t: "bidding", animal: "cow", second: "donkey" });
    expect(s.deck).toEqual(["rat", "premium:cat", "pig"]);
    expect(sum(s.players[2]!.money)).toBe(140);
    s = tick(bid(s, 1, 20, 100), 9000);
    s = apply(apply(s, 0, { t: "take" }, 9000), 1, { t: "pay", cards: [10, 10] }, 9000);
    expect(s.players[1]!.herd).toEqual({ cow: 1, donkey: 1 });
  });
  it("a rat goes round until someone takes it and the pot, then the same player auctions again", () => {
    let s = apply(withDeck(["rat", "cow"], 3, withModes("rats")), 0, { t: "auction" }, 0);
    expect(waitingFor(s)).toBe(1);
    expect(code(() => apply(s, 2, { t: "takeRat" }, 0))).toBe("not_now");
    s = apply(s, 1, { t: "feedRat", card: 0 }, 0);
    expect(code(() => apply(s, 2, { t: "feedRat", card: 500 }, 0))).toBe("no_cards");
    s = apply(s, 2, { t: "feedRat", card: 50 }, 0);
    for (const p of [0, 1, 2]) expect(viewFor(s, p).phase).toEqual({ t: "rat", at: 0, pot: 2 });
    s = apply(s, 0, { t: "takeRat" }, 0);
    expect(s.players[0]).toMatchObject({ rats: 1 });
    expect(sum(s.players[0]!.money)).toBe(140);
    expect(s.phase).toEqual({ t: "turn", only: true });
    expect(s.turn).toBe(0);
    expect(code(() => apply(s, 0, { t: "pass" }, 0))).toBe("not_now");
  });
  it("premium animals: the first claim pays that many cards, whatever they are worth", () => {
    let s = apply(withDeck(["premium:cow", "pig"], 3, withModes("premium")), 0, { t: "auction" }, 0);
    const id = (s.phase as Extract<Phase, { t: "count" }>).auction, step = CLOCKS.normal.count;
    const claim = (p: number, n: number, now: number) => apply(s, p, { t: "claim", auction: id, n }, now);
    expect(code(() => claim(1, 10, 10))).toBe("few_cards");
    expect(code(() => claim(0, 5, 5.5 * step))).toBe("not_now");
    expect(code(() => claim(1, 2, 5.5 * step))).toBe("outbid");
    s = claim(1, 5, 5.2 * step);
    expect(s.phase).toMatchObject({ t: "decide", bid: 5, bidder: 1, premium: true });
    s = apply(s, 0, { t: "take" }, 0);
    expect(code(() => apply(s, 1, { t: "pay", cards: [50] }, 0))).toBe("too_little");
    s = apply(s, 1, { t: "pay", cards: [0, 0, 10, 10, 10] }, 0);
    expect(s.players[1]).toMatchObject({ premiums: ["cow"], money: [10, 50] });
    const free = tick(apply(withDeck(["premium:cow", "pig"], 3, withModes("premium")), 0, { t: "auction" }, 0), step * 10);
    expect(free.players[0]!.premiums).toEqual(["cow"]);
  });
  it("rat trades: whoever offers more hands over all their rats", () => {
    const base = withDeck(["pig"], 3, withModes("rats"));
    base.players[0]!.rats = 2; base.players[1]!.rats = 1;
    const s = apply(base, 0, { t: "trade", to: 1, animal: "rat", cards: [10] }, 0);
    const lose = apply(s, 1, { t: "counter", cards: [50] }, 0);
    expect(lose.players.map((p) => p.rats)).toEqual([3, 0, 0]);
    expect(apply(s, 1, { t: "accept" }, 0).players.map((p) => p.rats)).toEqual([0, 3, 0]);
  });
  it("extra auction: a trade may be followed by an auction or a pass", () => {
    const base = withDeck(["pig", "cat"], 3, withModes("extra"));
    base.players[0]!.herd = { cow: 1 }; base.players[1]!.herd = { cow: 1 };
    const s = apply(apply(base, 0, { t: "trade", to: 1, animal: "cow", cards: [] }, 0), 1, { t: "accept" }, 0);
    expect(s.phase).toEqual({ t: "turn", only: true, may: true });
    expect(code(() => apply(s, 0, { t: "trade", to: 1, animal: "cow", cards: [] }, 0))).toBe("not_now");
    expect(apply(s, 0, { t: "pass" }, 0).turn).toBe(1);
    expect(apply(s, 0, { t: "auction" }, 0).phase.t).toBe("bidding");
  });
  it("Master rulebook example: rats cancel the geese and the total is 2670", () => {
    const h = holding({ cow: 4, dog: 4, goose: 4 }, 4, ["dog", "horse"]);
    expect(scores([h], { modes: withModes("rats", "premium"), dove: null })[0]).toMatchObject({ dropped: "goose", base: 1210, times: 2, bonus: 250, total: 2670 });
  });
  it("the dove goes to the first matching pair; simple scoring and money add up", () => {
    const s = withDeck(["dog", "pig"], 3, withModes("dove", "plain"));
    s.players[0]!.herd = { cat: 4, dog: 3 };
    const t = tick(apply(s, 0, { t: "auction" }, 0), 30000);
    expect(t.dove).toBe(0);
    expect(scores(t.players, { modes: t.modes, dove: t.dove })[0]).toMatchObject({ total: 90 + 160 + 500 });
    expect(scores([holding({ cat: 4 })], { modes: withModes("cash"), dove: null, cash: [75] })[0]).toMatchObject({ total: 165 });
  });
});

describe("whole games", () => {
  it("900 games across every mix of modes all finish, with no money or card lost", () => {
    for (let g = 0; g < 900; g++) {
      const rnd = rng(g + 1), n = 3 + (g % 4);
      const modes = Object.fromEntries(MODE_IDS.map((id, i) => [id, g >= 150 && ((g * 7 + 3) >> i) % 2 === 1])) as Modes;
      const size = modes.quick ? 2 : 4;
      let s = newGame(Array.from({ length: n }, (_, i) => ({ name: `B${i}`, bot: true })), rnd, 0, CLOCKS.normal, modes);
      let now = 0, steps = 0;
      while (s.phase.t !== "over") {
        if (++steps > 20000) throw new Error(`game ${g} never ended`);
        const moves = s.players.flatMap((_, i) => { const a = botAction(viewFor(s, i), rnd, now); return a ? [{ i, a }] : []; });
        if (moves.length === 0) {
          if (s.phase.t === "count" && now + s.phase.step < s.phase.endsAt) { now += s.phase.step; continue; }
          if (s.phase.t !== "bidding" && s.phase.t !== "count") throw new Error(`stuck in ${s.phase.t}`);
          now = s.phase.endsAt; s = tick(s, now);
        } else {
          const m = moves[Math.floor(rnd() * moves.length)]!;
          now += 500; s = apply(s, m.i, m.a, now);
        }
        const offer = s.phase.t === "reply" ? s.phase.offer : s.phase.t === "rat" ? s.phase.pot : [];
        const paid = [0, 50, 150, 350, 850][s.donkeys]!;
        expect(s.players.reduce((t, p) => t + sum(p.money), sum(offer))).toBe(n * (90 + paid));
      }
      for (const a of ANIMALS) {
        const held = s.players.map((p) => p.herd[a.id] ?? 0);
        expect(Math.max(...held)).toBe(size);
        expect(held.reduce((x, y) => x + y)).toBe(size);
      }
      expect(s.players.reduce((t, p) => t + p.rats, 0)).toBe(modes.rats ? size : 0);
      expect(s.players.flatMap((p) => p.premiums)).toHaveLength(modes.premium ? 10 : 0);
    }
  }, 120000);
});
