/** All sounds are made on the phone with the Web Audio API, so there is nothing to download. */
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Beast } from "../game/config";
import { waitingFor, type GameView } from "../game/engine";
import { store } from "./net";

interface Tone {
  type?: OscillatorType; from: number; to?: number; at?: number; dur: number; gain?: number;
  /** Low-pass cutoff, to soften a harsh wave. */
  soft?: number;
  /** Wobble: speed in Hz and depth in Hz. */
  wobble?: [number, number];
}
interface Hiss { at?: number; dur: number; gain?: number; freq: number; q?: number }

function tone(ctx: BaseAudioContext, out: AudioNode, t0: number, n: Tone) {
  const t = t0 + (n.at ?? 0), o = ctx.createOscillator(), g = ctx.createGain(), peak = n.gain ?? 0.3;
  o.type = n.type ?? "sine";
  o.frequency.setValueAtTime(n.from, t);
  if (n.to) o.frequency.exponentialRampToValueAtTime(n.to, t + n.dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.03, n.dur / 4));
  g.gain.setValueAtTime(peak, t + n.dur * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
  let last: AudioNode = o;
  if (n.soft) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = n.soft; f.Q.value = 3; last = last.connect(f); }
  if (n.wobble) {
    const l = ctx.createOscillator(), d = ctx.createGain();
    l.frequency.value = n.wobble[0]; d.gain.value = n.wobble[1];
    l.connect(d).connect(o.frequency); l.start(t); l.stop(t + n.dur);
  }
  last.connect(g).connect(out);
  o.start(t); o.stop(t + n.dur + 0.02);
}

function hiss(ctx: BaseAudioContext, out: AudioNode, t0: number, n: Hiss) {
  const t = t0 + (n.at ?? 0), len = Math.ceil(ctx.sampleRate * n.dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = "bandpass"; f.frequency.value = n.freq; f.Q.value = n.q ?? 1; g.gain.value = n.gain ?? 0.5;
  s.connect(f).connect(g).connect(out); s.start(t);
}

const saw = (from: number, to: number, at: number, dur: number, soft: number, gain = 0.3, wobble?: [number, number]): Tone =>
  ({ type: "sawtooth", from, to, at, dur, soft, gain, wobble });
const bell = (from: number, at: number, dur = 0.35, gain = 0.22): Tone => ({ type: "triangle", from, at, dur, gain });

const VOICES: Record<Beast, Tone[]> = {
  rat: [saw(1500, 2100, 0, 0.09, 4200, 0.16), saw(1700, 2300, 0.13, 0.08, 4200, 0.16), saw(1600, 1200, 0.25, 0.14, 3800, 0.16)],
  rooster: [saw(620, 700, 0, 0.14, 2200), saw(820, 860, 0.17, 0.12, 2400), saw(760, 1040, 0.32, 0.26, 2600), saw(1040, 560, 0.58, 0.5, 2200, 0.3, [14, 30])],
  goose: [saw(330, 250, 0, 0.18, 1300, 0.35), saw(350, 240, 0.26, 0.26, 1300, 0.35)],
  cat: [saw(520, 840, 0, 0.22, 1700, 0.22), saw(840, 430, 0.2, 0.45, 1500, 0.22, [6, 12])],
  dog: [saw(300, 140, 0, 0.14, 900, 0.5), saw(320, 140, 0.26, 0.16, 900, 0.5)],
  sheep: [saw(430, 360, 0, 0.75, 1500, 0.28, [11, 38])],
  goat: [saw(560, 470, 0, 0.7, 1900, 0.26, [17, 55])],
  donkey: [saw(620, 760, 0, 0.3, 1900, 0.24), saw(240, 170, 0.34, 0.42, 900, 0.4), saw(600, 740, 0.84, 0.26, 1900, 0.22), saw(230, 160, 1.14, 0.45, 900, 0.4)],
  pig: [saw(210, 130, 0, 0.13, 800, 0.45, [38, 40]), saw(230, 120, 0.2, 0.16, 800, 0.45, [38, 40]), saw(250, 120, 0.44, 0.2, 850, 0.45, [38, 40])],
  cow: [saw(118, 152, 0, 0.35, 1000, 0.45), saw(152, 104, 0.33, 0.8, 850, 0.45, [5, 3])],
  horse: [saw(1000, 1250, 0, 0.18, 2600, 0.2, [13, 90]), saw(1250, 420, 0.17, 0.85, 2200, 0.24, [13, 90])],
};

const COINS = [0, 0.07, 0.15, 0.22, 0.31].map((at, i): Tone => ({ from: 1900 + (i % 3) * 420, at, dur: 0.16, gain: 0.13 }));

export type Sound = "bid" | "lead" | "turn" | "gavel" | "sale" | "rain" | "bust" | "cards" | "win" | "lose" | "tie" | "set" | "over" | "tick" | Beast;

const MADE: Record<Exclude<Sound, Beast>, { tones?: Tone[]; hisses?: Hiss[] }> = {
  bid: { tones: [{ type: "triangle", from: 420, to: 560, dur: 0.11, gain: 0.3 }], hisses: [{ dur: 0.04, freq: 1800, gain: 0.3 }] },
  lead: { tones: [bell(660, 0, 0.14), bell(880, 0.08, 0.2)] },
  turn: { tones: [bell(784, 0, 0.4, 0.28), bell(1047, 0.14, 0.55, 0.28)] },
  gavel: { tones: [{ from: 190, to: 70, dur: 0.16, gain: 0.8 }, { from: 200, to: 70, at: 0.24, dur: 0.2, gain: 0.9 }], hisses: [{ dur: 0.05, freq: 900, gain: 0.9 }, { at: 0.24, dur: 0.06, freq: 900, gain: 1 }] },
  sale: { tones: [{ from: 190, to: 70, dur: 0.16, gain: 0.8 }, ...COINS.map((c) => ({ ...c, at: c.at! + 0.26 }))], hisses: [{ dur: 0.05, freq: 900, gain: 0.9 }] },
  rain: { tones: [...COINS, ...COINS.map((c) => ({ ...c, at: c.at! + 0.36 })), ...COINS.map((c) => ({ ...c, at: c.at! + 0.7 }))] },
  bust: { tones: [saw(311, 294, 0, 0.3, 1100, 0.28), saw(277, 262, 0.32, 0.3, 1100, 0.28), saw(247, 196, 0.64, 0.8, 1000, 0.3, [6, 7])] },
  cards: { hisses: [0, 0.08, 0.16].map((at) => ({ at, dur: 0.07, freq: 3200, gain: 0.4, q: 0.7 })) },
  win: { tones: [bell(523, 0, 0.18), bell(659, 0.1, 0.18), bell(784, 0.2, 0.18), bell(1047, 0.3, 0.5, 0.28)] },
  lose: { tones: [bell(440, 0, 0.25), bell(349, 0.18, 0.5)] },
  tie: { tones: [bell(587, 0, 0.16), bell(587, 0.2, 0.3)] },
  set: { tones: [523, 659, 784, 1047, 1319].flatMap((f, i) => [bell(f, i * 0.09, 0.3, 0.24), bell(f * 1.5, i * 0.09 + 0.02, 0.25, 0.1)]) },
  over: { tones: [523, 523, 523, 698, 880, 784, 1047].map((f, i) => ({ type: "square" as const, from: f, at: [0, 0.14, 0.28, 0.42, 0.66, 0.86, 1.06][i]!, dur: i === 6 ? 0.9 : 0.2, gain: 0.12, soft: 2400 })) },
  tick: { hisses: [{ dur: 0.03, freq: 2400, gain: 0.7, q: 4 }], tones: [{ from: 980, dur: 0.05, gain: 0.15 }] },
};

/** Exported so a test can render a sound without speakers. */
export function render(ctx: BaseAudioContext, out: AudioNode, name: Sound, t0: number) {
  const v = name in VOICES ? { tones: VOICES[name as Beast] } : MADE[name as Exclude<Sound, Beast>];
  for (const n of v.tones ?? []) tone(ctx, out, t0, n);
  for (const n of ("hisses" in v && v.hisses) || []) hiss(ctx, out, t0, n);
}

let ctx: AudioContext | null = null, master: GainNode | null = null;
let muted = store.get("bb-muted") === "1";
const watchers = new Set<() => void>();

/** Phones only allow sound after a tap, so get ready on the first one. */
function wake() {
  if (muted) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain(); master.gain.value = 1.15;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    }
    if (ctx.state !== "running") void ctx.resume();
  } catch { /* no sound on this phone */ }
}
// iPhones accept a finished tap, not the first touch, and need it again after a call or a locked screen.
for (const e of ["pointerdown", "touchend", "click", "keydown"]) window.addEventListener(e, wake, { capture: true, passive: true });

export function play(name: Sound, delay = 0) {
  if (muted || !ctx || !master || ctx.state !== "running" || document.visibilityState !== "visible") return;
  render(ctx, master, name, ctx.currentTime + 0.01 + delay);
}

export function useMuted(): [boolean, () => void] {
  const m = useSyncExternalStore((f) => { watchers.add(f); return () => watchers.delete(f); }, () => muted);
  return [m, () => {
    muted = !muted; store.set("bb-muted", muted ? "1" : "");
    if (muted) void ctx?.suspend(); else { wake(); setTimeout(() => play("turn"), 120); }
    watchers.forEach((f) => f());
  }];
}

/** Plays whatever just happened in the game. */
export function useGameSounds(g: GameView) {
  const ph = g.phase, me = g.me;
  const last = useRef({ event: g.events.at(-1)?.id ?? 0, bid: "", turn: "" });
  const bid = ph.t === "bidding" && ph.bid > 0 ? `${ph.auction}:${ph.bid}` : "";
  const turn = waitingFor(g) === me ? `${ph.t}${g.since}` : "";
  const newest = g.events.at(-1)?.id ?? 0;
  useEffect(() => {
    const seen = last.current;
    let at = 0;
    for (const e of g.events) {
      if (e.id <= seen.event) continue;
      const mine = e.p === me || e.q === me;
      switch (e.k) {
        case "auction": play(e.animal!, at); break;
        case "donkey": play("rain", 0.9); break;
        case "sold": case "bought": play("sale"); at = 0.7; break;
        case "free": play("gavel"); at = 0.6; break;
        case "bust": play("bust"); break;
        case "offer": play("cards"); break;
        case "accept": case "win": case "tieWin": play(mine && e.p !== me ? "lose" : "win"); at = 0.8; break;
        case "tie": play("tie"); break;
        case "set": play("set", at); at += 0.9; break;
        case "rat": play("rat", at); break;
        case "ratPaid": play("cards"); break;
        case "ratTaken": play("bust"); at = 1; break;
        case "ratMoved": play("rat"); play(e.p === me ? "win" : mine ? "lose" : "tie", 0.35); at = 0.9; break;
        case "premium": play("lead", at); play(e.animal!, at + 0.3); break;
        case "premiumFree": play("gavel"); at = 0.6; break;
        case "dove": play("over", at); at += 1.2; break;
        case "over": play("over", at + 0.2); break;
      }
    }
    if (bid && bid !== seen.bid) play(ph.t === "bidding" && ph.bidder === me ? "lead" : "bid");
    if (turn && turn !== seen.turn) { play("turn", at); navigator.vibrate?.(60); }
    last.current = { event: newest, bid, turn };
  }, [newest, bid, turn]);
}
