/** The web server. It checks what arrives, limits how often it is used and turns problems into clear answers. */
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { StrKey } from '@stellar/stellar-sdk';
import Fastify from 'fastify';
import { createDemo } from './demo.ts';
import { Busy, Refused } from './network.ts';
import type { Pocket } from './pocket.ts';

const LOW = 100; // The sponsor should be topped up when it has less XLM than this.
/** A passkey's public key is 65 bytes and starts with the number 4. In base64url, that is 87 characters. */
const publicKey = { type: 'string', pattern: '^B[A-P][A-Za-z0-9_-]{85}$' };
const base64 = (max: number) => ({ type: 'string', minLength: 4, maxLength: max, pattern: '^[A-Za-z0-9+/]+={0,2}$' });
const body = (properties: Record<string, object>) => ({ body: { type: 'object', additionalProperties: false, required: Object.keys(properties), properties } });
const every = (max: number, timeWindow: string) => ({ rateLimit: { max, timeWindow } });
const key = (s: string) => new Uint8Array(Buffer.from(s, 'base64url'));

export async function buildApp(pocket: Pocket, { origins, log = false }: { origins: string[]; log?: boolean }) {
  // The host adds the visitor's address to the request, so exactly one proxy is trusted.
  const app = Fastify({ logger: log, bodyLimit: 64 * 1024, trustProxy: (_, hop) => hop === 0, ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } });
  await app.register(cors, { origin: origins, methods: ['GET', 'POST'] });
  await app.register(rateLimit, { global: true, max: 120, timeWindow: '1 minute' });

  app.setErrorHandler(async (error: Error & { statusCode?: number; validation?: unknown }, request, reply) => {
    if (error instanceof Refused) {
      const by = error.contract && (await pocket.kindOf(error.contract).catch(() => undefined));
      return reply.code(422).send({ error: 'refused', message: error.message, ...(by && { by, number: error.number }) });
    }
    if (error instanceof Busy) return reply.code(503).send({ error: 'busy', message: error.message });
    if (error.validation) return reply.code(400).send({ error: 'invalid', message: 'Some of the details are missing or are not in the right form.' });
    if (error.statusCode === 429) return reply.code(429).send({ error: 'slow_down', message: 'There have been too many requests. Please wait a few minutes and try again.' });
    if (error.statusCode && error.statusCode < 500) return reply.code(error.statusCode).send({ error: 'invalid', message: 'The server could not read this request.' });
    request.log.error(error);
    return reply.code(500).send({ error: 'failed', message: 'Something went wrong on the server. Please try again.' });
  });
  app.setNotFoundHandler((_, reply) => reply.code(404).send({ error: 'not_found', message: 'There is nothing at this address.' }));

  app.get('/', () => ({ name: 'Pocket server', network: 'testnet', docs: 'https://pocket-c9a.pages.dev/docs/server/' }));
  app.get('/health', async () => {
    const xlm = await pocket.network.balance();
    return { ok: xlm > 1, sponsor: pocket.network.sponsor.publicKey(), xlm: Math.floor(xlm), low: xlm < LOW };
  });

  app.post<{ Body: { parentKey: string } }>('/families', { schema: body({ parentKey: publicKey }), config: every(10, '10 minutes') },
    (req) => pocket.createFamily(key(req.body.parentKey)));

  app.post<{ Body: { childKey: string; parentKey: string; family: string; dailyLimit: number } }>('/wallets', {
    schema: body({ childKey: publicKey, parentKey: publicKey, family: { type: 'string', pattern: '^C[A-Z2-7]{55}$' }, dailyLimit: { type: 'integer', minimum: 0, maximum: 10_000_000 } }),
    config: every(20, '10 minutes'),
  }, async ({ body: b }) => {
    if (b.childKey === b.parentKey) throw new Refused('The child and the parent have to use different passkeys.');
    if (!StrKey.isValidContract(b.family) || (await pocket.kindOf(b.family)) !== 'family') throw new Refused('This address is not a Pocket family.');
    return pocket.createWallet(key(b.childKey), key(b.parentKey), b.family, b.dailyLimit);
  });

  app.post<{ Body: { func: string; auth: string[] } }>('/relay', { schema: body({ func: base64(16_384), auth: { type: 'array', maxItems: 4, items: base64(16_384) } }), config: every(60, '1 minute') }, async (req) => {
    const { hash, value } = await pocket.relay(req.body.func, req.body.auth);
    // Large numbers do not fit in JSON, so they are sent as text.
    return { hash, value: JSON.parse(JSON.stringify(value ?? null, (_, v) => (typeof v === 'bigint' ? String(v) : v))) };
  });

  app.post('/demo', { config: every(5, '10 minutes') }, () => createDemo(pocket));
  return app;
}
