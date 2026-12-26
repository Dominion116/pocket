/** Sends transactions to the Stellar test network and pays for them. Nothing in this file knows about families. */
import { createHash } from 'node:crypto';
import { Account, Address, Networks, Operation, SorobanDataBuilder, StrKey, TransactionBuilder, Keypair, authorizeEntry, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';

export const RPC_URL = 'https://soroban-testnet.stellar.org';
export const NETWORK = Networks.TESTNET;
export const CHANNELS = 20;
const FEE = 1_000; // This is the price per operation in stroops. The network charges less when it is quiet.
const MOST_FEE = 20_000_000n; // One call may never cost more than 2 XLM.
const LEDGERS_VALID = 60;
const ATTEMPTS = 6;

export type Auth = xdr.SorobanAuthorizationEntry;
export type Sent = { hash: string; value: unknown };
/** The value is XDR in base64, so that it can travel between two parts of the server. */
export type Attempt = { hash: string; value?: string };
/** Turns the data to approve into a signature that the account's contract understands. */
export type Sign = (payload: Uint8Array) => Promise<xdr.ScVal>;

/** The call broke a rule, so sending it again will not help. */
export class Refused extends Error {
  /** `contract` and `number` say which contract refused the call and why, if a contract did. */
  readonly contract: string | undefined;
  readonly number: number | undefined;
  constructor(message: string, contract?: string, number?: number) {
    super(message);
    this.contract = contract;
    this.number = number;
  }
}
/** The network could not take the transaction right now. */
export class Busy extends Error {}

/** Finds the first contract that reported an error. Later errors only repeat it. */
export function readError(events: xdr.DiagnosticEvent[]): { contract?: string; number?: number } {
  for (const { event } of events) {
    const [name, error] = (event.body as { v0: { topics: xdr.ScVal[] } }).v0.topics;
    if (name?.type !== 'scvSymbol' || String(scValToNative(name)) !== 'error' || error?.type !== 'scvError') continue;
    if (error.error.type === 'sceContract' && event.contractId) return { contract: StrKey.encodeContract(event.contractId.value), number: error.error.contractCode };
  }
  return {};
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export class Network {
  readonly rpc = new rpc.Server(RPC_URL);
  readonly sponsor: Keypair;
  /**
   * An account can have only one transaction waiting at a time. Each transaction therefore starts from one of these
   * accounts, and the sponsor wraps it and pays the fee. Their keys come from the sponsor's key, so there is only one
   * secret to look after.
   */
  readonly channels: Keypair[];
  private busy = new Set<number>();

  constructor(secret: string) {
    this.sponsor = Keypair.fromSecret(secret);
    this.channels = Array.from({ length: CHANNELS }, (_, i) => Keypair.fromRawEd25519Seed(createHash('sha256').update(`${secret}:channel:${i}`).digest()));
  }

  /** Says whether an account belongs to this server. Nobody else may use such an account in an approval. */
  owns(address: string) {
    return [this.sponsor, ...this.channels].some((k) => k.publicKey() === address);
  }

  async balance(): Promise<number> {
    const key = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId: this.sponsor.xdrAccountId() }));
    const [found] = (await this.rpc.getLedgerEntries(key)).entries;
    return found?.val.type === 'account' ? Number(found.val.account.balance) / 1e7 : 0;
  }

  /** Runs a call without saving it, and returns the approvals that it needs. */
  async approvalsFor(op: xdr.Operation, from = this.sponsor.publicKey()): Promise<{ auth: Auth[]; until: number }> {
    const run = await this.simulate(new Account(from, '0'), op);
    return { auth: run.result?.auth ?? [], until: run.latestLedger + LEDGERS_VALID };
  }

  /** Calls a contract. `sign` is needed when an account has to approve the call. */
  async call(contract: string, name: string, args: xdr.ScVal[], sign?: Sign): Promise<Sent> {
    const op = (auth: Auth[]) => Operation.invokeContractFunction({ contract, function: name, args, auth });
    if (!sign) return this.submit(op([]));
    const { auth, until } = await this.approvalsFor(op([]));
    return this.submit(op(await Promise.all(auth.map((entry) => authorizeEntry(entry, async (_, payload) => ({ signatureScVal: await sign(payload) }), until, NETWORK)))));
  }

  /** The address that a contract will have, so that others can refer to it before it exists. */
  addressOf(salt: Uint8Array): string {
    const preimage = xdr.HashIdPreimage.envelopeTypeContractId(new xdr.HashIdPreimageContractId({
      networkId: new xdr.Hash(createHash('sha256').update(NETWORK).digest()),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(new xdr.ContractIdPreimageFromAddress({ address: new Address(this.sponsor.publicKey()).toScAddress(), salt: salt })),
    }));
    return StrKey.encodeContract(createHash('sha256').update(preimage.toXdr()).digest());
  }

  /** Puts a new copy of a contract on the network. The sponsor approves it, so the address does not depend on the channel. */
  async deploy(wasm: string, salt: Uint8Array, constructorArgs: xdr.ScVal[]): Promise<Sent> {
    const op = Operation.createCustomContract({ address: new Address(this.sponsor.publicKey()), wasmHash: Uint8Array.from(Buffer.from(wasm, 'hex')), salt, constructorArgs });
    const from = new Account(this.channels[0].publicKey(), '0');
    const run = await this.simulate(from, op);
    const auth = await Promise.all((run.result?.auth ?? []).map((entry) => authorizeEntry(entry, this.sponsor, run.latestLedger + LEDGERS_VALID, NETWORK)));
    return this.submit(Operation.createCustomContract({ address: new Address(this.sponsor.publicKey()), wasmHash: Uint8Array.from(Buffer.from(wasm, 'hex')), salt, constructorArgs, auth }));
  }

  /** Sends a call, pays its fee and waits until the network has confirmed it. */
  async submit(op: xdr.Operation): Promise<Sent> {
    for (let tries = 0; tries < ATTEMPTS; tries += 1) {
      const channel = await this.takeChannel();
      try {
        const done = await this.attempt(channel, op);
        if (done) return { hash: done.hash, value: done.value && scValToNative(xdr.ScVal.fromXdr(done.value, 'base64')) };
      } finally {
        this.busy.delete(channel);
      }
      await wait(500);
    }
    throw new Busy('The network is busy. Please try again in a moment.');
  }

  /** Tries once to send a call from one channel. It returns nothing if the call was not accepted and can be sent again. */
  async attempt(channel: number, op: xdr.Operation): Promise<Attempt | undefined> {
    const from = this.channels[channel];
    const given = op.body.type === 'invokeHostFunction' ? op.body.invokeHostFunctionOp.auth.length : 0;
    const account = await this.rpc.getAccount(from.publicKey());
    const run = await this.simulate(account, op);
    // The network lists what is missing when a call arrives without approvals. The server must never fill that in.
    if (!given && run.result?.auth.length) throw new Refused('This call needs an approval that was not included.');
    if (BigInt(run.minResourceFee) > MOST_FEE) throw new Refused('This call costs more than the server is allowed to pay.');

    const inner = rpc.assembleTransaction(build(account, op), run).setSorobanData(withRoom(run)).build();
    inner.sign(from);
    const tx = TransactionBuilder.buildFeeBumpTransaction(this.sponsor, String(FEE), inner, NETWORK);
    tx.sign(this.sponsor);
    const sent = await this.rpc.sendTransaction(tx);
    if (sent.status === 'ERROR') {
      const why = JSON.stringify(sent.errorResult ?? '', (_, v) => (typeof v === 'bigint' ? String(v) : v));
      if (/insufficient_?balance/i.test(why)) throw new Error('The sponsor has run out of test XLM.');
      console.warn('The network turned a transaction away. Trying another channel.', why.slice(0, 300));
      return undefined; // Another copy of the server probably used the same channel.
    }
    if (sent.status === 'TRY_AGAIN_LATER') return undefined;

    const done = await this.rpc.pollTransaction(sent.hash, { attempts: 40, sleepStrategy: () => 1_000 });
    if (done.status === rpc.Api.GetTransactionStatus.SUCCESS) return { hash: sent.hash, value: done.returnValue?.toXdr('base64') };
    // An unconfirmed transaction might still go through, so sending it again could do the same thing twice.
    if (done.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw new Busy('The network has not confirmed the transaction yet.');
    throw new Busy('Something else changed at the same moment, so the call did not go through. Please try again.');
  }

  /** Sends ordinary operations that do not call a contract. The sponsor signs them and pays the fee. */
  async submitClassic(ops: xdr.Operation[]): Promise<void> {
    const channel = await this.takeChannel();
    try {
      const from = this.channels[channel];
      const draft = new TransactionBuilder(await this.rpc.getAccount(from.publicKey()), { fee: String(FEE), networkPassphrase: NETWORK });
      for (const op of ops) draft.addOperation(op);
      const inner = draft.setTimeout(60).build();
      inner.sign(from, this.sponsor);
      const tx = TransactionBuilder.buildFeeBumpTransaction(this.sponsor, String(FEE), inner, NETWORK);
      tx.sign(this.sponsor);
      const sent = await this.rpc.sendTransaction(tx);
      if (sent.status !== 'PENDING') throw new Busy('The network could not take this right now. Please try again in a moment.');
      const done = await this.rpc.pollTransaction(sent.hash, { attempts: 40, sleepStrategy: () => 1_000 });
      if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Busy('The network did not complete this. Please try again in a moment.');
    } finally {
      this.busy.delete(channel);
    }
  }

  private async simulate(source: Account, op: xdr.Operation) {
    const run = await this.rpc.simulateTransaction(build(source, op));
    if (rpc.Api.isSimulationError(run)) {
      const { contract, number } = readError(run.events ?? []);
      throw new Refused(number === undefined ? 'The network refused this call.' : 'A contract refused this call.', contract, number);
    }
    if (rpc.Api.isSimulationRestore(run)) throw new Refused('This contract has not been used for a long time, so the network has archived it.');
    return run;
  }

  private async takeChannel(): Promise<number> {
    for (let tries = 0; tries < 150; tries += 1) {
      const free = [...this.channels.keys()].filter((i) => !this.busy.has(i));
      if (free.length) {
        const pick = free[Math.floor(Math.random() * free.length)];
        this.busy.add(pick);
        return pick;
      }
      await wait(200);
    }
    throw new Busy('The server is busy. Please try again in a moment.');
  }
}

/** Building moves an account's sequence number forward, so this works on a copy. */
const build = (source: Account, op: xdr.Operation) => new TransactionBuilder(new Account(source.accountId(), source.sequenceNumber()), { fee: String(FEE), networkPassphrase: NETWORK }).addOperation(op).setTimeout(60).build();

/** Adds some room to the resources, because another call may make the same data a little larger first. Unused fees are returned. */
function withRoom(run: rpc.Api.SimulateTransactionSuccessResponse) {
  const data = run.transactionData.build();
  const { instructions, diskReadBytes, writeBytes } = data.resources;
  return new SorobanDataBuilder(data)
    .setResources(Math.ceil(Number(instructions) * 1.25), Number(diskReadBytes) + 1_000, Number(writeBytes) + 1_000)
    .setResourceFee((BigInt(run.minResourceFee) * 14n) / 10n + 100_000n)
    .build();
}
