/** Knows Pocket's own contracts: how to create them, and which calls the server is willing to pay for. */
import { createHash, randomBytes } from 'node:crypto';
import { Address, Operation, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import { lessons } from '../../web/src/app/lessons.ts';
import contracts from '../../web/src/stellar/testnet.json' with { type: 'json' };
import { address } from './address.ts';
import { Network, Refused, type Sent } from './network.ts';
import type { Treasury } from './treasury.ts';

export { address, contracts };
export type Kind = 'parent' | 'wallet' | 'family' | 'dollar' | 'hello';

export const bytes = (b: Uint8Array) => nativeToScVal(new Uint8Array(b));
/** Turns whole cents into the seven decimal places that Stellar uses. */
export const cents = (n: number) => nativeToScVal(BigInt(n) * 100_000n, { type: 'i128' });
export const u32 = (n: number) => nativeToScVal(n, { type: 'u32' });
export const u64 = (n: number) => nativeToScVal(BigInt(n), { type: 'u64' });
export const text = (s: string) => nativeToScVal(s, { type: 'string' });
/** The family contract keeps this hash of the lesson's number and its three right answers. */
export const answers = (lesson: number) => bytes(createHash('sha256').update(Uint8Array.from([lesson, ...lessons[lesson].questions.map((q) => q.right)])).digest());

const byWasm: Record<string, Kind> = { [contracts.passkeyAccountWasm]: 'parent', [contracts.pocketAccountWasm]: 'wallet', [contracts.pocketFamilyWasm]: 'family' };
/** Shared contracts, with the only functions that the server pays for. */
const shared: Record<string, { kind: Kind; only: string[] }> = {
  [contracts.usdc]: { kind: 'dollar', only: ['transfer'] },
  // Families that were made before 26 December 2026 still use Pocket's own demo dollar.
  [contracts.oldDollar]: { kind: 'dollar', only: ['transfer'] },
  [contracts.hello]: { kind: 'hello', only: ['hello'] },
};

export class Pocket {
  readonly network: Network;
  readonly treasury: Treasury;
  private kinds = new Map<string, Kind>();
  constructor(network: Network, treasury: Treasury) { this.network = network; this.treasury = treasury; }

  /** Says which of Pocket's contracts an address is, or returns nothing for anything else. */
  async kindOf(id: string): Promise<Kind | undefined> {
    const known = shared[id]?.kind ?? this.kinds.get(id);
    if (known) return known;
    const key = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({ contract: new Address(id).toScAddress(), key: xdr.ScVal.scvLedgerKeyContractInstance(), durability: xdr.ContractDataDurability.persistent }));
    const [found] = (await this.network.rpc.getLedgerEntries(key)).entries;
    if (found?.val.type !== 'contractData' || found.val.contractData.val.type !== 'scvContractInstance') return undefined;
    const { executable } = found.val.contractData.val.instance;
    const kind = executable.type === 'contractExecutableWasm' ? byWasm[Buffer.from(executable.wasmHash.value).toString('hex')] : undefined;
    if (kind) {
      if (this.kinds.size > 5_000) this.kinds.clear();
      this.kinds.set(id, kind); // None of these contracts can replace their own code, so the answer never changes.
    }
    return kind;
  }

  /** Sends a call that somebody has already approved. `func` and `auth` are XDR in base64. */
  async relay(func: string, auth: string[]): Promise<Sent> {
    let call: xdr.HostFunction;
    let entries: xdr.SorobanAuthorizationEntry[];
    try {
      call = xdr.HostFunction.fromXdr(func, 'base64');
      entries = auth.map((a) => xdr.SorobanAuthorizationEntry.fromXdr(a, 'base64'));
    } catch {
      throw new Refused('The server could not read this call.');
    }
    if (call.type !== 'hostFunctionTypeInvokeContract') throw new Refused('The server pays only for calls to contracts.');
    const { contractAddress, functionName } = call.invokeContract;
    const id = Address.fromScAddress(contractAddress).toString();
    const kind = id.startsWith('C') ? await this.kindOf(id) : undefined;
    const name = String(scValToNative(xdr.ScVal.scvSymbol(functionName)));
    if (!kind || (shared[id] && !shared[id].only.includes(name))) throw new Refused('The server pays only for calls to Pocket.');
    for (const { credentials } of entries) {
      // Any other kind of approval could borrow the authority of the server's own accounts.
      const signer = credentials.type === 'sorobanCredentialsAddressV2' ? credentials.addressV2 : credentials.type === 'sorobanCredentialsAddress' ? credentials.address : undefined;
      if (!signer || this.network.owns(Address.fromScAddress(signer.address).toString())) throw new Refused('The server does not accept this kind of approval.');
    }
    return this.network.submit(Operation.invokeHostFunction({ func: call, auth: entries }));
  }

  /** Creates the parent's own address and the family contract. */
  async createFamily(parentKey: Uint8Array) {
    const salts = [randomBytes(32), randomBytes(32)];
    const [parent, family] = salts.map((s) => this.network.addressOf(s));
    await Promise.all([
      this.network.deploy(contracts.passkeyAccountWasm, salts[0], [bytes(parentKey)]),
      this.network.deploy(contracts.pocketFamilyWasm, salts[1], [address(parent), address(contracts.usdc), xdr.ScVal.scvVec(lessons.map((_, i) => answers(i)))]),
    ]);
    return { parent, family };
  }

  /** Creates a child's wallet. The parent still has to add it to the family. */
  async createWallet(childKey: Uint8Array, parentKey: Uint8Array, family: string, dailyLimit: number) {
    const salt = randomBytes(32);
    await this.network.deploy(contracts.pocketAccountWasm, salt, [bytes(childKey), bytes(parentKey), address(contracts.usdc), cents(dailyLimit), address(family)]);
    return { wallet: this.network.addressOf(salt) };
  }
}
