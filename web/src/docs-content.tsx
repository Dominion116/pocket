import type { ReactNode } from 'react';

type Block = { p: ReactNode } | { list: ReactNode[]; ordered?: boolean } | { code: string; name: string } | { note: ReactNode; warn?: boolean } | { head: string[]; rows: ReactNode[][] };
export type Doc = { slug: string; group: string; title: string; lede: string; sections: { title: string; body: Block[] }[] };
const planned: Block = { warn: true, note: 'The family contract and the server have not been built yet. This page describes the plan, and details may change.' };
const C = ({ children }: { children: string }) => <code>{children}</code>;

export const docs: Doc[] = [
  { slug: '', group: 'Start here', title: 'What Pocket is', lede: 'Pocket is a wallet for children that a parent helps to control.', sections: [
    { title: 'The idea', body: [{ p: 'Many families give pocket money in cash, so children get little practice with digital money. Pocket gives a child a wallet of their own, and a parent sets the rules for it.' }, { p: 'The rules belong to the wallet and not only to the app. That means a payment that breaks a rule is refused wherever it comes from.' }] },
    { title: 'What a family can do', body: [{ list: ['A parent can set a weekly allowance.', 'A parent can post chores and pay for them once they are done.', 'A child can save toward a goal that stays locked until it is reached.', 'A child can pay approved people within a daily limit.', 'A child can take short lessons and earn badges.'] }] },
    { title: 'What works today', body: [{ head: ['Part', 'Status'], rows: [['Website and docs', 'They are finished and published.'], ['App screens', 'They work in the browser with test money.'], ['Passkeys', 'A test page uses them on the Stellar test network. The app does not use them yet.'], ['Contracts', 'The child’s wallet is built and tested on the test network. The family contract is designed but not built.']] }, { note: <>You can <a href="/app/">open the preview</a> or <a href="/passkey/">try a passkey on Stellar</a> now.</> }] },
  ] },
  { slug: 'preview', group: 'Start here', title: 'Use the preview', lede: 'You can try the whole family loop in your browser in a few minutes.', sections: [
    { title: 'Open a sample family', body: [{ p: <>Go to <a href="/app/">the app</a> and choose a person. Ngozi is the parent, and Amara and Tobi are the children.</> }, { p: 'You can return to that page and choose somebody else whenever you like.' }] },
    { title: 'Follow one payment', body: [{ ordered: true, list: ['Open Amara’s app and choose Pay.', 'Enter “Bisi” as the payee and 2 as the amount.', 'Send the request, because Bisi is a new payee.', 'Change to Ngozi and open Requests.', 'Approve the payment, and then look at Activity.'] }] },
    { title: 'Start again', body: [{ p: 'On a computer, the side panel has a button that resets the preview. On a phone, you can create a new family from the sign-in page or clear the data for this site.' }, { note: 'The preview is stored in one browser. It does not move between devices.' }] },
  ] },
  { slug: 'run-locally', group: 'Start here', title: 'Run it on your computer', lede: 'The website is a React and TypeScript project that is built with Vite.', sections: [
    { title: 'What you need', body: [{ p: 'You need Node.js 22.12 or newer, and npm.' }] },
    { title: 'Start the site', body: [{ name: 'Terminal', code: 'cd web\nnpm install\nnpm run dev' }, { p: 'Vite prints a local address when it is ready. Changes appear in the browser as you save them.' }] },
    { title: 'Build for release', body: [{ name: 'Terminal', code: 'npm run build\nnpm run preview' }, { p: <>The first command checks the types and writes the site to <C>web/dist</C>. The second one serves that folder so that you can check it.</> }] },
  ] },
  { slug: 'allowance', group: 'Guides', title: 'Allowance', lede: 'An allowance is a payment that arrives every week.', sections: [
    { title: 'Set the amount and day', body: [{ ordered: true, list: ['Open the parent’s app and choose a child.', 'Choose “Change the allowance”.', 'Enter an amount, pick a day and save it.'] }] },
    { title: 'Where the money comes from', body: [{ p: 'Allowances, rewards and lesson bonuses are paid from the family pot. If the pot does not have enough money, the payment is not made and the app says so.' }] },
    { title: 'How payment is triggered', body: [{ p: 'In the preview, the parent presses a button to pay the allowance for the week.' }, { p: <>In the finished version, anybody will be able to call <C>pay_allowance</C>. The contract will check the schedule, so an early or repeated call will do nothing.</> }] },
  ] },
  { slug: 'chores', group: 'Guides', title: 'Chores', lede: 'A chore pays a reward after a parent approves the work.', sections: [
    { title: 'The steps', body: [{ head: ['Status', 'What it means'], rows: [['To do', 'The parent has posted the job.'], ['Waiting', 'The child has marked the job as done.'], ['Paid', 'The parent approved it, and the reward has moved.']] }] },
    { title: 'Send a job back', body: [{ p: 'A parent can send a job back if it is not finished. It returns to the child’s list, and no money moves.' }] },
  ] },
  { slug: 'goals', group: 'Guides', title: 'Savings goals', lede: 'A goal keeps money apart until the child reaches a target.', sections: [
    { title: 'Create a goal', body: [{ p: 'The child gives the goal a name and a target. They can then add money from their wallet at any time.' }] },
    { title: 'When the money unlocks', body: [{ list: ['The money unlocks when the target is reached.', 'It also unlocks if a parent approves an early release.'] }, { p: 'Money that goes into a goal does not count toward the daily limit, because it stays with the child.' }] },
    { title: 'Streaks', body: [{ p: 'A streak counts the weeks in a row in which a child has added to a goal. It starts again after a week without any saving.' }] },
  ] },
  { slug: 'limits', group: 'Guides', title: 'Limits and approvals', lede: 'Three checks decide whether a payment goes through.', sections: [
    { title: 'How a payment is judged', body: [{ head: ['Situation', 'Result'], rows: [['The wallet is frozen.', 'The payment is refused.'], ['The wallet does not have enough money.', 'The payment is refused.'], ['The payee is new.', 'A parent has to approve it.'], ['The total for the day would pass the limit.', 'A parent has to approve it.'], ['None of these is true.', 'The payment goes through at once.']] }] },
    { title: 'Approve or remember', body: [{ p: 'A parent can approve a new payee once. They can also approve and remember the payee, which adds the name to the approved list.' }] },
    { title: 'Freeze a wallet', body: [{ p: 'A parent can freeze a wallet from the child’s page. Payments stop until it is unfrozen, and the balance does not change.' }] },
  ] },
  { slug: 'lessons', group: 'Guides', title: 'Lessons and badges', lede: 'Five short lessons cover the basics of money.', sections: [
    { title: 'The lessons', body: [{ head: ['Lesson', 'What it covers'], rows: [['Needs and wants', 'It explains what should come first.'], ['Saving for later', 'It shows how small amounts add up.'], ['Spotting a scam', 'It teaches the common warning signs.'], ['How interest works', 'It explains the price of borrowing.'], ['Planning a budget', 'It shows how to plan before spending.']] }] },
    { title: 'How to earn a badge', body: [{ p: 'Each lesson ends with three questions, and all three answers have to be right. A child can try as many times as they like.' }, { p: 'The preview adds a bonus of one dollar for each new badge. Badges cannot be sold or given away.' }] },
  ] },
  { slug: 'architecture', group: 'For developers', title: 'How it fits together', lede: 'Pocket has a website, a small server and two contracts on Stellar.', sections: [
    { title: 'The parts', body: [planned, { head: ['Part', 'Job', 'Planned tools'], rows: [['Website', 'It shows the app and asks for passkeys.', 'React, Vite and TypeScript'], ['Server', 'It pays network fees and creates wallets.', 'Node.js and Fastify'], ['Contracts', 'They hold the money and check the rules.', 'Rust and the Soroban SDK'], ['Network', 'It records every payment.', 'Stellar testnet']] }] },
    { title: 'A payment from start to finish', body: [{ ordered: true, list: ['The child enters a payment and confirms it with a passkey.', 'The server wraps the payment and covers the network fee.', <>The child’s wallet runs <C>__check_auth</C> to test the rules.</>, 'The money moves if every rule is met.', 'The app reads the event and updates the activity list.'] }] },
    { title: 'Why fees are sponsored', body: [{ p: 'Stellar charges a small fee in its own currency, XLM. Pocket plans to pay that fee, so a family only ever needs to hold dollars.' }] },
  ] },
  { slug: 'pocket-account', group: 'For developers', title: 'The pocket_account contract', lede: 'Each child will have one of these contracts as their wallet.', sections: [
    { title: 'What works now', body: [{ note: 'The contract is built and tested on the Stellar test network. The app does not use it yet, and no outside expert has reviewed it.', warn: true }] },
    { title: 'What it stores', body: [{ head: ['Name', 'Purpose'], rows: [[<C>child_signer</C>, 'This is the child’s public passkey.'], [<C>parent_signer</C>, 'This is the parent’s public passkey.'], [<C>token</C>, 'This is the currency that the child can spend.'], [<C>family</C>, 'This is the address of the family contract.'], [<C>daily_limit</C>, 'This is the most a child can spend in a day.'], [<C>spent_today</C>, 'This is the total for the current day, which starts at midnight UTC.'], [<C>payees</C>, 'These are the payees a parent has approved. There can be up to 50.'], [<C>frozen</C>, 'This says whether the wallet is frozen.']] }, { p: <>Anybody can read all of this by calling <C>wallet</C>.</> }] },
    { title: 'Who can sign', body: [{ head: ['Signature', 'What it allows'], rows: [['Parent', 'The parent can approve anything, even while the wallet is frozen.'], ['Child', 'The child can pay approved payees within the limit and use the family contract.'], ['Both', 'This works like the parent’s signature. It is for a request that the child made and the parent agreed to.']] }, { p: 'Payments that a parent approves still count toward the total for the day. Money that goes into a savings goal does not.' }] },
    { title: 'Functions for parents', body: [{ head: ['Function', 'What it does'], rows: [[<C>set_limit</C>, 'It changes the daily limit.'], [<C>allow</C>, 'It adds a payee to the list.'], [<C>disallow</C>, 'It removes a payee from the list.'], [<C>freeze</C>, 'It stops the child from using the wallet.'], [<C>unfreeze</C>, 'It lets the child use the wallet again.'], [<C>set_child_signer</C>, 'It replaces the child’s passkey, for example after a phone is lost.'], [<C>set_family</C>, 'It connects the wallet to a family contract.']] }] },
    { title: 'Why a payment is refused', body: [{ head: ['Error', 'What it means'], rows: [['1 to 3', 'The passkey approval is not complete, or it was made for something else.'], ['4', 'The wallet is frozen.'], ['5', 'Only a parent can approve this action.'], ['6', 'The payee is new.'], ['7', 'The payment would go over the daily limit.']] }] },
    { title: 'Try the rules yourself', body: [{ name: 'Terminal', code: 'cd web\nnode scripts/try-wallet.mjs' }, { p: 'This makes a new wallet on the test network, sends free test money and checks each rule.' }] },
  ] },
  { slug: 'pocket-family', group: 'For developers', title: 'The pocket_family contract', lede: 'Each family will share one contract for allowance, chores, goals and lessons.', sections: [
    { title: 'Allowance', body: [planned, { name: 'Planned interface', code: 'set_allowance(child, amount, period)\npay_allowance(child)' }, { p: 'A parent sets the allowance. Anybody can trigger the payment once it is due.' }] },
    { title: 'Chores and goals', body: [{ head: ['Function', 'What it does'], rows: [[<C>post_chore</C>, 'A parent adds a job and its reward.'], [<C>submit_chore</C>, 'A child marks the job as done.'], [<C>approve_chore</C>, 'A parent approves it, and the reward is paid.'], [<C>reject_chore</C>, 'A parent sends the job back.'], [<C>create_goal</C>, 'A child starts a goal with a target.'], [<C>deposit_goal</C>, 'A child adds money to a goal.'], [<C>withdraw_goal</C>, 'It releases the money if the target is met or a parent agrees.']] }] },
    { title: 'Lessons', body: [{ name: 'Planned interface', code: 'complete_lesson(child, lesson_id, answers_hash)' }, { p: 'The contract compares the answers with a stored hash. If they match, it records the badge and pays any bonus.' }] },
    { title: 'Events', body: [{ p: 'Every action will publish an event. The activity list in the app will be built from those events.' }] },
  ] },
  { slug: 'security', group: 'For developers', title: 'Security', lede: 'This page explains what protects a family’s money, and what does not yet.', sections: [
    { title: 'What the preview protects', body: [{ note: 'The preview holds no real money. Anybody who can use your browser can also open the sample family.', warn: true }, { p: 'The rules in the preview run in the browser, so they only show how the finished app will behave.' }] },
    { title: 'What the contracts will add', body: [{ list: ['The wallet itself will check every rule.', 'Passkeys will replace passwords and secret phrases.', 'A lost child’s phone will not lock a parent out, because the parent has a separate key.'] }] },
    { title: 'What has not been done', body: [{ p: 'The family contract has not been written, and no outside expert has reviewed the wallet. Pocket should not be used with real money until that has happened.' }] },
  ] },
];
export const docHref = (d: Doc) => (d.slug ? `/docs/${d.slug}/` : '/docs/');
