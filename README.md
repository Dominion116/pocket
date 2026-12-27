<div align="center">

<img src="web/public/favicon.svg" alt="Pip, the Pocket character" width="88" />

# Pocket

A wallet for children that a parent helps to control.

![React](https://img.shields.io/badge/React-19-0070e0?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-0070e0?style=flat-square&logo=typescript&logoColor=white)
![Rust](https://img.shields.io/badge/Soroban_SDK-28-0070e0?style=flat-square&logo=rust&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-0070e0?style=flat-square&logo=vite&logoColor=white)
![Network](https://img.shields.io/badge/Stellar-testnet-8a5a00?style=flat-square&logo=stellar&logoColor=white)

[Live site](https://pocket-c9a.pages.dev) • [Demo family on Stellar](https://pocket-c9a.pages.dev/app/#/demo) • [Demo video](https://youtu.be/VHbZv_M52JQ) • [App](https://pocket-c9a.pages.dev/app/) • [Passkey test](https://pocket-c9a.pages.dev/passkey/) • [Docs](https://pocket-c9a.pages.dev/docs/) • [X](https://x.com/pocketxlm) • [Design system](https://pocket-c9a.pages.dev/design-system/)

<img src="web/public/og.png" alt="Pip the pocket beside the words: Give your child their first wallet." width="720" />

</div>

Pocket gives a child a wallet of their own, and a parent sets the rules for it. Children earn an allowance, get paid for chores, save toward goals and learn about money. Payments that break a rule wait for a parent.

> [!IMPORTANT]
> Pocket uses only testnet USDC, which has no real value. The app works with real contracts on the Stellar test network, and it also has a preview that runs only in your browser. No outside expert has reviewed the contracts, so please do not use Pocket with real money.

## Watch the demo

[![Watch the Pocket demo video on YouTube](.github/images/demo-video.png)](https://youtu.be/VHbZv_M52JQ)

The [video](https://youtu.be/VHbZv_M52JQ) is a little over two minutes long. It was recorded on the Stellar test network with testnet USDC. The waits for the network are sped up, and the voice is AI-generated.

## Screenshots

These come from a demo family on the Stellar test network, and it pays with testnet USDC.

| A child's home page | Savings goals |
| --- | --- |
| ![The home page of a child called Amara, with a balance of 24 dollars, the USDC logo, a saving streak, badges and two goals](.github/images/child-home.png) | ![Two savings goals. One is unlocked, and the other is locked at 18 of 30 dollars](.github/images/goals.png) |

| Requests that wait for a parent | Activity for the whole family |
| --- | --- |
| ![A request to pay somebody new and two finished chores, each with buttons to approve or refuse it](.github/images/parent-requests.png) | ![A list of payments, chores, savings and allowances, each with an amount and a date that links to Stellar](.github/images/activity.png) |

## Who it is for

Pocket is for parents of children aged about 8 to 16 who give pocket money and want it to teach something. Cash cannot be limited, tracked or saved with a promise, and many cards for children work in only a few countries. Pocket needs only a phone with a browser, and the parent stays in control.

## Try it in five minutes

You do not need a passkey, a wallet or any money for this.

1. Open the [demo family](https://pocket-c9a.pages.dev/app/#/demo). It takes about half a minute, because every step is a real transaction.
2. Choose **Amara** and pay the corner shop $2. The wallet allows it, because the shop is approved and the amount is within the daily limit.
3. Pay somebody new, and use a practice address. The payment becomes a request.
4. Open **Chores** and mark a job as done.
5. Select Amara's name to change person, and choose **Ngozi**. Open **Requests** to approve the payment and the job.
6. Open **Activity** and select a date to see that transaction on a public explorer.

> [!NOTE]
> The server is on Cloudflare's free plan, but it does not need time to wake up. In our test, the first request after a quiet period took about a third of a second longer than the next ones. A new demo family takes about half a minute every time, because it is created with real transactions on Stellar.
>
> The free plan has daily limits, and Pocket gives out at most 5,000 testnet USDC a day, which is enough for about 39 demo families. Both limits start again at midnight UTC. If you see a message about a limit, please try again after that, or use the [preview in your browser](https://pocket-c9a.pages.dev/app/), which does not need the server.

To use passkeys, [create your own family](https://pocket-c9a.pages.dev/app/#/start) on a phone or a computer with a fingerprint reader, face recognition or a screen lock.

## Why Stellar

- **The rules are in the wallet.** Each child's wallet is a smart account. The network runs its `__check_auth` function before any money moves, so the app cannot skip a rule.
- **Passkeys sign directly.** Stellar can check the kind of signature that phones and laptops make, so there is no secret phrase.
- **Families never pay a fee.** The server wraps each call in a fee bump and pays for it.
- **Small amounts make sense.** Most calls cost about 0.01 XLM in fees on the test network.

## Features

- **Several children:** A family can have up to eight children, and each one has a separate wallet with separate rules.
- **Allowance:** A parent chooses an amount and a day of the week.
- **Chores:** A reward is paid only after a parent approves the job.
- **Savings goals:** Money stays locked until the goal is met or a parent agrees to open it.
- **Limits and approvals:** Children can pay approved people within a daily limit. Anything else becomes a request.
- **Freeze:** A parent can stop all payments from a wallet.
- **Lessons:** Five short lessons with quizzes earn badges that are recorded on Stellar.
- **Streaks:** Saving every week grows a streak from a seed into a tree.
- **Lost phones:** A child can move to a new phone once a parent approves it.
- **Activity:** Each entry links to its transaction on Stellar.

## How to run

You need [Node.js](https://nodejs.org) 22.18 or newer. From the main folder, run one command:

```bash
npm start
```

It installs the packages, starts the site and opens a new demo family at `http://localhost:5173/app/#/demo`. The demo takes about half a minute, because it is created on the Stellar test network. You do not need any keys or settings, because the site uses the Pocket server that is already online.

| Command | What it does |
| --- | --- |
| `npm start` | It runs the site and opens a demo family. |
| `npm test` | It checks the types and runs the server tests. |
| `npm run check:testnet` | It makes a new wallet and a new family on testnet and checks 45 rules and results. It takes about three minutes. |

### Settings

Every setting is optional unless you run your own server.

| Setting | Used by | Purpose |
| --- | --- | --- |
| `VITE_SERVER` | `web` | The address of the Pocket server. Use `http://localhost:8787` for a server on your computer. |
| `SITE_URL` | `web` | The address of the published site, for links and sharing images. |
| `SPONSOR_SECRET` | `server` | The key that pays the network fees. `npm run setup` makes one, so you never have to share it. |
| `ORIGINS` | `server` | The sites that may call the server. |
| `PORT` | `server` | The port of the server. The default is 8787. |

## What is finished and what is not

**These parts work on the Stellar test network:**

- The three contracts for families, children and parents
- Creating a family with passkeys, adding children and moving a child to another phone
- Allowance, chores, savings goals, limits, requests, freezing, lessons, badges and streaks
- The server that pays the fees, and the encrypted notebook for names and requests

**These parts are pretend, on purpose:**

- The money is Circle's USDC on the Stellar test network. It works like real USDC, but it has no real value, and nobody can pay real money in or take it out.
- A demo family signs with open keys that are saved in the browser, so that you can try it without a passkey.
- Shops do not exist yet. A practice address belongs to nobody.
- The app also has a preview that runs only in the browser. It opens when you visit the app without choosing a family on Stellar, and it says so.

**These parts are not done:**

- No outside expert has reviewed the contracts.
- A parent who loses their passkey cannot replace it yet.
- A family with passkeys works on an Android phone with Chrome. Passkeys have not been tested on an iPhone yet. The rest of the app is also tested in Firefox and WebKit, the engine that Safari uses.
- The lesson answers can be worked out from public data, so a bonus should stay small.

## Check it on Stellar

This is one family that `npm run check:testnet` made. It pays with testnet USDC. The family contract is [`CCZJM5T4…UM4CV7`](https://stellar.expert/explorer/testnet/contract/CCZJM5T4TIC25CZKCCSCSVVWSS5625TWAIX75YDO5SKU6HS6EVUM4CV7), and the child's wallet is [`CDVHHCT4…MVNPCV`](https://stellar.expert/explorer/testnet/contract/CDVHHCT4QGUYHW6NZMKGP5XO3ULWISG6K7DZIZ2GAAKR35DRGEMVNPCV).

| What happened | Transaction |
| --- | --- |
| The parent added a child. | [`15cea9e7…958015`](https://stellar.expert/explorer/testnet/tx/15cea9e78526d13a45b5466e5eb3fdc0c82775329173e106094bd00883958015) |
| The weekly allowance was paid. | [`8d1a31cb…95aedd`](https://stellar.expert/explorer/testnet/tx/8d1a31cb15915288a3507c34b609ad4bbeac832388d4016dccfd69742d95aedd) |
| The parent approved a chore, which paid the child. | [`a10f959c…2d2105`](https://stellar.expert/explorer/testnet/tx/a10f959c678461bf354ff8ae478ddc83560f7761553b05e5681b57a57f2d2105) |
| The child saved money in a goal. | [`d583ef2b…815bdd`](https://stellar.expert/explorer/testnet/tx/d583ef2b775403476f89c2c14bbe467ea0db3459953792136a54976f49815bdd) |
| The child reached the goal and took the money out. | [`1a30c1c9…d3715f`](https://stellar.expert/explorer/testnet/tx/1a30c1c9cf614b317900ccd4e165cd2650af50661baee9f4531e282b6ad3715f) |
| The child passed a lesson and earned a badge. | [`b57cd4fc…f7dd84`](https://stellar.expert/explorer/testnet/tx/b57cd4fcc4faf88e332888586dd0b8c59d3310a123c3e9bb10fe22807bf7dd84) |
| The parent froze the wallet. | [`4c4bfee0…9440f6`](https://stellar.expert/explorer/testnet/tx/4c4bfee0546402538af7223949829322d974639a2ef78a930d03ec0d159440f6) |

A payment that breaks a rule is refused before it reaches the network, so it has no transaction. The same command shows each of those refusals and the error number behind it.

## Work on the contracts

The contracts are written in Rust with the Soroban SDK. The easiest way to build them is a [GitHub Codespace](https://codespaces.new/Dominion116/pocket), which installs Rust, the WebAssembly target and the Stellar CLI for you.

```bash
cd contracts
cargo test        # It runs every contract test.
bash deploy.sh    # It builds the contracts and puts them on testnet.
```

The deploy script makes a throwaway account, funds it with free test XLM and writes the new addresses to `web/src/stellar/testnet.json`.

| On testnet | Address or hash |
| --- | --- |
| Server | [pocket-server.limbotech116.workers.dev](https://pocket-server.limbotech116.workers.dev/health) |
| `hello` contract | [`CAIHTW52NRE46ZVIEWY36HNGKU63PIZLS5SF3LRTCVIVNRQASNTDZO75`](https://stellar.expert/explorer/testnet/contract/CAIHTW52NRE46ZVIEWY36HNGKU63PIZLS5SF3LRTCVIVNRQASNTDZO75) |
| USDC from Circle | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |
| `passkey_account` code | `fd79d22c18640ea64194d24a7eb90f39a70e9afc02bf76fcffe1f67840a3ec0f` |
| `pocket_account` code | `dbf03b3c79bc69e5d13ccdfbe01c1deefe919db4a815d58990a641e979d2f32a` |
| `pocket_family` code | `8297928ad50e348a207c54f1b26458612915baf45e521074db47105b319f0ebb` |

Each person who uses the passkey test gets their own copy of `passkey_account`, and so does each parent. Each child gets their own copy of `pocket_account`, and each family gets their own copy of `pocket_family`.

The server gives new families testnet USDC. It buys that USDC with free test XLM on the test network's exchange, and it gives out at most 5,000 a day.

To check the rules with real transactions on the test network, run these scripts. They get free test XLM by themselves, and the second one uses it to buy testnet USDC.

```bash
cd web
node scripts/try-wallet.mjs    # It checks the limits, payees and freezing.
node scripts/try-family.mjs    # It checks allowance, chores, goals and lessons.
```

## Run the server

The server runs at https://pocket-server.limbotech116.workers.dev. It pays the network fees, creates wallets, gives new families testnet USDC and makes demo families. You need Node.js 22.18 or newer, and the packages in `web` have to be installed first.

```bash
cd server
npm install
npm run setup     # It makes a sponsor, saves its key in server/.env and buys testnet USDC.
npm run dev       # It starts the server at http://localhost:8787.
npm run try       # It tries the running server on testnet. Use a second terminal.
npm test          # It runs the quick tests, which do not use the network.
```

> [!CAUTION]
> `server/.env` holds a secret key. Git ignores the file, and it should stay on your computer.

The server is hosted on Cloudflare Workers, and it works on the free plan. To publish your own copy, run `npx wrangler deploy` in `server`. Then save the key from `server/.env` with `npx wrangler secret put SPONSOR_SECRET`. The sites that may call the server are listed in `wrangler.jsonc`. `npm run build` also makes `dist/server.cjs`, which runs on any host that has Node.js. The [server docs](https://pocket-c9a.pages.dev/docs/server/) list every address and error.

## Project structure

```text
AGENTS.md               Short instructions for coding agents
PRD.md                  What Pocket has to do, and what has been built
.devcontainer/          The setup for a GitHub Codespace
contracts/
  hello/                A small contract that needs approval, used for testing
  passkey_account/      An account that one passkey controls, used by parents
  pocket_account/       A child's wallet, with limits, approved payees and freezing
  pocket_family/        A family's allowance, chores, goals, lessons and streaks
  webauthn/             The passkey check that both accounts share
  deploy.sh             Builds the contracts and puts them on testnet
server/
  src/network.ts        Sends transactions and pays their fees
  src/pocket.ts         Creates contracts and decides which calls are paid for
  src/demo.ts           Makes the demo family
  src/treasury.ts       Buys testnet USDC and gives it to families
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

## How it works on Stellar

`pocket_account` is a child's wallet, and the network runs its rules before any money moves. The child can pay approved people within a daily limit, and the parent's passkey can approve anything else. The [contract docs](https://pocket-c9a.pages.dev/docs/pocket-account/) list every function and error.

`pocket_family` holds the family pot and the children's savings. It pays allowance on time, pays for chores that a parent has approved, and keeps goals locked until they are reached. It also records lesson badges and saving streaks. Its [contract docs](https://pocket-c9a.pages.dev/docs/pocket-family/) explain what is public on the network.

The server pays the network fees, creates wallets and gives new families testnet USDC, but it never holds a family's passkeys. Names and payment requests are kept in an [encrypted notebook](https://pocket-c9a.pages.dev/docs/notebook/), because everything on Stellar is public. You can read more in the [architecture docs](https://pocket-c9a.pages.dev/docs/architecture/).

## Licence

The code is available under the [MIT licence](LICENSE). The logos of other products, such as Stellar and USDC, belong to their owners and are not part of it.
