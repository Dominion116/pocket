<div align="center">

<img src="web/public/favicon.svg" alt="Pip, the Pocket character" width="88" />

# Pocket

A wallet for children that a parent helps to control.

![React](https://img.shields.io/badge/React-19-0070e0?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-0070e0?style=flat-square)
![Vite](https://img.shields.io/badge/Vite-8-0070e0?style=flat-square)
![Network](https://img.shields.io/badge/Stellar-testnet_(planned)-8a5a00?style=flat-square)

[Live site](https://pocket-c9a.pages.dev) • [App preview](https://pocket-c9a.pages.dev/app/) • [Docs](https://pocket-c9a.pages.dev/docs/) • [Design system](https://pocket-c9a.pages.dev/design-system/)

<img src="web/public/og.png" alt="Pip the pocket beside the words: Give your child their first wallet." width="720" />

</div>

Pocket gives a child a wallet of their own, and a parent sets the rules for it. Children earn an allowance, get paid for chores, save toward goals and learn about money. Payments that break a rule wait for a parent.

> [!IMPORTANT]
> Pocket is a work in progress. The website and every app screen work today with test money that is saved in your browser. The Stellar contracts, passkeys and server are designed but not built yet, so please do not use Pocket with real money.

## Features

- **Allowance:** A parent chooses an amount and a day of the week.
- **Chores:** A reward is paid only after a parent approves the job.
- **Savings goals:** Money stays locked until the goal is met or a parent agrees to open it.
- **Limits and approvals:** Children can pay approved people within a daily limit. Anything else becomes a request.
- **Freeze:** A parent can stop all payments from a wallet.
- **Lessons:** Five short lessons with quizzes earn badges.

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

## Project structure

```text
PRD.md                  The product requirements
web/
  scripts/pages.mjs     Lists every page and writes its HTML file
  src/app/              The parent and child app, with its rules in state.ts
  src/components/       Shared controls, navigation and illustrations
  src/docs-content.tsx  The text of the docs
  src/pages/            The landing, docs, legal and design system pages
  src/styles/           Design tokens and styles
  public/               The icon and the sharing image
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

## How it will work on Stellar

Two Soroban contracts are planned. `pocket_account` will be each child’s wallet and will check the limits itself. `pocket_family` will handle allowance, chores, goals and lessons. You can read more in the [architecture docs](https://pocket-c9a.pages.dev/docs/architecture/).
