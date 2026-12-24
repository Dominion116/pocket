// Tries the child wallet on the Stellar test network with real transfers of test XLM.
// It makes a new wallet, checks the rules one by one and stops with an error if any rule fails.
// Run it with: node scripts/try-wallet.mjs
import { Asset, Keypair, Networks, nativeToScVal, xdr } from '@stellar/stellar-sdk';
import { address, allowed, approval, call, coins, contracts, deploy, finish, instructionLimit, payer, pretendPasskey, read, refused, say, server } from './testnet.mjs';

const token = Asset.native().contractId(Networks.TESTNET);
const child = pretendPasskey();
const parent = pretendPasskey();
const approvals = {
  child: (p) => approval('Child', child.sign(p)),
  parent: (p) => approval('Parent', parent.sign(p)),
  both: (p) => approval('Both', child.sign(p), parent.sign(p)),
  'child posing as parent': (p) => approval('Parent', child.sign(p)),
};

await server.fundAddress(payer.publicKey());
const [shop, kofi] = [Keypair.random().publicKey(), Keypair.random().publicKey()];
await server.fundAddress(shop);
await server.fundAddress(kofi);
const wallet = await deploy(contracts.pocketAccountWasm, [nativeToScVal(child.publicKey), nativeToScVal(parent.publicKey), address(token), coins(5), xdr.ScVal.scvVoid()]);
console.log('The wallet is', wallet);
await call(token, 'transfer', [address(payer.publicKey()), address(wallet), coins(100)]);

const pay = (to, amount, who) => call(token, 'transfer', [address(wallet), address(to), coins(amount)], approvals[who]);
const change = (name, args, who) => call(wallet, name, args, approvals[who]);

await refused('A child cannot pay somebody new.', 6, () => pay(shop, 1, 'child'));
await refused('A child cannot approve a payee.', 5, () => change('allow', [address(shop)], 'child'));
await refused('A child cannot sign as the parent.', 'signature', () => change('allow', [address(shop)], 'child posing as parent'));
await allowed('A parent can approve a payee.', () => change('allow', [address(shop)], 'parent'));
const paid = await allowed('A child can pay an approved payee.', () => pay(shop, 3, 'child'));
await refused('A child cannot go over the daily limit.', 7, () => pay(shop, 3, 'child'));
await allowed('A parent and a child can go over the limit together.', () => pay(shop, 3, 'both'));
await allowed('A parent can pay somebody new.', () => pay(kofi, 1, 'parent'));
await allowed('A parent can freeze the wallet.', () => change('freeze', [], 'parent'));
await refused('A child cannot use a frozen wallet.', 4, () => pay(shop, 1, 'child'));
await refused('A child cannot unfreeze the wallet.', 4, () => change('unfreeze', [], 'child'));
await allowed('A parent can unfreeze the wallet.', () => change('unfreeze', [], 'parent'));

const now = await read(wallet, 'wallet');
say(now.spent_today === 70_000_000n && now.frozen === false && now.payees.length === 1, 'The wallet remembers what was spent and who was approved.');
const left = Number(await read(token, 'balance', { id: wallet })) / 1e7;
say(left === 93, 'The balance is right.', `(${left} XLM)`);
if (paid) console.log('A child payment used', paid.instructions.toLocaleString('en-US'), 'instructions. One transaction can use up to', (await instructionLimit()).toLocaleString('en-US') + '.');
finish();
