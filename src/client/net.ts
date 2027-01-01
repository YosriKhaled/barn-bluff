import PartySocket from "partysocket";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMessage, ErrorCode, RoomView, ServerMessage } from "../game/protocol";

/** localStorage that never throws (private tabs, blocked storage). */
export const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* not remembered */ } },
};

/** Secret that proves this browser owns its seat. Never shown to other players. */
let token = store.get("bb-token");
if (!token) {
  token = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  store.set("bb-token", token);
}

export interface RoomLink {
  room: RoomView | null;
  /** Add to the phone's clock to get server time. */
  skew: number;
  connected: boolean;
  error: { code: ErrorCode; at: number } | null;
  send: (m: ClientMessage) => void;
  /** Show a message as if the server had refused something. */
  warn: (code: ErrorCode) => void;
}

export function useRoom(code: string): RoomLink {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [skew, setSkew] = useState(0);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<RoomLink["error"]>(null);
  const socket = useRef<PartySocket | null>(null);
  const transmit = useRef<(m: ClientMessage) => void>(() => {});

  useEffect(() => {
    const ws = new PartySocket({ host: location.host, party: "room", room: code, minReconnectionDelay: 300, maxReconnectionDelay: 4000 });
    socket.current = ws;
    let newest = 0;
    const receive = (m: ServerMessage) => {
      if (m.t === "room") {
        if (m.now < newest) return; // an older reply that arrived late
        newest = m.now; bidding = m.game?.phase.t === "bidding"; setRoom(m); setSkew(m.now - Date.now());
      }
      else {
        setError({ code: m.code, at: Date.now() });
        if (m.code === "no_room") { gone = true; ws.close(); }
      }
    };

    // Backup for networks that block live connections: ask for updates instead.
    let gone = false, closedAt = Date.now(), polling = false, busy = false, wasOpen = false;
    const ask = async (msg: ClientMessage | null, quiet = false) => {
      try {
        const r = await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ token, msg }) });
        if (!r.ok) throw new Error(String(r.status));
        const replies = (await r.json()) as ServerMessage[];
        if (gone) return;
        setConnected(true);
        replies.filter((m) => !quiet || m.t === "room").forEach(receive);
      } catch { setConnected(false); }
    };
    let asked = 0, bidding = false; // ask more often while the auction clock is running
    const poller = setInterval(async () => {
      polling = !gone && ws.readyState !== WebSocket.OPEN && Date.now() - closedAt > 4000;
      if (!polling || busy || document.visibilityState !== "visible" || Date.now() - asked < (bidding ? 550 : 1000)) return;
      busy = true; asked = Date.now(); await ask(null); busy = false;
    }, 150);
    const post = (m: ClientMessage, quiet?: boolean) => void ask(m, quiet);
    transmit.current = (m) => {
      if (ws.readyState !== WebSocket.OPEN) return post(m);
      const at = Date.now();
      ws.send(JSON.stringify(m));
      // Every message gets a reply. Silence means the phone is holding a dead connection, so replace it
      // and send the move another way. Moves are safe to repeat: the rules refuse the second copy.
      setTimeout(() => {
        if (gone || heard >= at) return;
        ws.reconnect();
        if (m.t === "act") post(m, true);
      }, 1500);
    };

    let heard = Date.now();
    let probe: ReturnType<typeof setTimeout> | undefined;
    const ping = () => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const asked = Date.now();
      ws.send("ping");
      clearTimeout(probe);
      // Phones often wake up with a dead socket that still looks open.
      probe = setTimeout(() => { if (heard < asked) ws.reconnect(); }, 4000);
    };
    ws.addEventListener("open", () => {
      wasOpen = true; polling = false;
      setConnected(true);
      ws.send(JSON.stringify({ t: "hello", token: token! } satisfies ClientMessage));
      ping();
    });
    ws.addEventListener("close", () => {
      if (!wasOpen) return; // a failed retry, not a new drop
      wasOpen = false; closedAt = Date.now(); setConnected(false);
    });
    ws.addEventListener("message", (e: MessageEvent) => {
      heard = Date.now();
      if (e.data === "pong") return;
      receive(JSON.parse(e.data as string) as ServerMessage);
    });
    const timer = setInterval(ping, 20_000);
    let hiddenAt = 0;
    const wake = () => {
      if (document.visibilityState !== "visible") { hiddenAt = Date.now(); return; }
      // iPhones cut connections soon after you switch apps, often without saying so.
      const stale = hiddenAt > 0 && Date.now() - hiddenAt > 4000;
      hiddenAt = 0;
      if (ws.readyState === WebSocket.OPEN && !stale) ping(); else { ws.reconnect(); void ask(null); }
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    window.addEventListener("online", wake);
    return () => {
      gone = true; clearInterval(timer); clearInterval(poller); clearTimeout(probe);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
      window.removeEventListener("online", wake);
      ws.close();
    };
  }, [code]);

  const send = useCallback((m: ClientMessage) => transmit.current(m), []);
  const warn = useCallback((code: ErrorCode) => setError({ code, at: Date.now() }), []);
  return { room, skew, connected, error, send, warn };
}

export async function createRoom(): Promise<string> {
  const r = await fetch("/api/rooms", { method: "POST" });
  if (!r.ok) throw new Error("create failed");
  return ((await r.json()) as { code: string }).code;
}

/** Keep the screen on while the game is visible, where the phone allows it. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try { lock = await navigator.wakeLock?.request("screen"); if (done) void lock?.release(); } catch { /* battery saver */ }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => { done = true; document.removeEventListener("visibilitychange", ask); void lock?.release().catch(() => {}); };
  }, []);
}
