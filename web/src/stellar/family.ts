/** Reads a family from the Stellar test network, and sends calls that its members have approved. */
import { Account, Address, Networks, Operation, StrKey, TransactionBuilder, authorizeEntry, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import type { Signer } from '../app/session';
import { askPasskey, type Assertion } from './passkey';
import { pretendPasskey } from './pretend';
import { ask, Refused } from './server';
import testnet from './testnet.json';

const network = new rpc.Server('https://soroban-testnet.stellar.org');
const NOBODY = StrKey.encodeEd25519PublicKey(new Uint8Array(32)); // Trial runs need a sender, but they never use it.
const LEDGERS_VALID = 60; // An approval lasts for about five minutes.
export const USDC = testnet.usdc;
/** Families that were made before 26 December 2026 use this demo dollar, which Pocket made for itself. */
export const OLD_DOLLAR = testnet.oldDollar;

export const address = (id: string) => new Address(id).toScVal();
export const number = (n: number) => nativeToScVal(n, { type: 'u32' });
export const seconds = (n: number) => nativeToScVal(BigInt(n), { type: 'u64' });
export const text = (s: string) => nativeToScVal(s, { type: 'string' });
export const bytes = (b: Uint8Array) => nativeToScVal(new Uint8Array(b));
/** Stellar keeps seven decimal places, and the app counts in whole cents. */
export const cents = (n: number) => nativeToScVal(BigInt(n) * 100_000n, { type: 'i128' });
const toCents = (n: bigint) => Number(n / 100_000n);

/** Remembers which contract is which, so that an error can be explained. */
const known = new Map<string, string>([[USDC, 'dollar'], [OLD_DOLLAR, 'dollar']]);

export const latestLedger = async () => (await network.getLatestLedger()).sequence;

const field: ['symbol', null] = ['symbol', null];
const signatureOf = (a: Assertion) => nativeToScVal(
  { authenticator_data: a.authenticatorData, client_data_json: a.clientDataJson, signature: a.signature },
  { type: { authenticator_data: field, client_data_json: field, signature: field } },
);

/** Says who signs. A child's wallet has to know which of its two keys is used, and the parent's own address has only one. */
export type By = { signer: Signer; as: 'account' | 'Child' | 'Parent' };

/** Runs a call as a trial, asks for the approval that it needs and sends it through the server. */
export async function call(contract: string, name: string, args: xdr.ScVal[], by?: By): Promise<{ hash: string; value: unknown }> {
  const op = Operation.invokeContractFunction({ contract, function: name, args });
  const func = (op.body as xdr.OperationBodyInvokeHostFunction).invokeHostFunctionOp.hostFunction.toXdr('base64');
  if (!by) return ask('/relay', { func, auth: [] });
  const run = await network.simulateTransaction(new TransactionBuilder(new Account(NOBODY, '0'), { fee: '100', networkPassphrase: Networks.TESTNET }).addOperation(op).setTimeout(60).build());
  if (rpc.Api.isSimulationError(run)) throw reason(run.events ?? []);
  if (!rpc.Api.isSimulationSuccess(run)) throw new Error('The network could not prepare this. Please try again.');
  const auth: string[] = [];
  for (const entry of run.result?.auth ?? []) {
    const signed = await authorizeEntry(entry, async (_, payload) => {
      const a = by.signer.kind === 'passkey' ? await askPasskey(by.signer.id, payload) : await (await pretendPasskey(by.signer.secret)).sign(payload);
      return { signatureScVal: by.as === 'account' ? signatureOf(a) : xdr.ScVal.scvVec([nativeToScVal(by.as, { type: 'symbol' }), signatureOf(a)]) };
    }, run.latestLedger + LEDGERS_VALID, Networks.TESTNET);
    auth.push(signed.toXdr('base64'));
  }
  return ask('/relay', { func, auth });
}

/** Finds the first contract that reported an error in a trial run. */
function reason(events: xdr.DiagnosticEvent[]) {
  for (const { event } of events) {
    const [name, error] = (event.body as { v0: { topics: xdr.ScVal[] } }).v0.topics;
    if (name?.type !== 'scvSymbol' || String(scValToNative(name)) !== 'error' || error?.type !== 'scvError' || error.error.type !== 'sceContract' || !event.contractId) continue;
    return new Refused('A contract refused this call.', known.get(StrKey.encodeContract(event.contractId.value)), error.error.contractCode);
  }
  return new Refused('The network refused this call.');
}

/** The public key that controls a parent’s address. */
export const keyOf = async (parent: string) => new Uint8Array((await network.queryContract<Uint8Array>(parent, 'signer')).result);

type Raw = {
  family: { pot: bigint; children: string[]; lessons: { bonus: bigint }[] };
  child: { allowance: { amount: bigint; next_at: bigint }; goals: { id: number; name: string; target: bigint; saved: bigint; released: boolean }[]; badges: number[]; streak: number };
  chore: { id: number; child: string; name: string; reward: bigint; submitted: boolean };
  wallet: { child_signer: Uint8Array; daily_limit: bigint; spent_today: bigint; payees: string[]; frozen: boolean };
};
const query = async <T,>(contract: string, name: string, args?: Record<string, unknown>) => (await network.queryContract<T>(contract, name, args)).result;
const asText = (s: unknown) => (s instanceof Uint8Array ? new TextDecoder().decode(s) : String(s));

/** The currency of a family, which never changes. */
export const currencyOf = async (family: string) => (await query<{ token: string }>(family, 'family')).token;

export async function readFamily(family: string, wallets: string[], currency: string) {
  known.set(family, 'family');
  wallets.forEach((w) => known.set(w, 'wallet'));
  const [about, chores, ...children] = await Promise.all([
    query<Raw['family']>(family, 'family'),
    query<Raw['chore'][]>(family, 'chores'),
    ...wallets.map(async (id) => {
      const [child, wallet, balance] = await Promise.all([query<Raw['child']>(family, 'child', { child: id }), query<Raw['wallet']>(id, 'wallet'), query<bigint>(currency, 'balance', { id })]);
      return {
        address: id, balance: toCents(balance), limit: toCents(wallet.daily_limit), spent: toCents(wallet.spent_today), frozen: wallet.frozen, payees: wallet.payees, signer: new Uint8Array(wallet.child_signer),
        allowance: toCents(child.allowance.amount), nextPay: Number(child.allowance.next_at), badges: child.badges, streak: child.streak,
        goals: child.goals.map((g) => ({ id: g.id, name: asText(g.name), target: toCents(g.target), saved: toCents(g.saved), released: g.released })),
      };
    }),
  ]);
  return {
    members: about.children, pot: toCents(about.pot), bonus: toCents(about.lessons[0]?.bonus ?? 0n), children,
    chores: chores.map((c) => ({ id: c.id, child: c.child, name: asText(c.name), reward: toCents(c.reward), submitted: c.submitted })),
  };
}

export type Happened = { id: string; at: string; tx: string; name: string; child: string; to?: string; data: { id?: number; name?: string; amount?: number; reward?: number; bonus?: number; lesson?: number } };
const topic = (v: xdr.ScVal) => v.toXdr('base64');

/** Reads what has happened since `cursor`, or since the ledger `from`. The network keeps events for about a week. */
export async function readEvents(family: string, wallets: string[], currency: string, from: number, cursor?: string): Promise<{ events: Happened[]; cursor: string }> {
  const filters: rpc.Api.EventFilter[] = [
    { type: 'contract', contractIds: [family] },
    // One filter can watch up to five wallets, and a family has at most eight.
    ...[wallets.slice(0, 5), wallets.slice(5, 10)].filter((some) => some.length).map((some) => ({ type: 'contract' as const, contractIds: [currency], topics: some.map((w) => [topic(nativeToScVal('transfer', { type: 'symbol' })), topic(address(w)), '*', '*']) })),
  ];
  const first = async () => ({ startLedger: Math.max(from, (await network.getHealth()).oldestLedger + 20), filters, limit: 200 });
  const events: Happened[] = [];
  let next = cursor;
  for (let page = 0; page < 20; page += 1) {
    // A cursor that is older than a week is no longer accepted, so the search starts again.
    const got = await network.getEvents(next ? { cursor: next, filters, limit: 200 } : await first()).catch(async (e) => { if (!next) throw e; return network.getEvents(await first()); });
    for (const e of got.events) {
      const [name, who, to] = e.topic.map((t) => scValToNative(t) as unknown);
      const value = scValToNative(e.value) as bigint | Record<string, unknown>;
      const data = typeof value === 'bigint' ? { amount: toCents(value) } : Object.fromEntries(Object.entries(value ?? {}).map(([k, v]) => [k, k === 'name' ? asText(v) : typeof v === 'bigint' && ['amount', 'reward', 'bonus'].includes(k) ? toCents(v) : Number(v)]));
      events.push({ id: e.id, at: e.ledgerClosedAt, tx: e.txHash, name: asText(name), child: String(who), to: to === undefined ? undefined : String(to), data });
    }
    const still = got.cursor !== next && Number(BigInt(got.cursor.split('-')[0]) >> 32n) < got.latestLedger - 1;
    next = got.cursor;
    if (!still && got.events.length < 200) break;
  }
  return { events, cursor: next! };
}
