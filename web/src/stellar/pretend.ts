/** A pretend passkey, for the demo family only. Its key is ordinary data, so anybody who has it can sign. */
import type { Assertion } from './passkey';

const P256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const ORDER = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
const hash = async (b: Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
const base64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export type PretendKey = { publicKey: Uint8Array<ArrayBuffer>; secret: JsonWebKey; sign: (challenge: Uint8Array) => Promise<Assertion> };

/** Makes a new pretend passkey, or opens one that was saved as `secret`. */
export async function pretendPasskey(secret?: JsonWebKey): Promise<PretendKey> {
  const jwk = secret ?? (await crypto.subtle.exportKey('jwk', (await crypto.subtle.generateKey(P256, true, ['sign'])).privateKey));
  const key = await crypto.subtle.importKey('jwk', jwk, P256, false, ['sign']);
  const part = (s = '') => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  return {
    publicKey: new Uint8Array([4, ...part(jwk.x), ...part(jwk.y)]),
    secret: jwk,
    async sign(challenge) {
      const clientDataJson = new TextEncoder().encode(JSON.stringify({ type: 'webauthn.get', challenge: base64url(challenge), origin: 'https://demo.invalid', crossOrigin: false }));
      // 0x1d says that a person was present and verified, which is what the contracts ask for.
      const authenticatorData = new Uint8Array([...(await hash(new TextEncoder().encode('demo.invalid'))), 0x1d, 0, 0, 0, 1]);
      const signed = new Uint8Array([...authenticatorData, ...(await hash(clientDataJson))]);
      const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, signed));
      // Stellar accepts only the lower of the two possible values for the second half.
      let s = signature.subarray(32).reduce((n, b) => (n << 8n) | BigInt(b), 0n);
      if (s > ORDER / 2n) s = ORDER - s;
      signature.set(Uint8Array.from(s.toString(16).padStart(64, '0').match(/../g)!, (h) => parseInt(h, 16)), 32);
      return { authenticatorData, clientDataJson, signature };
    },
  };
}
