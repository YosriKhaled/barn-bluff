/** Every word the player sees. Translate this file to add a language. */
import type { AnimalId, Beast, EditionId, ModeId, Speed } from "../game/config";
import type { ErrorCode } from "../game/protocol";
import type { EventView } from "../game/engine";

export const animalName: Record<Beast, string> = {
  rat: "rat",
  rooster: "rooster", goose: "goose", cat: "cat", dog: "dog", sheep: "sheep",
  goat: "goat", donkey: "donkey", pig: "pig", cow: "cow", horse: "horse",
};
const plural: Record<Beast, string> = {
  rat: "rats",
  rooster: "roosters", goose: "geese", cat: "cats", dog: "dogs", sheep: "sheep",
  goat: "goats", donkey: "donkeys", pig: "pigs", cow: "cows", horse: "horses",
};
export const count = (n: number, a: Beast) => `${n} ${n === 1 ? animalName[a] : plural[a]}`;
export const cardsN = (n: number) => (n === 0 ? "no cards" : n === 1 ? "1 card" : `${n} cards`);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "the cow", "the cow and the pig" or "the premium cow". */
export const lotName = (l: { animal?: Beast; second?: AnimalId; premium?: boolean }, the = "the ") =>
  l.animal ? `${the}${l.premium ? "premium " : ""}${animalName[l.animal]}${l.second ? ` and ${the}${animalName[l.second]}` : ""}` : "";

export const editionText: Record<EditionId, { name: string; about: string }> = {
  classic: { name: "Classic", about: "The standard rules." },
  quick: { name: "Quick", about: "Half the animals, so about half the time." },
  master: { name: "Master", about: "Nasty rats and prize-winning premium animals." },
  anniversary: { name: "Anniversary", about: "Animals are sold two at a time." },
  first: { name: "First edition", about: "A dove bonus, and no multiplying." },
};

export const modeText: Record<ModeId, { name: string; about: string }> = {
  quick: { name: "Quick game", about: "Only two of each animal, so a pair is a full set. There are two donkeys, paying 50 and 100." },
  double: { name: "Double auctions", about: "Every auction sells two animals together for one price." },
  rats: { name: "Rats", about: "When a rat turns up, take it or pay one money card to pass it on. Whoever takes it gets the cards paid so far, and the auctioneer turns over another card. Hold every rat at the end and one of your sets is cancelled. In a rat trade, the higher offer gets rid of their rats." },
  premium: { name: "Premium animals", about: "One prize-winner per animal, sold by counting down from 10. The first to call pays that many money cards, whatever they're worth. It adds 250 to a matching set before multiplying, or 250 at the end without one." },
  extra: { name: "Extra auction", about: "After a trade, you can also run an auction in the same turn." },
  dove: { name: "Dove bonus", about: "500 points for the first player to complete both sets in a pair: rooster and goose, cat and dog, or sheep and goat." },
  plain: { name: "Simple scoring", about: "Sets are added up, with no multiplying by how many you have." },
  cash: { name: "Money counts", about: "Money left at the end is added to your score." },
};

export const speedName: Record<Speed, string> = { quick: "Quick", normal: "Normal", relaxed: "Relaxed" };

export const errors: Record<ErrorCode, string> = {
  not_now: "Too late, the game has moved on.",
  outbid: "The price just changed. Bid again if you still want it.",
  bad_bid: "Bids go up in tens.",
  own_bid: "You already have the highest bid.",
  capped: "You can't bid more than the money you showed.",
  no_cards: "You don't have those cards.",
  too_little: "That doesn't match the price. Check your cards.",
  few_cards: "You don't have that many money cards.",
  no_trade: "That trade isn't possible any more.",
  cant_afford: "You don't have enough money to buy it.",
  no_room: "There's no game with that code. Check it with whoever invited you.",
  full: "This game already has 6 players.",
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
  const a = e.animal ? animalName[e.animal] : "", lot = lotName(e);
  const price = e.premium ? cardsN(e.amount ?? 0) : e.amount;
  const total = (c?: number[]) => (c ?? []).reduce((x, y) => x + y, 0);
  const swap = e.mine ? ` You gave ${total(e.mine.gave)} and were handed ${total(e.mine.got)}.` : "";
  switch (e.k) {
    case "start": return e.p === me ? "You go first." : `${P} goes first.`;
    case "donkey": return `Donkey number ${e.n}: everyone gets ${e.amount}.`;
    case "auction": return `${P} put a ${lotName(e, "")} up for auction.`;
    case "sold": return `${P} bought ${lot} for ${price}${e.mine?.got.length ? ` and gave you ${total(e.mine.got)}` : ""}.`;
    case "bought": return `${P} kept ${lot} by paying ${q} ${e.premium ? price : e.mine ? total([...e.mine.got, ...e.mine.gave]) : e.amount}.`;
    case "free": return `Nobody bid, so ${e.p === me ? "you" : P} got ${lot} for free.`;
    case "bust": return `${P} bid ${e.amount} but only had ${total(e.cards)}.`;
    case "offer": return `${P} offered ${q} ${cardsN(e.n ?? 0)} for a ${a}.`;
    case "accept": return `${cap(q)} accepted. ${P} got ${count(e.n!, e.animal!)}.${swap}`;
    case "win": return `${P} won ${count(e.n!, e.animal!)} from ${q}.${swap}`;
    case "tie": return `${P} and ${q} offered the same. ${e.p === me ? "You offer" : `${P} offers`} again.${swap}`;
    case "tieWin": return `Tied twice, so ${e.p === me ? "you win" : `${P} wins`} ${count(e.n!, e.animal!)}.${swap}`;
    case "set": return `${P} completed the ${plural[e.animal!]}!`;
    case "rat": return `${P} turned over a rat!`;
    case "ratPaid": return `${P} paid a card to pass on the rat.`;
    case "ratTaken": return `${P} took the rat${e.n ? ` and ${cardsN(e.n)}` : ""}.${e.mine && e.n ? ` They were worth ${total(e.mine.got)}.` : ""}`;
    case "ratMoved": return `${P} passed ${count(e.n!, "rat")} to ${q}.${swap}`;
    case "premium": return `${e.p === me ? "You're" : `${P} is`} selling a premium ${a}.`;
    case "premiumFree": return `Nobody called, so ${e.p === me ? "you" : P} got ${lot} for free.`;
    case "dove": return `${P} earned the dove bonus: 500 points!`;
    case "cover": return e.p === me ? "The computer is playing for you." : `The computer is playing for ${P}.`;
    case "back": return e.p === me ? "You're back in charge." : `${P} is back.`;
    case "rejoin": return `${P} rejoined on another device.`;
    case "over": return "All the sets are complete.";
  }
}
