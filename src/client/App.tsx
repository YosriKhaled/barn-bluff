import { useEffect, useState } from "react";
import qrcode from "qrcode-generator";
import { CLOCKS, EDITIONS, MAX_PLAYERS, MIN_PLAYERS, MODE_IDS, withModes, type EditionId, type ModeId, type Modes, type Speed } from "../game/config";
import { CODE_CHARS, CODE_RE, NAME_MAX } from "../game/protocol";
import { Barn, Bunting, Paddle, Pet, TagShape } from "./art";
import { Game } from "./Game";
import { createRoom, store, useRoom, type RoomLink } from "./net";
import { editionText, errors, modeText, speedName } from "./strings";
import { RulesSheet, Sheet } from "./ui";

const codeFromUrl = () => {
  const c = decodeURIComponent(location.pathname.slice(1)).toUpperCase();
  return CODE_RE.test(c) ? c : null;
};

/** The room this phone was playing in, for a few hours. */
function recentRoom(): string | null {
  const [code, at] = (store.get("bb-room") ?? "").split(" ");
  return code && CODE_RE.test(code) && Date.now() - Number(at) < 6 * 3600_000 ? code : null;
}

export function App() {
  const [code, setCode] = useState(codeFromUrl);
  useEffect(() => {
    const f = () => setCode(codeFromUrl());
    window.addEventListener("popstate", f);
    return () => window.removeEventListener("popstate", f);
  }, []);
  const go = (c: string | null) => { history.pushState(null, "", c ? `/${c}` : "/"); setCode(c); };
  return code ? <Room key={code} code={code} exit={() => go(null)} /> : <Home open={go} />;
}

function Home({ open }: { open: (c: string) => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [rules, setRules] = useState(false);
  const [last] = useState(recentRoom);
  const start = async () => {
    setBusy(true); setProblem("");
    try { open(await createRoom()); } catch { setProblem("Couldn't create a game. Check your connection and try again."); setBusy(false); }
  };
  return (
    <main className="front">
      <div className="poster">
        <div className="burst" aria-hidden />
        <Bunting />
        <h1>Barn Bluff</h1>
        <div className="yard" aria-hidden><Barn className="barn" /><div className="grass" /><div className="parade"><Pet id="goat" /><Pet id="cow" /><Pet id="pig" /></div><Pet id="rooster" className="lookout" /></div>
      </div>
      <div className="stall">
      <div className="awning" aria-hidden />
      <p className="lede">Bid for animals, bluff your friends, and finish with the best barn.</p>
      {last && <button className="second" onClick={() => open(last)}>Go back to game {last}</button>}
      <button className="go" onClick={start} disabled={busy}>{busy ? "Creating your game" : "Start a new game"}</button>
      <form className="join" onSubmit={(e) => { e.preventDefault(); if (CODE_RE.test(code)) open(code); else setProblem("Codes are 4 letters. Check it with whoever invited you."); }}>
        <label htmlFor="code">Have a code?</label>
        <div>
          <input id="code" value={code} maxLength={4} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="Code"
            onChange={(e) => { setProblem(""); setCode([...e.target.value.toUpperCase()].filter((c) => CODE_CHARS.includes(c)).join("")); }} />
          <button type="submit">Join</button>
        </div>
      </form>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <button className="plain" onClick={() => setRules(true)}>How to play</button>
      </div>
      {rules && <RulesSheet onClose={() => setRules(false)} />}
    </main>
  );
}

function Room({ code, exit }: { code: string; exit: () => void }) {
  const link = useRoom(code);
  const { room, connected, error } = link;
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!error || error.code === "no_room") return;
    setToast(errors[error.code]);
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [error]);

  const playing = room?.game ? room.game.phase.t !== "over" : false;
  useEffect(() => { if (playing) store.set("bb-room", `${code} ${Date.now()}`); }, [playing, code]);
  const finished = (room && !playing && room.me !== null) || error?.code === "no_room";
  useEffect(() => { if (finished && recentRoom() === code) store.set("bb-room", ""); }, [finished, code]);

  let body;
  if (error?.code === "no_room") {
    body = <main className="home"><h1>No game here</h1><p className="lede">{errors.no_room}</p><button className="go" onClick={exit}>Go to the start</button></main>;
  } else if (!room) {
    body = <Opening code={code} exit={exit} />;
  } else if (room.game) body = <Game link={link} exit={exit} />;
  else if (room.me === null) body = room.started ? <Claim link={link} exit={exit} /> : <Enter link={link} />;
  else body = <Lobby link={link} exit={exit} />;

  return (
    <>
      {body}
      {room && !connected && <div className="offline" role="status">Reconnecting</div>}
      {toast && <div className="toast" role="alert">{toast}</div>}
    </>
  );
}

function Opening({ code, exit }: { code: string; exit: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 9000); return () => clearTimeout(t); }, []);
  return (
    <main className="home">
      <h1>Opening {code}</h1>
      <p className="lede" role="status">{slow ? "This is taking longer than usual. Check your internet connection. We'll keep trying." : "Finding your seat."}</p>
      {slow && <button className="plain" onClick={exit}>Go to the start</button>}
    </main>
  );
}

function Enter({ link }: { link: RoomLink }) {
  const [name, setName] = useState(store.get("bb-name") ?? "");
  const seats = link.room!.seats;
  return (
    <main className="home">
      <div className="tag"><TagShape /><b className="code">{link.room!.code}</b></div>
      <h1>Join the game</h1>
      <p className="lede">{seats.length ? `Already here: ${seats.map((s) => s.name).join(", ")}.` : "You're the first one here."}</p>
      <form className="join" onSubmit={(e) => { e.preventDefault(); store.set("bb-name", name.trim()); link.send({ t: "join", name }); }}>
        <label htmlFor="name">Your name</label>
        <div>
          <input id="name" value={name} maxLength={NAME_MAX} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
          <button type="submit" disabled={!name.trim()}>Join</button>
        </div>
      </form>
    </main>
  );
}

function Claim({ link, exit }: { link: RoomLink; exit: () => void }) {
  const away = link.room!.seats.map((s, i) => ({ ...s, i })).filter((s) => !s.online);
  return (
    <main className="home">
      <h1>Already started</h1>
      <p className="lede">{away.length ? "If you were playing in another browser, take your place back. Everyone will be told." : "Everyone in this game is connected. Ask them to invite you to the next one."}</p>
      {away.map((s) => <button key={s.i} className="go" onClick={() => link.send({ t: "claim", seat: s.i })}>I'm {s.name}</button>)}
      <button className="plain" onClick={exit}>Go to the start</button>
    </main>
  );
}

function Qr({ url }: { url: string }) {
  const q = qrcode(0, "M");
  q.addData(url); q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return <svg className="qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="QR code to join this game"><path d={`M-2-2h${n + 4}v${n + 4}h-${n + 4}z`} fill="#fff" /><path d={d} fill="#14284b" shapeRendering="crispEdges" /></svg>;
}

function Lobby({ link, exit }: { link: RoomLink; exit: () => void }) {
  const room = link.room!;
  const url = `${location.origin}/${room.code}`;
  const [copied, setCopied] = useState(false);
  const [rules, setRules] = useState(false);
  const [picking, setPicking] = useState(false);
  const host = room.me === room.host;
  const missing = MIN_PLAYERS - room.seats.length;
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: "Barn Bluff", text: `Join my Barn Bluff game. The code is ${room.code}.`, url }); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* the link is shown on screen */ }
  };
  return (
    <main className="lobby">
      <Bunting />
      <div className="ticket">
        <div><span>Game code</span><b>{room.code}</b><small>{url.replace(/^https?:\/\//, "")}</small></div>
        <Qr url={url} />
      </div>
      <button className="go" onClick={share}>{copied ? "Link copied" : "Invite friends"}</button>
      <h2>Players</h2>
      <ul className="seats">
        {room.seats.map((s, i) => (
          <li key={i} className={s.online ? "" : "away"}>
            <Paddle seat={i} text={[...s.name][0]!.toUpperCase()} />
            <span className="who"><b>{s.name}{i === room.me ? " (you)" : ""}</b><small>{s.bot ? "Computer player" : !s.online ? "Offline" : i === room.host ? "Host" : "Ready"}</small></span>
            {host && i !== room.me && <button className="plain" onClick={() => link.send({ t: "kick", seat: i })}>Remove</button>}
          </li>
        ))}
        {host && room.seats.length < MAX_PLAYERS && <li className="open"><button onClick={() => link.send({ t: "bot" })}><span aria-hidden>+</span>Add a computer player</button></li>}
      </ul>
      <button className="mode" onClick={() => setPicking(true)}>
        <span><b>{modesTitle(room.modes)}</b><small>{modesAbout(room.modes)}</small></span>
        <u>{host ? "Change" : "See rules"}</u>
      </button>
      <fieldset className="speed" disabled={!host}>
        <legend>Auction speed</legend>
        {(Object.keys(CLOCKS) as Speed[]).map((k) => (
          <label key={k}><input type="radio" name="speed" checked={room.speed === k} onChange={() => link.send({ t: "speed", speed: k })} /><span><b>{speedName[k]}</b><small>{CLOCKS[k].raise / 1000} s per bid</small></span></label>
        ))}
      </fieldset>
      <div className="lobby-foot">
        {host
          ? <button className={missing > 0 ? "second" : "go start"} disabled={missing > 0} onClick={() => link.send({ t: "start" })}>{missing > 0 ? `Waiting for ${missing} more` : "Start the game"}</button>
          : <p className="lede">{room.seats[room.host]?.name} will start the game.</p>}
        <div className="row">
          <button className="plain" onClick={() => setRules(true)}>How to play</button>
          <button className="plain" onClick={() => { link.send({ t: "leave" }); exit(); }}>Leave</button>
        </div>
      </div>
      {rules && <RulesSheet modes={room.modes} onClose={() => setRules(false)} />}
      {picking && <ModeSheet modes={room.modes} host={host} onChange={(modes) => link.send({ t: "modes", modes })} onClose={() => setPicking(false)} />}
    </main>
  );
}

const on = (m: Modes) => MODE_IDS.filter((id) => m[id]);
const editionOf = (m: Modes) => (Object.keys(EDITIONS) as EditionId[]).find((e) => MODE_IDS.every((id) => m[id] === (EDITIONS[e] as readonly ModeId[]).includes(id)));
const modesTitle = (m: Modes) => { const e = editionOf(m); return e ? `${editionText[e].name} game` : "Your own mix"; };
const modesAbout = (m: Modes) => { const e = editionOf(m); return e ? editionText[e].about : on(m).map((id) => modeText[id].name).join(", "); };

/** Pick an edition, or switch single rules on and off. */
function ModeSheet({ modes, host, onChange, onClose }: { modes: Modes; host: boolean; onChange: (m: Modes) => void; onClose: () => void }) {
  const current = editionOf(modes);
  return (
    <Sheet title="Game modes" onClose={onClose}>
      {!host && <p>Only the host can change these.</p>}
      <fieldset className="editions" disabled={!host}>
        <legend className="hidden">Edition</legend>
        {(Object.keys(EDITIONS) as EditionId[]).map((e) => (
          <label key={e}><input type="radio" name="edition" checked={current === e} onChange={() => onChange(withModes(...EDITIONS[e]))} /><span><b>{editionText[e].name}</b><small>{editionText[e].about}</small></span></label>
        ))}
      </fieldset>
      <h3>Or mix your own</h3>
      <ul className="switches">
        {MODE_IDS.map((id) => (
          <li key={id}>
            <label><span><b>{modeText[id].name}</b><small>{modeText[id].about}</small></span><input type="checkbox" role="switch" checked={modes[id]} disabled={!host} onChange={(e) => onChange({ ...modes, [id]: e.target.checked })} /></label>
          </li>
        ))}
      </ul>
      <button className="go" onClick={onClose}>Done</button>
    </Sheet>
  );
}
