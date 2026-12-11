// Solana JSON-RPC client (public mainnet endpoint by default).
// Read-only: getBalance + getTokenAccountsByOwner (SPL Token + Token-2022).
// Override with SOLANA_RPC_URL for a private endpoint.

import { FIXTURE_WALLET } from './fixtures.js';
import { ApiError } from './coingecko.js';

const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

export function createSolana(env = process.env, demo = false) {
  const rpcUrl = env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

  async function rpc(method, params) {
    let res;
    try {
      res = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (e) {
      throw new ApiError(`Solana RPC unreachable: ${e.message}`);
    }
    if (res.status === 429) throw new ApiError('Solana public RPC rate limit — retry shortly or set SOLANA_RPC_URL to a private endpoint.', 429);
    if (!res.ok) throw new ApiError(`Solana RPC returned HTTP ${res.status}.`);
    const json = await res.json();
    if (json.error) throw new ApiError(`Solana RPC error: ${json.error.message || JSON.stringify(json.error)}`);
    return json.result;
  }

  async function walletHoldings(owner) {
    if (demo) return structuredClone(FIXTURE_WALLET);

    const [balanceRes, splRes, t22Res] = await Promise.all([
      rpc('getBalance', [owner]),
      rpc('getTokenAccountsByOwner', [owner, { programId: TOKEN_PROGRAM }, { encoding: 'jsonParsed' }]),
      rpc('getTokenAccountsByOwner', [owner, { programId: TOKEN_2022_PROGRAM }, { encoding: 'jsonParsed' }])
        .catch(() => ({ value: [] })), // Token-2022 is best-effort
    ]);

    const byMint = new Map();
    for (const acc of [...(splRes?.value || []), ...(t22Res?.value || [])]) {
      const info = acc.account?.data?.parsed?.info;
      if (!info) continue;
      const amount = info.tokenAmount?.uiAmount;
      if (!amount || amount <= 0) continue;
      const prev = byMint.get(info.mint);
      byMint.set(info.mint, {
        mint: info.mint,
        amount: (prev?.amount || 0) + amount,
        decimals: info.tokenAmount?.decimals ?? 0,
      });
    }
    return {
      solBalance: (balanceRes?.value ?? 0) / 1e9,
      holdings: [...byMint.values()],
    };
  }

  return { walletHoldings, rpcUrl };
}
