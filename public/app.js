// TAILWATCH frontend — vanilla JS, no build step, no external assets.
'use strict';

const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = a => (a && a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a || '');
const fmtUsd = v => {
  if (v == null || !Number.isFinite(v)) return 'n/a';
  if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  if (Math.abs(v) >= 1) return `$${v.toFixed(2)}`;
  return `$${v.toPrecision(3)}`;
};
const fmtPrice = v => (v == null ? 'n/a' : v >= 1 ? `$${v.toFixed(4)}` : `$${v.toPrecision(3)}`);
const fmtPct = v => (v == null ? 'n/a' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`);
const scoreColor = s => (s < 25 ? '#2ecc71' : s < 45 ? '#a3d635' : s < 65 ? '#f5a623' : s < 85 ? '#f97316' : '#ef4444');

let MODE = 'demo';

// ---------- tabs ----------
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tab.dataset.tab}`));
    if (tab.dataset.tab === 'trending' && !trendingLoaded) loadTrending();
  });
});
function showTab(name) { document.querySelector(`.tab[data-tab="${name}"]`).click(); }

// ---------- status ----------
async function loadStatus() {
  try {
    const s = await (await fetch('/api/status')).json();
    MODE = s.mode;
    const badge = $('#mode-badge');
    if (s.demo) {
      badge.textContent = 'DEMO DATA';
      badge.className = 'badge demo';
      $('#demo-banner').classList.remove('hidden');
    } else {
      badge.textContent = s.mode === 'live-pro' ? 'LIVE · CoinGecko Pro' : 'LIVE · CoinGecko Demo key';
      badge.className = 'badge live';
    }
  } catch { $('#mode-badge').textContent = 'offline'; }
}

// ---------- agent log ----------
function agentLog(steps) {
  if (!steps?.length) return '';
  return `<div class="agent-log"><div class="log-title">🤖 AGENT LOG</div>${steps.map(s => `
    <div class="step"><span class="${s.ok ? 'ok' : 'bad'}">${s.ok ? '✓' : '✗'}</span>
    <span>${esc(s.label)}</span><span class="ms">${s.ms}ms</span>
    ${s.detail ? `<span class="detail">— ${esc(s.detail)}</span>` : ''}</div>`).join('')}</div>`;
}
function showError(el, err) {
  el.innerHTML = `<div class="error">⚠ ${esc(err.message || err)}</div>`;
}
async function api(path, opts) {
  const res = await fetch(path, opts);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json;
}

// ---------- brief ----------
const QUICK = [
  ['BONK', 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'],
  ['WIF', 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'],
  ['MOONCAT', '7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsTuVwX'],
  ['GIGA', 'Giga7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqRsT'],
  ['TFROG', 'TurboFrog7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNo'],
  ['SLEEPY', 'S1eepy7xKzQmNvPqRsTuVwXyZaBcDeFgHiJkLmNoPqR'],
];
$('#brief-quick').innerHTML = QUICK.map(([sym, addr]) =>
  `<button type="button" data-addr="${addr}">${sym}</button>`).join('');
$('#brief-quick').addEventListener('click', e => {
  const addr = e.target.dataset?.addr;
  if (addr) { $('#brief-input').value = addr; runBrief(addr); }
});
$('#brief-form').addEventListener('submit', e => {
  e.preventDefault();
  runBrief($('#brief-input').value.trim());
});

function gauge(score) {
  const r = 84, cx = 100, cy = 100;
  const angle = Math.PI * (1 - score / 100); // 180° → 0°
  const x = cx + r * Math.cos(angle), y = cy - r * Math.sin(angle);
  const color = scoreColor(score);
  return `<svg viewBox="0 0 200 118" width="220" role="img" aria-label="Risk score ${score} of 100">
    <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="#232c42" stroke-width="15" stroke-linecap="round"/>
    <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${color}" stroke-width="15" stroke-linecap="round"/>
  </svg>`;
}

async function runBrief(address) {
  const out = $('#brief-out');
  if (!address) return;
  out.innerHTML = '<p class="loading">Agent researching token </p>';
  try {
    const d = await api(`/api/token/${encodeURIComponent(address)}`);
    const t = d.token, r = d.risk;
    out.innerHTML = `
      <div class="token-head">
        <span class="sym">${esc(t.symbol)}</span><span class="name">${esc(t.name)}</span>
        <span class="addr">${esc(short(t.address))}</span>
        <button class="btn small ghost" id="brief-watch">＋ Watch</button>
      </div>
      <div class="brief-grid">
        <div class="gauge-wrap">
          ${gauge(r.score)}
          <div class="gauge-score" style="color:${scoreColor(r.score)}">${r.score}</div>
          <div class="gauge-band" style="color:${scoreColor(r.score)}">${esc(r.band)} risk</div>
          <p class="verdict">${esc(r.verdict)}</p>
        </div>
        <div>
          <div class="stat-grid">
            <div class="stat"><div class="k">Price</div><div class="v">${fmtPrice(t.priceUsd)}</div></div>
            <div class="stat"><div class="k">24h change</div><div class="v ${t.priceChange24h >= 0 ? 'up' : 'down'}">${fmtPct(t.priceChange24h)}</div></div>
            <div class="stat"><div class="k">Liquidity</div><div class="v">${fmtUsd(t.reserveUsd)}</div></div>
            <div class="stat"><div class="k">FDV</div><div class="v">${fmtUsd(t.fdvUsd)}</div></div>
            <div class="stat"><div class="k">Volume 24h</div><div class="v">${fmtUsd(t.volume24hUsd)}</div></div>
            <div class="stat"><div class="k">Pools</div><div class="v">${d.pools.length}</div></div>
          </div>
          ${r.factors.map(f => `
            <div class="factor">
              <div class="f-head"><b>${esc(f.label)}</b><span class="f-risk" style="color:${scoreColor(f.risk)}">${f.risk}/100 · w${Math.round(f.weight * 100)}%</span></div>
              <div class="bar"><div style="width:${f.risk}%;background:${scoreColor(f.risk)}"></div></div>
              <div class="f-detail">${esc(f.detail)}</div>
            </div>`).join('')}
          <ul class="flags">
            ${r.flags.length
              ? r.flags.map(f => `<li>🚩 ${esc(f)}</li>`).join('')
              : '<li class="ok">✓ No red flags triggered by the five factors.</li>'}
          </ul>
        </div>
      </div>
      <h3>Top pools</h3>
      <table><thead><tr><th>Pool</th><th>DEX</th><th>Liquidity</th><th>Volume 24h</th><th>24h</th><th>Txns (buy/sell)</th></tr></thead>
      <tbody>${d.pools.map(p => `<tr>
        <td>${esc(p.name)}</td><td>${esc(p.dex)}</td><td>${fmtUsd(p.reserveUsd)}</td>
        <td>${fmtUsd(p.volume24hUsd)}</td>
        <td class="${p.priceChange24h >= 0 ? 'up' : 'down'}">${fmtPct(p.priceChange24h)}</td>
        <td>${p.txns24h?.buys ?? '—'} / ${p.txns24h?.sells ?? '—'}</td></tr>`).join('')}
      </tbody></table>
      ${agentLog(d.steps)}`;
    $('#brief-watch').addEventListener('click', () => {
      addToWatch({ address: t.address, symbol: t.symbol, priceUsd: t.priceUsd, reserveUsd: t.reserveUsd });
      showTab('watch');
    });
  } catch (e) { showError(out, e); }
}

// ---------- wallet ----------
$('#wallet-form').addEventListener('submit', e => {
  e.preventDefault();
  runWallet($('#wallet-input').value.trim());
});
async function runWallet(address) {
  const out = $('#wallet-out');
  if (!address) return;
  out.innerHTML = '<p class="loading">Agent scanning wallet </p>';
  try {
    const d = await api(`/api/wallet/${encodeURIComponent(address)}`);
    const expColor = d.exposurePct < 10 ? '#2ecc71' : d.exposurePct < 30 ? '#f5a623' : '#ef4444';
    out.innerHTML = `
      <div class="brief-grid">
        <div class="gauge-wrap">
          <div class="exposure-big" style="color:${expColor}">${d.exposurePct.toFixed(1)}%</div>
          <div class="gauge-band">long-tail exposure</div>
          <p class="verdict">${fmtUsd(d.longTailValueUsd)} of ${fmtUsd(d.totalValueUsd)} sits in
          tokens with &lt;$50K liquidity — positions that may be impossible to exit at quoted prices.</p>
        </div>
        <div>
          <div class="stat-grid">
            <div class="stat"><div class="k">Portfolio value</div><div class="v">${fmtUsd(d.totalValueUsd)}</div></div>
            <div class="stat"><div class="k">SOL</div><div class="v">${d.solBalance.toFixed(3)} (${fmtUsd(d.solValueUsd)})</div></div>
            <div class="stat"><div class="k">Positions priced</div><div class="v">${d.holdings.length}${d.truncated ? ` (+${d.truncated} more)` : ''}</div></div>
          </div>
          <h3>Riskiest positions</h3>
          <ul class="flags">${d.riskiest.map(h => `
            <li><b>${esc(h.symbol)}</b> <span class="score-chip" style="background:${scoreColor(h.riskScore)}">${h.riskScore}</span>
            ${h.valueUsd != null ? `· ${fmtUsd(h.valueUsd)}` : '· unpriced'} — ${esc(h.topFlag || 'No major flags.')}</li>`).join('')}
          </ul>
        </div>
      </div>
      <h3>All positions</h3>
      <table><thead><tr><th>Token</th><th>Amount</th><th>Value</th><th>Share</th><th>Liquidity</th><th>Risk</th><th></th></tr></thead>
      <tbody>${d.holdings.map(h => `<tr>
        <td><b>${esc(h.symbol)}</b> <span style="color:var(--muted)">${esc(short(h.mint))}</span></td>
        <td>${h.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
        <td>${h.valueUsd != null ? fmtUsd(h.valueUsd) : '—'}</td>
        <td>${h.sharePct != null ? h.sharePct.toFixed(1) + '%' : '—'}</td>
        <td>${fmtUsd(h.reserveUsd)}</td>
        <td><span class="score-chip" style="background:${scoreColor(h.riskScore)}">${h.riskScore}</span></td>
        <td>${h.unknown ? '' : `<button class="btn small ghost" data-brief="${esc(h.mint)}">Brief</button>`}</td>
      </tr>`).join('')}</tbody></table>
      ${agentLog(d.steps)}`;
    out.querySelectorAll('[data-brief]').forEach(b => b.addEventListener('click', () => {
      $('#brief-input').value = b.dataset.brief;
      showTab('brief');
      runBrief(b.dataset.brief);
    }));
  } catch (e) { showError(out, e); }
}

// Phantom: read-only connect, fills the wallet input. Never signs.
$('#phantom-btn').addEventListener('click', async () => {
  const provider = window.solana;
  if (!provider?.isPhantom) {
    showTab('wallet');
    showError($('#wallet-out'), new Error('Phantom not detected in this browser — paste a wallet address instead.'));
    return;
  }
  try {
    const resp = await provider.connect({ onlyIfTrusted: false });
    const addr = resp.publicKey.toString();
    $('#wallet-input').value = addr;
    showTab('wallet');
    runWallet(addr);
  } catch (e) {
    showError($('#wallet-out'), new Error(`Phantom connect cancelled: ${e.message}`));
  }
});

// ---------- trending ----------
let trendingLoaded = false;
$('#trending-refresh').addEventListener('click', loadTrending);
async function loadTrending() {
  const out = $('#trending-out');
  out.innerHTML = '<p class="loading">Agent scanning trending pools </p>';
  try {
    const d = await api('/api/trending');
    trendingLoaded = true;
    out.innerHTML = `
      <table><thead><tr><th>Token</th><th>DEX</th><th>Price</th><th>24h</th><th>Liquidity</th><th>Volume 24h</th><th>Momentum (vol/liq)</th><th>Risk</th><th></th></tr></thead>
      <tbody>${d.pools.map(p => `<tr class="clickable" data-addr="${esc(p.address)}">
        <td><b>${esc(p.symbol)}</b></td><td>${esc(p.dex)}</td><td>${fmtPrice(p.priceUsd)}</td>
        <td class="${p.priceChange24h >= 0 ? 'up' : 'down'}">${fmtPct(p.priceChange24h)}</td>
        <td>${fmtUsd(p.reserveUsd)}</td><td>${fmtUsd(p.volume24hUsd)}</td>
        <td>${p.momentum != null ? p.momentum.toFixed(2) + '×' : '—'}</td>
        <td><span class="score-chip" style="background:${scoreColor(p.riskScore)}">${p.riskScore}</span></td>
        <td><button class="btn small ghost" data-watch="${esc(p.address)}" data-sym="${esc(p.symbol)}"
              data-price="${p.priceUsd ?? ''}" data-liq="${p.reserveUsd ?? ''}">＋ Watch</button></td>
      </tr>`).join('')}</tbody></table>
      <h3>Trending coins (CoinGecko search)</h3>
      <p>${d.coins.map(c => `<span class="badge" style="margin:2px">${esc(c.symbol)} ${c.priceChange24h != null ? fmtPct(c.priceChange24h) : ''}</span>`).join(' ')}</p>
      ${agentLog(d.steps)}`;
    out.querySelectorAll('tr.clickable').forEach(row => row.addEventListener('click', e => {
      if (e.target.dataset.watch) return;
      $('#brief-input').value = row.dataset.addr;
      showTab('brief');
      runBrief(row.dataset.addr);
    }));
    out.querySelectorAll('[data-watch]').forEach(b => b.addEventListener('click', () => {
      addToWatch({
        address: b.dataset.watch, symbol: b.dataset.sym,
        priceUsd: parseFloat(b.dataset.price) || null,
        reserveUsd: parseFloat(b.dataset.liq) || null,
      });
      showTab('watch');
    }));
  } catch (e) { showError(out, e); }
}

// ---------- watchlist ----------
const LS_KEY = 'tailwatch-watchlist';
let watchlist = [];
try { watchlist = JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { watchlist = []; }
let alerts = [];
let pollTimer = null;
let tick = 0;

function saveWatch() { localStorage.setItem(LS_KEY, JSON.stringify(watchlist)); }
function addToWatch(item) {
  if (!watchlist.some(w => w.address === item.address)) {
    watchlist.push(item);
    saveWatch();
  }
  renderWatch();
}
function renderWatch() {
  const el = $('#watch-list');
  if (!watchlist.length) {
    el.innerHTML = '<p class="hint">Watchlist is empty — add a token from a brief or the trending table.</p>';
    return;
  }
  el.innerHTML = `<table><thead><tr><th>Token</th><th>Last price</th><th>Last liquidity</th><th></th></tr></thead>
    <tbody>${watchlist.map(w => `<tr>
      <td><b>${esc(w.symbol)}</b> <span style="color:var(--muted)">${esc(short(w.address))}</span></td>
      <td>${fmtPrice(w.priceUsd)}</td><td>${fmtUsd(w.reserveUsd)}</td>
      <td><button class="btn small ghost" data-remove="${esc(w.address)}">Remove</button></td>
    </tr>`).join('')}</tbody></table>`;
  el.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => {
    watchlist = watchlist.filter(w => w.address !== b.dataset.remove);
    saveWatch();
    renderWatch();
  }));
}
function renderAlerts() {
  const feed = $('#alert-feed');
  const count = $('#alert-count');
  count.textContent = alerts.length;
  count.classList.toggle('hidden', alerts.length === 0);
  feed.innerHTML = alerts.length
    ? alerts.map(a => `<div class="alert ${a.severity}"><time>${new Date(a.at).toLocaleTimeString()}</time>${a.severity === 'critical' ? '🚨' : '⚠'} ${esc(a.message)}</div>`).join('')
    : '<p class="hint">No alerts yet.</p>';
}
async function pollWatch() {
  if (!watchlist.length) return;
  tick += 1;
  try {
    const d = await api('/api/watch/poll', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: watchlist, tick,
        thresholds: {
          pricePct: Number($('#th-price').value) || 10,
          liqDropPct: Number($('#th-liq').value) || 15,
        },
      }),
    });
    for (const snap of d.snapshots) {
      const w = watchlist.find(x => x.address === snap.address);
      if (w && !snap.error) { w.priceUsd = snap.priceUsd; w.reserveUsd = snap.reserveUsd; w.symbol = snap.symbol || w.symbol; }
    }
    saveWatch();
    renderWatch();
    if (d.alerts.length) {
      alerts = [...d.alerts, ...alerts].slice(0, 50);
      renderAlerts();
    }
  } catch (e) {
    alerts = [{ severity: 'warn', message: `Poll failed: ${e.message}`, at: new Date().toISOString() }, ...alerts];
    renderAlerts();
  }
}
$('#watch-poll-now').addEventListener('click', pollWatch);
$('#watch-toggle').addEventListener('click', () => {
  const btn = $('#watch-toggle');
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
    btn.textContent = 'Start agent';
  } else {
    pollWatch();
    pollTimer = setInterval(pollWatch, Number($('#poll-interval').value) * 1000);
    btn.textContent = 'Stop agent';
  }
});
$('#poll-interval').addEventListener('change', () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = setInterval(pollWatch, Number($('#poll-interval').value) * 1000);
  }
});

// ---------- init ----------
loadStatus();
renderWatch();
renderAlerts();
