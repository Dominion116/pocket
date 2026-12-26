/** The web server. It checks what arrives, limits how often it is used and turns problems into clear answers. */
import { StrKey } from '@stellar/stellar-sdk';
import { createDemo } from './demo.ts';
import { Busy, Refused } from './network.ts';
import type { Notebooks } from './notebooks.ts';
import type { Pocket } from './pocket.ts';
import { check, type Shape } from './validate.ts';

const LOW = 100; // The sponsor should be topped up when it has less XLM or USDC than this.
export const LARGEST = 64 * 1024; // Every real request is much smaller than this number of bytes.
const MINUTE = 60_000;

type Body = Record<string, any>;
/** `most` requests are allowed from one visitor in each `per` milliseconds. */
type Route = { body?: Record<string, Shape>; most: number; per: number; run: (body: Body) => unknown };

/** A passkey's public key is 65 bytes and starts with the number 4. In base64url, that is 87 characters. */
const publicKey: Shape = { type: 'string', pattern: /^B[A-P][A-Za-z0-9_-]{85}$/ };
const base64: Shape = { type: 'string', max: 16_384, pattern: /^[A-Za-z0-9+/]{2,}={0,2}$/ };
const contract: Shape = { type: 'string', pattern: /^C[A-Z2-7]{55}$/ };
const notebook: Shape = { type: 'string', pattern: /^[0-9a-f]{64}$/ };
const key = (s: string) => new Uint8Array(Buffer.from(s, 'base64url'));

const problem = (status: number, error: string, message: string, extra: object = {}) => Response.json({ error, message, ...extra }, { status });
/** Large numbers do not fit in JSON, so they are sent as text. */
const plain = (value: unknown) => JSON.parse(JSON.stringify(value ?? null, (_, v) => (typeof v === 'bigint' ? String(v) : v)));

export function buildApp(pocket: Pocket, notebooks: Notebooks, { origins }: { origins: string[] }) {
  const routes: Record<string, Route> = {
    'GET /': { most: 120, per: MINUTE, run: () => ({ name: 'Pocket server', network: 'testnet', docs: 'https://pocket-c9a.pages.dev/docs/server/' }) },
    'GET /health': {
      most: 60, per: MINUTE,
      run: async () => {
        const [xlm, cents] = await Promise.all([pocket.network.balance(), pocket.treasury.balance()]);
        const usdc = Math.floor(cents / 100);
        return { ok: xlm > 1, sponsor: pocket.network.sponsor.publicKey(), xlm: Math.floor(xlm), usdc, low: xlm < LOW || usdc < LOW };
      },
    },
    'POST /families': { body: { parentKey: publicKey }, most: 10, per: 10 * MINUTE, run: (b) => pocket.createFamily(key(b.parentKey)) },
    'POST /wallets': {
      body: { childKey: publicKey, parentKey: publicKey, family: contract, dailyLimit: { type: 'integer', max: 10_000_000 } },
      most: 20, per: 10 * MINUTE,
      run: async (b) => {
        if (b.childKey === b.parentKey) throw new Refused('The child and the parent have to use different passkeys.');
        if (!StrKey.isValidContract(b.family) || (await pocket.kindOf(b.family)) !== 'family') throw new Refused('This address is not a Pocket family.');
        return pocket.createWallet(key(b.childKey), key(b.parentKey), b.family, b.dailyLimit);
      },
    },
    'POST /relay': {
      body: { func: base64, auth: { type: 'list', max: 4, of: base64 } }, most: 60, per: MINUTE,
      run: async (b) => {
        const { hash, value } = await pocket.relay(b.func, b.auth);
        return { hash, value: plain(value) };
      },
    },
    'POST /usdc': {
      body: { family: contract, amount: { type: 'integer', max: 5_000 } }, most: 5, per: 10 * MINUTE,
      run: async (b) => {
        if (!b.amount) throw new Refused('The amount has to be more than zero.');
        // Only a family can receive money, so this address cannot be used to empty the treasury into other accounts.
        if (!StrKey.isValidContract(b.family) || (await pocket.kindOf(b.family)) !== 'family') throw new Refused('This address is not a Pocket family.');
        await pocket.treasury.reserve(b.amount);
        return { hash: (await pocket.treasury.pay(b.family, b.amount)).hash };
      },
    },
    'POST /demo': { most: 5, per: 10 * MINUTE, run: () => createDemo(pocket) },
    'POST /notebooks/read': { body: { id: notebook }, most: 120, per: MINUTE, run: async (b) => (await notebooks.read(b.id)) ?? { version: 0, data: '' } },
    'POST /notebooks/write': {
      body: { id: notebook, version: { type: 'integer', max: 1_000_000_000 }, data: { type: 'string', max: 48_000, pattern: /^[A-Za-z0-9_-]+$/ } },
      most: 60, per: MINUTE,
      run: async (b) => ({ saved: await notebooks.write(b.id, { version: b.version, data: b.data }) }),
    },
  };

  const visits = new Map<string, { count: number; until: number }>();
  function tooMany(name: string, { most, per }: Route, visitor: string) {
    const now = Date.now();
    if (visits.size > 5_000) for (const [k, v] of visits) if (v.until <= now) visits.delete(k);
    const id = `${name} ${visitor}`;
    const seen = visits.get(id);
    if (!seen || seen.until <= now) { visits.set(id, { count: 1, until: now + per }); return 0; }
    seen.count += 1;
    return seen.count > most ? Math.ceil((seen.until - now) / 1000) : 0;
  }

  async function answer(request: Request, visitor: string): Promise<Response> {
    const name = `${request.method} ${new URL(request.url).pathname}`;
    const route = Object.hasOwn(routes, name) ? routes[name] : undefined;
    if (!route) return problem(404, 'not_found', 'There is nothing at this address.');
    const wait = tooMany(name, route, visitor);
    if (wait) {
      const response = problem(429, 'slow_down', 'There have been too many requests. Please wait a few minutes and try again.');
      response.headers.set('retry-after', String(wait));
      return response;
    }
    let body: Body = {};
    if (route.body) {
      const text = await request.text();
      if (text.length > LARGEST) return problem(413, 'invalid', 'This request is too large.');
      try { body = JSON.parse(text); } catch { return problem(400, 'invalid', 'The server could not read this request.'); }
      if (!check(route.body, body)) return problem(400, 'invalid', 'Some of the details are missing or are not in the right form.');
    }
    try {
      return Response.json(await route.run(body));
    } catch (error) {
      if (error instanceof Refused) {
        const by = error.contract && (await pocket.kindOf(error.contract).catch(() => undefined));
        return problem(422, 'refused', error.message, by ? { by, number: error.number } : {});
      }
      if (error instanceof Busy) return problem(503, 'busy', error.message);
      console.error(error);
      return problem(500, 'failed', 'Something went wrong on the server. Please try again.');
    }
  }

  /** Answers one request. `visitor` is the address that the request came from. */
  return async (request: Request, visitor: string): Promise<Response> => {
    const origin = request.headers.get('origin');
    const response = request.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await answer(request, visitor);
    response.headers.set('vary', 'origin');
    response.headers.set('cache-control', 'no-store');
    if (origin && origins.includes(origin)) {
      response.headers.set('access-control-allow-origin', origin);
      response.headers.set('access-control-allow-methods', 'GET, POST');
      response.headers.set('access-control-allow-headers', 'content-type');
      response.headers.set('access-control-max-age', '86400');
    }
    return response;
  };
}
