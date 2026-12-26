// Shared helpers for the scripts that try the contracts on the Stellar test network.
import { createHash, createSign, generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Address, Asset, BASE_FEE, Keypair, Networks, Operation, TransactionBuilder, authorizeEntry, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';

export const contracts = JSON.parse(readFileSync(new URL('../src/stellar/testnet.json', import.meta.url), 'utf8'));
export const server = new rpc.Server('https://soroban-testnet.stellar.org');
export const payer = Keypair.random();
export const sha256 = (b) => createHash('sha256').update(b).digest();
export const address = (id) => new Address(id).toScVal();
export const coins = (n) => nativeToScVal(BigInt(Math.round(n * 100)) * 100_000n, { type: 'i128' });
const text = (value) => JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? String(v) : v));
const ORDER = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;

/** Signs like a passkey, but with a key that lives only in the script. */
export function pretendPasskey() {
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
/** Wraps signatures the way that a child's wallet expects them. The kind is Child, Parent or Both. */
export const approval = (kind, ...signatures) => xdr.ScVal.scvVec([nativeToScVal(kind, { type: 'symbol' }), ...signatures]);

const build = async (op) => new TransactionBuilder(await server.getAccount(payer.publicKey()), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET }).addOperation(op).setTimeout(120).build();
async function simulate(op) {
  const draft = await build(op);
  const run = await server.simulateTransaction(draft);
  // The main message only says that approval failed. The log says which rule refused it.
  if (rpc.Api.isSimulationError(run)) throw Object.assign(new Error(run.error), { log: run.events ?? [] });
  return { draft, run };
}
async function send(op) {
  const { draft, run } = await simulate(op);
  const tx = rpc.assembleTransaction(draft, run).build();
  const instructions = Number(run.transactionData.build().resources.instructions);
  tx.sign(payer);
  const { hash, status } = await server.sendTransaction(tx);
  if (status === 'ERROR') throw new Error(`The network refused ${hash}.`);
  const done = await server.pollTransaction(hash, { attempts: 40 });
  if (done.status !== 'SUCCESS') throw new Error(`${hash} ended as ${done.status}.`);
  return { hash, value: done.returnValue && scValToNative(done.returnValue), instructions };
}
/** Buys testnet USDC for the script's own account with free test XLM, on the test network's exchange. */
export async function buyUsdc(amount) {
  const usdc = new Asset('USDC', contracts.usdcIssuer);
  const tx = new TransactionBuilder(await server.getAccount(payer.publicKey()), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.changeTrust({ asset: usdc }))
    .addOperation(Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: '5000', destination: payer.publicKey(), destAsset: usdc, destAmount: String(amount), path: [] }))
    .setTimeout(120).build();
  tx.sign(payer);
  const { hash } = await server.sendTransaction(tx);
  const done = await server.pollTransaction(hash, { attempts: 40 });
  if (done.status !== 'SUCCESS') throw new Error('The test network could not sell USDC.');
  return { hash };
}
/** Puts a new copy of a contract on the network and returns its address. */
export async function deploy(wasm, constructorArgs) {
  const made = await send(Operation.createCustomContract({ address: new Address(payer.publicKey()), wasmHash: Uint8Array.from(Buffer.from(wasm, 'hex')), constructorArgs }));
  return String(made.value);
}
/** Calls a contract. `sign` turns the data to approve into a signature. Leave it out when nobody has to approve. */
export async function call(contract, name, args, sign) {
  const op = (auth) => Operation.invokeContractFunction({ contract, function: name, args, auth });
  if (!sign) return send(op());
  const { run } = await simulate(op());
  const auth = await Promise.all(run.result.auth.map((entry) => authorizeEntry(entry, async (_, payload) => ({ signatureScVal: sign(payload) }), run.latestLedger + 60, Networks.TESTNET)));
  return send(op(auth));
}
export const read = async (contract, name, args) => (await server.queryContract(contract, name, args)).result;

const computeKey = xdr.LedgerKey.configSetting(new xdr.LedgerKeyConfigSetting({ configSettingId: xdr.ConfigSettingId.configSettingContractComputeV0 }));
/** The most instructions that the network accepts in one transaction. */
export async function instructionLimit() {
  const setting = (await server.getLedgerEntries(computeKey)).entries[0].val;
  return BigInt(text(setting).match(/tx_?max_?instructions"?:\s*"?(\d+)/i)[1]);
}

let failures = 0;
export const say = (good, what, extra = '') => { if (!good) failures += 1; console.log(good ? 'PASS' : 'FAIL', what, extra); };
export const allowed = async (what, work) => { try { const r = await work(); say(true, what, r.hash); return r; } catch (e) { say(false, what, String(e.message).slice(0, 400)); } };
/** Passes only if the call is refused for the right reason, which is a contract's error number or "signature". */
export const refused = async (what, code, work) => {
  try { await work(); say(false, what, 'It was allowed.'); } catch (e) {
    const log = text(e.log ?? []);
    // A wrong signature stops the network's own check, so that refusal has no number from a contract.
    const seen = log.match(/"error":\{"contract":(\d+)\}/)?.[1] ?? (log.includes('"error":{"crypto"') ? 'signature' : e.message);
    const good = String(seen) === String(code);
    say(good, what, `(${code === 'signature' ? 'wrong signature' : `error ${code}`}${good ? '' : `, but the network said ${seen}`})`);
  }
};
export const finish = () => { console.log(failures ? `${failures} checks failed.` : 'Every check passed.'); process.exit(failures ? 1 : 0); };
