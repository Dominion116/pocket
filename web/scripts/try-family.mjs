// Tries a whole family on the Stellar test network with demo dollars.
// It makes a parent, a child's wallet and a family contract, and then uses them together the way the app will.
// Run it with: node scripts/try-family.mjs
import { nativeToScVal, xdr } from '@stellar/stellar-sdk';
import { lessons } from '../src/app/lessons.ts';
import { address, allowed, approval, call, coins, contracts, deploy, finish, instructionLimit, payer, pretendPasskey, read, refused, say, server, sha256 } from './testnet.mjs';

const { dollar, faucet, passkeyAccountWasm, pocketAccountWasm, pocketFamilyWasm } = contracts;
const [childKey, parentKey] = [pretendPasskey(), pretendPasskey()];
const asChild = (p) => approval('Child', childKey.sign(p));
const asParent = (p) => parentKey.sign(p); // The parent's own address is a plain passkey account.
const asChildsParent = (p) => approval('Parent', parentKey.sign(p)); // The parent's key also opens the child's wallet.
const wrongKey = (p) => childKey.sign(p);

const bytes = (b) => nativeToScVal(new Uint8Array(b));
const number = (n) => nativeToScVal(n, { type: 'u32' });
const seconds = (n) => nativeToScVal(BigInt(n), { type: 'u64' });
const name = (s) => nativeToScVal(s, { type: 'string' });
/** The contract keeps this hash of the lesson's number and its three right answers. */
const answers = (i, picks = lessons[i].questions.map((q) => q.right)) => bytes(sha256(Buffer.from([i, ...picks])));

await server.fundAddress(payer.publicKey());
const parent = await deploy(passkeyAccountWasm, [bytes(parentKey.publicKey)]);
const family = await deploy(pocketFamilyWasm, [address(parent), address(dollar), xdr.ScVal.scvVec(lessons.map((_, i) => answers(i)))]);
const amara = await deploy(pocketAccountWasm, [bytes(childKey.publicKey), bytes(parentKey.publicKey), address(dollar), coins(5), address(family)]);
console.log('The parent is', parent, '\nThe family is', family, '\nThe child is ', amara);

const most = { name: '', instructions: 0 };
const use = async (fn, args, sign) => {
  const done = await call(family, fn, args, sign);
  if (done.instructions > most.instructions) Object.assign(most, { name: fn, instructions: done.instructions });
  return done;
};
const has = async (id) => Number(await read(dollar, 'balance', { id })) / 1e7;
const kid = address(amara);
const DAY = 86_400;

await allowed('The faucet gives the parent 100 demo dollars.', () => call(faucet, 'give', [address(parent), coins(100)]));
await refused('The faucet gives no more than 100 at a time.', 1, () => call(faucet, 'give', [address(parent), coins(101)]));
await allowed('The parent pays 50 into the family pot.', () => use('fund', [address(parent), coins(50)], asParent));
await refused('A wrong passkey cannot add a child.', 'signature', () => use('add_child', [kid], wrongKey));
await allowed('The parent adds a child.', () => use('add_child', [kid], asParent));

const start = Math.floor(Date.now() / 1000) - 3600;
await allowed('The parent sets a weekly allowance of 10.', () => use('set_allowance', [kid, coins(10), seconds(7 * DAY), seconds(start)], asParent));
await allowed('Anybody can trigger an allowance that is due.', () => use('pay_allowance', [kid]));
await refused('The allowance cannot be paid twice in one week.', 7, () => use('pay_allowance', [kid]));

const chore = await allowed('The parent posts a chore for 2.', () => use('post_chore', [kid, name('Wash the dishes'), coins(2)], asParent));
await refused('The parent cannot pay for a chore that is not finished.', 10, () => use('approve_chore', [number(chore.value)], asParent));
await allowed('The child says that the chore is finished.', () => use('submit_chore', [kid, number(chore.value)], asChild));
await refused('The child cannot approve the chore.', 'signature', () => use('approve_chore', [number(chore.value)], wrongKey));
await allowed('The parent approves the chore, which pays the child.', () => use('approve_chore', [number(chore.value)], asParent));
say((await has(amara)) === 12, 'The child now has 12.');

const goal = await allowed('The child creates a goal of 8.', () => use('create_goal', [kid, name('Football boots'), coins(8)], asChild));
const save = (amount) => use('deposit_goal', [kid, number(goal.value), coins(amount)], asChild);
const take = (sign = asChild) => use('withdraw_goal', [kid, number(goal.value)], sign);
await allowed('The child saves 6, which is more than the daily limit for payments.', () => save(6));
await refused('The child cannot take the money out early.', 14, () => take());
await refused('The child cannot pay their own money into the pot.', 5, () => use('fund', [kid, coins(1)], asChild));
await refused('The parent cannot take the savings.', 8, () => use('withdraw', [address(parent), coins(39)], asParent));
const topUp = await allowed('The child tries to save 6 more.', () => save(6));
say(topUp?.value === 20_000_000n, 'The goal takes only the 2 that it still needs.');
await allowed('The child takes the money out of the finished goal.', () => take());
say((await has(amara)) === 12, 'The child has 12 again.');

await allowed('The parent adds a bonus of 1 to the first lesson.', () => use('set_bonus', [number(0), coins(1)], asParent));
await refused('Wrong answers earn nothing.', 16, () => use('complete_lesson', [kid, number(0), answers(0, [0, 0, 0])], asChild));
await allowed('The right answers earn a badge and the bonus.', () => use('complete_lesson', [kid, number(0), answers(0)], asChild));
await refused('The same lesson cannot pay twice.', 17, () => use('complete_lesson', [kid, number(0), answers(0)], asChild));

await allowed('The parent freezes the wallet.', () => call(amara, 'freeze', [], asChildsParent));
await refused('A frozen child cannot create a goal.', 4, () => use('create_goal', [kid, name('A kite'), coins(1)], asChild));

const child = await read(family, 'child', { child: amara });
say(child.streak === 1 && child.badges.length === 1 && child.goals.length === 0, 'The family remembers the streak, the badge and the closed goal.');
const now = await read(family, 'family');
say(now.pot === 370_000_000n && now.saved === 0n && (await has(amara)) === 13, 'Every dollar is accounted for.', '(37 in the pot and 13 with the child)');
console.log('The heaviest call was', most.name, 'with', most.instructions.toLocaleString('en-US'), 'instructions. One transaction can use up to', (await instructionLimit()).toLocaleString('en-US') + '.');
finish();
