/** Runs the server as one Vercel function. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { start } from './start.ts';

const ready = start().then(async (app) => { await app.ready(); return app; });
ready.catch((error: Error) => console.error(error.message));

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  (await ready).server.emit('request', request, response);
}
