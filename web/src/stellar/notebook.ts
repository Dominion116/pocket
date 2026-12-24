/** The family's notebook. It is encrypted here, and the server only stores text that it cannot read. */
import { fromText, toText } from './passkey';
import { ask } from './server';

type Bytes = Uint8Array<ArrayBuffer>;
export type Note = {
  parent: string;
  /** The character that somebody chose. */
  parentFace?: string;
  children: { address: string; name: string; age: number; face?: string }[];
  /** The names of the people and shops that somebody has paid or added. */
  names: Record<string, string>;
  requests: ({ id: number; child: string } & ({ kind: 'pay'; to: string; address: string; amount: number; reason: string } | { kind: 'release'; goal: number } | { kind: 'phone'; key: string }))[];
  declined: { id: number; child: string; title: string; at: string }[];
};

const words = new TextEncoder();
const part = async (key: string, use: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', words.encode(`pocket:${use}:${key}`)));
const nameOf = async (key: string) => [...(await part(key, 'name'))].map((b) => b.toString(16).padStart(2, '0')).join('');
const lock = async (key: string) => crypto.subtle.importKey('raw', await part(key, 'lock'), 'AES-GCM', false, ['encrypt', 'decrypt']);
export const newKey = () => toText(crypto.getRandomValues(new Uint8Array(32)));

export async function readNote(key: string): Promise<{ version: number; note: Note | null }> {
  const { version, data } = await ask<{ version: number; data: string }>('/notebooks/read', { id: await nameOf(key) });
  if (!version) return { version: 0, note: null };
  const all: Bytes = fromText(data);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, await lock(key), all.slice(12));
  return { version, note: JSON.parse(new TextDecoder().decode(plain)) as Note };
}

/** Changes the newest version of the notebook. It tries again if somebody else saved a change first. */
export async function changeNote(key: string, change: (note: Note) => Note, first?: Note): Promise<Note> {
  for (let tries = 0; tries < 5; tries += 1) {
    const now = await readNote(key);
    const base = now.note ?? first;
    if (!base) throw new Error('This family’s notebook has been thrown away, because nobody used it for 90 days.');
    const next = change(base);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lock(key), words.encode(JSON.stringify(next))));
    const { saved } = await ask<{ saved: boolean }>('/notebooks/write', { id: await nameOf(key), version: now.version + 1, data: toText(new Uint8Array([...iv, ...locked])) });
    if (saved) return next;
  }
  throw new Error('Somebody else is changing the family at the same moment. Please try again.');
}
