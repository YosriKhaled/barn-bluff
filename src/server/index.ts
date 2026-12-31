import { Server, getServerByName, routePartykitRequest, type Connection, type WSMessage } from "partyserver";
import { botAction } from "../game/bot";
import { FORCE_AFTER_MS, MAX_PLAYERS, MIN_PLAYERS } from "../game/config";
import {
  RuleError, addEvent, apply, defaultMove, newGame, tick, viewFor, waitingFor, type GameState, type Rnd,
} from "../game/engine";
import { CODE_CHARS, CODE_RE, NAME_MAX, type ClientMessage, type ErrorCode, type RoomView } from "../game/protocol";

interface Env { Room: DurableObjectNamespace<Room>; ASSETS: Fetcher }
interface Seat { name: string; bot: boolean; token: string | null }
interface Stored { code: string; seats: Seat[]; game: GameState | null; botAt: number | null; touched: number }

const ROOM_LIFETIME_MS = 24 * 60 * 60 * 1000;
const STALE_MS = 75_000;
const BOT_NAMES = ["Clover", "Barley", "Pickle", "Turnip"];

/** Cryptographic randomness, so nobody can predict the deck. */
const rnd: Rnd = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

class Refusal extends Error { constructor(public code: ErrorCode) { super(code); } }

export class Room extends Server<Env> {
  static options = { hibernate: true };
  private room: Stored | null = null;

  async onStart() {
    // Answered by the platform without waking the room.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.room = (await this.ctx.storage.get<Stored>("room")) ?? null;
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
    if (typeof raw !== "string" || raw.length > 2000) return this.refuse(conn, "bad");
    let msg: ClientMessage;
    try { msg = JSON.parse(raw); } catch { return this.refuse(conn, "bad"); }
    if (!msg || typeof msg !== "object") return this.refuse(conn, "bad");
    if (!this.room) return this.refuse(conn, "no_room");
    try {
      this.advance(Date.now());
      this.handle(conn, msg);
      this.room.touched = Date.now();
      await this.save();
    } catch (e) {
      if (e instanceof Refusal || e instanceof RuleError) this.refuse(conn, e.code);
      else { console.error(e); this.refuse(conn, "bad"); }
    }
    this.broadcastRoom();
  }

  async onClose(conn: Connection) {
    this.broadcastRoom(conn.id);
  }

  onError(conn: Connection) {
    this.broadcastRoom(conn.id);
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
    this.botStep(now);
    await this.save();
    this.broadcastRoom();
  }

  /* ---------- Messages ---------- */

  private handle(conn: Connection, msg: ClientMessage) {
    const room = this.room!;
    if (msg.t === "hello") {
      if (typeof msg.token !== "string" || !/^[\w-]{20,64}$/.test(msg.token)) throw new Refusal("bad");
      conn.setState({ token: msg.token });
      return;
    }
    const token = this.tokenOf(conn);
    if (!token) throw new Refusal("bad");
    const me = room.seats.findIndex((s) => s.token === token);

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
      room.game = addEvent(room.game, { k: "rejoin", p: msg.seat });
      return;
    }

    if (me < 0) throw new Refusal("bad");
    const isHost = me === this.host();
    switch (msg.t) {
      case "leave":
        if (!room.game) room.seats.splice(me, 1);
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
        this.setGame(newGame(room.seats, rnd, Date.now()));
        return;
      case "again":
        if (!isHost) throw new Refusal("not_host");
        if (room.game?.phase.t !== "over") throw new Refusal("bad");
        room.game = null; // back to the lobby, so people can join or leave
        room.botAt = null;
        return;
      case "force": {
        const g = room.game;
        const who = g ? waitingFor(g) : null;
        if (!g || who === null || who === me || Date.now() - g.since < FORCE_AFTER_MS) throw new Refusal("not_now");
        const move = defaultMove(g)!;
        this.setGame(apply(addEvent(g, { k: "forced", p: me, q: who }), move.seat, move.action, Date.now()));
        return;
      }
      case "act":
        if (!room.game || !msg.a || typeof msg.a !== "object") throw new Refusal("not_now");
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
    this.room!.botAt = this.readyBots().length ? Date.now() + 900 + Math.floor(rnd() * 1300) : null;
  }

  private readyBots() {
    const g = this.room?.game;
    if (!g) return [];
    return g.players.flatMap((p, seat) => {
      const action = p.bot ? botAction(viewFor(g, seat), rnd) : null;
      return action ? [{ seat, action }] : [];
    });
  }

  private botStep(now: number) {
    const room = this.room!;
    if (!room.game || room.botAt === null || now < room.botAt || this.humansOnline() === 0) return;
    const ready = this.readyBots();
    const pick = ready[Math.floor(rnd() * ready.length)];
    if (!pick) { room.botAt = null; return; }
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
    return out;
  }

  private humansOnline() {
    const on = this.onlineTokens();
    return this.room?.seats.filter((s) => s.token && on.has(s.token)).length ?? 0;
  }

  /** The first person still connected runs the room. */
  private host(online = this.onlineTokens()): number {
    const seats = this.room!.seats;
    const i = seats.findIndex((s) => s.token && online.has(s.token));
    return i >= 0 ? i : Math.max(0, seats.findIndex((s) => !s.bot));
  }

  private async save() {
    const room = this.room!;
    await this.ctx.storage.put("room", room);
    const times = [Math.max(room.touched, Date.now() - ROOM_LIFETIME_MS + 3_600_000) + ROOM_LIFETIME_MS];
    if (room.game?.phase.t === "bidding") times.push(room.game.phase.endsAt);
    if (room.botAt !== null && this.humansOnline() > 0) times.push(room.botAt);
    await this.ctx.storage.setAlarm(Math.min(...times));
  }

  private refuse(conn: Connection, code: ErrorCode) {
    conn.send(JSON.stringify({ t: "err", code }));
  }

  /** Each person gets their own filtered copy. Hands and offers never leave the server otherwise. */
  private broadcastRoom(except?: string) {
    const room = this.room;
    if (!room) return;
    const online = this.onlineTokens(except);
    const host = this.host(online);
    const seats = room.seats.map((s) => ({ name: s.name, bot: s.bot, online: s.bot || online.has(s.token!) }));
    for (const conn of this.getConnections()) {
      const token = this.tokenOf(conn);
      if (!token || conn.id === except) continue;
      const i = room.seats.findIndex((s) => s.token === token);
      const view: RoomView = {
        t: "room", code: room.code, now: Date.now(), me: i >= 0 ? i : null, host, seats,
        started: room.game !== null,
        game: room.game && i >= 0 ? viewFor(room.game, i) : null,
      };
      conn.send(JSON.stringify(view));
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
    const badCode = (_: unknown, lobby: { name: string }) =>
      CODE_RE.test(lobby.name) ? undefined : new Response("Bad room code", { status: 400 });
    return (
      (await routePartykitRequest(request, env as never, { onBeforeConnect: badCode, onBeforeRequest: () => new Response("Not found", { status: 404 }) })) ??
      new Response("Not found", { status: 404 })
    );
  },
} satisfies ExportedHandler<Env>;
