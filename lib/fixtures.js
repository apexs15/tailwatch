// Recorded demo fixtures — realistic long-tail Solana market data used when
// DEMO_MODE is on (or no CoinGecko key is configured). The UI labels this
// data as DEMO whenever it is served. Numbers are illustrative snapshots in
// the exact shape the live CoinGecko onchain endpoints return, normalized by
// lib/coingecko.js. BONK/WIF mints are the real ones; the long-tail tokens
// are fictional composites of typical pump.fun-era launches.

export const FIXTURE_TOKENS = {
  // BONK — deep, established. Should score Low.
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: {
    address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    name: 'Bonk', symbol: 'BONK', priceUsd: 0.0000214,
    fdvUsd: 1_890_000_000, marketCapUsd: 1_720_000_000,
    reserveUsd: 14_600_000, volume24hUsd: 38_200_000, priceChange24h: 4.8,
    pools: [
      { name: 'BONK / SOL', dex: 'raydium', reserveUsd: 6_900_000, volume24hUsd: 17_400_000, priceChange24h: 4.6, txns24h: { buys: 18240, sells: 16980 } },
      { name: 'BONK / USDC', dex: 'orca', reserveUsd: 4_800_000, volume24hUsd: 11_200_000, priceChange24h: 4.9, txns24h: { buys: 9410, sells: 8730 } },
      { name: 'BONK / SOL', dex: 'meteora', reserveUsd: 2_900_000, volume24hUsd: 9_600_000, priceChange24h: 5.1, txns24h: { buys: 6120, sells: 5905 } },
    ],
  },
  // dogwifhat — established, thinner than BONK. Low/Moderate.
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: {
    address: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    name: 'dogwifhat', symbol: 'WIF', priceUsd: 0.842,
    fdvUsd: 841_000_000, marketCapUsd: 841_000_000,
    reserveUsd: 5_300_000, volume24hUsd: 9_800_000, priceChange24h: -6.2,
    pools: [
      { name: 'WIF / SOL', dex: 'raydium', reserveUsd: 3_400_000, volume24hUsd: 6_100_000, priceChange24h: -6.0, txns24h: { buys: 8210, sells: 8940 } },
      { name: 'WIF / USDC', dex: 'orca', reserveUsd: 1_900_000, volume24hUsd: 3_700_000, priceChange24h: -6.5, txns24h: { buys: 4310, sells: 4620 } },
    ],
  },
  // MOONCAT — classic long-tail: one pool, thin, pumping. High risk.
  '7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsTuVwX': {
    address: '7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsTuVwX',
    name: 'Moon Cat', symbol: 'MOONCAT', priceUsd: 0.000412,
    fdvUsd: 4_120_000, marketCapUsd: 3_980_000,
    reserveUsd: 38_400, volume24hUsd: 512_000, priceChange24h: 186.4,
    pools: [
      { name: 'MOONCAT / SOL', dex: 'raydium', reserveUsd: 36_900, volume24hUsd: 498_000, priceChange24h: 186.4, txns24h: { buys: 9214, sells: 6102 } },
      { name: 'MOONCAT / SOL', dex: 'pumpswap', reserveUsd: 1_500, volume24hUsd: 14_000, priceChange24h: 171.2, txns24h: { buys: 388, sells: 301 } },
    ],
  },
  // GIGA — mid long-tail, several pools, choppy. Elevated.
  'Giga7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsT': {
    address: 'Giga7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsT',
    name: 'Gigachad', symbol: 'GIGA', priceUsd: 0.0187,
    fdvUsd: 18_700_000, marketCapUsd: 18_700_000,
    reserveUsd: 412_000, volume24hUsd: 1_240_000, priceChange24h: -23.7,
    pools: [
      { name: 'GIGA / SOL', dex: 'raydium', reserveUsd: 268_000, volume24hUsd: 812_000, priceChange24h: -23.1, txns24h: { buys: 3120, sells: 3980 } },
      { name: 'GIGA / USDC', dex: 'orca', reserveUsd: 96_000, volume24hUsd: 271_000, priceChange24h: -24.4, txns24h: { buys: 1104, sells: 1290 } },
      { name: 'GIGA / SOL', dex: 'meteora', reserveUsd: 48_000, volume24hUsd: 157_000, priceChange24h: -22.8, txns24h: { buys: 640, sells: 715 } },
    ],
  },
  // SLEEPY — dead market, near-zero turnover. High.
  'S1eepy7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqR': {
    address: 'S1eepy7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqR',
    name: 'Sleepy Sloth', symbol: 'SLEEPY', priceUsd: 0.000031,
    fdvUsd: 310_000, marketCapUsd: 310_000,
    reserveUsd: 21_700, volume24hUsd: 142, priceChange24h: -1.9,
    pools: [
      { name: 'SLEEPY / SOL', dex: 'raydium', reserveUsd: 21_700, volume24hUsd: 142, priceChange24h: -1.9, txns24h: { buys: 3, sells: 5 } },
    ],
  },
  // TURBOFROG — fresh launch, wash-y volume. Extreme.
  'TurboFrog7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNo': {
    address: 'TurboFrog7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNo',
    name: 'Turbo Frog', symbol: 'TFROG', priceUsd: 0.00218,
    fdvUsd: 2_180_000, marketCapUsd: 2_180_000,
    reserveUsd: 9_850, volume24hUsd: 884_000, priceChange24h: 412.0,
    pools: [
      { name: 'TFROG / SOL', dex: 'pumpswap', reserveUsd: 9_850, volume24hUsd: 884_000, priceChange24h: 412.0, txns24h: { buys: 15230, sells: 14980 } },
    ],
  },
  // USDC — stablecoin reference, deep. Low.
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    name: 'USD Coin', symbol: 'USDC', priceUsd: 1.0,
    fdvUsd: 38_000_000_000, marketCapUsd: 38_000_000_000,
    reserveUsd: 92_000_000, volume24hUsd: 210_000_000, priceChange24h: 0.01,
    pools: [
      { name: 'USDC / SOL', dex: 'orca', reserveUsd: 54_000_000, volume24hUsd: 128_000_000, priceChange24h: 0.0, txns24h: { buys: 42100, sells: 41800 } },
      { name: 'USDC / USDT', dex: 'raydium', reserveUsd: 38_000_000, volume24hUsd: 82_000_000, priceChange24h: 0.01, txns24h: { buys: 19800, sells: 19650 } },
    ],
  },
};

export const FIXTURE_TRENDING_COINS = [
  { id: 'bonk', name: 'Bonk', symbol: 'BONK', marketCapRank: 58, priceChange24h: 4.8, address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { id: 'dogwifcoin', name: 'dogwifhat', symbol: 'WIF', marketCapRank: 96, priceChange24h: -6.2, address: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm' },
  { id: 'moon-cat', name: 'Moon Cat', symbol: 'MOONCAT', marketCapRank: null, priceChange24h: 186.4, address: '7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsTuVwX' },
  { id: 'gigachad-2', name: 'Gigachad', symbol: 'GIGA', marketCapRank: 412, priceChange24h: -23.7, address: 'Giga7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsT' },
];

export const FIXTURE_WALLET = {
  solBalance: 4.217,
  holdings: [
    { mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', amount: 1250.0, decimals: 6 },
    { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', amount: 48_200_000, decimals: 5 },
    { mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', amount: 312.5, decimals: 6 },
    { mint: '7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsTuVwX', amount: 2_400_000, decimals: 6 },
    { mint: 'TurboFrog7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNo', amount: 185_000, decimals: 6 },
    { mint: 'S1eepy7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqR', amount: 9_600_000, decimals: 6 },
    { mint: 'Giga7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsT', amount: 24_000, decimals: 6 },
    // Unknown dust mint with no market data — the scanner must flag it.
    { mint: 'Dust7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsTu', amount: 1_000_000, decimals: 6 },
  ],
};

// Demo-mode market simulation for the watchlist poller. Deterministic per
// (address, tick): a gentle random walk, plus two scripted events so a demo
// reliably produces alerts — MOONCAT liquidity drains at tick 2, TFROG
// price spikes at tick 3.
export function simulateTick(address, tick) {
  let h = 2166136261;
  const s = `${address}:${tick}`;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  const rand = ((h >>> 0) % 10000) / 10000; // 0..1
  let priceMult = 1 + (rand - 0.48) * 0.06;      // ±3% walk
  let liqMult = 1 + (rand - 0.5) * 0.04;
  if (address.startsWith('7xKzQm') && tick >= 2) liqMult = tick === 2 ? 0.62 : 0.97; // LP pull
  if (address.startsWith('TurboFrog') && tick === 3) priceMult = 1.34;                // spike
  if (address.startsWith('TurboFrog') && tick === 4) priceMult = 0.71;                // dump
  return { priceMult, liqMult };
}
