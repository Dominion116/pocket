import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Address, Keypair, Operation, StrKey, xdr } from '@stellar/stellar-sdk';
import { pretendPasskey } from '../../web/src/stellar/pretend.ts';
import { buildApp } from '../src/app.ts';
import { Busy, Network, Refused } from '../src/network.ts';
import { Pocket, cents, contracts } from '../src/pocket.ts';

const id = (n: number) => StrKey.encodeContract(new Uint8Array(32).fill(n));
const [FAMILY, WALLET, STRANGER] = [id(1), id(2), id(3)];
const network = new Network(Keypair.random().secret());

/** A server whose network never leaves this file. It remembers what it was asked to send. */
async function make(answer: () => Promise<{ hash: string; value: unknown }> = async () => ({ hash: 'abc', value: 5n })) {
  const sent: xdr.Operation[] = [];
  const fake = Object.assign(Object.create(network) as Network, {
    submit: (op: xdr.Operation) => { sent.push(op); return answer(); },
    deploy: async () => ({ hash: 'abc', value: null }),
    balance: async () => 50.5,
  });
  const pocket = new Pocket(fake);
  const kindOf = pocket.kindOf.bind(pocket);
  pocket.kindOf = async (a) => (a === FAMILY ? 'family' : a === WALLET ? 'wallet' : a === STRANGER ? undefined : kindOf(a));
  const app = await buildApp(pocket, { origins: ['https://pocket.example'] });
  const post = async (url: string, payload: object) => { const r = await app.inject({ method: 'POST', url, payload }); return { status: r.statusCode, body: r.json() }; };
  return { app, sent, post };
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
  assert.equal((await post('/relay', { func: func(contracts.dollar, 'transfer'), auth: [byOld(WALLET)] })).status, 200);
  assert.equal((await post('/relay', { func: func(contracts.faucet, 'give'), auth: [] })).status, 200);
});

test('does not pay for anything else', async () => {
  const { post, sent } = await make();
  const upload = xdr.HostFunction.hostFunctionTypeUploadContractWasm(new Uint8Array(8)).toXdr('base64');
  for (const f of [func(STRANGER, 'fund'), func(contracts.dollar, 'set_admin'), func(contracts.dollar, 'mint'), upload, 'AAAA']) {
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
  const { status, body } = await post('/relay', { func: func(contracts.dollar, 'transfer'), auth: [] });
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

test('limits each visitor, and a visitor cannot pretend to be somebody else', async () => {
  const { app } = await make();
  const hit = (from: string) => app.inject({ method: 'POST', url: '/families', payload: {}, headers: { 'x-forwarded-for': from } });
  for (let i = 0; i < 10; i += 1) assert.equal((await hit(`10.0.0.${i}, 1.1.1.1`)).statusCode, 400);
  const last = await hit('10.0.0.99, 1.1.1.1');
  assert.equal(last.statusCode, 429);
  assert.equal(last.json().error, 'slow_down');
  assert.equal((await hit('10.0.0.1, 2.2.2.2')).statusCode, 400);
});

test('answers only the sites that are allowed, and reports its health', async () => {
  const { app } = await make();
  const from = (origin: string) => app.inject({ url: '/health', headers: { origin } });
  assert.equal((await from('https://pocket.example')).headers['access-control-allow-origin'], 'https://pocket.example');
  assert.equal((await from('https://other.example')).headers['access-control-allow-origin'], undefined);
  assert.deepEqual((await from('https://pocket.example')).json(), { ok: true, sponsor: network.sponsor.publicKey(), xlm: 50, low: true });
  assert.equal((await app.inject('/nothing')).statusCode, 404);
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
