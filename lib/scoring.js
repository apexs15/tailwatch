// TAILWATCH risk scoring — pure functions, no I/O.
//
// Every factor produces a 0-100 *risk* score (higher = riskier) plus a
// human-readable explanation. The composite is a weighted mean. The logic is
// deliberately transparent: a judge (or a user about to ape) can see exactly
// which signal drove the score.

export const WEIGHTS = {
  liquidity: 0.30,
  fdvLiquidity: 0.20,
  concentration: 0.20,
  priceChange: 0.15,
  volumeLiquidity: 0.15,
};

const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

// Piecewise-linear interpolation over [x, y] anchor points (x ascending).
function scale(x, anchors) {
  if (!Number.isFinite(x)) return 100;
  if (x <= anchors[0][0]) return anchors[0][1];
  for (let i = 1; i < anchors.length; i++) {
    const [x1, y1] = anchors[i];
    if (x <= x1) {
      const [x0, y0] = anchors[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return anchors[anchors.length - 1][1];
}

export function fmtUsd(v) {
  if (v == null || !Number.isFinite(v)) return 'n/a';
  if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  if (Math.abs(v) >= 1) return `$${v.toFixed(2)}`;
  return `$${v.toPrecision(2)}`;
}

/**
 * Score one token.
 * @param {object} t
 * @param {number|null} t.reserveUsd      total DEX liquidity (reserve) in USD
 * @param {number|null} t.fdvUsd          fully-diluted valuation in USD
 * @param {number|null} t.volume24hUsd    24h trading volume in USD
 * @param {number|null} t.priceChange24h  24h price change in percent (signed)
 * @param {Array<{reserveUsd:number}>} t.pools  pools, any order
 * @returns {{score:number, band:string, verdict:string,
 *            factors:Array, flags:string[]}}
 */
export function scoreToken(t, opts = {}) {
  const reserve = num(t.reserveUsd);
  const fdv = num(t.fdvUsd);
  const volume = num(t.volume24hUsd);
  const change = num(t.priceChange24h);
  const pools = Array.isArray(t.pools) ? t.pools.filter(p => num(p.reserveUsd) > 0) : [];
  const poolReserveTotal = pools.reduce((s, p) => s + num(p.reserveUsd), 0);
  const topPoolShare = poolReserveTotal > 0
    ? Math.max(...pools.map(p => num(p.reserveUsd))) / poolReserveTotal
    : null;

  const factors = [];

  // 1. Liquidity depth — can you actually exit? Log-scale anchors.
  const liqRisk = reserve == null
    ? 90
    : scale(Math.log10(Math.max(reserve, 1)), [[2, 100], [3, 95], [4, 70], [5, 35], [6, 12], [7, 4]]);
  factors.push({
    key: 'liquidity', label: 'Liquidity depth', weight: WEIGHTS.liquidity,
    risk: round(liqRisk),
    detail: reserve == null
      ? 'No DEX liquidity reported — exit may be impossible.'
      : `${fmtUsd(reserve)} total reserve across ${pools.length || '—'} pool(s).`,
  });

  // 2. FDV vs liquidity — paper valuation vs real exit depth.
  const fdvRatio = fdv != null && reserve != null && reserve > 0 ? fdv / reserve : null;
  let fdvRisk = fdvRatio == null
    ? 60
    : scale(Math.log10(Math.max(fdvRatio, 0.01)), [[0, 5], [0.5, 25], [1, 50], [1.7, 85], [2.3, 100]]);
  // With deep absolute liquidity you can exit size regardless of paper FDV
  // (majors keep most liquidity on CEXs), so cap this factor there. It bites
  // where it should: long-tail tokens with thin reserves.
  if (reserve != null && reserve >= 5_000_000) fdvRisk = Math.min(fdvRisk, 30);
  else if (reserve != null && reserve >= 1_000_000) fdvRisk = Math.min(fdvRisk, 50);
  factors.push({
    key: 'fdvLiquidity', label: 'FDV / liquidity', weight: WEIGHTS.fdvLiquidity,
    risk: round(fdvRisk),
    detail: fdvRatio == null
      ? 'FDV or liquidity unavailable — ratio cannot be verified.'
      : `FDV ${fmtUsd(fdv)} is ${fdvRatio.toFixed(1)}× the exit liquidity.`,
  });

  // 3. Pool concentration — one pool = one point of failure / one LP can rug.
  // Skipped (weights renormalized) when pool breakdown is unknown, e.g. the
  // trending table where each row is a single pool.
  if (!opts.unknownPools) {
    const concRisk = topPoolShare == null
      ? 70
      : scale(topPoolShare, [[0.3, 8], [0.5, 20], [0.7, 45], [0.9, 80], [1, 95]]);
    factors.push({
      key: 'concentration', label: 'Pool concentration', weight: WEIGHTS.concentration,
      risk: round(concRisk),
      detail: topPoolShare == null
        ? 'No pools found — nowhere to trade.'
        : `Top pool holds ${(topPoolShare * 100).toFixed(0)}% of all liquidity (${pools.length} pool${pools.length === 1 ? '' : 's'} total).`,
    });
  }

  // 4. 24h price-change magnitude — violent moves cut both ways.
  const changeRisk = change == null
    ? 50
    : scale(Math.abs(change), [[0, 2], [5, 12], [20, 40], [50, 75], [100, 100]]);
  factors.push({
    key: 'priceChange', label: '24h price move', weight: WEIGHTS.priceChange,
    risk: round(changeRisk),
    detail: change == null
      ? 'No 24h price change available.'
      : `${change >= 0 ? '+' : ''}${change.toFixed(1)}% in 24h.`,
  });

  // 5. Volume / liquidity — dead market or wash-trading churn.
  const volRatio = volume != null && reserve != null && reserve > 0 ? volume / reserve : null;
  let volRisk;
  if (volRatio == null) volRisk = 55;
  else if (volRatio < 0.01) volRisk = 80;        // nobody trades it
  else if (volRatio < 0.05) volRisk = 45;
  else if (volRatio <= 1.5) volRisk = 10;        // healthy turnover
  else if (volRatio <= 2.5) volRisk = 18;        // busy, normal for majors
  else if (volRatio <= 4) volRisk = 40;
  else volRisk = scale(volRatio, [[4, 55], [8, 80], [16, 100]]); // churn / wash
  factors.push({
    key: 'volumeLiquidity', label: 'Volume / liquidity', weight: WEIGHTS.volumeLiquidity,
    risk: round(volRisk),
    detail: volRatio == null
      ? 'Volume or liquidity unavailable.'
      : `${fmtUsd(volume)} volume on ${fmtUsd(reserve)} liquidity (${volRatio.toFixed(2)}× turnover).`,
  });

  const weightSum = factors.reduce((s, f) => s + f.weight, 0);
  for (const f of factors) f.weight = f.weight / weightSum;
  const score = round(factors.reduce((s, f) => s + f.risk * f.weight, 0));
  const band = bandFor(score);

  const flags = [];
  if (reserve != null && reserve < 10_000) flags.push(`Liquidity under $10K (${fmtUsd(reserve)}) — a single sell can crater the price.`);
  if (reserve != null && reserve >= 10_000 && reserve < 50_000) flags.push(`Thin liquidity (${fmtUsd(reserve)}) — slippage will be severe on any size.`);
  if (fdvRatio != null && fdvRatio > 50) flags.push(`FDV is ${fdvRatio.toFixed(0)}× liquidity — valuation is mostly paper.`);
  if (topPoolShare != null && topPoolShare > 0.9 && pools.length <= 2) flags.push('Liquidity sits in effectively one pool — if that LP pulls, trading ends.');
  if (change != null && Math.abs(change) > 50) flags.push(`Extreme 24h move (${change >= 0 ? '+' : ''}${change.toFixed(0)}%) — momentum can reverse violently.`);
  if (volRatio != null && volRatio > 3) flags.push(`Volume is ${volRatio.toFixed(1)}× liquidity — possible wash trading or bot churn.`);
  if (volRatio != null && volRatio < 0.01 && reserve != null && reserve > 0) flags.push('Near-zero turnover — the market is effectively dead.');
  if (pools.length === 0) flags.push('No DEX pools found for this mint.');

  return { score, band: band.name, verdict: band.verdict, factors, flags };
}

export function bandFor(score) {
  if (score < 25) return { name: 'Low', verdict: 'Deep liquidity and orderly trading. Still a long-tail token — size accordingly.' };
  if (score < 45) return { name: 'Moderate', verdict: 'Tradeable, but check the flagged factors before sizing up.' };
  if (score < 65) return { name: 'Elevated', verdict: 'Real exit risk. Only small, disposable size — assume you may not get out at the quoted price.' };
  if (score < 85) return { name: 'High', verdict: 'High rug / illiquidity risk. Most buyers at this level cannot exit near the top.' };
  return { name: 'Extreme', verdict: 'Extreme risk — treat any buy as a likely total loss.' };
}

// Mini-score for tables: same engine, pool breakdown unknown.
export function miniScore({ reserveUsd, volume24hUsd, priceChange24h, fdvUsd }) {
  return scoreToken({ reserveUsd, volume24hUsd, priceChange24h, fdvUsd, pools: [] }, { unknownPools: true }).score;
}

function num(v) {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
}
function round(v) { return Math.round(v); }
