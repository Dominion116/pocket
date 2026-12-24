/** Runs the server on a computer. The published server uses worker.ts instead. */
import { createServer } from 'node:http';
import { LARGEST } from './app.ts';
import { start } from './start.ts';

const port = Number(process.env.PORT ?? 8787);
const app = start(process.env);

createServer(async (request, response) => {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > LARGEST) { response.writeHead(413).end(); return; }
    parts.push(part);
  }
  const { method = 'GET' } = request;
  const headers = Object.entries(request.headers).map(([name, value]) => [name, String(value)] as [string, string]);
  const answer = await app(new Request(new URL(request.url ?? '/', 'http://localhost'), { method, headers, ...(method === 'GET' || method === 'HEAD' ? {} : { body: Buffer.concat(parts) }) }), request.socket.remoteAddress ?? '');
  response.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
}).listen(port, () => console.log(`The server is at http://localhost:${port}`));
