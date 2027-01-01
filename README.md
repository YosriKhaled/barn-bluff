# Barn Bluff

A bidding and bluffing card game for 3 to 6 people, each on their own phone. It runs in the browser: share a link and play, with nothing to install.

## Put it online

1. In the Cloudflare dashboard, open **Workers & Pages** and create an application from this GitHub repository.
2. Keep the project name `barn-bluff` and the suggested settings (the deploy command is `npx wrangler deploy`).
3. Deploy. Your game is at `https://barn-bluff.<your-subdomain>.workers.dev`.

Every push to `main` deploys again.

## Run it on a computer

```sh
npm install
npm run dev        # http://localhost:8787
npm test           # rules, hidden information, 900 simulated games
npm run typecheck
```

## Where things are

| Path | What it does |
| --- | --- |
| `src/game/config.ts` | Animal values, starting money, auction clock. Change the rules here. |
| `src/game/engine.ts` | The rules, with no networking. Also decides what each player may see. |
| `src/game/bot.ts` | Computer players. They only get the same view a person gets. |
| `src/server/index.ts` | One Cloudflare Durable Object per room: seats, clock, saving, reconnects. |
| `src/client/` | The phone interface. Artwork is in `art.tsx`, sounds in `sound.ts`, effects in `fx.tsx`. Wording is in `strings.ts` and the screens themselves. |

## Game modes

The host picks an edition in the lobby, or switches single rules on and off: quick game, double auctions, rats, premium animals, extra auction, dove bonus, simple scoring and money counts. They are listed in `src/game/config.ts`, explained in `src/client/strings.ts` and enforced in `src/game/engine.ts`.

## How money stays hidden

The server holds the full game and sends each phone its own filtered copy. Other hands and face-down offers are never sent, so there is nothing to find in the browser. Each browser keeps a random secret that proves it owns its seat.

If a network blocks live connections (WebSockets), the game switches to asking the server for updates every second.

If someone disconnects for 20 seconds on their move, or leaves, a computer player covers their seat until they come back.

Rooms are deleted after about a day without play.
