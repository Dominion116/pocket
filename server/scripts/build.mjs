// Packs the server into dist/server.cjs, which runs on any host that has Node.js. Cloudflare does not need this file.
import { rmSync } from 'node:fs';
import { build } from 'esbuild';

rmSync('dist', { recursive: true, force: true });
await build({ entryPoints: ['src/index.ts'], outfile: 'dist/server.cjs', bundle: true, platform: 'node', target: 'node22', format: 'cjs', legalComments: 'none', logLevel: 'warning' });
console.log('The server is ready in dist/server.cjs.');
