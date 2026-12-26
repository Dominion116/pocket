/** Remembers which family this browser uses on Stellar. Nothing here needs the Stellar code, so it loads quickly. */
import { useSyncExternalStore } from 'react';

/** A person signs with a passkey on this device, or with the open key of a demo family. */
export type Signer = { kind: 'passkey'; id: string; publicKey?: string } | { kind: 'pretend'; secret: JsonWebKey };
export type Session = {
  demo: boolean; family: string; parent: string;
  /** This opens the family's encrypted notebook. */
  key: string;
  /** The contract of the family's currency. Older families do not have this, because they all use the demo dollar. */
  currency?: string;
  /** The ledger that the family was made in, which is where its history starts. */
  from: number;
  /** The people who can sign on this device: "parent", or the address of a child's wallet. */
  signers: Record<string, Signer>;
};
type Mode = 'preview' | 'family' | 'demo';
type Saved = { mode: Mode; family?: Session; demo?: Session };

const KEY = 'pocket-stellar-1';
let saved: Saved = { mode: 'preview' };
try { saved = { ...saved, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>) }; } catch { /* Nothing was saved, so the preview opens. */ }
const listeners = new Set<() => void>();
function set(next: Saved) {
  saved = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Private windows may refuse storage. */ }
  listeners.forEach((f) => f());
}
export const keepSession = (s: Session) => set({ ...saved, mode: s.demo ? 'demo' : 'family', [s.demo ? 'demo' : 'family']: s });
/** Lets this device sign for one more person in a family that it already knows. */
export function addSigner(family: string, who: string, signer: Signer) {
  const slot = saved.demo?.family === family ? 'demo' : 'family';
  const session = saved[slot];
  if (session?.family === family) set({ ...saved, [slot]: { ...session, signers: { ...session.signers, [who]: signer } } });
}
export const openMode = (mode: Mode) => set({ ...saved, mode });
export const useSaved = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => saved);

/** What a parent typed before the passkeys are made. */
export type Draft = { parent: string; parentFace?: string; face?: string; name: string; age: number; allowance: number; day: number; limit: number };
export const draft: { now: Draft | null } = { now: null };
