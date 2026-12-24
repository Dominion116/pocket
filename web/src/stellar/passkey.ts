/** Talks to the passkeys on this device. Nothing in this file knows about Stellar. */

const P256_ORDER = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
type Bytes = Uint8Array<ArrayBuffer>;

export type Assertion = { authenticatorData: Bytes; clientDataJson: Bytes; signature: Bytes };

export const passkeysWork = () => typeof PublicKeyCredential !== 'undefined' && !!navigator.credentials;
export const toText = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromText = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Makes a passkey and returns its ID and its 65-byte public key. */
export async function createPasskey(name: string): Promise<{ id: string; publicKey: Bytes }> {
  const made = await navigator.credentials.create({
    publicKey: {
      rp: { name: 'Pocket' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name, displayName: name },
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }], // This is the only curve that Stellar can check.
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
      attestation: 'none',
    },
  }) as PublicKeyCredential | null;
  const spki = made && (made.response as AuthenticatorAttestationResponse).getPublicKey();
  if (!made || !spki) throw new Error('This device did not return a public key.');
  const publicKey = new Uint8Array(spki).slice(-65); // The key is the end of the standard wrapper.
  if (publicKey[0] !== 4) throw new Error('This device returned a public key that Pocket cannot use.');
  return { id: toText(new Uint8Array(made.rawId)), publicKey };
}

/** Asks the person to approve a 32-byte challenge. */
export async function askPasskey(id: string, challenge: Uint8Array): Promise<Assertion> {
  const got = await navigator.credentials.get({
    publicKey: { challenge: Uint8Array.from(challenge), allowCredentials: [{ type: 'public-key', id: fromText(id) }], userVerification: 'required' },
  }) as PublicKeyCredential | null;
  if (!got) throw new Error('This device did not return an approval.');
  const r = got.response as AuthenticatorAssertionResponse;
  return { authenticatorData: new Uint8Array(r.authenticatorData), clientDataJson: new Uint8Array(r.clientDataJSON), signature: rawSignature(new Uint8Array(r.signature)) };
}

/** Checks an approval in the browser. The contract makes the same checks for payments. */
export async function verifyPasskey(publicKey: Uint8Array, challenge: Uint8Array, a: Assertion): Promise<boolean> {
  const client = JSON.parse(new TextDecoder().decode(a.clientDataJson)) as { type: string; challenge: string; origin: string };
  if (client.type !== 'webauthn.get' || client.challenge !== toText(challenge) || client.origin !== location.origin) return false;
  if ((a.authenticatorData[32] & 5) !== 5) return false;
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', a.clientDataJson));
  const key = await crypto.subtle.importKey('raw', Uint8Array.from(publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, a.signature, new Uint8Array([...a.authenticatorData, ...hash]));
}

/** Browsers wrap a signature in DER. Stellar needs the two 32-byte numbers, and it only accepts the lower value of the second. */
export function rawSignature(der: Uint8Array): Bytes {
  let at = 2;
  const next = () => {
    if (der[at] !== 2) throw new Error('This device returned a signature that Pocket cannot read.');
    const size = der[at + 1];
    const part = der.subarray(at + 2, at + 2 + size);
    at += 2 + size;
    return part.reduce((n, b) => (n << 8n) | BigInt(b), 0n);
  };
  const r = next();
  let s = next();
  if (s > P256_ORDER / 2n) s = P256_ORDER - s;
  const hex = r.toString(16).padStart(64, '0') + s.toString(16).padStart(64, '0');
  return Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16));
}
