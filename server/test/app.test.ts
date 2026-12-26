import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Address, Keypair, Operation, StrKey, xdr } from '@stellar/stellar-sdk';
import { MemoryTally, Treasury } from '../src/treasury.ts';
import { pretendPasskey } from '../../web/src/stellar/pretend.ts';
import { buildApp } from '../src/app.ts';
import { Busy, Network, Refused } from '../src/network.ts';
import { MemoryNotebooks } from '../src/notebooks.ts';
import { Pocket, cents, contracts } from '../src/pocket.ts';

const id = (n: number) => StrKey.encodeContract(new Uint8Array(32).fill(n));
const [FAMILY, WALLET, STRANGER] = [id(1), id(2), id(3)];
const network = new Network(Keypair.random().secret());

/** A server whose network never leaves this file. It remembers what it was asked to send. */
async function make(answer: () => Promise<{ hash: string; value: unknown }> = async () => ({ hash: 'abc', value: 5n })) {
  const sent: xdr.Operation[] = [];
  const paid: [string, number][] = [];
  const fake = Object.assign(Object.create(network) as Network, {
    submit: (op: xdr.Operation) => { sent.push(op); return answer(); },
    deploy: async () => ({ hash: 'abc', value: null }),
    balance: async () => 50.5,
  });
  const treasury = Object.assign(new Treasury(fake, new MemoryTally()), { balance: async () => 50_000_000, pay: async (to: string, amount: number) => { paid.push([to, amount]); return { hash: 'abc', value: null }; } });
  const pocket = new Pocket(fake, treasury);
  const kindOf = pocket.kindOf.bind(pocket);
  pocket.kindOf = async (a) => (a === FAMILY ? 'family' : a === WALLET ? 'wallet' : a === STRANGER ? undefined : kindOf(a));
  const app = buildApp(pocket, new MemoryNotebooks(), { origins: ['https://pocket.example'] });
  const ask = (path: string, init?: RequestInit, visitor = '1.1.1.1') => app(new Request(`http://localhost${path}`, init), visitor);
  const post = async (path: string, body: unknown, visitor?: string) => { const r = await ask(path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }, visitor); return { status: r.status, body: await r.json() as any }; };
  return { ask, sent, post, paid };
}

const func = (contract: string, name: string, args: xdr.ScVal[] = []) => {
  const op = Operation.invokeContractFunction({ contract, function: name, args });
  assert.equal(op.body.type, 'invokeHostFunction');
  return (op.body as xdr.OperationBodyInvokeHostFunction).invokeHostFunctionOp.hostFunction.toXdr('base64');
};
const approval = (credentials: xdr.SorobanCredentials) => new xdr.SorobanAuthorizationEntry({
  credentials,
  rootInvocation: new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(new xdr.InvokeContractArgs({ contractAddress: new Address(FAMILY).toScAddress(), functionName: 'fund', args: [] })),
    subInvocations: [],
  }),
}).toXdr('base64');
const credentials = (who: string) => new xdr.SorobanAddressCredentials({ address: new Address(who).toScAddress(), nonce: 1n, signatureExpirationLedger: 1, signature: xdr.ScVal.scvVoid() });
const by = (who: string) => approval(xdr.SorobanCredentials.sorobanCredentialsAddressV2(credentials(who)));
const byOld = (who: string) => approval(xdr.SorobanCredentials.sorobanCredentialsAddress(credentials(who)));

test('relays calls to Pocket contracts and sends large numbers as text', async () => {
  const { post, sent } = await make();
  const done = await post('/relay', { func: func(FAMILY, 'fund', [cents(5)]), auth: [by(WALLET)] });
  assert.deepEqual(done, { status: 200, body: { hash: 'abc', value: '5' } });
  assert.equal((sent[0].body as xdr.OperationBodyInvokeHostFunction).invokeHostFunctionOp.auth.length, 1);
  assert.equal((await post('/relay', { func: func(contracts.usdc, 'transfer'), auth: [byOld(WALLET)] })).status, 200);
  assert.equal((await post('/relay', { func: func(contracts.oldDollar, 'transfer'), auth: [] })).status, 200);
});

test('does not pay for anything else', async () => {
  const { post, sent } = await make();
  const upload = xdr.HostFunction.hostFunctionTypeUploadContractWasm(new Uint8Array(8)).toXdr('base64');
  for (const f of [func(STRANGER, 'fund'), func(contracts.usdc, 'set_admin'), func(contracts.usdc, 'mint'), upload, 'AAAA']) {
    const { status, body } = await post('/relay', { func: f, auth: [] });
    assert.deepEqual([status, body.error], [422, 'refused']);
  }
  assert.equal(sent.length, 0);
});

test('never lets a caller borrow the server’s own accounts', async () => {
  const { post, sent } = await make();
  const borrowed = [approval(xdr.SorobanCredentials.sorobanCredentialsSourceAccount()), by(network.sponsor.publicKey()), byOld(network.sponsor.publicKey()), by(network.channels[3].publicKey())];
  for (const auth of borrowed) assert.equal((await post('/relay', { func: func(FAMILY, 'fund'), auth: [by(WALLET), auth] })).status, 422);
  assert.equal(sent.length, 0);
});

test('checks the details of a new family and wallet', async () => {
  const { post } = await make();
  const [parentKey, childKey] = await Promise.all([1, 2].map(async () => Buffer.from((await pretendPasskey()).publicKey).toString('base64url')));
  const family = await post('/families', { parentKey });
  assert.equal(family.status, 200);
  assert.ok(StrKey.isValidContract(family.body.parent) && StrKey.isValidContract(family.body.family) && family.body.parent !== family.body.family);
  const good = { childKey, parentKey, family: FAMILY, dailyLimit: 500 };
  assert.ok(StrKey.isValidContract((await post('/wallets', good)).body.wallet));
  assert.equal((await post('/wallets', { ...good, childKey: parentKey })).status, 422);
  assert.equal((await post('/wallets', { ...good, family: WALLET })).status, 422);
  assert.equal((await post('/wallets', { ...good, family: `${FAMILY.slice(0, -1)}A` })).status, 422);
  for (const wrong of [{ dailyLimit: -1 }, { dailyLimit: '500' }, { dailyLimit: 1.5 }, { childKey: 'abc' }, { family: undefined }, { extra: 1 }]) assert.equal((await post('/wallets', { ...good, ...wrong })).status, 400);
});

test('says which contract refused a call and why', async () => {
  const { post } = await make(async () => { throw new Refused('A contract refused this call.', WALLET, 7); });
  const { status, body } = await post('/relay', { func: func(contracts.usdc, 'transfer'), auth: [] });
  assert.deepEqual([status, body.by, body.number], [422, 'wallet', 7]);
});

test('hides unexpected problems and reports a busy network', async () => {
  const broken = await make(async () => { throw new Error('secret detail'); });
  const { status, body } = await broken.post('/relay', { func: func(FAMILY, 'family'), auth: [] });
  assert.equal(status, 500);
  assert.doesNotMatch(JSON.stringify(body), /secret/);
  const busy = await make(async () => { throw new Busy('Please wait.'); });
  assert.equal((await busy.post('/relay', { func: func(FAMILY, 'family'), auth: [] })).status, 503);
});

test('limits each visitor separately', async () => {
  const { post } = await make();
  for (let i = 0; i < 10; i += 1) assert.equal((await post('/families', {})).status, 400);
  const last = await post('/families', {});
  assert.deepEqual([last.status, last.body.error], [429, 'slow_down']);
  assert.equal((await post('/families', {}, '2.2.2.2')).status, 400);
  assert.equal((await post('/wallets', {})).status, 400); // Every address has its own limit.
});

test('gives USDC to families only, and stops at the limit for the day', async () => {
  const { post, paid } = await make();
  const give = (family: string, amount: unknown, visitor?: string) => post('/usdc', { family, amount }, visitor);
  assert.deepEqual((await give(FAMILY, 5_000)).body, { hash: 'abc' });
  for (const who of [WALLET, STRANGER]) assert.equal((await give(who, 100)).status, 422);
  for (const wrong of [5_001, -1, 1.5, '100']) assert.equal((await give(FAMILY, wrong, '3.3.3.3')).status, 400);
  assert.equal((await give(FAMILY, 0, '4.4.4.4')).status, 422);
  let given = 1;
  for (let i = 0; i < 120; i += 1) if ((await give(FAMILY, 5_000, `9.9.${i}.1`)).status === 200) given += 1;
  assert.equal(given, 100); // The limit is 5,000 USDC a day, and each of these is 50.
  assert.ok(paid.every(([to, amount]) => to === FAMILY && amount === 5_000));
  const { status, body } = await give(FAMILY, 100, '5.5.5.5');
  assert.deepEqual([status, /for today/.test(body.message)], [422, true]);
});

test('buys more USDC when it runs low, and waits for it only when it has to', async () => {
  const steps: string[] = [];
  const make = (left: number) => Object.assign(new Treasury(network, new MemoryTally()), {
    balance: async () => left,
    restock: async () => { await new Promise((done) => setTimeout(done, 5)); steps.push('bought'); },
  });
  await make(500_000).reserve(100);
  assert.equal(steps.length, 0); // There is plenty left.
  await make(50_000).reserve(100);
  steps.push('reserved');
  await new Promise((done) => setTimeout(done, 20));
  assert.deepEqual(steps, ['reserved', 'bought']); // It is low, so the purchase happens in the background.
  steps.splice(0);
  await make(50).reserve(100);
  steps.push('reserved');
  assert.deepEqual(steps, ['bought', 'reserved']); // It is empty, so the family waits for the purchase.
});

test('keeps a notebook, and refuses a change that is based on an old page', async () => {
  const { post } = await make();
  const id = 'ab'.repeat(32);
  assert.deepEqual((await post('/notebooks/read', { id })).body, { version: 0, data: '' });
  assert.deepEqual((await post('/notebooks/write', { id, version: 1, data: 'one' })).body, { saved: true });
  assert.deepEqual((await post('/notebooks/write', { id, version: 1, data: 'other' })).body, { saved: false });
  assert.deepEqual((await post('/notebooks/write', { id, version: 2, data: 'two' })).body, { saved: true });
  assert.deepEqual((await post('/notebooks/read', { id })).body, { version: 2, data: 'two' });
  assert.deepEqual((await post('/notebooks/read', { id: 'cd'.repeat(32) })).body, { version: 0, data: '' });
  for (const wrong of [{ id: 'short' }, { id, version: 3, data: '' }, { id, version: 3, data: 'a'.repeat(48_001) }]) assert.equal((await post('/notebooks/write', { version: 3, data: 'x', ...wrong })).status, 400);
});

test('refuses requests that it cannot read', async () => {
  const { ask, post } = await make();
  for (const bad of ['', '{', 'null', '[]', '"text"']) assert.equal((await post('/families', bad)).status, 400);
  assert.equal((await post('/relay', 'a'.repeat(70_000))).status, 413);
  for (const path of ['/nothing', '/families', '/constructor']) assert.equal((await ask(path)).status, 404);
});

test('answers only the sites that are allowed, and reports its health', async () => {
  const { ask } = await make();
  const allowed = async (origin: string, method = 'GET') => (await ask('/health', { method, headers: { origin } })).headers.get('access-control-allow-origin');
  assert.equal(await allowed('https://pocket.example'), 'https://pocket.example');
  assert.equal(await allowed('https://pocket.example', 'OPTIONS'), 'https://pocket.example');
  assert.equal(await allowed('https://other.example'), null);
  assert.deepEqual(await (await ask('/health')).json(), { ok: true, sponsor: network.sponsor.publicKey(), xlm: 50, usdc: 500_000, low: true });
});

test('a pretend passkey signs the way that the contracts expect', async () => {
  const made = await pretendPasskey();
  const again = await pretendPasskey(made.secret);
  assert.deepEqual(again.publicKey, made.publicKey);
  const challenge = new Uint8Array(32).fill(7);
  const a = await again.sign(challenge);
  const key = await crypto.subtle.importKey('raw', made.publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', a.clientDataJson));
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, a.signature, new Uint8Array([...a.authenticatorData, ...hash])));
  assert.equal(JSON.parse(new TextDecoder().decode(a.clientDataJson)).challenge, Buffer.from(challenge).toString('base64url'));
});
