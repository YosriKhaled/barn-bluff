import type { Action, GameView, RuleCode } from "./engine";

export const CODE_CHARS = "BCDFGHJKLMNPQRSTVWXZ";
export const CODE_RE = new RegExp(`^[${CODE_CHARS}]{4}$`);
export const NAME_MAX = 14;

export type ClientMessage =
  | { t: "hello"; token: string }
  | { t: "join"; name: string }
  | { t: "claim"; seat: number }
  | { t: "leave" }
  | { t: "kick"; seat: number }
  | { t: "bot" }
  | { t: "start" }
  | { t: "again" }
  | { t: "force" }
  | { t: "act"; a: Action };

export type ErrorCode = RuleCode | "no_room" | "full" | "started" | "name" | "name_taken" | "not_host" | "too_few" | "seat_taken" | "bad";

export interface RoomView {
  t: "room";
  code: string;
  now: number;
  me: number | null;
  host: number;
  seats: { name: string; bot: boolean; online: boolean }[];
  /** Null in the lobby, and for anyone without a seat. */
  game: GameView | null;
  started: boolean;
}

export type ServerMessage = RoomView | { t: "err"; code: ErrorCode };
