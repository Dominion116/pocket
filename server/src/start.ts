/** Reads the settings and puts the parts together. */
import { StrKey } from '@stellar/stellar-sdk';
import { buildApp } from './app.ts';
import { Network } from './network.ts';
import { MemoryNotebooks, type Notebooks } from './notebooks.ts';
import { Pocket } from './pocket.ts';
import { MemoryTally, Treasury, type Tally } from './treasury.ts';

export function start(env: { SPONSOR_SECRET?: string; ORIGINS?: string }, network = (secret: string) => new Network(secret), notebooks: Notebooks = new MemoryNotebooks(), tally: Tally = new MemoryTally()) {
  const secret = env.SPONSOR_SECRET?.trim() ?? '';
  if (!StrKey.isValidEd25519SecretSeed(secret)) throw new Error('SPONSOR_SECRET is missing or is not a Stellar secret key. Run "npm run setup" to make one for the test network.');
  const origins = (env.ORIGINS ?? 'https://pocket-c9a.pages.dev').split(',').map((s) => s.trim()).filter(Boolean);
  const stellar = network(secret);
  return buildApp(new Pocket(stellar, new Treasury(stellar, tally)), notebooks, { origins });
}
