# Pocket: product requirements

**Pocket**: a passkey wallet for children's pocket money on Stellar, co-controlled by a parent. It covers allowance, chores, savings goals, spending limits, and money lessons with badges and streaks.

- **Hackathon:** Stellar Hacks: Full Orbit (DoraHacks). Submissions close **29 December 2026, 20:00 UTC**.
- **Requirements:** a public repo with run instructions, and a deployment on Stellar testnet that judges can verify. Recheck the official page in a browser for whether a video is needed and for prize eligibility.

---

## 1. Problem and pitch

Parents across Africa, Latin America and Asia give pocket money in cash, so children learn nothing about digital money, saving or limits. Kids' money apps such as Greenlight and GoHenry are card products locked to one country.

Pocket gives a child their own wallet, which a parent co-controls, with:
- an allowance that arrives on a schedule
- chores that pay once approved
- savings goals that lock until they're reached
- spending limits the contract enforces, not the app
- lessons, badges and streaks that make good habits fun

**Why Stellar:** the rules are enforced by Soroban custom account authorization (`__check_auth`), and passkeys are supported through secp256r1 verification. Fees are sponsored, so children never need XLM, and USDC payments are cheap enough for 50-cent pocket money.

## 2. Users

| User | Needs |
|---|---|
| Parent | Set the allowance and limits, approve chores and new payees, see all activity |
| Child (8 to 16) | See their balance, do chores, save toward goals, earn badges, pay people |
| Judge | Try the full loop on testnet in under 3 minutes |

## 3. Scope

### Must have
1. **Onboarding with passkeys.**
   - The parent creates a family. A Pocket smart account is deployed for each child, with signers: child passkey and parent passkey.
   - Fees are sponsored, so no seed phrases and no XLM are needed.
2. **Allowance.**
   - The parent sets an amount and interval (weekly).
   - The parent funds the allowance vault. Anyone, such as a keeper or the app on open, can trigger a payout that is due, and the contract checks the schedule.
3. **Chores.**
   - The parent posts a chore with a reward, and the child marks it done.
   - The parent approves, which releases the reward, or rejects it.
4. **Savings goals.**
   - The child creates a goal (name, target, emoji) and moves money into it.
   - Goal money is locked until the target is reached, or until the parent approves an early unlock.
5. **Spending limits and approvals** (the add-on you chose). The child account's `__check_auth` enforces:
   - a daily spending limit
   - payees on an allow-list go through at once
   - a new payee, or an amount over the limit, needs the parent's co-signature
   - the parent can freeze the account
6. **Badges, streaks and lessons** (the add-on you chose).
   - 5 short money lessons (needs vs wants, saving, scams, interest, budgeting), each with a 3-question quiz.
   - Passing a lesson earns a badge. Badges are on-chain records in the Pocket contract, not tradeable.
   - The parent can attach a bonus reward to a lesson.
   - Streaks: weeks in a row with savings added and no limit breach, shown as a streak counter and levels.
7. **Activity feed** for parent and child, read from contract events.
8. **Testnet deployment** with the contract IDs in the README and a seeded demo family for judges.

### Should have, if time allows
- Parent match on goals (for example +50% when a goal completes).
- A "try as judge" button that opens a ready-made demo family.

### Won't do this week
Gifts from relatives, school shop payments, mainnet, card issuing, anchors and fiat on-ramps, real yield.

## 4. Tech stack

| Layer | Choice |
|---|---|
| Contracts | Rust Soroban (`soroban-sdk`). Built and tested in a **GitHub Codespace**, never on the local PC. Stellar CLI for deployment |
| Contracts (2) | `pocket_account`: the child's smart account (custom auth, limits, allow-list, freeze). `pocket_family`: allowance schedule, chores, goals, lessons, badges, streaks |
| Token | Testnet USDC through its Stellar Asset Contract, or a Pocket demo dollar asset if testnet USDC is awkward |
| Frontend | React + Vite + TypeScript, `@stellar/stellar-sdk`, a passkey kit (for example `passkey-kit`, or our own WebAuthn plus secp256r1). Vanilla CSS with design tokens from the sample UI |
| Backend | Minimal API in TypeScript: fee sponsoring and relaying with fee bumps, passkey account deployment, chore photo upload (optional), a demo seeder. Hosted on Cloudflare Workers with Durable Objects, without a framework because Fastify cannot run there |
| Hosting | Frontend on Vercel or Cloudflare Pages |
| Network | Stellar testnet, funded by Friendbot |

Local checks only: typecheck with a sibling project's TypeScript. No installs, builds or dev servers locally; Codespaces does the heavy work.

## 5. Contracts in more detail

**`pocket_account`** (one per child)
- Storage: `child_signer` and `parent_signer` (secp256r1 public keys), `daily_limit`, `spent_today` with its day index, `allowlist`, `frozen`.
- `__check_auth`:
  - The parent's signature alone can do anything.
  - The child's signature alone allows token transfers to allow-listed payees within the daily limit, and calls to `pocket_family` (chores, goals, lessons).
  - Everything else needs both signatures.
- Admin functions (parent only): `set_limit`, `allow` / `disallow`, `freeze` / `unfreeze`.

**`pocket_family`** (one per family)
- Allowance: `set_allowance(child, amount, period)` and `pay_allowance(child)`, which anyone can call once it's due.
- Chores: `post_chore`, `submit_chore`, `approve_chore`, `reject_chore`.
- Goals: `create_goal`, `deposit_goal`, `withdraw_goal`. Withdrawing needs the target to be met or the parent's approval.
- Lessons: `complete_lesson(child, lesson_id, answers_hash)`. Answers are checked against stored answer hashes, then a badge and any bonus are granted.
- Streaks: updated on goal deposits, and reset after a week with no saving.
- An event on every action, which feeds the activity feed.

Tests: unit tests for every rule, including the auth paths (child alone, parent alone, both, frozen, over the limit).

## 6. Screens

The theme and design come from the sample UI the user will provide. Until it arrives, this section lists screens only.

**Parent app**
- Family home: children, their balances and pending approvals.
- Child detail: limits, allow-list, freeze.
- Allowance settings.
- Chores: create, then approve or reject.
- Activity.

**Child app**
- Home: balance, streak, next allowance, goals.
- Goals: create and deposit, with progress.
- Chores: do and submit.
- Pay someone.
- Lessons and badges.

**Shared**
- Landing page with "try demo".
- Passkey sign-in.
- A "request approval" sheet on the child's side, and a matching approval inbox for the parent.

## 7. Plan (one phase at a time; stop and report after each)

| Phase | Day | Output |
|---|---|---|
| 1 | 23 Dec | Repo scaffold, Codespace set up, hello contract on testnet, passkey sign-in spike |
| 2 | 24 Dec | `pocket_account` with custom auth and limits, plus tests |
| 3 | 25 Dec | `pocket_family`: allowance, chores, goals, lessons, streaks, plus tests. Deploy to testnet |
| 4 | 26 Dec | Minimal API (sponsoring, account deploy, demo seeder) |
| 5 | 26 to 27 Dec | Frontend from the sample UI: parent and child flows |
| 6 | 28 Dec | Lessons content, badges, polish, demo family, README with contract IDs |
| 7 | 29 Dec (before 20:00 UTC) | Video if required, submission on DoraHacks |

## 8. Risks

- **Passkey plus custom auth is the hardest part.** Spike it in phase 1. Fallback: Freighter for the parent, passkey for the child only.
- **Testnet USDC availability.** Fallback: our own demo asset.
- **Soroban resource limits on `__check_auth`.** Keep the rules simple.
- **Testnet reset.** Keep a redeploy script.
- **Time.** Lessons content is cut down to 3 if needed.

## 9. Open questions

- Sample UI files: waiting for the user to provide them.
- Project name: keep "Pocket"?
- Solo or team? This affects the DoraHacks submission.
