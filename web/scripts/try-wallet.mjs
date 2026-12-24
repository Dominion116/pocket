// Tries the child wallet on the Stellar test network with real transfers of test XLM.
// It makes a new wallet, checks the rules one by one and stops with an error if any rule fails.
// Run it with: node scripts/try-wallet.mjs
import { createHash, createSign, generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Address, Asset, BASE_FEE, Keypair, Networks, Operation, TransactionBuilder, authorizeEntry, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';

const { pocketAccountWasm } = JSON.parse(readFileSync(new URL('../src/stellar/testnet.json', import.meta.url), 'utf8'));
const server = new rpc.Server('https://soroban-testnet.stellar.org');
const token = Asset.native().contractId(Networks.TESTNET);
const payer = Keypair.random();
const coins = (n) => nativeToScVal(BigInt(n) * 10_000_000n, { type: 'i128' });
const sha256 = (b) => createHash('sha256').update(b).digest();
const ORDER = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;

/** Signs like a passkey, but with a key that lives only in this script. */
function pretendPasskey() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  return {
    publicKey: new Uint8Array(publicKey.export({ type: 'spki', format: 'der' }).subarray(-65)),
    sign(payload) {
      const client = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: Buffer.from(payload).toString('base64url'), origin: 'http://localhost', crossOrigin: false }));
      const data = Buffer.concat([sha256('localhost'), Buffer.from([0x1d, 0, 0, 0, 1])]);
      const raw = createSign('SHA256').update(Buffer.concat([data, sha256(client)])).sign({ key: privateKey, dsaEncoding: 'ieee-p1363' });
      let s = BigInt(`0x${raw.subarray(32).toString('hex')}`);
      if (s > ORDER / 2n) s = ORDER - s;
      const signature = Buffer.concat([raw.subarray(0, 32), Buffer.from(s.toString(16).padStart(64, '0'), 'hex')]);
      const key = ['symbol', null];
      return nativeToScVal(
        { authenticator_data: new Uint8Array(data), client_data_json: new Uint8Array(client), signature: new Uint8Array(signature) },
        { type: { authenticator_data: key, client_data_json: key, signature: key } },
      );
    },
  };
}
const child = pretendPasskey();
const parent = pretendPasskey();
const approvals = {
  child: (p) => ['Child', child.sign(p)],
  parent: (p) => ['Parent', parent.sign(p)],
  both: (p) => ['Both', child.sign(p), parent.sign(p)],
  'child posing as parent': (p) => ['Parent', child.sign(p)],
};

const build = async (op) => new TransactionBuilder(await server.getAccount(payer.publicKey()), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET }).addOperation(op).setTimeout(120).build();
async function send(op) {
  const draft = await build(op);
  const run = await server.simulateTransaction(draft);
  // The main message only says that approval failed. The log says which rule refused it.
  if (rpc.Api.isSimulationError(run)) throw Object.assign(new Error(run.error), { log: run.events ?? [] });
  const tx = rpc.assembleTransaction(draft, run).build();
  const instructions = Number(run.transactionData.build().resources.instructions);
  tx.sign(payer);
  const { hash, status } = await server.sendTransaction(tx);
  if (status === 'ERROR') throw new Error(`The network refused ${hash}.`);
  const done = await server.pollTransaction(hash, { attempts: 40 });
  if (done.status !== 'SUCCESS') throw new Error(`${hash} ended as ${done.status}.`);
  return { hash, value: done.returnValue && scValToNative(done.returnValue), instructions };
}
async function asWallet(contract, name, args, who) {
  const op = (auth) => Operation.invokeContractFunction({ contract, function: name, args, auth });
  const trial = await server.simulateTransaction(await build(op()));
  if (!rpc.Api.isSimulationSuccess(trial)) throw new Error(trial.error);
  const auth = await Promise.all(trial.result.auth.map((entry) => authorizeEntry(entry, async (_, payload) => {
    const [kind, ...signatures] = approvals[who](payload);
    return { signatureScVal: xdr.ScVal.scvVec([nativeToScVal(kind, { type: 'symbol' }), ...signatures]) };
  }, trial.latestLedger + 60, Networks.TESTNET)));
  return send(op(auth));
}

const computeKey = xdr.LedgerKey.configSetting(new xdr.LedgerKeyConfigSetting({ configSettingId: xdr.ConfigSettingId.configSettingContractComputeV0 }));
const setting = (await server.getLedgerEntries(computeKey)).entries[0].val; // This is the network's limit for one transaction.
const limit = BigInt(JSON.stringify(setting, (_, v) => (typeof v === 'bigint' ? String(v) : v)).match(/tx_?max_?instructions"?:\s*"?(\d+)/i)[1]);
let failures = 0;
const say = (good, text, extra = '') => { if (!good) failures += 1; console.log(good ? 'PASS' : 'FAIL', text, extra); };
const allowed = async (text, work) => { try { const r = await work(); say(true, text, r.hash); return r; } catch (e) { say(false, text, String(e.message).slice(0, 400)); } };
const refused = async (text, code, work) => {
  try { await work(); say(false, text, 'It was allowed.'); } catch (e) {
    const log = JSON.stringify(e.log ?? [], (_, v) => (typeof v === 'bigint' ? String(v) : v));
    // A wrong signature stops the network's own check, so that refusal has no code from the wallet.
    const seen = log.match(/"error":\{"contract":(\d+)\}/)?.[1] ?? (log.includes('"error":{"crypto"') ? 'signature' : e.message);
    say(String(seen) === String(code), text, `(${code === 'signature' ? 'wrong signature' : `error ${code}`}${String(seen) === String(code) ? '' : `, but the network said ${seen}`})`);
  }
};

await server.fundAddress(payer.publicKey());
const [shop, kofi] = [Keypair.random().publicKey(), Keypair.random().publicKey()];
await server.fundAddress(shop);
await server.fundAddress(kofi);
const made = await send(Operation.createCustomContract({
  address: new Address(payer.publicKey()),
  wasmHash: Uint8Array.from(Buffer.from(pocketAccountWasm, 'hex')),
  constructorArgs: [nativeToScVal(child.publicKey), nativeToScVal(parent.publicKey), new Address(token).toScVal(), coins(5), xdr.ScVal.scvVoid()],
}));
const wallet = String(made.value);
console.log('The wallet is', wallet);
await send(Operation.invokeContractFunction({ contract: token, function: 'transfer', args: [new Address(payer.publicKey()).toScVal(), new Address(wallet).toScVal(), coins(100)] }));

const pay = (to, amount, who) => asWallet(token, 'transfer', [new Address(wallet).toScVal(), new Address(to).toScVal(), coins(amount)], who);
const change = (name, args, who) => asWallet(wallet, name, args, who);
const read = async () => (await server.queryContract(wallet, 'wallet')).result;
const balance = async (id) => Number((await server.queryContract(token, 'balance', { id })).result / 10_000_000n);

await refused('A child cannot pay somebody new.', 6, () => pay(shop, 1, 'child'));
await refused('A child cannot approve a payee.', 5, () => change('allow', [new Address(shop).toScVal()], 'child'));
await refused('A child cannot sign as the parent.', 'signature', () => change('allow', [new Address(shop).toScVal()], 'child posing as parent'));
await allowed('A parent can approve a payee.', () => change('allow', [new Address(shop).toScVal()], 'parent'));
const paid = await allowed('A child can pay an approved payee.', () => pay(shop, 3, 'child'));
await refused('A child cannot go over the daily limit.', 7, () => pay(shop, 3, 'child'));
await allowed('A parent and a child can go over the limit together.', () => pay(shop, 3, 'both'));
await allowed('A parent can pay somebody new.', () => pay(kofi, 1, 'parent'));
await allowed('A parent can freeze the wallet.', () => change('freeze', [], 'parent'));
await refused('A child cannot use a frozen wallet.', 4, () => pay(shop, 1, 'child'));
await refused('A child cannot unfreeze the wallet.', 4, () => change('unfreeze', [], 'child'));
await allowed('A parent can unfreeze the wallet.', () => change('unfreeze', [], 'parent'));

const now = await read();
say(now.spent_today === 70_000_000n && now.frozen === false && now.payees.length === 1, 'The wallet remembers what was spent and who was approved.');
const left = await balance(wallet);
say(left === 93, 'The balance is right.', `(${left} XLM)`);
if (paid) console.log('A child payment used', paid.instructions.toLocaleString('en-US'), 'instructions. One transaction can use up to', limit.toLocaleString('en-US') + '.');
console.log(failures ? `${failures} checks failed.` : 'Every check passed.');
process.exit(failures ? 1 : 0);
