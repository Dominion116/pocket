// Packs the server into single files, so a host does not have to install anything.
// dist/server.cjs runs anywhere with "node dist/server.cjs". The .vercel folder is for "vercel deploy --prebuilt".
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const vercel = '.vercel/output';
rmSync('dist', { recursive: true, force: true });
rmSync(vercel, { recursive: true, force: true });
const shared = { bundle: true, platform: 'node', target: 'node22', format: 'cjs', minify: false, legalComments: 'none', logLevel: 'warning' };
await build({ ...shared, entryPoints: ['src/index.ts'], outfile: 'dist/server.cjs' });
await build({ ...shared, entryPoints: ['src/vercel.ts'], outfile: `${vercel}/functions/api.func/index.js`, footer: { js: 'module.exports = module.exports.default;' } });

const save = (file, data) => writeFileSync(`${vercel}/${file}`, JSON.stringify(data, null, 2));
mkdirSync(`${vercel}/static`, { recursive: true });
save('config.json', { version: 3, routes: [{ src: '/(.*)', dest: '/api' }] });
save('functions/api.func/package.json', { type: 'commonjs' });
save('functions/api.func/.vc-config.json', { runtime: 'nodejs22.x', handler: 'index.js', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 120 });
console.log('The server is ready in dist and .vercel/output.');
