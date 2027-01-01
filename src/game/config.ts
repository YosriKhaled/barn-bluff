/** Everything you might want to tweak about the game lives here. */

export const ANIMALS = [
  { id: "rooster", value: 10 },
  { id: "goose", value: 40 },
  { id: "cat", value: 90 },
  { id: "dog", value: 160 },
  { id: "sheep", value: 250 },
  { id: "goat", value: 350 },
  { id: "donkey", value: 500 },
  { id: "pig", value: 650 },
  { id: "cow", value: 800 },
  { id: "horse", value: 1000 },
] as const;

export type AnimalId = (typeof ANIMALS)[number]["id"];

export const VALUE = Object.fromEntries(ANIMALS.map((a) => [a.id, a.value])) as Record<AnimalId, number>;

export const SET_SIZE = 4;
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 5;

export const STARTING_MONEY = [0, 0, 10, 10, 10, 10, 50];
export const DONKEY_PAYOUTS = [50, 100, 200, 500];

/** Bids go up in tens. No player can ever hold more than MAX_BID. */
export const BID_STEP = 10;
export const MAX_BID = 4700;

/** Auction clock in milliseconds: before the first bid, after each bid, and after a called bluff. */
export interface Clock { opening: number; raise: number; rerun: number }
export type Speed = "quick" | "normal" | "relaxed";
export const CLOCKS: Record<Speed, Clock> = {
  quick: { opening: 10_000, raise: 4_000, rerun: 12_000 },
  normal: { opening: 14_000, raise: 7_000, rerun: 16_000 },
  relaxed: { opening: 22_000, raise: 12_000, rerun: 24_000 },
};

/** A computer player covers for someone who is disconnected this long when it is their move. */
export const COVER_AFTER_MS = 20_000;
/** After this long, others may ask the computer to cover for a player who is connected but not moving. */
export const FORCE_AFTER_MS = 90_000;
