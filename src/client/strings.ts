/** Every word the player sees. Translate this file to add a language. */
import type { AnimalId, Speed } from "../game/config";
import type { ErrorCode } from "../game/protocol";
import type { EventView } from "../game/engine";

export const animalName: Record<AnimalId, string> = {
  rooster: "rooster", goose: "goose", cat: "cat", dog: "dog", sheep: "sheep",
  goat: "goat", donkey: "donkey", pig: "pig", cow: "cow", horse: "horse",
};
const plural: Record<AnimalId, string> = {
  rooster: "roosters", goose: "geese", cat: "cats", dog: "dogs", sheep: "sheep",
  goat: "goats", donkey: "donkeys", pig: "pigs", cow: "cows", horse: "horses",
};
export const count = (n: number, a: AnimalId) => `${n} ${n === 1 ? animalName[a] : plural[a]}`;
export const cardsN = (n: number) => (n === 0 ? "no cards" : n === 1 ? "1 card" : `${n} cards`);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const speedName: Record<Speed, string> = { quick: "Quick", normal: "Normal", relaxed: "Relaxed" };

export const errors: Record<ErrorCode, string> = {
  not_now: "Too late, the game has moved on.",
  outbid: "The price just changed. Bid again if you still want it.",
  bad_bid: "Bids go up in tens.",
  own_bid: "You already have the highest bid.",
  capped: "You can't bid more than the money you showed.",
  no_cards: "You don't have those cards.",
  too_little: "That doesn't cover the price. Add more cards.",
  no_trade: "That trade isn't possible any more.",
  cant_afford: "You don't have enough money to buy it.",
  no_room: "There's no game with that code. Check it with whoever invited you.",
  full: "This game already has 5 players.",
  started: "This game has already started.",
  name: "Enter a name of up to 14 characters.",
  name_taken: "Someone here already has that name. Pick another.",
  not_host: "Only the host can do that.",
  too_few: "You need at least 3 players to start.",
  seat_taken: "That player is still connected. Close the game on the other device, then try again in about a minute.",
  bad: "That didn't work. Refresh the page and try again.",
};

/** One line of game history. `n(i)` gives a player's name, or "You". */
export function eventLine(e: EventView, me: number, name: (i: number) => string): string {
  const P = e.p !== undefined ? (e.p === me ? "You" : name(e.p)) : "";
  const q = e.q !== undefined ? (e.q === me ? "you" : name(e.q)) : "";
  const a = e.animal ? animalName[e.animal] : "";
  const total = (c?: number[]) => (c ?? []).reduce((x, y) => x + y, 0);
  const swap = e.mine ? ` You gave ${total(e.mine.gave)} and were handed ${total(e.mine.got)}.` : "";
  switch (e.k) {
    case "start": return e.p === me ? "You go first." : `${P} goes first.`;
    case "donkey": return `Donkey number ${e.n}: everyone gets ${e.amount}.`;
    case "auction": return `${P} put a ${a} up for auction.`;
    case "sold": return `${P} bought the ${a} for ${e.amount}${e.mine?.got.length ? ` and gave you ${total(e.mine.got)}` : ""}.`;
    case "bought": return `${P} kept the ${a} by paying ${q} ${e.mine ? total([...e.mine.got, ...e.mine.gave]) : e.amount}.`;
    case "free": return `Nobody bid, so ${e.p === me ? "you" : P} got the ${a} for free.`;
    case "bust": return `${P} bid ${e.amount} but only had ${total(e.cards)}.`;
    case "offer": return `${P} offered ${q} ${cardsN(e.n ?? 0)} for a ${a}.`;
    case "accept": return `${cap(q)} accepted. ${P} got ${count(e.n!, e.animal!)}.${swap}`;
    case "win": return `${P} won ${count(e.n!, e.animal!)} from ${q}.${swap}`;
    case "tie": return `${P} and ${q} offered the same. ${e.p === me ? "You offer" : `${P} offers`} again.${swap}`;
    case "tieWin": return `Tied twice, so ${e.p === me ? "you win" : `${P} wins`} ${count(e.n!, e.animal!)}.${swap}`;
    case "set": return `${P} completed the ${plural[e.animal!]}!`;
    case "cover": return e.p === me ? "The computer is playing for you." : `The computer is playing for ${P}.`;
    case "back": return e.p === me ? "You're back in charge." : `${P} is back.`;
    case "rejoin": return `${P} rejoined on another device.`;
    case "over": return "All the sets are complete.";
  }
}
