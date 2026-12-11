// CoinGecko API client.
//
// Modes:
//   live-pro   COINGECKO_API_KEY set      → pro-api.coingecko.com, x-cg-pro-api-key
//   live-demo  COINGECKO_DEMO_KEY set     → api.coingecko.com,     x-cg-demo-api-key
//   demo       DEMO_MODE=1 or no key      → recorded fixtures (UI labels them)
//
// In live modes, API failures surface as honest errors — we never silently
// substitute fixture data for a failed live call.
//
// Endpoints used (CoinGecko API v3, onchain = GeckoTerminal data):
//   GET /onchain/networks/solana/tokens/{address}         token price/FDV/liquidity
//   GET /onchain/networks/solana/tokens/{address}/pools   pools, txns, price change
//   GET /onchain/networks/solana/trending_pools           trending Solana pools
//   GET /search/trending                                  trending coins

import { FIXTURE_TOKENS, FIXTURE_TRENDING_COINS, simulateTick } from './fixtures.js';

export function resolveMode(env = process.env) {
  if (env.DEMO_MODE === '1' || env.DEMO_MODE === 'true') return 'demo';
  if (env.COINGECKO_API_KEY) return 'live-pro';
  if (env.COINGECKO_DEMO_KEY) return 'live-demo';
  return 'demo';
}

export class ApiError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export function createClient(env = process.env) {
  const mode = resolveMode(env);
  const base = mode === 'live-pro'
    ? 'https://pro-api.coingecko.com/api/v3'
    : 'https://api.coingecko.com/api/v3';
  const headers = { accept: 'application/json' };
  if (mode === 'live-pro') headers['x-cg-pro-api-key'] = env.COINGECKO_API_KEY;
  if (mode === 'live-demo') headers['x-cg-demo-api-key'] = env.COINGECKO_DEMO_KEY;

  async function get(path) {
    let res;
    try {
      res = await fetch(base + path, { headers, signal: AbortSignal.timeout(15_000) });
    } catch (e) {
      throw new ApiError(`CoinGecko request failed (network): ${e.message}`);
    }
    if (res.status === 429) throw new ApiError('CoinGecko rate limit hit — wait a minute and retry, or check your plan quota.', 429);
    if (res.status === 401 || res.status === 403) throw new ApiError('CoinGecko rejected the API key (401/403) — check COINGECKO_API_KEY / COINGECKO_DEMO_KEY and plan.', res.status);
    if (res.status === 404) throw new ApiError('Not found on CoinGecko — this mint may have no indexed pools yet.', 404);
    if (!res.ok) throw new ApiError(`CoinGecko returned HTTP ${res.status}.`);
    return res.json();
  }

  // ---- normalized accessors (same shape in every mode) ----

  async function tokenInfo(address) {
    if (mode === 'demo') {
      const t = FIXTURE_TOKENS[address];
      if (!t) throw new ApiError('Token not in demo dataset. In demo mode try BONK, WIF, MOONCAT or TFROG from Trending — or add a CoinGecko key for live data.', 404);
      const { pools, ...token } = t;
      return token;
    }
    const json = await get(`/onchain/networks/solana/tokens/${address}`);
    const a = json?.data?.attributes || {};
    return {
      address,
      name: a.name || 'Unknown', symbol: a.symbol || '?',
      priceUsd: fnum(a.price_usd),
      fdvUsd: fnum(a.fdv_usd),
      marketCapUsd: fnum(a.market_cap_usd),
      reserveUsd: fnum(a.total_reserve_in_usd),
      volume24hUsd: fnum(a.volume_usd?.h24),
      priceChange24h: null, // filled from top pool below
    };
  }

  async function tokenPools(address) {
    if (mode === 'demo') {
      const t = FIXTURE_TOKENS[address];
      if (!t) throw new ApiError('Token not in demo dataset.', 404);
      return t.pools;
    }
    const json = await get(`/onchain/networks/solana/tokens/${address}/pools`);
    return (json?.data || []).map(p => {
      const a = p.attributes || {};
      const dexId = p.relationships?.dex?.data?.id || 'dex';
      return {
        name: a.name || 'pool', dex: dexId,
        reserveUsd: fnum(a.reserve_in_usd),
        volume24hUsd: fnum(a.volume_usd?.h24),
        priceChange24h: fnum(a.price_change_percentage?.h24),
        txns24h: { buys: a.transactions?.h24?.buys ?? null, sells: a.transactions?.h24?.sells ?? null },
      };
    }).sort((x, y) => (y.reserveUsd || 0) - (x.reserveUsd || 0));
  }

  async function trending() {
    if (mode === 'demo') {
      const pools = Object.values(FIXTURE_TOKENS)
        .filter(t => t.symbol !== 'USDC')
        .map(t => ({
          address: t.address, name: t.name, symbol: t.symbol,
          priceUsd: t.priceUsd, reserveUsd: t.reserveUsd,
          volume24hUsd: t.volume24hUsd, priceChange24h: t.priceChange24h,
          fdvUsd: t.fdvUsd, dex: t.pools[0]?.dex || 'raydium',
        }))
        .sort((a, b) => b.volume24hUsd - a.volume24hUsd);
      return { coins: FIXTURE_TRENDING_COINS, pools };
    }
    const [coinsJson, poolsJson] = await Promise.all([
      get('/search/trending'),
      get('/onchain/networks/solana/trending_pools'),
    ]);
    const coins = (coinsJson?.coins || []).map(c => ({
      id: c.item?.id, name: c.item?.name, symbol: (c.item?.symbol || '').toUpperCase(),
      marketCapRank: c.item?.market_cap_rank ?? null,
      priceChange24h: fnum(c.item?.data?.price_change_percentage_24h?.usd),
      address: null,
    }));
    const pools = (poolsJson?.data || []).map(p => {
      const a = p.attributes || {};
      const baseId = p.relationships?.base_token?.data?.id || '';
      const address = baseId.replace(/^solana_/, '');
      const [symbol] = (a.name || '').split(' / ');
      return {
        address, name: a.name || symbol, symbol,
        priceUsd: fnum(a.base_token_price_usd),
        reserveUsd: fnum(a.reserve_in_usd),
        volume24hUsd: fnum(a.volume_usd?.h24),
        priceChange24h: fnum(a.price_change_percentage?.h24),
        fdvUsd: fnum(a.fdv_usd),
        dex: p.relationships?.dex?.data?.id || 'dex',
      };
    }).filter(p => p.address);
    return { coins, pools };
  }

  // Current price+liquidity snapshot for watchlist polling.
  async function snapshot(address, tick = 0) {
    if (mode === 'demo') {
      const t = FIXTURE_TOKENS[address];
      if (!t) throw new ApiError('Token not in demo dataset.', 404);
      const { priceMult, liqMult } = simulateTick(address, tick);
      return {
        address, symbol: t.symbol,
        priceUsd: t.priceUsd * priceMult,
        reserveUsd: t.reserveUsd * liqMult,
      };
    }
    const t = await tokenInfo(address);
    return { address, symbol: t.symbol, priceUsd: t.priceUsd, reserveUsd: t.reserveUsd };
  }

  return { mode, tokenInfo, tokenPools, trending, snapshot };
}

function fnum(v) {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
}
