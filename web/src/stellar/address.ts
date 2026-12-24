/** Checks and makes Stellar addresses without loading the Stellar code. */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const CONTRACT = 2 << 3;
const ACCOUNT = 6 << 3;

/** The CRC-16 (XMODEM) checksum that ends every address. */
function checksum(data: Uint8Array) {
  let crc = 0;
  for (const byte of data) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

export function isAddress(s: string): boolean {
  if (!/^[CG][A-Z2-7]{55}$/.test(s)) return false;
  const out = new Uint8Array(35);
  let bits = 0, held = 0, at = 0;
  for (const letter of s) {
    held = ((held << 5) | LETTERS.indexOf(letter)) & 0xfff;
    bits += 5;
    if (bits >= 8) { bits -= 8; out[at++] = (held >> bits) & 0xff; }
  }
  return (out[0] === CONTRACT || out[0] === ACCOUNT) && checksum(out.subarray(0, 33)) === (out[33] | (out[34] << 8));
}

/** An address that nobody owns. It lets people try a payment without knowing a real shop. */
export function practiceAddress(): string {
  const all = new Uint8Array(35);
  all[0] = CONTRACT;
  crypto.getRandomValues(all.subarray(1, 33));
  const sum = checksum(all.subarray(0, 33));
  all[33] = sum & 0xff; all[34] = sum >> 8;
  let text = '', bits = 0, held = 0;
  for (const byte of all) {
    held = ((held << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) { bits -= 5; text += LETTERS[(held >> bits) & 31]; }
  }
  return text;
}
