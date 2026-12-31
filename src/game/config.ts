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

/** Auction clock, in milliseconds. */
export const OPENING_MS = 12_000;
export const RAISE_MS = 5_000;
export const RERUN_MS = 15_000;

/** After this long, someone else may make a stuck player's move for them. */
export const FORCE_AFTER_MS = 90_000;
