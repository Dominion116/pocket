# Pocket: product requirements

**Pocket** is a wallet for children's pocket money on Stellar. A parent helps to control it. It covers allowance, chores, savings goals, spending limits, and short money lessons with badges and streaks.

- **Status:** everything under "Must have" is built and runs on the Stellar test network. This document was last updated on 26 December 2026.
- **Hackathon:** Stellar Hacks: Full Orbit on DoraHacks. Submissions close on 29 December 2026.

## 1. Problem and pitch

Many families give pocket money in cash, so children get little practice with digital money, saving or limits. Many cards for children work in only a few countries.

Pocket gives a child their own wallet, which a parent helps to control. It has:

- an allowance that arrives every week
- chores that pay once a parent approves them
- savings goals that stay locked until they are reached
- spending limits that the contract enforces, and not only the app
- lessons, badges and streaks that make good habits enjoyable

**Why Stellar:** a contract can check each payment before it happens through `__check_auth`. Stellar can also verify the signatures that passkeys make. The server pays the fees, so children never need XLM, and payments of 50 cents make sense.

## 2. Users

| User | Needs |
| --- | --- |
| Parent | To set the allowance and limits, approve chores and new payees, and see all activity |
| Child, about 8 to 16 | To see a balance, do chores, save toward goals, earn badges and pay people |
| Judge or first visitor | To try the whole loop on the test network in about five minutes, without a passkey |

## 3. Scope

### Must have

All of these are done.

1. **Starting with passkeys.** A parent creates a family with one passkey for themselves and one for the child. Nobody needs a secret phrase or XLM.
2. **Allowance.** A parent chooses an amount and a day. Anybody can trigger a payment that is due, and the contract checks the schedule.
3. **Chores.** A parent posts a chore with a reward, the child marks it as done, and the parent approves it or sends it back.
4. **Savings goals.** The money is locked until the target is reached or a parent opens the goal early.
5. **Limits and approvals.** Approved payees can be paid at once within a daily limit. Anything else needs a parent, and a parent can freeze the wallet.
6. **Lessons, badges and streaks.** There are five lessons with three questions each. Badges are recorded in the family contract, and a parent can add a bonus.
7. **Activity.** The list is built from contract events, and each entry links to its transaction.
8. **A demo family.** Anybody can open one in about half a minute.

### Added along the way

- A family can have up to eight children.
- A child can move to another phone once a parent approves it, which also covers a lost phone.
- Names and payment requests are kept in an encrypted notebook, because everything on Stellar is public.
- Everybody in a family has a character that a parent can choose.
- The currency is Circle's USDC on the test network. The first version used a demo dollar.

### Not built

- A parent cannot replace a lost passkey yet.
- A parent does not yet add money to a goal when it is reached.
- Real money, the main Stellar network, bank transfers, cards and gifts from relatives are outside the scope of this version.

## 4. Tech stack

| Part | Choice |
| --- | --- |
| Contracts | Rust and the Soroban SDK, built and deployed with the Stellar CLI |
| Money | Circle's USDC on the Stellar test network |
| App and website | React, Vite and TypeScript, with plain CSS and design tokens |
| Passkeys | WebAuthn in the browser, without a wallet kit |
| Server | TypeScript on Cloudflare Workers with Durable Objects, without a framework |
| Hosting | Cloudflare Pages for the site and Cloudflare Workers for the server |
| Network | The Stellar test network |

## 5. Contracts

**`pocket_account`** is a child's wallet, and each child has one.

- It stores the child's and the parent's public keys, the daily limit, what was spent today, the approved payees and whether the wallet is frozen.
- The parent's signature alone can approve anything.
- The child's signature alone can pay approved payees within the daily limit. It can also use the child's functions in the family contract.
- Only a parent can change the limit, the payees, the child's key or the frozen state.

**`pocket_family`** holds a family's shared money and rules, and each family has one.

- It keeps the children's savings apart from the family pot. Allowance, chores and bonuses are paid from the pot.
- It handles allowance, chores, goals, lessons, badges and streaks.
- Every action publishes an event, which feeds the activity list.

**`passkey_account`** is a parent's address. One passkey controls it.

Every rule has a unit test. Two scripts also check the rules with real transactions on the test network.

## 6. Screens

- **Parent:** the family home, each child's page, allowance, chores, requests, activity and adding a child
- **Child:** home, paying someone, goals, chores, and lessons with badges
- **Shared:** the landing page, choosing a person, creating a family, opening a demo family, joining from another phone, and the docs

## 7. Risks

| Risk | What we do about it |
| --- | --- |
| A contract has a mistake | Every rule is tested, and Pocket uses only testnet USDC. An outside review has to come before real money. |
| The test network is wiped | `contracts/deploy.sh` and `npm run setup` in `server` set everything up again. |
| The testnet USDC runs out | The server buys more by itself and gives out at most 5,000 a day. |
| A child renames a payee in the notebook | Each request shows part of the address, and a parent should check it. |
| A child looks up the quiz answers | The answers can be worked out from public data, so a bonus should stay small. |
