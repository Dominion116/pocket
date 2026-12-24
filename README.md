<div align="center">

<img src="web/public/favicon.svg" alt="Pip, the Pocket character" width="88" />

# Pocket

A wallet for children that a parent helps to control.

![React](https://img.shields.io/badge/React-19-0070e0?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-0070e0?style=flat-square&logo=typescript&logoColor=white)
![Rust](https://img.shields.io/badge/Soroban_SDK-28-0070e0?style=flat-square&logo=rust&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-0070e0?style=flat-square&logo=vite&logoColor=white)
![Network](https://img.shields.io/badge/Stellar-testnet-8a5a00?style=flat-square&logo=stellar&logoColor=white)

[Live site](https://pocket-c9a.pages.dev) • [Demo family on Stellar](https://pocket-c9a.pages.dev/app/#/demo) • [App](https://pocket-c9a.pages.dev/app/) • [Passkey test](https://pocket-c9a.pages.dev/passkey/) • [Docs](https://pocket-c9a.pages.dev/docs/) • [Design system](https://pocket-c9a.pages.dev/design-system/)

<img src="web/public/og.png" alt="Pip the pocket beside the words: Give your child their first wallet." width="720" />

</div>

Pocket gives a child a wallet of their own, and a parent sets the rules for it. Children earn an allowance, get paid for chores, save toward goals and learn about money. Payments that break a rule wait for a parent.

> [!IMPORTANT]
> Pocket is a work in progress, and it uses only test money. The app works with real contracts on the Stellar test network, and it also has a preview that runs only in your browser. No outside expert has reviewed the contracts, so please do not use Pocket with real money.

## Try it in five minutes

You do not need a passkey, a wallet or any money for this.

1. Open the [demo family](https://pocket-c9a.pages.dev/app/#/demo). It takes about half a minute, because every step is a real transaction.
2. Choose **Amara** and pay the corner shop $2. The wallet allows it, because the shop is approved and the amount is within the daily limit.
3. Pay somebody new, and use a practice address. The payment becomes a request.
4. Open **Chores** and mark a job as done.
5. Select Amara's name to change person, and choose **Ngozi**. Open **Requests** to approve the payment and the job.
6. Open **Activity** and select a date to see that transaction on a public explorer.

To use passkeys, [create your own family](https://pocket-c9a.pages.dev/app/#/start) on a phone or a computer with a fingerprint reader, face recognition or a screen lock.

## Why Stellar

- **The rules are in the wallet.** Each child's wallet is a smart account. The network runs its `__check_auth` function before any money moves, so the app cannot skip a rule.
- **Passkeys sign directly.** Stellar can check the kind of signature that phones and laptops make, so there is no secret phrase.
- **Families never pay a fee.** The server wraps each call in a fee bump and pays for it.
- **Small amounts make sense.** Most calls cost about 0.01 XLM in fees on the test network.

## Features

- **Allowance:** A parent chooses an amount and a day of the week.
- **Chores:** A reward is paid only after a parent approves the job.
- **Savings goals:** Money stays locked until the goal is met or a parent agrees to open it.
- **Limits and approvals:** Children can pay approved people within a daily limit. Anything else becomes a request.
- **Freeze:** A parent can stop all payments from a wallet.
- **Lessons:** Five short lessons with quizzes earn badges that are recorded on Stellar.
- **Streaks:** Saving every week grows a streak from a seed into a tree.
- **Lost phones:** A child can move to a new phone once a parent approves it.

## Get started

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
cd web
npm install
npm run dev
```

Vite prints a local address. Open `/app/` to try the parent and child screens with a sample family.

| Command | What it does |
| --- | --- |
| `npm run dev` | It starts the site and reloads it as you edit. |
| `npm run build` | It checks the types and writes the site to `web/dist`. |
| `npm run preview` | It serves the finished build on your computer. |
| `npm run typecheck` | It checks the types without building. |

> [!TIP]
> To see an approval from both sides, open Amara’s app and pay somebody new. Then change to Ngozi and open Requests.

## Work on the contracts

The contracts are written in Rust with the Soroban SDK. The easiest way to build them is a [GitHub Codespace](https://codespaces.new/Dominion116/pocket), which installs Rust, the WebAssembly target and the Stellar CLI for you.

```bash
cd contracts
cargo test        # It runs every contract test.
bash deploy.sh    # It builds the contracts and puts them on testnet.
```

The deploy script makes a throwaway account, funds it with free test money and writes the new addresses to `web/src/stellar/testnet.json`.

| On testnet | Address or hash |
| --- | --- |
| Server | [pocket-server.limbotech116.workers.dev](https://pocket-server.limbotech116.workers.dev/health) |
| `hello` contract | [`CAIHTW52NRE46ZVIEWY36HNGKU63PIZLS5SF3LRTCVIVNRQASNTDZO75`](https://stellar.expert/explorer/testnet/contract/CAIHTW52NRE46ZVIEWY36HNGKU63PIZLS5SF3LRTCVIVNRQASNTDZO75) |
| Demo dollar | [`CBSGVEKE3CVZVHFR7X7KKDSAMVW6VWWLWHP7Y5STS5TTJSUCZCGM2CVD`](https://stellar.expert/explorer/testnet/contract/CBSGVEKE3CVZVHFR7X7KKDSAMVW6VWWLWHP7Y5STS5TTJSUCZCGM2CVD) |
| `faucet` contract | [`CBRH45YFQECD5HGI527DJN6H2DOI43SXV5ITZ3TVOLKNVXBLBJECYZNS`](https://stellar.expert/explorer/testnet/contract/CBRH45YFQECD5HGI527DJN6H2DOI43SXV5ITZ3TVOLKNVXBLBJECYZNS) |
| `passkey_account` code | `fd79d22c18640ea64194d24a7eb90f39a70e9afc02bf76fcffe1f67840a3ec0f` |
| `pocket_account` code | `dbf03b3c79bc69e5d13ccdfbe01c1deefe919db4a815d58990a641e979d2f32a` |
| `pocket_family` code | `8297928ad50e348a207c54f1b26458612915baf45e521074db47105b319f0ebb` |

Each person who uses the passkey test gets their own copy of `passkey_account`, each child will get their own copy of `pocket_account`, and each family will get their own copy of `pocket_family`.

The demo dollar has no value. Anybody can call `give` on the faucet to receive up to 100 of them at a time.

To check the rules on the test network with free test money, run these scripts. The second one needs Node.js 22.18 or newer.

```bash
cd web
node scripts/try-wallet.mjs    # It checks the limits, payees and freezing.
node scripts/try-family.mjs    # It checks allowance, chores, goals and lessons.
```

## Run the server

The server runs at https://pocket-server.limbotech116.workers.dev. It pays the network fees, creates wallets and makes demo families. You need Node.js 22.18 or newer, and the packages in `web` have to be installed first.

```bash
cd server
npm install
npm run setup     # It makes a sponsor with free test XLM and saves its key in server/.env.
npm run dev       # It starts the server at http://localhost:8787.
npm run try       # It tries the running server on testnet. Use a second terminal.
npm test          # It runs the quick tests, which do not use the network.
```

> [!CAUTION]
> `server/.env` holds a secret key. Git ignores the file, and it should stay on your computer.

The server is hosted on Cloudflare Workers, and it works on the free plan. To publish your own copy, run `npx wrangler deploy` in `server`. Then save the key from `server/.env` with `npx wrangler secret put SPONSOR_SECRET`. The sites that may call the server are listed in `wrangler.jsonc`. `npm run build` also makes `dist/server.cjs`, which runs on any host that has Node.js. The [server docs](https://pocket-c9a.pages.dev/docs/server/) list every address and error.

## Project structure

```text
PRD.md                  The product requirements
.devcontainer/          The setup for a GitHub Codespace
contracts/
  faucet/               Gives away demo dollars for testing
  hello/                A small contract that needs approval, used for testing
  passkey_account/      An account that one passkey controls, used for testing
  pocket_account/       A child's wallet, with limits, approved payees and freezing
  pocket_family/        A family's allowance, chores, goals, lessons and streaks
  webauthn/             The passkey check that both accounts share
  deploy.sh             Builds the contracts and puts them on testnet
server/
  src/network.ts        Sends transactions and pays their fees
  src/pocket.ts         Creates contracts and decides which calls are paid for
  src/demo.ts           Makes the demo family
  src/app.ts            The addresses, limits and answers of the server
  src/worker.ts         Runs the server on Cloudflare
  scripts/              Setup, the build and a check on testnet
web/
  scripts/pages.mjs     Lists every page and writes its HTML file
  scripts/try-*.mjs     Check the contracts on the test network, with helpers in testnet.mjs
  src/app/              The parent and child app. The preview's rules are in state.ts, and live.tsx uses Stellar
  src/components/       Shared controls, navigation and illustrations
  src/docs-content.tsx  The text of the docs
  src/pages/            The landing, docs, legal and design system pages
  src/stellar/          Passkeys, the encrypted notebook, and calls to the server and Stellar
  src/styles/           Design tokens and styles
  public/               The icons, the logo and the sharing image
```

The HTML files in `web` are written by `scripts/pages.mjs` each time Vite starts. Change a page title or description in that script, and add a docs page in `docs-content.tsx`.

## Deploy

The site is static, and it is hosted on Cloudflare Pages.

```bash
cd web
npm run build
npx wrangler pages deploy dist --project-name pocket --branch main
```

Set `SITE_URL` before you build if you host the site at another address, so that links and sharing images point to the right place.

## How it works on Stellar

`pocket_account` is a child's wallet, and the network runs its rules before any money moves. The child can pay approved people within a daily limit, and the parent's passkey can approve anything else. The [contract docs](https://pocket-c9a.pages.dev/docs/pocket-account/) list every function and error.

`pocket_family` holds the family pot and the children's savings. It pays allowance on time, pays for chores that a parent has approved, and keeps goals locked until they are reached. It also records lesson badges and saving streaks. Its [contract docs](https://pocket-c9a.pages.dev/docs/pocket-family/) explain what is public on the network.

The server pays the network fees and creates wallets, but it never holds a family's passkeys. Names and payment requests are kept in an [encrypted notebook](https://pocket-c9a.pages.dev/docs/notebook/), because everything on Stellar is public. You can read more in the [architecture docs](https://pocket-c9a.pages.dev/docs/architecture/).
