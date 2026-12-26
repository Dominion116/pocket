# Instructions for agents

Pocket is a wallet for children that a parent helps to control. It runs on the Stellar test network. The README explains the product, and this file explains how to work on it.

## How to run

You need Node.js 22.18 or newer. Run these commands from the main folder. No settings or keys are needed.

```bash
npm start                 # Installs the site, starts it and opens a demo family on testnet.
npm test                  # Checks the types and runs the server tests.
npm run check:testnet     # Checks the contracts with real testnet transactions. It takes about three minutes.
```

To start the site without opening a browser, run `npm --prefix web ci` and then `npm --prefix web run dev`. The demo family is at `http://localhost:5173/app/#/demo`.

## Where things are

- `contracts/` holds the Soroban contracts in Rust. `pocket_account` is a child's wallet, `pocket_family` holds the rules and savings of a family, and `passkey_account` is a parent's account.
- `server/` pays the network fees, creates wallets and gives new families testnet USDC, which `src/treasury.ts` buys. It runs on Cloudflare Workers, and `npm run dev` runs it on a computer.
- `web/` is the site and the app. `src/app/live.tsx` turns actions into contract calls, and `src/app/state.ts` runs the preview in the browser.

## Things to know

- Build the contracts with `stellar contract build --locked`. A plain `cargo build` for WebAssembly is refused by the SDK. `cargo test` works as usual.
- The build of the contracts needs several gigabytes of memory. The GitHub Codespace in `.devcontainer` has everything installed.
- `bash contracts/deploy.sh` writes the new addresses to `web/src/stellar/testnet.json`. The site and the server both read that file.
- The contracts keep a hash of the lesson answers, so the order of the questions and options in `web/src/app/lessons.ts` must not change.
- `web/scripts/pages.mjs` writes the HTML files in `web`, so do not edit them by hand.
- Never commit `server/.env`. It holds a secret key.
