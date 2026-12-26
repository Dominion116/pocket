/**
 * Runs the server on Cloudflare.
 *
 * A Worker on the free plan may only do a little work for each request, so it passes everything on to a Durable Object.
 * There is one Desk, which runs the web server and counts the requests of each visitor. It gives each transaction to a
 * Teller, and there is one Teller for each channel account. A Teller has its own allowance of outgoing requests.
 */
import { DurableObject } from 'cloudflare:workers';
import { xdr } from '@stellar/stellar-sdk';
import { Busy, Network, Refused, type Attempt } from './network.ts';
import { follows, type Notebooks, type Page } from './notebooks.ts';
import { start } from './start.ts';
import type { Tally } from './treasury.ts';

type Env = { SPONSOR_SECRET: string; ORIGINS: string; DESK: Namespace<{ fetch(r: Request): Promise<Response> }>; TELLER: Namespace<Pick<Teller, 'attempt'>>; NOTEBOOK: Namespace<Pick<Notebook, 'read' | 'write'>> };
type Problem = { kind: 'refused' | 'busy' | 'failed'; message: string; contract?: string; number?: number };
/** Special kinds of errors do not survive the trip between two objects, so they travel as data. */
type Answer = { done?: Attempt; problem?: Problem };

export class Teller extends DurableObject<Env> {
  private network?: Network;

  async attempt(channel: number, op: string): Promise<Answer> {
    this.network ??= new Network(this.env.SPONSOR_SECRET);
    try {
      return { done: await this.network.attempt(channel, xdr.Operation.fromXdr(op, 'base64')) };
    } catch (error) {
      if (error instanceof Refused) return { problem: { kind: 'refused', message: error.message, contract: error.contract, number: error.number } };
      return { problem: { kind: error instanceof Busy ? 'busy' : 'failed', message: (error as Error).message } };
    }
  }
}

const KEEP = 90 * 24 * 60 * 60 * 1000;
/** Holds one family's encrypted notebook. It throws the notebook away after 90 days without a change. */
export class Notebook extends DurableObject<Env> {
  read() { return this.ctx.storage.get<Page>('page'); }
  async write(page: Page): Promise<boolean> {
    if (!follows(await this.read(), page)) return false;
    await this.ctx.storage.put('page', page);
    await this.ctx.storage.setAlarm(Date.now() + KEEP);
    return true;
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

class TellerNetwork extends Network {
  private tellers: Env['TELLER'];
  constructor(env: Env) { super(env.SPONSOR_SECRET); this.tellers = env.TELLER; }

  override async attempt(channel: number, op: xdr.Operation) {
    const { done, problem } = await this.tellers.get(this.tellers.idFromName(`channel-${channel}`)).attempt(channel, op.toXdr('base64'));
    if (problem?.kind === 'refused') throw new Refused(problem.message, problem.contract, problem.number);
    if (problem?.kind === 'busy') throw new Busy(problem.message);
    if (problem) throw new Error(problem.message);
    return done;
  }
}

export class Desk extends DurableObject<Env> {
  private app?: ReturnType<typeof start>;

  async fetch(request: Request): Promise<Response> {
    this.app ??= start(this.env, () => new TellerNetwork(this.env), this.notebooks(), this.tally());
    // Cloudflare fills in this header itself, so a visitor cannot pretend to be somebody else.
    return this.app(request, request.headers.get('cf-connecting-ip') ?? '');
  }

  /** The total for the day is kept on disk, so it survives a restart. */
  private tally(): Tally {
    const { storage } = this.ctx;
    return { read: () => storage.get('given'), write: (value) => storage.put('given', value) };
  }

  private notebooks(): Notebooks {
    const open = (id: string) => this.env.NOTEBOOK.get(this.env.NOTEBOOK.idFromName(id));
    return { read: (id) => open(id).read(), write: (id, page) => open(id).write(page) };
  }
}

export default {
  fetch: (request: Request, env: Env) => env.DESK.get(env.DESK.idFromName('desk')).fetch(request),
};
