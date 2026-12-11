# 👁️ TAILWATCH — Long-Tail Solana Token Risk Agent

**An agent that researches long-tail Solana tokens and wallets with CoinGecko
onchain data, and shows its work.**

Most Solana tokens live and die in the long tail: one pool, $30K of liquidity,
a 180% daily candle, and a Telegram full of people who can't exit. TAILWATCH
is an AI-agent-style research tool that answers the only question that matters
before you ape — *"can I actually get out?"* — with a transparent,
factor-by-factor risk brief instead of a black-box number.

Built for the **Superteam × CoinGecko "Long Tail" hackathon** (AI Agents
track), 1–15 December 2026.

![Token risk brief](docs/brief.png)

## What it does

### 1. Token Risk Brief (core)
Paste any Solana mint (or pick from trending). The agent fetches CoinGecko
onchain token + pool data and produces:

- **Risk Score 0–100** with a gauge and plain-language verdict
- **Five transparent factors**, each scored and explained:
  liquidity depth (30%), FDV/liquidity (20%), pool concentration (20%),
  24h price move (15%), volume/liquidity (15%)
- **Red-flag list** (thin liquidity, one-pool rug surface, wash-trading
  turnover, dead market, extreme moves…)
- **Top pools table** (DEX, reserve, volume, buy/sell txns)
- **Agent log** — every fetch and analysis step, timed, so you can audit
  exactly where each number came from

### 2. Wallet Exposure Scan
Paste a wallet (or connect Phantom, read-only). Holdings are read from
**Solana JSON-RPC** (`getTokenAccountsByOwner`, SPL + Token-2022), priced via
CoinGecko onchain data, and summarized as: portfolio value, **% exposure to
low-liquidity long-tail tokens** (<$50K reserve), and the riskiest positions
with reasons. Unindexed dust mints are flagged as assume-unsellable.

![Wallet exposure scan](docs/wallet.png)

### 3. Watchlist + Anomaly Alerts
Add tokens from any brief or the trending table. The agent polls CoinGecko on
your interval (10s/30s/60s) and raises severity-graded alerts when price moves
past your threshold or **liquidity drains** — the LP-pull early warning every
long-tail holder needs.

![Watchlist alerts](docs/watch.png)

### 4. Trending Long-Tail Discovery
CoinGecko trending coins + Solana trending pools, ranked by momentum
(volume/liquidity) next to a mini risk score — so the hottest pool on Solana
is always shown next to how dangerous it is. Click any row for a full brief.

![Trending discovery](docs/trending.png)

## Role of the CoinGecko API

CoinGecko is the market-data backbone — every price, pool, and liquidity
figure in the app comes from it:

| Endpoint | Used for |
|---|---|
| `GET /onchain/networks/solana/tokens/{address}` | Token price, FDV, market cap, total reserve (liquidity), 24h volume |
| `GET /onchain/networks/solana/tokens/{address}/pools` | Pool-level reserve, volume, 24h price change, buy/sell txn counts, DEX identity |
| `GET /onchain/networks/solana/trending_pools` | Trending discovery table |
| `GET /search/trending` | Trending coins strip |

The onchain (GeckoTerminal) endpoints are what make long-tail coverage
possible at all: most of these tokens have no CoinGecko coin page, but their
pools are indexed onchain.

## How it uses Solana

- **Solana JSON-RPC** (`getBalance`, `getTokenAccountsByOwner` for both the
  SPL Token and Token-2022 programs) reads real wallet holdings — no indexer
  middleman. Endpoint overridable via `SOLANA_RPC_URL`.
- **Phantom connect** (read-only `window.solana`) fills your address; the app
  never requests a signature or transaction.
- All token research is keyed by **Solana mint address**, validated as base58
  32-byte public keys before any API call.

## Architecture

```
┌──────────────────────────── browser ────────────────────────────┐
│  public/index.html · style.css · app.js  (vanilla, no build)    │
│  Brief │ Wallet │ Trending │ Watchlist+Alerts │ Phantom connect │
└──────────────────────────────┬──────────────────────────────────┘
                               │ JSON
┌──────────────────────────────▼──────────────────────────────────┐
│  server.js — zero-dependency Node http server                   │
│  /api/token/:mint   /api/wallet/:addr   /api/trending           │
│  /api/watch/poll    /api/status        (agent step log in      │
│                                          every response)        │
├──────────────┬──────────────────┬───────────────────────────────┤
│ lib/         │ lib/coingecko.js │ lib/solana.js                 │
│ scoring.js   │ Pro / Demo key / │ JSON-RPC holdings             │
│ (pure,       │ demo fixtures    │ (SPL + Token-2022)            │
│  unit-tested)│                  │                               │
└──────────────┴────────┬─────────┴──────────────┬────────────────┘
                        ▼                        ▼
              CoinGecko API v3          Solana mainnet RPC
              (onchain endpoints)       (api.mainnet-beta.solana.com)
```

Zero npm dependencies — `node server.js` is the whole install.

## Scoring methodology

Each factor maps a raw signal to a 0–100 risk via piecewise-linear anchors
(see `lib/scoring.js`, fully unit-tested in `test/scoring.test.js`):

- **Liquidity depth** — log-scale on total reserve: $1K ≈ 95, $100K ≈ 35,
  $10M ≈ 4. This is the exit door; it carries the most weight.
- **FDV / liquidity** — paper valuation vs real exit depth (107× on a typical
  pump = 93). Capped when absolute liquidity is deep (≥$1M/≥$5M), because
  majors keep most liquidity on CEXs and shouldn't be punished for it.
- **Pool concentration** — top pool's share of all liquidity; one pool at
  96% ≈ 89. Skipped (weights renormalized) in table mini-scores where the
  pool breakdown is unknown.
- **24h price move** — magnitude only; violent moves cut both ways.
- **Volume / liquidity** — both tails are bad: <0.01× is a dead market,
  >4× is wash-trading churn; 0.05–2.5× is healthy.

Bands: **Low** <25 · **Moderate** <45 · **Elevated** <65 · **High** <85 ·
**Extreme** ≥85. Sanity anchors from the demo dataset: BONK 19 (Low),
WIF 20 (Low), GIGA 43 (Moderate), SLEEPY 61 (Elevated), MOONCAT 80 (High),
TFROG 90 (Extreme).

## Run it

Requires Node ≥ 18. No install step.

```bash
# Demo mode — recorded fixtures, clearly labeled in the UI. Works offline.
npm run demo            # http://localhost:4173

# Live with a CoinGecko Analyst/Pro key:
COINGECKO_API_KEY=your-key npm start

# Live with a free CoinGecko demo key:
COINGECKO_DEMO_KEY=your-key npm start

# Optional: private Solana RPC (public endpoint is rate-limited)
SOLANA_RPC_URL=https://your-rpc.example COINGECKO_API_KEY=your-key npm start

npm test                # scoring + address unit tests
```

Mode resolution: `DEMO_MODE=1` forces fixtures; otherwise a Pro key beats a
demo key; with no key at all the app serves labeled demo data so it always
runs. **In live mode, API failures surface as honest errors — fixture data is
never silently substituted for a failed live call.**

## Demo mode

Fixtures (`lib/fixtures.js`) are realistic long-tail snapshots in the exact
normalized shape of the live endpoints: two established tokens (BONK, WIF —
real mints), a stablecoin, and fictional long-tail composites (a pumping
one-pool cat coin, a wash-traded frog launch, a dead sloth token…) plus a
demo wallet holding all of them. The watchlist poller runs a deterministic
simulated market in demo mode — including a scripted LP pull and price
spike/dump — so alerts demonstrably fire. The UI shows a DEMO DATA banner
whenever fixtures are active.

## Roadmap

- Holder-distribution + mint/freeze-authority checks via Solana RPC
  (`getTokenLargestAccounts`, mint account parsing) as factors 6–7
- LP lock/burn detection per pool
- Telegram/Discord alert delivery for the watchlist agent
- Historical score tracking ("this token was 41 yesterday, 78 today")
- Multi-chain long tail (Base, BSC) via the same CoinGecko onchain endpoints

## Disclaimer

TAILWATCH produces risk research, not financial advice. A low score is not a
buy signal and a high score is not a guarantee of loss — always verify before
risking money you can't afford to lose.
