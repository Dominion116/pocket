import { createContext, useCallback, useContext, useEffect, useReducer } from 'react';

/* All amounts are whole cents. This file runs the preview, which copies the rules of the contracts with pretend money in the browser. */
/** Only a family on Stellar uses addresses, because the preview pays people by name. */
export type Payee = { id: number; name: string; ok: boolean; address?: string };
export type Goal = { id: number; name: string; target: number; saved: number; released: boolean };
export type Chore = { id: number; childId: string; name: string; reward: number; status: 'open' | 'waiting' | 'paid' };
export type Child = {
  id: string; name: string; age: number; face?: string; balance: number; limit: number; spent: number; spentDay: string; frozen: boolean;
  allowance: number; day: number; paidWeek: number; payees: Payee[]; goals: Goal[]; badges: string[]; streak: number; savedWeek: number;
  /** When the next allowance is due, in seconds. Only a family on Stellar has this. */
  nextPay?: number;
};
export type Request = { id: number; childId: string } & (
  | { kind: 'pay'; to: string; amount: number; reason: string; address?: string }
  | { kind: 'phone'; key: string; to: string; amount: number; reason: string }
  | { kind: 'release'; goalId: number; amount: number; to: string; reason: string });
export type Entry = { id: number; childId: string; kind: 'allowance' | 'chore' | 'pay' | 'save' | 'bonus' | 'note'; title: string; note: string; amount: number; at: string; tx?: string };
export type Family = {
  parent: string; parentFace?: string; vault: number; bonus: number; children: Child[]; chores: Chore[]; requests: Request[]; log: Entry[]; nextId: number;
  toast: { id: number; text: string; bad?: boolean } | null;
  /** This is set when the family is on Stellar. `here` lists who can sign on this device, and `waiting` lists phones that a parent has not approved yet. */
  live?: { busy: string; demo: boolean; usdc: boolean; family: string; here: string[]; waiting: string[] };
};

export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const money = (c: number) => `$${(Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const parseMoney = (t: string) => (/^\s*\$?\d{1,5}(\.\d{1,2})?\s*$/.test(t) ? Math.round(parseFloat(t.replace('$', '')) * 100) : 0);
export const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const thisWeek = () => { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 3) / 7); };
export const spentToday = (c: Child) => (c.spentDay === dayKey() ? c.spent : 0);
export const leftToday = (c: Child) => Math.max(0, c.limit - spentToday(c));
export const streakOf = (c: Child) => (c.savedWeek >= thisWeek() - 1 ? c.streak : 0);
/** A streak grows through four levels, like a plant. */
export const levels = [[1, 'Seed'], [2, 'Sprout'], [4, 'Sapling'], [8, 'Tree']] as const;
export const levelOf = (weeks: number) => levels.filter(([from]) => weeks >= from).at(-1)?.[1];
export const nextLevel = (weeks: number) => levels.find(([from]) => from > weeks);
export const goalOpen = (g: Goal) => g.saved >= g.target || g.released;

export type Verdict = { kind: 'send' | 'ask' | 'stop'; text: string };
export function judge(c: Child, to: string, amount: number): Verdict {
  if (c.frozen) return { kind: 'stop', text: 'This wallet is frozen, so it cannot send money. A parent can unfreeze it.' };
  if (amount > c.balance) return { kind: 'stop', text: `The wallet only has ${money(c.balance)}, so this payment cannot go through.` };
  const known = c.payees.some((p) => p.ok && p.name.toLowerCase() === to.trim().toLowerCase());
  if (!known) return { kind: 'ask', text: 'This payee is new, so a parent needs to approve the payment.' };
  if (spentToday(c) + amount > c.limit) return { kind: 'ask', text: `This goes over the ${money(c.limit)} daily limit, so a parent needs to approve it.` };
  return { kind: 'send', text: 'This payment follows the rules, so it can go through at once.' };
}

const child = (id: string, name: string, age: number, over: Partial<Child> = {}): Child => ({
  id, name, age, balance: 0, limit: 500, spent: 0, spentDay: '', frozen: false, allowance: 1000, day: 4, paidWeek: 0, payees: [], goals: [], badges: [], streak: 0, savedWeek: 0, ...over,
});
const ago = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
export function sample(): Family {
  return {
    parent: 'Ngozi', vault: 12000, bonus: 100, nextId: 100, toast: null,
    children: [
      child('amara', 'Amara', 12, { balance: 2400, badges: ['needs'], streak: 3, savedWeek: thisWeek() - 1, payees: [{ id: 1, name: 'Corner shop', ok: true }, { id: 2, name: 'School canteen', ok: true }], goals: [{ id: 3, name: 'Football boots', target: 3000, saved: 1800, released: false }, { id: 4, name: 'A present for Tobi', target: 1000, saved: 1000, released: false }] }),
      child('tobi', 'Tobi', 9, { balance: 850, limit: 300, allowance: 500, day: 5, payees: [{ id: 5, name: 'Corner shop', ok: true }], goals: [{ id: 6, name: 'Colouring pens', target: 800, saved: 200, released: false }] }),
    ],
    chores: [
      { id: 10, childId: 'amara', name: 'Wash the dishes', reward: 200, status: 'waiting' },
      { id: 11, childId: 'amara', name: 'Walk the dog', reward: 300, status: 'open' },
      { id: 12, childId: 'tobi', name: 'Water the plants', reward: 100, status: 'open' },
    ],
    requests: [{ id: 13, childId: 'amara', kind: 'pay', to: 'Kofi', amount: 400, reason: 'This payee is new.' }],
    log: [
      { id: 20, childId: 'amara', kind: 'pay', title: 'Corner shop', note: 'Amara paid an approved payee.', amount: -300, at: ago(1) },
      { id: 21, childId: 'amara', kind: 'save', title: 'Football boots', note: 'Amara added to a goal.', amount: -500, at: ago(2) },
      { id: 22, childId: 'tobi', kind: 'chore', title: 'Set the table', note: 'The job was approved.', amount: 100, at: ago(3) },
      { id: 23, childId: 'amara', kind: 'allowance', title: 'Weekly allowance', note: 'The allowance arrived.', amount: 1000, at: ago(5) },
      { id: 24, childId: 'tobi', kind: 'allowance', title: 'Weekly allowance', note: 'The allowance arrived.', amount: 500, at: ago(6) },
    ],
  };
}

export type Action =
  | { type: 'create'; parent: string; parentFace?: string; face?: string; name: string; age: number; allowance: number; day: number; limit: number } | { type: 'reset' } | { type: 'hush' } | { type: 'look' }
  | { type: 'face'; childId: string; face: string }
  | { type: 'addChild'; face?: string; name: string; age: number; allowance: number; day: number; limit: number }
  | { type: 'fund'; amount: number } | { type: 'edit'; childId: string; patch: Partial<Pick<Child, 'limit' | 'frozen' | 'allowance' | 'day'>>; text: string }
  | { type: 'allowance'; childId: string } | { type: 'payee'; childId: string; name: string; address?: string } | { type: 'unpayee'; childId: string; id: number }
  | { type: 'post'; childId: string; name: string; reward: number } | { type: 'done'; id: number } | { type: 'grade'; id: number; ok: boolean }
  | { type: 'pay'; childId: string; to: string; amount: number; address?: string } | { type: 'answer'; id: number; ok: boolean; remember?: boolean }
  | { type: 'goal'; childId: string; name: string; target: number } | { type: 'save'; childId: string; id: number; amount: number } | { type: 'take'; childId: string; id: number } | { type: 'askRelease'; childId: string; id: number }
  | { type: 'badge'; childId: string; lesson: string; title: string };

export function reduce(s: Family, a: Action): Family {
  if (a.type === 'reset') return { ...sample(), toast: { id: 1, text: 'The sample family is back to the start.' } };
  if (a.type === 'hush') return { ...s, toast: null };
  if (a.type === 'look') return s; // Only a family on Stellar has something new to look for.
  const id = s.nextId;
  const say = (text: string, next: Partial<Family> = {}, bad = false): Family => ({ ...s, ...next, nextId: id + 2, toast: { id, text, bad } });
  const kid = (cid: string) => s.children.find((c) => c.id === cid)!;
  const swap = (c: Child, patch: Partial<Child>) => s.children.map((x) => (x.id === c.id ? { ...x, ...patch } : x));
  const note = (c: Child, kind: Entry['kind'], title: string, text: string, amount: number) => [{ id: id + 1, childId: c.id, kind, title, note: text, amount, at: new Date().toISOString() }, ...s.log].slice(0, 200);
  const pay = (c: Child, to: string, amount: number, by: string, extra: Partial<Child> = {}) => ({
    children: swap(c, { balance: c.balance - amount, spent: spentToday(c) + amount, spentDay: dayKey(), ...extra }), log: note(c, 'pay', to, by, -amount),
  });
  switch (a.type) {
    case 'create':
      return say(`${a.name}’s wallet is ready.`, { parent: a.parent, parentFace: a.parentFace, vault: 5000, requests: [], chores: [], log: [], children: [child('first', a.name, a.age, { face: a.face, allowance: a.allowance, day: a.day, limit: a.limit })] });
    case 'face':
      return say(`${kid(a.childId).name} has a new character.`, { children: swap(kid(a.childId), { face: a.face }) });
    case 'addChild':
      return say(`${a.name}’s wallet is ready.`, { children: [...s.children, child(`child-${id}`, a.name, a.age, { face: a.face, allowance: a.allowance, day: a.day, limit: a.limit })] });
    case 'fund':
      return say(`${money(a.amount)} of test money was added.`, { vault: s.vault + a.amount });
    case 'edit':
      return say(a.text, { children: swap(kid(a.childId), a.patch) });
    case 'allowance': {
      const c = kid(a.childId);
      if (c.paidWeek === thisWeek()) return say('This week’s allowance has already been paid.', {}, true);
      if (c.allowance > s.vault) return say('The family pot does not have enough money. Add some first.', {}, true);
      return say(`${c.name} received ${money(c.allowance)}.`, { vault: s.vault - c.allowance, children: swap(c, { balance: c.balance + c.allowance, paidWeek: thisWeek() }), log: note(c, 'allowance', 'Weekly allowance', 'The allowance arrived.', c.allowance) });
    }
    case 'payee': {
      const c = kid(a.childId);
      if (c.payees.some((p) => p.name.toLowerCase() === a.name.toLowerCase())) return say(`${a.name} is already on the list.`, {}, true);
      return say(`${c.name} can now pay ${a.name}.`, { children: swap(c, { payees: [...c.payees, { id, name: a.name, ok: true }] }) });
    }
    case 'unpayee': {
      const c = kid(a.childId);
      return say('The payee was removed.', { children: swap(c, { payees: c.payees.filter((p) => p.id !== a.id) }) });
    }
    case 'post':
      return say(`The job was posted for ${kid(a.childId).name}.`, { chores: [{ id, childId: a.childId, name: a.name, reward: a.reward, status: 'open' }, ...s.chores] });
    case 'done':
      return say('The job was sent to your parent to check.', { chores: s.chores.map((c) => (c.id === a.id ? { ...c, status: 'waiting' } : c)) });
    case 'grade': {
      const job = s.chores.find((c) => c.id === a.id);
      if (!job || job.status !== 'waiting') return s;
      const c = kid(job.childId);
      const set = (status: Chore['status']) => s.chores.map((x) => (x.id === a.id ? { ...x, status } : x));
      if (!a.ok) return say(`The job went back to ${c.name}.`, { chores: set('open') });
      if (job.reward > s.vault) return say('The family pot does not have enough money. Add some first.', {}, true);
      return say(`${c.name} earned ${money(job.reward)}.`, { vault: s.vault - job.reward, chores: set('paid'), children: swap(c, { balance: c.balance + job.reward }), log: note(c, 'chore', job.name, 'The job was approved.', job.reward) });
    }
    case 'pay': {
      const c = kid(a.childId);
      const v = judge(c, a.to, a.amount);
      if (v.kind === 'stop') return say(v.text, {}, true);
      if (v.kind === 'ask') return say('The request was sent to your parent.', { requests: [{ id, childId: c.id, kind: 'pay', to: a.to, amount: a.amount, reason: v.text.startsWith('This payee') ? 'This payee is new.' : 'This is over the daily limit.' }, ...s.requests] });
      return say(`You paid ${a.to} ${money(a.amount)}.`, pay(c, a.to, a.amount, `${c.name} paid an approved payee.`));
    }
    case 'answer': {
      const r = s.requests.find((x) => x.id === a.id);
      if (!r) return s;
      const c = kid(r.childId);
      const requests = s.requests.filter((x) => x.id !== a.id);
      if (!a.ok) return say('The request was declined.', { requests, log: note(c, 'note', r.to, 'A request was declined.', 0) });
      if (r.kind === 'phone') return s;
      if (r.kind === 'release') return say(`${c.name} can now use this money.`, { requests, children: swap(c, { goals: c.goals.map((g) => (g.id === r.goalId ? { ...g, released: true } : g)) }) });
      if (c.frozen) return say(`${c.name}’s wallet is frozen. Unfreeze it before you approve this.`, {}, true);
      if (r.amount > c.balance) return say(`${c.name} only has ${money(c.balance)}, so this cannot be paid.`, {}, true);
      const known = c.payees.some((p) => p.name.toLowerCase() === r.to.toLowerCase());
      return say(`${r.to} received ${money(r.amount)}.`, { requests, ...pay(c, r.to, r.amount, `${s.parent} approved this payment.`, a.remember && !known ? { payees: [...c.payees, { id, name: r.to, ok: true }] } : {}) });
    }
    case 'goal': {
      const c = kid(a.childId);
      return say('Your goal was created.', { children: swap(c, { goals: [...c.goals, { id, name: a.name, target: a.target, saved: 0, released: false }] }) });
    }
    case 'save': {
      const c = kid(a.childId);
      const g = c.goals.find((x) => x.id === a.id);
      if (!g) return s;
      const amount = Math.min(a.amount, g.target - g.saved);
      if (amount <= 0) return s;
      if (c.frozen) return say('This wallet is frozen, so money cannot be moved.', {}, true);
      if (amount > c.balance) return say(`The wallet only has ${money(c.balance)}.`, {}, true);
      const week = thisWeek();
      const streak = c.savedWeek === week ? c.streak : c.savedWeek === week - 1 ? c.streak + 1 : 1;
      return say(g.saved + amount === g.target ? 'You reached your goal, so the money is unlocked.' : `You saved ${money(amount)}.`, { children: swap(c, { balance: c.balance - amount, streak, savedWeek: week, goals: c.goals.map((x) => (x.id === g.id ? { ...x, saved: x.saved + amount } : x)) }), log: note(c, 'save', g.name, `${c.name} added to a goal.`, -amount) });
    }
    case 'take': {
      const c = kid(a.childId);
      const g = c.goals.find((x) => x.id === a.id);
      if (!g || !goalOpen(g)) return s;
      if (c.frozen) return say('This wallet is frozen, so money cannot be moved.', {}, true);
      return say(`${money(g.saved)} moved back to your wallet.`, { children: swap(c, { balance: c.balance + g.saved, goals: c.goals.filter((x) => x.id !== g.id) }), requests: s.requests.filter((r) => !(r.kind === 'release' && r.goalId === g.id)), log: note(c, 'save', g.name, `${c.name} opened a goal.`, g.saved) });
    }
    case 'askRelease': {
      const c = kid(a.childId);
      const g = c.goals.find((x) => x.id === a.id);
      if (!g || s.requests.some((r) => r.kind === 'release' && r.goalId === g.id)) return s;
      return say('The request was sent to your parent.', { requests: [{ id, childId: c.id, kind: 'release', goalId: g.id, amount: g.saved, to: g.name, reason: 'The goal has not been met yet.' }, ...s.requests] });
    }
    case 'badge': {
      const c = kid(a.childId);
      if (c.badges.includes(a.lesson)) return s;
      const bonus = Math.min(s.bonus, s.vault);
      return say(bonus ? `You earned a badge and a ${money(bonus)} bonus.` : 'You earned a badge.', { vault: s.vault - bonus, children: swap(c, { badges: [...c.badges, a.lesson], balance: c.balance + bonus }), log: note(c, 'bonus', a.title, `${c.name} passed a lesson.`, bonus) });
    }
  }
}

const KEY = 'pocket-preview-1';
function load(): Family {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '') as Family;
    if (Array.isArray(v.children) && v.children.length && Array.isArray(v.log)) return { ...v, toast: null };
  } catch { /* There is no saved family yet, so the sample is used. */ }
  return sample();
}
export function useFamilyStore() {
  const store = useReducer(reduce, null, load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(store[0])); } catch { /* Private windows may refuse storage. */ } }, [store[0]]);
  const send = useCallback(async (a: Action) => { store[1](a); return true; }, []);
  return [store[0], send] as [Family, Send];
}
/** Tells whether the action worked, so that a form keeps its text when something goes wrong. */
export type Send = (a: Action) => Promise<boolean>;
/** What a person types into a money field. The preview and older families do not use USDC. */
export const unitOf = (s: Family) => (s.live?.usdc ? 'USDC' : 'dollars');
export const FamilyContext = createContext<[Family, Send] | null>(null);
export const useFamily = () => useContext(FamilyContext)!;
