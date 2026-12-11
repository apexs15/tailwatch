// TAILWATCH server — zero-dependency Node http server.
// Serves the static frontend and the agent API. Every research action
// returns an agent step log (what was fetched, how long it took) so the UI
// can show the agent's work, not just its conclusion.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, ApiError } from './lib/coingecko.js';
import { createSolana } from './lib/solana.js';
import { scoreToken, miniScore, fmtUsd } from './lib/scoring.js';
import { isSolanaAddress, shortAddr } from './lib/address.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const PORT = process.env.PORT || 4173;
const WSOL = 'So11111111111111111111111111111111111111112';

const cg = createClient();
const sol = createSolana(process.env, cg.mode === 'demo');
const DEMO = cg.mode === 'demo';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(body);
}

// Step logger: wraps an async action, records label + duration + outcome.
function stepper() {
  const steps = [];
  async function step(label, fn, detail) {
    const t0 = Date.now();
    try {
      const out = await fn();
      steps.push({ label, detail: typeof detail === 'function' ? detail(out) : detail, ms: Date.now() - t0, ok: true });
      return out;
    } catch (e) {
      steps.push({ label, detail: e.message, ms: Date.now() - t0, ok: false });
      throw e;
    }
  }
  return { steps, step };
}

async function solPriceUsd() {
  if (DEMO) return 214.5;
  try { return (await cg.tokenInfo(WSOL)).priceUsd; } catch { return null; }
}

// ---------- API handlers ----------

async function handleBrief(address) {
  if (!isSolanaAddress(address)) throw new ApiError('That is not a valid Solana address (base58, 32 bytes).', 400);
  const { steps, step } = stepper();
  const token = await step(
    'CoinGecko onchain: token lookup',
    () => cg.tokenInfo(address),
    t => `${t.name} (${t.symbol}) · price ${t.priceUsd != null ? '$' + t.priceUsd.toPrecision(4) : 'n/a'} · FDV ${fmtUsd(t.fdvUsd)} · liquidity ${fmtUsd(t.reserveUsd)}`,
  );
  const pools = await step(
    'CoinGecko onchain: pools',
    () => cg.tokenPools(address),
    p => `${p.length} pool(s), top: ${p[0] ? `${p[0].name} on ${p[0].dex} (${fmtUsd(p[0].reserveUsd)})` : 'none'}`,
  );
  // 24h change comes from the deepest pool (token endpoint doesn't carry it).
  if (token.priceChange24h == null && pools.length) {
    token.priceChange24h = pools[0].priceChange24h;
  }
  if (token.volume24hUsd == null && pools.length) {
    token.volume24hUsd = pools.reduce((s, p) => s + (p.volume24hUsd || 0), 0);
  }
  const risk = await step(
    'Risk engine: 5-factor score',
    async () => scoreToken({ ...token, pools }),
    r => `score ${r.score}/100 (${r.band}) · ${r.flags.length} red flag(s)`,
  );
  return { demo: DEMO, mode: cg.mode, token, pools: pools.slice(0, 8), risk, steps };
}

async function handleWalletScan(address) {
  if (!isSolanaAddress(address)) throw new ApiError('That is not a valid Solana wallet address (base58, 32 bytes).', 400);
  const { steps, step } = stepper();
  const wallet = await step(
    DEMO ? 'Solana RPC: holdings (demo dataset)' : 'Solana RPC: getTokenAccountsByOwner',
    () => sol.walletHoldings(address),
    w => `${w.solBalance.toFixed(3)} SOL · ${w.holdings.length} token account(s) with balance`,
  );
  const solUsd = await step('CoinGecko: SOL reference price', solPriceUsd,
    p => p != null ? `SOL = $${p.toFixed(2)}` : 'unavailable — SOL excluded from valuation');

  // Enrich the largest positions first; cap at 15 to respect API quotas.
  const candidates = wallet.holdings.slice(0, 40);
  const enriched = await step(
    'CoinGecko onchain: enrich holdings',
    async () => {
      const out = [];
      for (const h of candidates.slice(0, 15)) {
        try {
          const [token, pools] = await Promise.all([cg.tokenInfo(h.mint), cg.tokenPools(h.mint)]);
          if (token.priceChange24h == null && pools.length) token.priceChange24h = pools[0].priceChange24h;
          const risk = scoreToken({ ...token, pools });
          out.push({
            mint: h.mint, amount: h.amount, symbol: token.symbol, name: token.name,
            priceUsd: token.priceUsd,
            valueUsd: token.priceUsd != null ? token.priceUsd * h.amount : null,
            reserveUsd: token.reserveUsd,
            riskScore: risk.score, riskBand: risk.band,
            topFlag: risk.flags[0] || null,
            lowLiquidity: token.reserveUsd != null && token.reserveUsd < 50_000,
          });
        } catch {
          out.push({
            mint: h.mint, amount: h.amount, symbol: shortAddr(h.mint), name: 'Unknown / unindexed',
            priceUsd: null, valueUsd: null, reserveUsd: null,
            riskScore: 100, riskBand: 'Extreme',
            topFlag: 'No CoinGecko onchain data — no indexed liquidity; assume unsellable.',
            lowLiquidity: true, unknown: true,
          });
        }
      }
      return out;
    },
    rows => `${rows.length} position(s) priced · ${rows.filter(r => r.unknown).length} unknown`,
  );

  const solValue = solUsd != null ? wallet.solBalance * solUsd : 0;
  const tokenValue = enriched.reduce((s, r) => s + (r.valueUsd || 0), 0);
  const totalValue = solValue + tokenValue;
  const longTailValue = enriched.filter(r => r.lowLiquidity).reduce((s, r) => s + (r.valueUsd || 0), 0);
  const exposurePct = totalValue > 0 ? (longTailValue / totalValue) * 100 : 0;
  const riskiest = [...enriched].sort((a, b) => b.riskScore - a.riskScore).slice(0, 5);
  for (const r of enriched) r.sharePct = totalValue > 0 && r.valueUsd != null ? (r.valueUsd / totalValue) * 100 : null;
  enriched.sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));

  await step('Exposure analysis', async () => null,
    () => `${exposurePct.toFixed(1)}% of portfolio sits in low-liquidity long-tail tokens (<$50K reserve)`);

  return {
    demo: DEMO, mode: cg.mode, address,
    solBalance: wallet.solBalance, solPriceUsd: solUsd, solValueUsd: solValue,
    totalValueUsd: totalValue, longTailValueUsd: longTailValue, exposurePct,
    holdings: enriched, riskiest, steps,
    truncated: wallet.holdings.length > 15 ? wallet.holdings.length - 15 : 0,
  };
}

async function handleTrending() {
  const { steps, step } = stepper();
  const { coins, pools } = await step(
    'CoinGecko: trending coins + Solana trending pools',
    () => cg.trending(),
    d => `${d.coins.length} trending coins · ${d.pools.length} Solana pools`,
  );
  for (const p of pools) {
    p.riskScore = miniScore(p);
    p.momentum = p.reserveUsd > 0 ? (p.volume24hUsd || 0) / p.reserveUsd : null;
  }
  pools.sort((a, b) => (b.momentum || 0) - (a.momentum || 0));
  return { demo: DEMO, mode: cg.mode, coins, pools: pools.slice(0, 20), steps };
}

async function handleWatchPoll(body) {
  const items = Array.isArray(body.items) ? body.items.slice(0, 25) : [];
  const tick = Number(body.tick) || 0;
  const pricePct = Number(body.thresholds?.pricePct) || 10;
  const liqDropPct = Number(body.thresholds?.liqDropPct) || 15;
  const snapshots = [];
  const alerts = [];
  for (const item of items) {
    if (!isSolanaAddress(item.address)) continue;
    let snap;
    try { snap = await cg.snapshot(item.address, tick); }
    catch (e) { snapshots.push({ address: item.address, error: e.message }); continue; }
    snapshots.push(snap);
    if (item.priceUsd > 0 && snap.priceUsd != null) {
      const move = ((snap.priceUsd - item.priceUsd) / item.priceUsd) * 100;
      if (Math.abs(move) >= pricePct) {
        alerts.push({
          address: snap.address, symbol: snap.symbol, type: 'price',
          severity: Math.abs(move) >= pricePct * 2.5 ? 'critical' : 'warn',
          message: `${snap.symbol} moved ${move >= 0 ? '+' : ''}${move.toFixed(1)}% since last check`,
          at: new Date().toISOString(),
        });
      }
    }
    if (item.reserveUsd > 0 && snap.reserveUsd != null) {
      const drop = ((item.reserveUsd - snap.reserveUsd) / item.reserveUsd) * 100;
      if (drop >= liqDropPct) {
        alerts.push({
          address: snap.address, symbol: snap.symbol, type: 'liquidity',
          severity: drop >= liqDropPct * 2 ? 'critical' : 'warn',
          message: `${snap.symbol} liquidity dropped ${drop.toFixed(1)}% (${fmtUsd(item.reserveUsd)} → ${fmtUsd(snap.reserveUsd)}) — possible LP pull`,
          at: new Date().toISOString(),
        });
      }
    }
  }
  return { demo: DEMO, mode: cg.mode, tick, snapshots, alerts };
}

// ---------- HTTP plumbing ----------

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 64 * 1024) throw new ApiError('Request body too large.', 413);
    chunks.push(c);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ApiError('Invalid JSON body.', 400); }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  try {
    if (path === '/api/status') {
      return sendJson(res, 200, {
        app: 'TAILWATCH', mode: cg.mode, demo: DEMO,
        keyConfigured: cg.mode !== 'demo',
        rpc: DEMO ? 'demo dataset' : sol.rpcUrl,
      });
    }
    if (path.startsWith('/api/token/')) {
      return sendJson(res, 200, await handleBrief(decodeURIComponent(path.slice('/api/token/'.length))));
    }
    if (path.startsWith('/api/wallet/')) {
      return sendJson(res, 200, await handleWalletScan(decodeURIComponent(path.slice('/api/wallet/'.length))));
    }
    if (path === '/api/trending') return sendJson(res, 200, await handleTrending());
    if (path === '/api/watch/poll' && req.method === 'POST') {
      return sendJson(res, 200, await handleWatchPoll(await readBody(req)));
    }
    if (path.startsWith('/api/')) return sendJson(res, 404, { error: 'Unknown API route.' });

    // Static frontend.
    const rel = path === '/' ? 'index.html' : normalize(path).replace(/^\/+/, '');
    const file = join(PUBLIC, rel);
    if (!file.startsWith(PUBLIC)) return sendJson(res, 403, { error: 'Forbidden.' });
    try {
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(data);
    } catch {
      sendJson(res, 404, { error: 'Not found.' });
    }
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500;
    if (status >= 500) console.error(e);
    sendJson(res, status, { error: e.message || 'Internal error.' });
  }
});

server.listen(PORT, () => {
  console.log(`TAILWATCH listening on http://localhost:${PORT} (mode: ${cg.mode}${DEMO ? ' — DEMO DATA' : ''})`);
});
