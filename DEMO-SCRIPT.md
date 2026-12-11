# TAILWATCH — 3-minute demo video script

Record at 1280×720 or 1920×1080, browser zoom ~110%. Run `npm run demo`
beforehand (demo mode = reliable, alerts fire on cue; the DEMO DATA banner is
honest and judges accept it — if the live key has arrived, prefer live mode
and a real trending token for the brief, keeping demo as backup).

Total target: **2:45–3:00**. Speak over screen capture; no face cam needed.

---

**0:00–0:20 — Hook (Brief tab, empty state)**
> "Most Solana tokens live in the long tail — one pool, thirty grand of
> liquidity, up 180% today. The question nobody asks before aping is: can I
> actually get out? TAILWATCH is a risk agent that answers that with
> CoinGecko onchain data — and shows its work."

**0:20–1:05 — Token Risk Brief (click MOONCAT quick pick)**
> "Here's a typical long-tail launch. The agent fetches the token and its
> pools from CoinGecko's onchain endpoints — you can see every step in the
> agent log — and scores it 80 out of 100, High risk."
- Point at factor bars: "FDV is 107 times the exit liquidity. 96% of that
  liquidity sits in one pool. Volume is 13× liquidity — wash-trading churn.
  Five red flags, each explained in plain language."
- Contrast (click BONK): "Same engine on BONK: 19, Low. The score
  discriminates — it doesn't just call everything a rug."

**1:05–1:45 — Wallet Exposure (Wallet tab, paste demo wallet / Connect Phantom)**
> "Now the portfolio view. Holdings are read straight from Solana RPC —
> SPL and Token-2022 — then priced and risk-scored through CoinGecko."
- Point at exposure %: "30% of this wallet sits in tokens with under $50K
> of liquidity. These are the riskiest positions, with reasons — including
> an unindexed dust mint the agent flags as assume-unsellable."

**1:45–2:15 — Trending Discovery (Trending tab)**
> "Discovery ranks Solana's trending pools by momentum — volume over
> liquidity — but always next to a risk score. The hottest pool right now is
> also the most dangerous. One click opens the full brief."
- Click a row → brief loads. (Optional, 3 seconds.)

**2:15–2:50 — Watchlist alerts (add MOONCAT + TFROG, Start agent, Poll now ×2–3)**
> "Finally, the agent watches. Add tokens, set thresholds, and it polls
> CoinGecko for price moves and liquidity drains."
- Alerts fire: "There — MOONCAT liquidity just dropped 38%: possible LP
  pull. TFROG spiked 31%. That's the early warning long-tail holders
> actually need."

**2:50–3:00 — Close (back to Brief tab / logo)**
> "TAILWATCH: CoinGecko onchain data, Solana RPC, transparent scoring, zero
> dependencies. Built for the Long Tail hackathon. Thanks for watching."

---

### Recording checklist
- [ ] Server running, mode badge visible (DEMO DATA or LIVE)
- [ ] Watchlist pre-cleared so adds are visible on camera
- [ ] Poll interval set to 10s **or** use "Poll now" clicks (more reliable)
- [ ] Notifications / other tabs closed; bookmarks bar hidden
- [ ] Export ≤3:00, upload unlisted/public, link in Superteam submission
