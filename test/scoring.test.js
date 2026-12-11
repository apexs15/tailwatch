import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreToken, bandFor, miniScore } from '../lib/scoring.js';
import { isSolanaAddress } from '../lib/address.js';
import { FIXTURE_TOKENS } from '../lib/fixtures.js';

const fixture = sym => Object.values(FIXTURE_TOKENS).find(t => t.symbol === sym);

test('deep established token scores Low', () => {
  const t = fixture('BONK');
  const r = scoreToken({ ...t });
  assert.ok(r.score < 25, `BONK scored ${r.score}`);
  assert.equal(r.band, 'Low');
});

test('stablecoin scores Low', () => {
  const r = scoreToken({ ...fixture('USDC') });
  assert.ok(r.score < 25, `USDC scored ${r.score}`);
});

test('thin single-pool pump scores High or Extreme with flags', () => {
  const r = scoreToken({ ...fixture('TFROG') });
  assert.ok(r.score >= 65, `TFROG scored ${r.score}`);
  assert.ok(r.flags.length >= 3, `flags: ${r.flags.join(' | ')}`);
});

test('mooncat: thin liquidity + huge move is flagged', () => {
  const r = scoreToken({ ...fixture('MOONCAT') });
  assert.ok(r.score >= 55, `MOONCAT scored ${r.score}`);
  assert.ok(r.flags.some(f => /Thin liquidity|under \$10K/.test(f)));
  assert.ok(r.flags.some(f => /Extreme 24h move/.test(f)));
});

test('dead market flags near-zero turnover', () => {
  const r = scoreToken({ ...fixture('SLEEPY') });
  assert.ok(r.flags.some(f => /Near-zero turnover/.test(f)));
});

test('missing data does not crash and scores cautiously', () => {
  const r = scoreToken({ reserveUsd: null, fdvUsd: null, volume24hUsd: null, priceChange24h: null, pools: [] });
  assert.ok(r.score >= 50 && r.score <= 100);
  assert.ok(r.flags.some(f => /No DEX pools/.test(f)));
});

test('zero liquidity is extreme', () => {
  const r = scoreToken({ reserveUsd: 0, fdvUsd: 1_000_000, volume24hUsd: 0, priceChange24h: 0, pools: [] });
  assert.ok(r.score >= 65, `scored ${r.score}`);
});

test('factors carry weights summing to 1', () => {
  const r = scoreToken({ ...fixture('GIGA') });
  const total = r.factors.reduce((s, f) => s + f.weight, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.equal(r.factors.length, 5);
  for (const f of r.factors) assert.ok(f.risk >= 0 && f.risk <= 100);
});

test('band boundaries', () => {
  assert.equal(bandFor(0).name, 'Low');
  assert.equal(bandFor(24).name, 'Low');
  assert.equal(bandFor(25).name, 'Moderate');
  assert.equal(bandFor(45).name, 'Elevated');
  assert.equal(bandFor(65).name, 'High');
  assert.equal(bandFor(85).name, 'Extreme');
  assert.equal(bandFor(100).name, 'Extreme');
});

test('miniScore orders deep < thin', () => {
  const deep = miniScore({ reserveUsd: 10_000_000, volume24hUsd: 5_000_000, priceChange24h: 2, fdvUsd: 500_000_000 });
  const thin = miniScore({ reserveUsd: 8_000, volume24hUsd: 400_000, priceChange24h: 300, fdvUsd: 2_000_000 });
  assert.ok(deep < thin, `${deep} !< ${thin}`);
});

test('address validation accepts real mints, rejects junk', () => {
  assert.ok(isSolanaAddress('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'));
  assert.ok(isSolanaAddress('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'));
  assert.ok(isSolanaAddress('11111111111111111111111111111111')); // system program
  assert.ok(!isSolanaAddress('not-an-address'));
  assert.ok(!isSolanaAddress('0OIl')); // non-base58 chars
  assert.ok(!isSolanaAddress('z'.repeat(44))); // decodes to >32 bytes
  assert.ok(!isSolanaAddress(''));
  assert.ok(!isSolanaAddress(null));
  assert.ok(!isSolanaAddress('a'.repeat(60)));
});
