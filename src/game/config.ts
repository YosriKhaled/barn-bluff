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

/** Rats are traded like animals, but nobody wants them. */
export type Beast = AnimalId | "rat";
/** What can be in the face-down deck. */
export type Card = Beast | `premium:${AnimalId}`;

export const SET_SIZE = 4;
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;

/** Optional rules, each from a published edition or variant. The host switches them on in the lobby. */
export const MODE_IDS = ["quick", "double", "rats", "premium", "extra", "dove", "plain", "cash"] as const;
export type ModeId = (typeof MODE_IDS)[number];
export type Modes = Record<ModeId, boolean>;
export const NO_MODES = Object.fromEntries(MODE_IDS.map((m) => [m, false])) as Modes;
export const withModes = (...on: ModeId[]): Modes => ({ ...NO_MODES, ...Object.fromEntries(on.map((m) => [m, true])) });

export const EDITIONS = { classic: [], quick: ["quick"], master: ["rats", "premium"], anniversary: ["double"], first: ["dove", "plain"] } as const satisfies Record<string, readonly ModeId[]>;
export type EditionId = keyof typeof EDITIONS;

export const PREMIUM_POINTS = 250;
export const DOVE_POINTS = 500;
/** The first player to complete both sets of any one pair gets the dove. */
export const DOVE_PAIRS: [AnimalId, AnimalId][] = [["rooster", "goose"], ["cat", "dog"], ["sheep", "goat"]];
/** Premium animals are sold by counting down from this many money cards. */
export const COUNT_FROM = 10;

export const STARTING_MONEY = [0, 0, 10, 10, 10, 10, 50];
export const DONKEY_PAYOUTS = [50, 100, 200, 500];

/** Bids go up in tens. No player can ever hold more than MAX_BID. */
export const BID_STEP = 10;
export const MAX_BID = 4700;

/** Auction clock in milliseconds: before the first bid, after each bid, after a called bluff, and per number in a countdown. */
export interface Clock { opening: number; raise: number; rerun: number; count: number }
export type Speed = "quick" | "normal" | "relaxed";
export const CLOCKS: Record<Speed, Clock> = {
  quick: { opening: 10_000, raise: 4_000, rerun: 12_000, count: 1_000 },
  normal: { opening: 14_000, raise: 7_000, rerun: 16_000, count: 1_400 },
  relaxed: { opening: 22_000, raise: 12_000, rerun: 24_000, count: 2_000 },
};

/** A computer player covers for someone who is disconnected this long when it is their move. */
export const COVER_AFTER_MS = 20_000;
/** After this long, others may ask the computer to cover for a player who is connected but not moving. */
export const FORCE_AFTER_MS = 90_000;
