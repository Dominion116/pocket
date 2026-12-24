/** Makes a ready-made family for people who want to look around. It mirrors the sample family in the browser preview. */
import { randomBytes } from 'node:crypto';
import { StrKey, nativeToScVal, xdr } from '@stellar/stellar-sdk';
import { pretendPasskey, type PretendKey } from '../../web/src/stellar/pretend.ts';
import { address, answers, cents, contracts, text, u32, u64, type Pocket } from './pocket.ts';
import type { Sign } from './network.ts';

const WEEK = 7 * 86_400;
const symbol: ['symbol', null] = ['symbol', null];

/** Signs for the parent's own address, which is a plain passkey account. */
const asAccount = (key: PretendKey): Sign => async (payload) => {
  const a = await key.sign(payload);
  return nativeToScVal(
    { authenticator_data: a.authenticatorData, client_data_json: a.clientDataJson, signature: a.signature },
    { type: { authenticator_data: symbol, client_data_json: symbol, signature: symbol } },
  );
};
/** Signs for a child's wallet, which has to know who is signing. */
const asWallet = (who: 'Child' | 'Parent', key: PretendKey): Sign => async (payload) => xdr.ScVal.scvVec([nativeToScVal(who, { type: 'symbol' }), await asAccount(key)(payload)]);

export async function createDemo(pocket: Pocket) {
  const { network } = pocket;
  const [ngozi, amara, tobi] = await Promise.all([pretendPasskey(), pretendPasskey(), pretendPasskey()]);
  // A shop only has to receive money here, so any address will do.
  const [shop, canteen] = [randomBytes(32), randomBytes(32)].map((b) => StrKey.encodeContract(b));

  // Each step waits for the one before it, and the calls inside a step do not depend on each other.
  const { parent, family } = await pocket.createFamily(ngozi.publicKey);
  const give = (to: string, amount: number) => network.call(contracts.faucet, 'give', [address(to), cents(amount)]);
  const [{ wallet: amaraWallet }, { wallet: tobiWallet }] = await Promise.all([
    pocket.createWallet(amara.publicKey, ngozi.publicKey, family, 500),
    pocket.createWallet(tobi.publicKey, ngozi.publicKey, family, 300),
    give(parent, 10_000),
  ]);

  const byParent = (name: string, args: xdr.ScVal[]) => network.call(family, name, args, asAccount(ngozi));
  const [a, t] = [address(amaraWallet), address(tobiWallet)];
  await Promise.all([
    give(amaraWallet, 4_100),
    give(tobiWallet, 550),
    byParent('fund', [address(parent), cents(8_000)]),
    byParent('add_child', [a]),
    byParent('add_child', [t]),
    byParent('set_bonus', [u32(0), cents(100)]),
    network.call(amaraWallet, 'allow', [address(shop)], asWallet('Parent', ngozi)),
    network.call(amaraWallet, 'allow', [address(canteen)], asWallet('Parent', ngozi)),
    network.call(tobiWallet, 'allow', [address(shop)], asWallet('Parent', ngozi)),
  ]);

  const byAmara = (name: string, args: xdr.ScVal[]) => network.call(family, name, [a, ...args], asWallet('Child', amara));
  const byTobi = (name: string, args: xdr.ScVal[]) => network.call(family, name, [t, ...args], asWallet('Child', tobi));
  const now = Math.floor(Date.now() / 1000) - 60;
  const [boots, present, pens, dishes] = await Promise.all([
    byAmara('create_goal', [text('Football boots'), cents(3_000)]),
    byAmara('create_goal', [text('A present for Tobi'), cents(1_000)]),
    byTobi('create_goal', [text('Colouring pens'), cents(800)]),
    byParent('post_chore', [a, text('Wash the dishes'), cents(200)]),
    byParent('post_chore', [a, text('Walk the dog'), cents(300)]),
    byParent('post_chore', [t, text('Water the plants'), cents(100)]),
    byParent('set_allowance', [a, cents(1_000), u64(WEEK), u64(now)]),
    byParent('set_allowance', [t, cents(500), u64(WEEK), u64(now)]),
  ]);

  await Promise.all([
    byAmara('deposit_goal', [u32(Number(boots.value)), cents(1_800)]),
    byAmara('deposit_goal', [u32(Number(present.value)), cents(1_000)]),
    byTobi('deposit_goal', [u32(Number(pens.value)), cents(200)]),
    byAmara('submit_chore', [u32(Number(dishes.value))]),
    byAmara('complete_lesson', [u32(0), answers(0)]),
    network.call(family, 'pay_allowance', [a]),
    network.call(family, 'pay_allowance', [t]),
  ]);

  return {
    family,
    parent: { name: 'Ngozi', address: parent, secret: ngozi.secret },
    children: [
      { name: 'Amara', age: 12, address: amaraWallet, secret: amara.secret },
      { name: 'Tobi', age: 9, address: tobiWallet, secret: tobi.secret },
    ],
    payees: [{ name: 'Corner shop', address: shop }, { name: 'School canteen', address: canteen }],
  };
}
