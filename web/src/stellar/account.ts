/** Creates an account that a passkey controls on the Stellar test network, and asks it to approve a call. */
import { Account, Address, BASE_FEE, Keypair, Networks, Operation, TransactionBuilder, authorizeEntry, nativeToScVal, rpc, scValToNative, type xdr } from '@stellar/stellar-sdk';
import { askPasskey } from './passkey';
import testnet from './testnet.json';

const server = new rpc.Server('https://soroban-testnet.stellar.org');
const LEDGERS_VALID = 60; // An approval lasts for about five minutes.

/** Pays the network fees with free test money. It is made again on every visit, so no secret key is saved. */
let payer: Promise<Keypair> | null = null;
function getPayer() {
  payer ??= (async () => {
    const key = Keypair.random();
    await server.fundAddress(key.publicKey());
    return key;
  })();
  payer.catch(() => { payer = null; });
  return payer;
}

const build = (source: Account, op: xdr.Operation) =>
  new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET }).addOperation(op).setTimeout(120).build();

async function send(key: Keypair, op: xdr.Operation) {
  // Preparing the call runs it once without saving, so a refused approval stops here.
  const tx = await server.prepareTransaction(build(await server.getAccount(key.publicKey()), op));
  tx.sign(key);
  const sent = await server.sendTransaction(tx);
  if (sent.status === 'ERROR') throw new Error('The network did not accept the transaction.');
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error('The network could not confirm the transaction.');
  return { hash: sent.hash, value: done.returnValue ? scValToNative(done.returnValue) : undefined };
}

const callHello = (account: string, auth?: xdr.SorobanAuthorizationEntry[]) =>
  Operation.invokeContractFunction({ contract: testnet.hello, function: 'hello', args: [new Address(account).toScVal()], auth });

/** Puts a new account contract on the network and returns its address. */
export async function createAccount(publicKey: Uint8Array) {
  const key = await getPayer();
  const { hash, value } = await send(key, Operation.createCustomContract({
    address: new Address(key.publicKey()),
    wasmHash: Uint8Array.from(testnet.passkeyAccountWasm.match(/../g)!, (h) => parseInt(h, 16)),
    constructorArgs: [nativeToScVal(publicKey)],
  }));
  return { hash, address: String(value) };
}

/** Reads the public key that controls an account. */
export async function readSigner(address: string): Promise<Uint8Array> {
  const { result } = await server.queryContract<Uint8Array>(address, 'signer');
  return new Uint8Array(result);
}

/** Calls the hello contract as the passkey account. The network runs the call only if the passkey approves it. */
export async function sayHello(address: string, passkeyId: string) {
  const key = await getPayer();
  const trial = await server.simulateTransaction(build(await server.getAccount(key.publicKey()), callHello(address)));
  if (!rpc.Api.isSimulationSuccess(trial)) throw new Error('The network could not prepare the call.');
  const auth: xdr.SorobanAuthorizationEntry[] = [];
  for (const entry of trial.result?.auth ?? []) {
    auth.push(await authorizeEntry(entry, async (_, payload) => {
      const a = await askPasskey(passkeyId, payload);
      return { signatureScVal: nativeToScVal(
        { authenticator_data: a.authenticatorData, client_data_json: a.clientDataJson, signature: a.signature },
        { type: { authenticator_data: ['symbol', null], client_data_json: ['symbol', null], signature: ['symbol', null] } },
      ) };
    }, trial.latestLedger + LEDGERS_VALID, Networks.TESTNET));
  }
  const { hash, value } = await send(key, callHello(address, auth));
  return { hash, count: Number(value) };
}
