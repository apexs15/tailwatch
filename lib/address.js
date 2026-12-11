// Solana address validation (base58, 32-44 chars, decodes to 32 bytes).

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const B58_INDEX = new Map([...B58].map((c, i) => [c, i]));

export function isSolanaAddress(addr) {
  if (typeof addr !== 'string') return false;
  const s = addr.trim();
  if (s.length < 32 || s.length > 44) return false;
  // Decode base58 to bytes; a Solana pubkey is exactly 32 bytes.
  const bytes = [0];
  for (const ch of s) {
    const val = B58_INDEX.get(ch);
    if (val === undefined) return false;
    let carry = val;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  // Leading '1's are leading zero bytes.
  let leadingZeros = 0;
  while (leadingZeros < s.length && s[leadingZeros] === '1') leadingZeros++;
  const total = leadingZeros + (bytes.length === 1 && bytes[0] === 0 ? 0 : bytes.length);
  return total === 32;
}

export function shortAddr(addr) {
  if (!addr || addr.length < 10) return addr || '';
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}
