import { Server, getServerByName, routePartykitRequest, type Connection, type WSMessage } from "partyserver";
import { botAction } from "../game/bot";
import { CLOCKS, COVER_AFTER_MS, FORCE_AFTER_MS, MAX_PLAYERS, MIN_PLAYERS, MODE_IDS, NO_MODES, type Modes, type Speed } from "../game/config";
import {
  RuleError, addEvent, apply, newGame, tick, upgrade, viewFor, waitingFor, type GameState, type Rnd,
} from "../game/engine";
import { CODE_CHARS, CODE_RE, NAME_MAX, type ClientMessage, type ErrorCode, type RoomView, type ServerMessage } from "../game/protocol";

interface Env { Room: DurableObjectNamespace<Room>; ASSETS: Fetcher }
interface Seat {
  name: string; bot: boolean; token: string | null;
  /** The computer is playing for this person. */
  cover?: boolean;
  /** When this person was first seen to be disconnected. */
  awayAt?: number | null;
}
interface Stored { code: string; seats: Seat[]; game: GameState | null; botAt: number | null; touched: number; speed?: Speed; modes?: Modes }

const ROOM_LIFETIME_MS = 24 * 60 * 60 * 1000;
const STALE_MS = 75_000;
const POLL_STALE_MS = 10_000;
const BOT_NAMES = ["Clover", "Barley", "Pickle", "Turnip", "Radish"];

/** Cryptographic randomness, so nobody can predict the deck. */
const rnd: Rnd = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

const validToken = (t: unknown): t is string => typeof t === "string" && /^[\w-]{20,64}$/.test(t);

function parse(raw: string): ClientMessage | null {
  if (raw.length > 2000) return null;
  try {
    const m = JSON.parse(raw);
    return m && typeof m === "object" ? m : null;
  } catch { return null; }
}

class Refusal extends Error { constructor(public code: ErrorCode) { super(code); } }

export class Room extends Server<Env> {
  static options = { hibernate: true };
  private room: Stored | null = null;
  /** Players on the backup connection, and when each last asked. */
  private pollers = new Map<string, number>();

  async onStart() {
    // Answered by the platform without waking the room.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.room = (await this.ctx.storage.get<Stored>("room")) ?? null;
    if (this.room?.game) this.room.game = upgrade(this.room.game);
  }

  /** Reserve this code. False if it is already in use. */
  async create(code: string): Promise<boolean> {
    if (this.room) return false;
    this.room = { code, seats: [], game: null, botAt: null, touched: Date.now() };
    await this.save();
    return true;
  }

  onConnect(conn: Connection) {
    if (!this.room) this.refuse(conn, "no_room");
  }

  async onMessage(conn: Connection, raw: WSMessage) {
    if (raw === "ping") return;
    const msg = typeof raw === "string" ? parse(raw) : null;
    if (!msg) return this.refuse(conn, "bad");
    if (!this.room) return this.refuse(conn, "no_room");
    if (msg.t === "hello") {
      if (!validToken(msg.token)) return this.refuse(conn, "bad");
      conn.setState({ token: msg.token });
    }
    const code = await this.run(this.tokenOf(conn), msg);
    if (code) this.refuse(conn, code);
    this.broadcastRoom();
  }

  /** Backup for networks that block WebSockets: the phone asks for the latest view every second or so. */
  async sync(token: string, msg: ClientMessage | null): Promise<ServerMessage[]> {
    if (!this.room) return [{ t: "err", code: "no_room" }];
    if (!validToken(token)) return [{ t: "err", code: "bad" }];
    const arrived = !this.onlineTokens().has(token);
    this.pollers.set(token, Date.now());
    const out: ServerMessage[] = [];
    if (msg || arrived) {
      const code = await this.run(token, msg ?? { t: "hello", token });
      if (code) out.push({ t: "err", code });
      this.broadcastRoom();
    }
    if (this.room) out.push(this.viewOf(token));
    return out;
  }

  /** Apply one message and save. Returns an error code if it was refused. */
  private async run(token: string | null, msg: ClientMessage): Promise<ErrorCode | null> {
    try {
      this.advance(Date.now());
      this.handle(token, msg);
      this.room!.touched = Date.now();
      await this.save();
      return null;
    } catch (e) {
      if (e instanceof Refusal || e instanceof RuleError) return e.code;
      console.error(e);
      return "bad";
    }
  }

  async onClose(conn: Connection) {
    if (this.room) { this.noteAway(conn.id); await this.save(conn.id); }
    this.broadcastRoom(conn.id);
  }

  async onError(conn: Connection) {
    await this.onClose(conn);
  }

  async onAlarm() {
    const now = Date.now();
    if (!this.room) return;
    if (now - this.room.touched >= ROOM_LIFETIME_MS && this.humansOnline() === 0) {
      this.room = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    this.advance(now);
    this.noteAway();
    this.coverStep(now);
    this.botStep(now);
    await this.save();
    this.broadcastRoom();
  }

  /* ---------- Messages ---------- */

  private handle(token: string | null, msg: ClientMessage) {
    const room = this.room!;
    if (!token) throw new Refusal("bad");
    const me = room.seats.findIndex((s) => s.token === token);
    if (msg.t === "hello") {
      if (me >= 0) { room.seats[me]!.awayAt = null; this.handBack(me); }
      return;
    }

    if (msg.t === "join") {
      if (me >= 0) return;
      if (room.game) throw new Refusal("started");
      if (room.seats.length >= MAX_PLAYERS) throw new Refusal("full");
      const name = typeof msg.name === "string" ? msg.name.replace(/\s+/g, " ").trim() : "";
      if (!name || [...name].length > NAME_MAX) throw new Refusal("name");
      if (room.seats.some((s) => s.name.toLowerCase() === name.toLowerCase())) throw new Refusal("name_taken");
      room.seats.push({ name, bot: false, token });
      return;
    }
    if (msg.t === "claim") {
      // Same person on a new browser. Only an offline seat, and everyone is told.
      const seat = room.seats[msg.seat];
      if (me >= 0 || !room.game || !seat || seat.bot) throw new Refusal("bad");
      if (this.onlineTokens().has(seat.token!)) throw new Refusal("seat_taken");
      seat.token = token;
      seat.awayAt = null;
      this.handBack(msg.seat);
      room.game = addEvent(room.game, { k: "rejoin", p: msg.seat });
      return;
    }

    if (me < 0) throw new Refusal("bad");
    const isHost = me === this.host();
    switch (msg.t) {
      case "leave":
        if (!room.game) room.seats.splice(me, 1);
        else if (room.game.phase.t !== "over") this.cover(me);
        return;
      case "back":
        this.handBack(me);
        return;
      case "speed":
        if (!isHost) throw new Refusal("not_host");
        if (room.game || !Object.hasOwn(CLOCKS, msg.speed)) throw new Refusal("bad");
        room.speed = msg.speed;
        return;
      case "modes":
        if (!isHost) throw new Refusal("not_host");
        if (room.game || !msg.modes || typeof msg.modes !== "object") throw new Refusal("bad");
        room.modes = Object.fromEntries(MODE_IDS.map((id) => [id, msg.modes[id] === true])) as Modes;
        return;
      case "kick":
        if (!isHost) throw new Refusal("not_host");
        if (room.game || msg.seat === me || !room.seats[msg.seat]) throw new Refusal("bad");
        room.seats.splice(msg.seat, 1);
        return;
      case "bot": {
        if (!isHost) throw new Refusal("not_host");
        if (room.game) throw new Refusal("started");
        if (room.seats.length >= MAX_PLAYERS) throw new Refusal("full");
        const name = BOT_NAMES.find((n) => !room.seats.some((s) => s.name.toLowerCase() === n.toLowerCase()));
        if (!name) throw new Refusal("full");
        room.seats.push({ name, bot: true, token: null });
        return;
      }
      case "start":
        if (!isHost) throw new Refusal("not_host");
        if (room.game) throw new Refusal("started");
        if (room.seats.length < MIN_PLAYERS) throw new Refusal("too_few");
        this.setGame(newGame(room.seats, rnd, Date.now(), CLOCKS[room.speed ?? "normal"], room.modes ?? NO_MODES));
        return;
      case "again":
        if (!isHost) throw new Refusal("not_host");
        if (room.game?.phase.t !== "over") throw new Refusal("bad");
        room.game = null; // back to the lobby, so people can join or leave
        room.botAt = null;
        for (const seat of room.seats) seat.cover = false;
        return;
      case "force": {
        const g = room.game;
        const who = g ? waitingFor(g) : null;
        if (!g || who === null || who === me || Date.now() - g.since < FORCE_AFTER_MS) throw new Refusal("not_now");
        this.cover(who);
        return;
      }
      case "act":
        if (!room.game || !msg.a || typeof msg.a !== "object") throw new Refusal("not_now");
        this.handBack(me);
        this.setGame(apply(room.game, me, msg.a, Date.now()));
        return;
      default:
        throw new Refusal("bad");
    }
  }

  /* ---------- Clock and bots ---------- */

  private advance(now: number) {
    const g = this.room?.game;
    if (!g) return;
    const next = tick(g, now);
    if (next !== g) this.setGame(next);
  }

  private setGame(g: GameState) {
    this.room!.game = g;
    // Long enough for people to read a result, and to answer a bid before the price moves again.
    const pause = g.phase.t === "turn" ? 2800 : g.phase.t === "bidding" ? 1500 : 1000;
    this.room!.botAt = g.phase.t === "count" ? Date.now() + 500 : this.readyBots().length ? Date.now() + pause + Math.floor(rnd() * 1300) : null;
  }

  /** Let the computer play this seat until its owner is back. */
  private cover(seat: number) {
    const room = this.room!, s = room.seats[seat]!;
    if (s.bot || s.cover || !room.game) return;
    s.cover = true;
    this.setGame(addEvent(room.game, { k: "cover", p: seat }));
  }

  private handBack(seat: number) {
    const room = this.room!, s = room.seats[seat]!;
    if (!s.cover) return;
    s.cover = false;
    if (room.game) this.setGame({ ...addEvent(room.game, { k: "back", p: seat }), since: Date.now() });
  }

  /** Keep track of how long each person has been disconnected. */
  private noteAway(except?: string) {
    const online = this.onlineTokens(except);
    for (const s of this.room!.seats) {
      if (!s.token) continue;
      s.awayAt = online.has(s.token) ? null : s.awayAt ?? Date.now();
    }
  }

  /** The person everyone is waiting for, if nobody is covering for them. */
  private awaited(): Seat | null {
    const g = this.room!.game;
    const who = g ? waitingFor(g) : null;
    const s = who === null ? null : this.room!.seats[who]!;
    return s && !s.bot && !s.cover ? s : null;
  }

  private coverStep(now: number) {
    const s = this.awaited();
    if (s?.awayAt && now - s.awayAt >= COVER_AFTER_MS && this.humansOnline() > 0) this.cover(this.room!.seats.indexOf(s));
  }

  private readyBots() {
    const g = this.room?.game;
    if (!g) return [];
    return g.players.flatMap((p, seat) => {
      const action = p.bot || this.room!.seats[seat]?.cover ? botAction(viewFor(g, seat), rnd, Date.now()) : null;
      return action ? [{ seat, action }] : [];
    });
  }

  private botStep(now: number) {
    const room = this.room!;
    if (!room.game || room.botAt === null || now < room.botAt || this.humansOnline() === 0) return;
    const ready = this.readyBots();
    const pick = ready[Math.floor(rnd() * ready.length)];
    // During a countdown the price keeps falling, so look again at the next number.
    if (!pick) { room.botAt = room.game.phase.t === "count" ? now + 400 + Math.floor(rnd() * 500) : null; return; }
    try { this.setGame(apply(room.game, pick.seat, pick.action, now)); }
    catch (e) { console.error("bot", e); room.botAt = now + 2000; }
  }

  /* ---------- Connections, saving, sending ---------- */

  private tokenOf(conn: Connection): string | null {
    return (conn.state as { token?: string } | null)?.token ?? null;
  }

  private onlineTokens(except?: string): Set<string> {
    const out = new Set<string>();
    for (const c of this.getConnections()) {
      const t = this.tokenOf(c);
      if (!t || c.id === except) continue;
      // Phones ping every 20 s. A long silence means the phone is gone, even if the socket lingers.
      const ping = this.ctx.getWebSocketAutoResponseTimestamp(c)?.getTime();
      if (ping === undefined || Date.now() - ping < STALE_MS) out.add(t);
    }
    for (const [t, at] of this.pollers) {
      if (Date.now() - at < POLL_STALE_MS) out.add(t); else this.pollers.delete(t);
    }
    return out;
  }

  private humansOnline(except?: string) {
    const on = this.onlineTokens(except);
    return this.room?.seats.filter((s) => s.token && on.has(s.token)).length ?? 0;
  }

  /** The first person still connected runs the room. */
  private host(online = this.onlineTokens()): number {
    const seats = this.room!.seats;
    const i = seats.findIndex((s) => s.token && online.has(s.token));
    return i >= 0 ? i : Math.max(0, seats.findIndex((s) => !s.bot));
  }

  private async save(except?: string) {
    const room = this.room!;
    await this.ctx.storage.put("room", room);
    const times = [Math.max(room.touched, Date.now() - ROOM_LIFETIME_MS + 3_600_000) + ROOM_LIFETIME_MS];
    if (room.game?.phase.t === "bidding" || room.game?.phase.t === "count") times.push(room.game.phase.endsAt);
    if (this.humansOnline(except) > 0) {
      if (room.botAt !== null) times.push(room.botAt);
      // Look in on whoever we are waiting for: soon if they are gone, now and then if not.
      const s = this.awaited();
      if (s) times.push(s.awayAt ? s.awayAt + COVER_AFTER_MS : Date.now() + 30_000);
    }
    await this.ctx.storage.setAlarm(Math.min(...times));
  }

  private refuse(conn: Connection, code: ErrorCode) {
    conn.send(JSON.stringify({ t: "err", code }));
  }

  /** One person's filtered copy. Other hands and offers never leave the server. */
  private viewOf(token: string, online = this.onlineTokens()): RoomView {
    const room = this.room!;
    const i = room.seats.findIndex((s) => s.token === token);
    return {
      t: "room", code: room.code, now: Date.now(), me: i >= 0 ? i : null, host: this.host(online),
      seats: room.seats.map((s) => ({ name: s.name, bot: s.bot, online: s.bot || online.has(s.token!), cover: !!s.cover })),
      speed: room.speed ?? "normal",
      modes: room.modes ?? NO_MODES,
      started: room.game !== null,
      game: room.game && i >= 0 ? viewFor(room.game, i) : null,
    };
  }

  private broadcastRoom(except?: string) {
    if (!this.room) return;
    const online = this.onlineTokens(except);
    for (const conn of this.getConnections()) {
      const token = this.tokenOf(conn);
      if (token && conn.id !== except) conn.send(JSON.stringify(this.viewOf(token, online)));
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/rooms" && request.method === "POST") {
      for (let i = 0; i < 8; i++) {
        const code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length)]).join("");
        const stub = await getServerByName(env.Room, code);
        if (await stub.create(code)) return Response.json({ code });
      }
      return Response.json({ error: "busy" }, { status: 503 });
    }
    const poll = /^\/api\/rooms\/([A-Z]{4})$/.exec(url.pathname);
    if (poll && request.method === "POST") {
      const body = parse(await request.text()) as { token?: string; msg?: ClientMessage } | null;
      if (!body || !CODE_RE.test(poll[1]!)) return Response.json([{ t: "err", code: "no_room" }]);
      const stub = await getServerByName(env.Room, poll[1]!);
      return Response.json(await stub.sync(body.token ?? "", body.msg ?? null), { headers: { "cache-control": "no-store" } });
    }
    const badCode = (_: unknown, lobby: { name: string }) =>
      CODE_RE.test(lobby.name) ? undefined : new Response("Bad room code", { status: 400 });
    return (
      (await routePartykitRequest(request, env as never, { onBeforeConnect: badCode, onBeforeRequest: () => new Response("Not found", { status: 404 }) })) ??
      new Response("Not found", { status: 404 })
    );
  },
} satisfies ExportedHandler<Env>;
