/**
 * Tries a running server on the test network, in the same way that the app will use it.
 * Run it with: npm run try -- http://localhost:8787
 */
import { Account, Operation, TransactionBuilder, authorizeEntry, nativeToScVal, rpc, xdr } from '@stellar/stellar-sdk';
import { pretendPasskey, type PretendKey } from '../../web/src/stellar/pretend.ts';
import { NETWORK, RPC_URL } from '../src/network.ts';
import { address, cents, contracts, text } from '../src/pocket.ts';

const url = (process.argv[2] ?? 'http://localhost:8787').replace(/\/$/, '');
const network = new rpc.Server(RPC_URL);
let failures = 0;
const say = (good: boolean, what: string, extra: unknown = '') => { if (!good) failures += 1; console.log(good ? 'PASS' : 'FAIL', what, extra); };
const ask = async (path: string, body?: object) => {
  const r = await fetch(url + path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() as Record<string, any> };
};
const key = (k: PretendKey) => Buffer.from(k.publicKey).toString('base64url');
const field: ['symbol', null] = ['symbol', null];
const hostFunction = (op: xdr.Operation) => (op.body as xdr.OperationBodyInvokeHostFunction).invokeHostFunctionOp.hostFunction.toXdr('base64');

const health = await ask('/health');
say(health.body.ok === true, 'The server is healthy.', `(${health.body.xlm} test XLM)`);
const sponsor = String(health.body.sponsor);

/** Prepares a call, signs it with a pretend passkey and returns what the app would send. */
async function prepare(contract: string, name: string, args: xdr.ScVal[], signer: PretendKey, kind?: 'Child' | 'Parent') {
  const op = Operation.invokeContractFunction({ contract, function: name, args });
  const run = await network.simulateTransaction(new TransactionBuilder(new Account(sponsor, '0'), { fee: '100', networkPassphrase: NETWORK }).addOperation(op).setTimeout(60).build());
  if (!rpc.Api.isSimulationSuccess(run)) throw new Error('The call could not be prepared.');
  const auth = await Promise.all((run.result?.auth ?? []).map((entry) => authorizeEntry(entry, async (_, payload) => {
    const a = await signer.sign(payload);
    const signature = nativeToScVal({ authenticator_data: a.authenticatorData, client_data_json: a.clientDataJson, signature: a.signature }, { type: { authenticator_data: field, client_data_json: field, signature: field } });
    return { signatureScVal: kind ? xdr.ScVal.scvVec([nativeToScVal(kind, { type: 'symbol' }), signature]) : signature };
  }, run.latestLedger + 60, NETWORK)));
  return { func: hostFunction(op), auth: auth.map((a) => a.toXdr('base64')) };
}
const balance = async (id: string) => Number((await network.queryContract<bigint>(contracts.usdc, 'balance', { id })).result) / 1e7;

// A family from nothing.
const [parentKey, childKey] = await Promise.all([pretendPasskey(), pretendPasskey()]);
let from = Date.now();
const made = await ask('/families', { parentKey: key(parentKey) });
say(made.status === 200, 'The server creates a family.', `(${((Date.now() - from) / 1000).toFixed(1)} seconds)`);
const { parent, family } = made.body as { parent: string; family: string };
const child = await ask('/wallets', { childKey: key(childKey), parentKey: key(parentKey), family, dailyLimit: 500 });
const wallet = String(child.body.wallet);
say(child.status === 200, 'The server creates a wallet for a child.', wallet);
const add = await prepare(family, 'add_child', [address(wallet)], parentKey);
const added = await ask('/relay', add);
say(added.status === 200, 'A parent adds the child, and the server pays the fee.', added.body.hash);
say((await ask('/relay', add)).status === 422, 'The same approval cannot be used twice.');
const wrong = await prepare(family, 'add_child', [address(family)], childKey);
say((await ask('/relay', wrong)).status === 422, 'A child cannot sign as the parent.');
const gave = await ask('/usdc', { family, amount: 2_000 });
say(gave.status === 200 && (await balance(family)) === 20, 'The server gives a family 20 USDC.', gave.body.hash);
say((await ask('/usdc', { family: wallet, amount: 100 })).status === 422, 'The server gives USDC only to families.');
say((await ask('/usdc', { family, amount: 5_001 })).status === 400, 'The server gives no more than 50 USDC at a time.');
const moved = await ask('/relay', await prepare(family, 'withdraw', [address(wallet), cents(500)], parentKey));
say(moved.status === 200 && (await balance(wallet)) === 5, 'The parent sends the child 5 USDC from the pot.');
const pay = await ask('/relay', await prepare(contracts.usdc, 'transfer', [address(wallet), address(parent), cents(100)], childKey, 'Child'));
say(pay.status === 422 && pay.body.by === 'wallet' && pay.body.number === 6, 'The answer explains that a payee is new.', JSON.stringify(pay.body));
const missing = await ask('/relay', { func: (await prepare(family, 'create_goal', [address(wallet), text('Boots'), cents(100)], childKey, 'Child')).func, auth: [] });
say(missing.status === 422, 'A call without its approval is refused.', missing.body.message);
const foreign = await ask('/relay', { func: hostFunction(Operation.invokeContractFunction({ contract: contracts.usdc, function: 'mint', args: [address(wallet), cents(1)] })), auth: [] });
say(foreign.status === 422, 'The server does not pay for other calls.');

// Two demo families at once, because several people might press the button together.
from = Date.now();
const demos = await Promise.all([ask('/demo', {}), ask('/demo', {})]);
say(demos.every((d) => d.status === 200), 'The server makes two demo families at once.', `(${((Date.now() - from) / 1000).toFixed(1)} seconds)`);
for (const { status, body } of demos) {
  if (status !== 200) { console.log(body); continue; }
  const now = (await network.queryContract<any>(body.family, 'family')).result;
  const [amara, tobi] = body.children;
  const [a, chores] = await Promise.all([network.queryContract<any>(body.family, 'child', { child: amara.address }), network.queryContract<any>(body.family, 'chores')]);
  const [has, his] = await Promise.all([balance(amara.address), balance(tobi.address)]);
  say(has === 24 && his === 8.5 && now.saved === 300_000_000n && now.pot === 640_000_000n, 'The money in the demo family is right.', `(Amara has ${has}, Tobi has ${his} and the pot has ${Number(now.pot) / 1e7})`);
  say(a.result.goals.length === 2 && a.result.badges.length === 1 && a.result.streak === 1 && chores.result.length === 3 && chores.result.filter((c: { submitted: boolean }) => c.submitted).length === 1, 'The demo family has goals, a badge, a streak and chores.');
  const amaraKey = await pretendPasskey(amara.secret);
  const paid = await ask('/relay', await prepare(contracts.usdc, 'transfer', [address(amara.address), address(body.payees[0].address), cents(300)], amaraKey, 'Child'));
  say(paid.status === 200, 'Amara can pay the corner shop with the key from the demo.', paid.body.hash ?? JSON.stringify(paid.body));
}
console.log(failures ? `${failures} checks failed.` : 'Every check passed.');
process.exit(failures ? 1 : 0);
