/** Runs the same screens as the preview, but with a family on the Stellar test network. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { address, bytes, call, cents, currencyOf, keyOf, latestLedger, number, OLD_DOLLAR, readEvents, readFamily, seconds, text, USDC, type By, type Happened } from '../stellar/family';
import { changeNote, newKey, readNote, type Note } from '../stellar/notebook';
import { createPasskey, toText } from '../stellar/passkey';
import { pretendPasskey } from '../stellar/pretend';
import { Refused, ask } from '../stellar/server';
import { lessons } from './lessons';
import { addSigner, keepSession, type Draft, type Session, type Signer } from './session';
import { dayKey, days, FamilyContext, goalOpen, judge, money, thisWeek, type Action, type Chore, type Entry, type Family } from './state';

const DAY = 86_400;
const WEEK = 7 * DAY;
const now = () => Math.floor(Date.now() / 1000);
/** Weeks and days follow UTC here, because the contract does. */
const weekOf = (time: number) => Math.floor((Math.floor(time / DAY) + 3) / 7);
const weekday = (time: number) => (Math.floor(time / DAY) + 3) % 7;
/** The next time that it is `day`, counting today unless this week has been paid already. */
export function firstPayment(day: number, paid: boolean) {
  const start = Math.floor(now() / DAY) * DAY + ((day - weekday(now()) + 7) % 7) * DAY;
  return paid && weekOf(start) === weekOf(now()) ? start + WEEK : start;
}
export const short = (id: string) => `${id.slice(0, 4)}…${id.slice(-4)}`;

const why: Record<string, Record<number, string>> = {
  wallet: { 2: 'Your device did not confirm who you are. Please try again.', 4: 'This wallet is frozen, so money cannot be moved.', 5: 'Only a parent can approve this.', 6: 'This payee is new, so a parent needs to approve the payment.', 7: 'This goes over the daily limit, so a parent needs to approve it.', 8: 'The child and the parent have to use different passkeys.', 11: 'The list of payees is full.' },
  family: { 3: 'The list is full. Finish or remove something first.', 7: 'The allowance is not due yet.', 8: 'The family pot does not have enough money. Add some first.', 9: 'This job is no longer on the list.', 10: 'This job has not been marked as done.', 11: 'This job was already marked as done.', 13: 'This goal already has all the money it needs.', 14: 'This goal is still locked.', 17: 'You already have this badge.' },
  dollar: { 10: 'The wallet does not have enough money.', 13: 'This address cannot receive USDC yet.' },
};
export function explain(error: unknown): string {
  if (error instanceof Refused) return (error.by && why[error.by]?.[error.number!]) || (error.message === 'The network refused this call.' ? 'The network refused this. Check that the right person approved it, and try again.' : error.message);
  if (error instanceof DOMException) return error.name === 'NotAllowedError' ? 'The passkey was not confirmed, so nothing was sent.' : 'This device could not use the passkey.';
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

/** The contract that this family pays with. */
const currency = (s: Session) => s.currency ?? OLD_DOLLAR;

type Chain = Awaited<ReturnType<typeof readFamily>>;
type Log = { cursor?: string; events: Happened[] };
const logKey = (s: Session) => `pocket-log-${s.family}`;
function savedLog(s: Session): Log {
  try { return JSON.parse(localStorage.getItem(logKey(s)) ?? '') as Log; } catch { return { events: [] }; }
}

function entries(note: Note, session: Session, log: Log): Entry[] {
  const kid = (id: string) => note.children.find((c) => c.address === id)?.name ?? 'Your child';
  const rows = log.events.flatMap((e): Omit<Entry, 'id'>[] => {
    const base = { childId: e.child, at: e.at, tx: e.tx };
    const { name = '', amount = 0, reward = 0, bonus = 0, lesson = 0 } = e.data;
    switch (e.name) {
      case 'allowance_paid': return [{ ...base, kind: 'allowance', title: 'Weekly allowance', note: 'The allowance arrived.', amount }];
      case 'chore_approved': return [{ ...base, kind: 'chore', title: name, note: 'The job was approved.', amount: reward }];
      case 'goal_deposited': return [{ ...base, kind: 'save', title: name, note: `${kid(e.child)} added to a goal.`, amount: -amount }];
      case 'goal_withdrawn': return amount ? [{ ...base, kind: 'save', title: name, note: `${kid(e.child)} opened a goal.`, amount }] : [];
      case 'lesson_passed': return [{ ...base, kind: 'bonus', title: lessons[lesson]?.title ?? 'A lesson', note: `${kid(e.child)} passed a lesson.`, amount: bonus }];
      // Money that moves into a goal is a transfer too, but the goal has its own entry.
      case 'transfer': return e.to === session.family ? [] : [{ ...base, kind: 'pay', title: note.names[e.to!] ?? short(e.to!), note: `${kid(e.child)}’s wallet sent this.`, amount: -amount }];
      default: return [];
    }
  });
  rows.push(...note.declined.map((d) => ({ childId: d.child, kind: 'note' as const, title: d.title, note: 'A request was declined.', amount: 0, at: d.at })));
  return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200).map((r, i) => ({ ...r, id: rows.length - i }));
}

function shape(session: Session, note: Note, chain: Chain, log: Log, busy: string, toast: Family['toast']): Family {
  const list = entries(note, session, log);
  const children = note.children.flatMap((n) => {
    const c = chain.children.find((x) => x.address === n.address);
    if (!c) return [];
    const paid = list.some((e) => e.childId === n.address && e.kind === 'allowance' && weekOf(Date.parse(e.at) / 1000) === weekOf(now()));
    return [{
      id: n.address, name: n.name, age: n.age, face: n.face, balance: c.balance, limit: c.limit, spent: c.spent, spentDay: dayKey(), frozen: c.frozen,
      allowance: c.allowance, day: c.allowance ? weekday(c.nextPay) : 4, paidWeek: paid ? thisWeek() : 0, nextPay: c.nextPay,
      payees: c.payees.map((id, i) => ({ id: i, name: note.names[id] ?? short(id), ok: true, address: id })),
      goals: c.goals, badges: c.badges.flatMap((b) => lessons[b]?.id ?? []), streak: c.streak, savedWeek: c.streak ? thisWeek() : 0,
    }];
  });
  const known = (id: string) => children.some((c) => c.id === id);
  const paidJobs = log.events.filter((e) => e.name === 'chore_approved' && known(e.child)).reverse().slice(0, 10)
    .map((e): Chore => ({ id: e.data.id!, childId: e.child, name: e.data.name ?? '', reward: e.data.reward ?? 0, status: 'paid' }));
  return {
    parent: note.parent, parentFace: note.parentFace, vault: chain.pot, bonus: chain.bonus, children, nextId: 0, toast, log: list,
    chores: [...chain.chores.filter((c) => known(c.child)).map((c): Chore => ({ id: c.id, childId: c.child, name: c.name, reward: c.reward, status: c.submitted ? 'waiting' : 'open' })).reverse(), ...paidJobs],
    requests: note.requests.flatMap((r): Family['requests'] => {
      const c = children.find((x) => x.id === r.child);
      if (!c) return [];
      if (r.kind === 'pay') return [{ id: r.id, childId: r.child, kind: 'pay', to: r.to, address: r.address, amount: r.amount, reason: r.reason }];
      if (r.kind === 'phone') return [{ id: r.id, childId: r.child, kind: 'phone', key: r.key, to: c.name, amount: 0, reason: 'Say yes only if you can see the phone.' }];
      const g = c.goals.find((x) => x.id === r.goal);
      return g && !goalOpen(g) ? [{ id: r.id, childId: r.child, kind: 'release', goalId: g.id, to: g.name, amount: g.saved, reason: 'The goal has not been met yet.' }] : [];
    }),
    live: { busy, demo: session.demo, usdc: currency(session) === USDC, family: session.family, here: Object.keys(session.signers), waiting: note.children.filter((n) => { const s = session.signers[n.address]; const c = chain.children.find((x) => x.address === n.address); return s?.kind === 'passkey' && s.publicKey && c && toText(c.signer) !== s.publicKey; }).map((n) => n.address) },
  };
}

const nextRequest = (n: Note) => Math.max(0, ...n.requests.map((r) => r.id)) + 1;

export default function Live({ session, fallback, broken, children }: { session: Session; fallback: ReactNode; broken: (message: string, retry: () => void) => ReactNode; children: ReactNode }) {
  const data = useRef<{ note: Note; chain: Chain; log: Log } | null>(null);
  const [, draw] = useState(0);
  const [busy, setBusy] = useState('');
  const working = useRef(false);
  const [toast, setToast] = useState<Family['toast']>(null);
  const [problem, setProblem] = useState('');
  const turn = useRef(0);
  const say = (message: string, bad = false) => setToast({ id: Date.now(), text: message, bad });

  const refresh = useCallback(async () => {
    const mine = ++turn.current;
    const { note } = await readNote(session.key);
    if (!note) throw new Error('This family could not be found. It may have been unused for more than 90 days.');
    const wallets = note.children.map((c) => c.address);
    const old = data.current?.log ?? savedLog(session);
    const [chain, more] = await Promise.all([readFamily(session.family, wallets, currency(session)), readEvents(session.family, wallets, currency(session), session.from, old.cursor)]);
    if (mine !== turn.current) return; // A newer answer is already on its way.
    const seen = new Set(old.events.map((e) => e.id));
    const log = { cursor: more.cursor, events: [...old.events, ...more.events.filter((e) => !seen.has(e.id))].slice(-400) };
    data.current = { note, chain, log };
    try { localStorage.setItem(logKey(session), JSON.stringify(log)); } catch { /* The history is read again next time. */ }
    setProblem('');
    draw((n) => n + 1);
  }, [session]);

  // Look for changes from other phones, and pay any allowance that is due when the app opens.
  useEffect(() => {
    let gone = false;
    let timer = 0;
    const later = () => { timer = window.setTimeout(look, document.hidden ? 30_000 : 9_000); };
    const look = async () => {
      if (!working.current) await refresh().catch(() => { /* The last answer stays on screen until the network returns. */ });
      if (!gone) later();
    };
    (async () => {
      try { await refresh(); } catch (e) { if (!gone) setProblem(explain(e)); return; }
      for (const c of data.current?.chain.children ?? []) {
        if (gone || !c.allowance || c.nextPay > now() || c.allowance > data.current!.chain.pot) continue;
        const name = data.current!.note.children.find((n) => n.address === c.address)?.name;
        await call(session.family, 'pay_allowance', [address(c.address)]).then(() => { if (!gone) say(`${name}’s allowance of ${money(c.allowance)} arrived.`); return refresh(); }).catch(() => { /* Another phone may have paid it first. */ });
      }
      if (!gone) later();
    })();
    return () => { gone = true; clearTimeout(timer); };
  }, [session, refresh, problem === '' ? 0 : problem]);

  if (problem && !data.current) return broken(problem, () => { setProblem(''); });
  if (!data.current) return fallback;
  const { note, chain, log } = data.current;
  const family = shape(session, note, chain, log, busy, toast);

  const parentBy = (as: 'account' | 'Parent'): By => {
    const signer = session.signers.parent;
    if (!signer) throw new Error('The parent’s passkey is not on this device.');
    return { signer, as };
  };
  const childBy = (id: string): By => {
    const signer = session.signers[id];
    if (!signer) throw new Error('This child’s passkey is not on this device.');
    if (family.live!.waiting.includes(id)) throw new Error('A parent has to approve this phone before it can be used.');
    return { signer, as: 'Child' };
  };
  const byParent = (name: string, args: Parameters<typeof call>[2]) => call(session.family, name, args, parentBy('account'));
  const byChild = (id: string, name: string, args: Parameters<typeof call>[2]) => call(session.family, name, [address(id), ...args], childBy(id));
  const onWallet = (id: string, name: string, args: Parameters<typeof call>[2]) => call(id, name, args, parentBy('Parent'));
  const kid = (id: string) => family.children.find((c) => c.id === id)!;
  const write = async (change: (n: Note) => Note) => { data.current!.note = await changeNote(session.key, change); };

  /** Does what a person asked for, and returns the message to show. */
  async function perform(a: Action): Promise<string> {
    switch (a.type) {
      case 'fund':
        if (currency(session) !== USDC) throw new Error('This family was made with Pocket’s old demo dollars, which are no longer given out. Create a new family to use USDC.');
        await ask('/usdc', { family: session.family, amount: a.amount });
        return `${money(a.amount)} of testnet USDC was added.`;
      case 'face':
        await write((n) => ({ ...n, children: n.children.map((c) => (c.address === a.childId ? { ...c, face: a.face } : c)) }));
        return `${kid(a.childId).name} has a new character.`;
      case 'edit': {
        const c = kid(a.childId);
        if (a.patch.limit !== undefined) await onWallet(c.id, 'set_limit', [cents(a.patch.limit)]);
        if (a.patch.frozen !== undefined) await onWallet(c.id, a.patch.frozen ? 'freeze' : 'unfreeze', []);
        if (a.patch.allowance !== undefined) await byParent('set_allowance', [address(c.id), cents(a.patch.allowance), seconds(WEEK), seconds(firstPayment(a.patch.day ?? c.day, c.paidWeek === thisWeek()))]);
        return a.text;
      }
      case 'allowance': {
        const c = kid(a.childId);
        await call(session.family, 'pay_allowance', [address(c.id)]);
        return `${c.name} received ${money(c.allowance)}.`;
      }
      case 'payee': {
        const c = kid(a.childId);
        if (c.payees.some((p) => p.address === a.address)) throw new Error(`${c.name} can already pay this address.`);
        await onWallet(c.id, 'allow', [address(a.address!)]);
        await write((n) => ({ ...n, names: { ...n.names, [a.address!]: a.name } }));
        return `${c.name} can now pay ${a.name}.`;
      }
      case 'unpayee': {
        const c = kid(a.childId);
        await onWallet(c.id, 'disallow', [address(c.payees.find((p) => p.id === a.id)!.address!)]);
        return 'The payee was removed.';
      }
      case 'post':
        await byParent('post_chore', [address(a.childId), text(a.name), cents(a.reward)]);
        return `The job was posted for ${kid(a.childId).name}.`;
      case 'done': {
        const job = family.chores.find((c) => c.id === a.id)!;
        await byChild(job.childId, 'submit_chore', [number(a.id)]);
        return 'The job was sent to your parent to check.';
      }
      case 'grade': {
        const job = family.chores.find((c) => c.id === a.id)!;
        await byParent(a.ok ? 'approve_chore' : 'reject_chore', [number(a.id)]);
        return a.ok ? `${kid(job.childId).name} earned ${money(job.reward)}.` : `The job went back to ${kid(job.childId).name}.`;
      }
      case 'pay': {
        const c = kid(a.childId);
        const known = c.payees.find((p) => p.name.toLowerCase() === a.to.toLowerCase());
        const to = known?.address ?? a.address!;
        const verdict = judge(c, a.to, a.amount);
        if (verdict.kind === 'stop') throw new Error(verdict.text);
        if (verdict.kind === 'ask') {
          await write((n) => ({ ...n, requests: [{ id: nextRequest(n), child: c.id, kind: 'pay' as const, to: a.to, address: to, amount: a.amount, reason: known ? 'This is over the daily limit.' : 'This payee is new.' }, ...n.requests].slice(0, 30) }));
          return 'The request was sent to your parent.';
        }
        await call(currency(session), 'transfer', [address(c.id), address(to), cents(a.amount)], childBy(c.id));
        return `You paid ${a.to} ${money(a.amount)}.`;
      }
      case 'answer': {
        const r = family.requests.find((x) => x.id === a.id);
        if (!r) return 'This request has already been answered.';
        const c = kid(r.childId);
        const without = (n: Note) => ({ ...n, requests: n.requests.filter((x) => x.id !== a.id) });
        if (!a.ok) {
          await write((n) => ({ ...without(n), declined: r.kind === 'pay' ? [{ id: a.id, child: c.id, title: r.to, at: new Date().toISOString() }, ...n.declined].slice(0, 20) : n.declined }));
          return 'The request was declined.';
        }
        if (r.kind === 'release') {
          await byParent('release_goal', [address(c.id), number(r.goalId)]);
          await write(without);
          return `${c.name} can now use this money.`;
        }
        if (r.kind === 'phone') {
          await onWallet(c.id, 'set_child_signer', [bytes(Uint8Array.from(atob(r.key.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0)))]);
          await write(without);
          return `${c.name} can now use the new phone. The old passkey has stopped working.`;
        }
        if (c.frozen) throw new Error(`${c.name}’s wallet is frozen. Unfreeze it before you approve this.`);
        if (r.amount > c.balance) throw new Error(`${c.name} only has ${money(c.balance)}, so this cannot be paid.`);
        await call(currency(session), 'transfer', [address(c.id), address(r.address!), cents(r.amount)], parentBy('Parent'));
        // The money has moved, so the request goes away before anything else can fail.
        await write((n) => ({ ...without(n), names: { ...n.names, [r.address!]: n.names[r.address!] ?? r.to } }));
        if (a.remember) await onWallet(c.id, 'allow', [address(r.address!)]);
        return `${r.to} received ${money(r.amount)}.`;
      }
      case 'goal':
        await byChild(a.childId, 'create_goal', [text(a.name), cents(a.target)]);
        return 'Your goal was created.';
      case 'save': {
        const c = kid(a.childId);
        const g = c.goals.find((x) => x.id === a.id)!;
        const amount = Math.min(a.amount, g.target - g.saved);
        if (amount > c.balance) throw new Error(`The wallet only has ${money(c.balance)}.`);
        await byChild(c.id, 'deposit_goal', [number(a.id), cents(amount)]);
        return g.saved + amount === g.target ? 'You reached your goal, so the money is unlocked.' : `You saved ${money(amount)}.`;
      }
      case 'take': {
        const g = kid(a.childId).goals.find((x) => x.id === a.id)!;
        await byChild(a.childId, 'withdraw_goal', [number(a.id)]);
        return `${money(g.saved)} moved back to your wallet.`;
      }
      case 'askRelease':
        await write((n) => (n.requests.some((r) => r.kind === 'release' && r.goal === a.id) ? n : { ...n, requests: [{ id: nextRequest(n), child: a.childId, kind: 'release' as const, goal: a.id }, ...n.requests].slice(0, 30) }));
        return 'The request was sent to your parent.';
      case 'badge': {
        const at = lessons.findIndex((l) => l.id === a.lesson);
        if (kid(a.childId).badges.includes(a.lesson)) return 'You already have this badge.';
        const right = new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from([at, ...lessons[at].questions.map((q) => q.right)])));
        const { value } = await byChild(a.childId, 'complete_lesson', [number(at), bytes(right)]);
        const bonus = Math.floor(Number(value) / 100_000);
        return bonus ? `You earned a badge and a ${money(bonus)} bonus.` : 'You earned a badge.';
      }
      default: return '';
    }
  }

  /** Some actions only change the notebook, so they do not need a passkey or the network. */
  const quiet = (a: Action) => a.type === 'face' || a.type === 'askRelease';
  async function send(a: Action): Promise<boolean> {
    if (a.type === 'hush') { setToast(null); return true; }
    if (a.type === 'look') return refresh().then(() => true, () => false);
    if (working.current) return false;
    working.current = true;
    turn.current += 1; // An answer that is already on its way would be out of date.
    setToast(null);
    setBusy(quiet(a) ? 'Saving this for your family.' : session.demo ? 'Sending this to Stellar.' : 'Confirm with your passkey if your device asks. Then this goes to Stellar.');
    let good = true;
    let message: string;
    try { message = await perform(a); } catch (e) { good = false; message = explain(e); }
    await refresh().catch(() => { /* The next look will bring the changes. */ });
    working.current = false;
    setBusy('');
    say(message, !good); // A message hides itself after a while, so it waits until the screen is up to date.
    return good;
  }
  return <FamilyContext value={[family, send]}>{children}</FamilyContext>;
}

/* Ways to begin. */

type Demo = { family: string; parent: { name: string; address: string; secret: JsonWebKey }; children: { name: string; age: number; address: string; secret: JsonWebKey }[]; payees: { name: string; address: string }[] };
const empty = (parent: string): Note => ({ parent, children: [], names: {}, requests: [], declined: [] });

/** Asks the server for a ready-made family, and saves its open keys in this browser. */
export async function openDemo(friend: string) {
  const from = await latestLedger();
  const demo = await ask<Demo>('/demo', {});
  const key = newKey();
  const amara = demo.children[0];
  await changeNote(key, (n) => ({
    ...n, children: demo.children.map(({ address: a, name, age }) => ({ address: a, name, age })),
    names: { ...Object.fromEntries(demo.payees.map((p) => [p.address, p.name])), [friend]: 'Kofi' },
    requests: [{ id: 1, child: amara.address, kind: 'pay', to: 'Kofi', address: friend, amount: 400, reason: 'This payee is new.' }],
  }), empty(demo.parent.name));
  const signers = Object.fromEntries([['parent', demo.parent.secret] as const, ...demo.children.map((c) => [c.address, c.secret] as const)].map(([who, secret]): [string, Signer] => [who, { kind: 'pretend', secret }]));
  keepSession({ demo: true, currency: await currencyOf(demo.family), family: demo.family, parent: demo.parent.address, key, from, signers });
}

/** The steps that make a real family. Each step begins with a tap, because browsers ask for one before a passkey. */
export function newFamily(d: Draft) {
  const made: { from?: number; parentId?: string; parentKey?: string; family?: string; parent?: string; childId?: string; childKey?: string; wallet?: string; added?: boolean; funded?: boolean } = {};
  const key = newKey();
  const parentBy = (): By => ({ signer: { kind: 'passkey', id: made.parentId! }, as: 'account' });
  return [
    { title: 'Make your passkey', text: 'Your key can approve anything and freeze the wallet.', run: async () => {
      if (!made.parentKey) { const p = await createPasskey(`${d.parent} (parent)`); made.parentId = p.id; made.parentKey = toText(p.publicKey); }
      made.from ??= await latestLedger();
      Object.assign(made, await ask<{ parent: string; family: string }>('/families', { parentKey: made.parentKey }));
    } },
    { title: `Make ${d.name}’s passkey`, text: 'This is a second key. It can only do what your rules allow.', run: async () => {
      if (!made.childKey) { const c = await createPasskey(d.name); made.childId = c.id; made.childKey = toText(c.publicKey); }
      made.wallet = (await ask<{ wallet: string }>('/wallets', { childKey: made.childKey, parentKey: made.parentKey, family: made.family, dailyLimit: d.limit })).wallet;
    } },
    { title: `Add ${d.name} to the family`, text: 'Your passkey approves this.', run: async () => { await call(made.family!, 'add_child', [address(made.wallet!)], parentBy()); } },
    { title: 'Approve the allowance', text: `${money(d.allowance)} will arrive every ${days[d.day]}. We also put 50 testnet USDC in the family pot.`, run: async () => {
      if (!made.added) { await call(made.family!, 'set_allowance', [address(made.wallet!), cents(d.allowance), seconds(WEEK), seconds(firstPayment(d.day, false))], parentBy()); made.added = true; }
      if (!made.funded) { await ask('/usdc', { family: made.family, amount: 5_000 }); made.funded = true; }
      await changeNote(key, (n) => ({ ...n, children: [{ address: made.wallet!, name: d.name, age: d.age, face: d.face }] }), { ...empty(d.parent), parentFace: d.parentFace });
      keepSession({ demo: false, currency: await currencyOf(made.family!), family: made.family!, parent: made.parent!, key, from: made.from!, signers: { parent: { kind: 'passkey', id: made.parentId! }, [made.wallet!]: { kind: 'passkey', id: made.childId!, publicKey: made.childKey } } });
    } },
  ];
}

/** The steps that add another child to a family. A demo family makes an open key instead of a passkey. */
export function newChild(session: Session, d: Omit<Draft, 'parent' | 'parentFace'>) {
  const made: { signer?: Signer; key?: string; wallet?: string } = {};
  const parent: By = { signer: session.signers.parent, as: 'account' };
  return [
    { title: session.demo ? `Create ${d.name}’s wallet` : `Make ${d.name}’s passkey`, text: 'The wallet will follow the daily limit that you chose.', run: async () => {
      if (!made.signer) {
        if (session.demo) { const p = await pretendPasskey(); made.key = toText(p.publicKey); made.signer = { kind: 'pretend', secret: p.secret }; }
        else { const p = await createPasskey(d.name); made.key = toText(p.publicKey); made.signer = { kind: 'passkey', id: p.id, publicKey: made.key }; }
      }
      made.wallet = (await ask<{ wallet: string }>('/wallets', { childKey: made.key, parentKey: toText(await keyOf(session.parent)), family: session.family, dailyLimit: d.limit })).wallet;
    } },
    { title: `Add ${d.name} to the family`, text: session.demo ? 'The parent’s key approves this.' : 'Your passkey approves this.', run: async () => {
      const wallet = made.wallet!;
      if (!(await readFamily(session.family, [], currency(session))).members.includes(wallet)) await call(session.family, 'add_child', [address(wallet)], parent);
      await changeNote(session.key, (n) => (n.children.some((c) => c.address === wallet) ? n : { ...n, children: [...n.children, { address: wallet, name: d.name, age: d.age, face: d.face }] }));
      addSigner(session.family, wallet, made.signer!);
    } },
    { title: 'Approve the allowance', text: `${money(d.allowance)} will arrive every ${days[d.day]}.`, run: async () => {
      await call(session.family, 'set_allowance', [address(made.wallet!), cents(d.allowance), seconds(WEEK), seconds(firstPayment(d.day, false))], parent);
    } },
  ];
}

type Invite = { f: string; p: string; k: string; l: number; c: string };
/** A link that lets a child use their own phone. The part after the # never reaches a server. */
export const inviteLink = (s: Session, child: string) => `${location.origin}/app/#/join/${toText(new TextEncoder().encode(JSON.stringify({ f: s.family, p: s.parent, k: s.key, l: s.from, c: child } satisfies Invite)))}`;
export async function readInvite(code: string) {
  const i = JSON.parse(atob(code.replace(/-/g, '+').replace(/_/g, '/'))) as Invite;
  const { note } = await readNote(i.k);
  const child = note?.children.find((c) => c.address === i.c);
  if (!note || !child) throw new Error('This link does not work any more.');
  return { child, parent: note.parent, accept: async () => {
    const p = await createPasskey(child.name);
    const publicKey = toText(p.publicKey);
    await changeNote(i.k, (n) => ({ ...n, requests: [{ id: nextRequest(n), child: i.c, kind: 'phone' as const, key: publicKey }, ...n.requests.filter((r) => !(r.kind === 'phone' && r.child === i.c))].slice(0, 30) }));
    keepSession({ demo: false, currency: await currencyOf(i.f), family: i.f, parent: i.p, key: i.k, from: i.l, signers: { [i.c]: { kind: 'passkey', id: p.id, publicKey } } });
  } };
}
