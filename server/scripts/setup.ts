/**
 * Makes the sponsor for the test network, and the accounts that its transactions start from.
 * It keeps an existing sponsor, so it is safe to run again. Run it after the test network has been wiped.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { BASE_FEE, Keypair, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { NETWORK, Network } from '../src/network.ts';
import { MemoryTally, Treasury, USDC } from '../src/treasury.ts';

const file = new URL('../.env', import.meta.url);
const saved = existsSync(file) ? readFileSync(file, 'utf8') : '';
let secret = process.env.SPONSOR_SECRET || saved.match(/^SPONSOR_SECRET=(S\w+)/m)?.[1];
if (!secret) {
  secret = Keypair.random().secret();
  appendFileSync(file, `${saved && !saved.endsWith('\n') ? '\n' : ''}SPONSOR_SECRET=${secret}\n`);
  console.log('A new sponsor was saved in server/.env. Keep that file private.');
}
const network = new Network(secret);
const exists = (id: string) => network.rpc.getAccount(id).then(() => true, () => false);
if (!(await exists(network.sponsor.publicKey()))) await network.rpc.fundAddress(network.sponsor.publicKey());

const missing = [];
for (const channel of network.channels) if (!(await exists(channel.publicKey()))) missing.push(channel);
if (missing.length) {
  const tx = new TransactionBuilder(await network.rpc.getAccount(network.sponsor.publicKey()), { fee: BASE_FEE, networkPassphrase: NETWORK }).setTimeout(60);
  for (const channel of missing) tx.addOperation(Operation.createAccount({ destination: channel.publicKey(), startingBalance: '2' }));
  const built = tx.build();
  built.sign(network.sponsor);
  const { hash } = await network.rpc.sendTransaction(built);
  const done = await network.rpc.pollTransaction(hash, { attempts: 30 });
  if (done.status !== 'SUCCESS') throw new Error('The channel accounts could not be created.');
}
// The sponsor has to agree to hold USDC once. Then it buys the first USDC with its test XLM.
await network.submitClassic([Operation.changeTrust({ source: network.sponsor.publicKey(), asset: USDC })]);
const treasury = new Treasury(network, new MemoryTally());
const wanted = Number(process.argv[2] ?? 2_000);
if ((await treasury.balance()) < wanted * 100) await treasury.restock(wanted * 100);
console.log(`It holds ${Math.floor((await treasury.balance()) / 100)} USDC.`);
console.log(`The sponsor is ${network.sponsor.publicKey()}. It has ${Math.floor(await network.balance())} test XLM and ${network.channels.length} channel accounts.`);
