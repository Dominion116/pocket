/**
 * Holds the USDC that Pocket gives to new families. It is Circle's USDC on the Stellar test network, which has no real
 * value. Circle's own faucet gives very little at a time, so the treasury buys more on the test network's exchange with
 * test XLM, which is free.
 */
import { Asset, Operation, authorizeEntry, nativeToScVal } from '@stellar/stellar-sdk';
import contracts from '../../web/src/stellar/testnet.json' with { type: 'json' };
import { address } from './address.ts';
import { Busy, NETWORK, Refused, type Network, type Sent } from './network.ts';

const HORIZON = 'https://horizon-testnet.stellar.org';
export const USDC = new Asset('USDC', contracts.usdcIssuer);
const A_DAY = 500_000; // The most that is given out in one day, in cents. That is enough for about 39 demo families.
const LOW = 100_000; // Below this many cents, the treasury buys more.
const BUY = 200_000; // How much it buys at once, in cents.
const KEEP_XLM = 2_000; // This much XLM always stays behind to pay fees.

/** Remembers how much has been given out today. */
export interface Tally {
  read(): Promise<{ day: number; cents: number } | undefined>;
  write(value: { day: number; cents: number }): Promise<void>;
}
export class MemoryTally implements Tally {
  private value?: { day: number; cents: number };
  async read() { return this.value; }
  async write(value: { day: number; cents: number }) { this.value = value; }
}

const amount = (cents: number) => (cents / 100).toFixed(7);

export class Treasury {
  private readonly network: Network;
  private readonly tally: Tally;
  private queue: Promise<unknown> = Promise.resolve();
  private buying?: Promise<void>;
  constructor(network: Network, tally: Tally) { this.network = network; this.tally = tally; }

  /** How much USDC is left, in cents. */
  async balance(): Promise<number> {
    const { balanceEntry } = await this.network.rpc.getAssetBalance(this.network.sponsor.publicKey(), USDC, NETWORK).catch(() => ({ balanceEntry: undefined }));
    return Math.floor(Number(balanceEntry?.amount ?? 0) / 100_000);
  }

  /** Sets money aside before a family is made, so that nobody is left with half a family. */
  async reserve(cents: number): Promise<void> {
    // Requests take turns here, because two of them could otherwise read the same total.
    const turn = this.queue.then(async () => {
      const day = Math.floor(Date.now() / 86_400_000);
      const seen = await this.tally.read();
      const given = seen?.day === day ? seen.cents : 0;
      if (given + cents > A_DAY) throw new Refused('Pocket has given out all of its USDC for today. Please try again tomorrow.');
      await this.tally.write({ day, cents: given + cents });
    });
    this.queue = turn.catch(() => undefined);
    await turn;
    const left = await this.balance();
    if (left < cents) await this.restock();
    else if (left < LOW) this.restock().catch((error: Error) => console.warn('The treasury could not buy more USDC.', error.message));
  }

  /** Sends USDC that was set aside. */
  async pay(to: string, cents: number): Promise<Sent> {
    const { sponsor } = this.network;
    const call = (auth: Parameters<typeof authorizeEntry>[0][]) => Operation.invokeContractFunction({
      contract: contracts.usdc, function: 'transfer', args: [address(sponsor.publicKey()), address(to), nativeToScVal(BigInt(cents) * 100_000n, { type: 'i128' })], auth,
    });
    const { auth, until } = await this.network.approvalsFor(call([]), this.network.channels[0].publicKey());
    return this.network.submit(call(await Promise.all(auth.map((entry) => authorizeEntry(entry, sponsor, until, NETWORK)))));
  }

  /** Buys USDC with XLM. Several requests can wait for the same purchase. */
  restock(cents = BUY): Promise<void> {
    this.buying ??= this.buy(cents).finally(() => { this.buying = undefined; });
    return this.buying;
  }

  private async buy(cents: number): Promise<void> {
    const me = this.network.sponsor.publicKey();
    const query = new URLSearchParams({ source_assets: 'native', destination_asset_type: 'credit_alphanum4', destination_asset_code: USDC.code, destination_asset_issuer: USDC.issuer!, destination_amount: amount(cents) });
    const answer = await fetch(`${HORIZON}/paths/strict-receive?${query}`);
    const best = ((await answer.json()) as { _embedded?: { records: { source_amount: string; path: { asset_type: string; asset_code: string; asset_issuer: string }[] }[] } })._embedded?.records[0];
    if (!best) throw new Busy('Nobody is selling enough USDC on the test network right now. Please try again later.');
    // A small margin covers a price that moves before the purchase goes through.
    const most = Number(best.source_amount) * 1.05;
    if ((await this.network.balance()) - most < KEEP_XLM) throw new Busy('The Pocket server is running low on funds. Please try again later.');
    await this.network.submitClassic([Operation.pathPaymentStrictReceive({
      source: me, sendAsset: Asset.native(), sendMax: most.toFixed(7), destination: me, destAsset: USDC, destAmount: amount(cents),
      path: best.path.map((p) => (p.asset_type === 'native' ? Asset.native() : new Asset(p.asset_code, p.asset_issuer))),
    })]);
  }
}
