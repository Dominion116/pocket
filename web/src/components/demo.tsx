import { useEffect, useReducer, useRef } from 'react';
import { Avatar, Payee } from './faces';
import { Stage, type Hand } from './motion';
import { Badge, Button, Icon, Phone } from './ui';

type Payee = 'the corner shop' | 'Kofi';
type State = {
  balance: number; spent: number; limit: number; payee: Payee; typed: string; note: string; goalNote: string; parentNote: string;
  saved: number; request: { to: Payee; amount: number } | null; log: { id: number; text: string; amount: number }[]; nextId: number;
};
type Action = { type: 'key'; key: string } | { type: 'payee'; payee: Payee } | { type: 'pay' } | { type: 'answer'; ok: boolean } | { type: 'save'; amount: number } | { type: 'limit'; by: number } | { type: 'reset' } | { type: 'clear' } | { type: 'newDay' } | { type: 'newGoal' };

export const GOAL = 30;
export const start: State = {
  balance: 24, spent: 0, limit: 5, payee: 'the corner shop', typed: '', saved: 18, request: null, nextId: 2,
  note: 'The parent has already approved the corner shop.', goalNote: 'The savings stay locked until the goal is met.', parentNote: 'Nothing needs your approval right now.',
  log: [{ id: 1, text: 'The weekly allowance arrived.', amount: 10 }],
};
const log = (s: State, text: string, amount: number) => ({ log: [{ id: s.nextId, text, amount }, ...s.log].slice(0, 2), nextId: s.nextId + 1 });

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'key': {
      if (a.key === 'back') return { ...s, typed: s.typed.slice(0, -1) };
      const typed = (s.typed + a.key).replace(/^0+/, '');
      return typed.length > 2 ? s : { ...s, typed };
    }
    case 'payee':
      return { ...s, payee: a.payee, note: a.payee === 'Kofi' ? 'Kofi is new, so a parent has to approve the payment.' : 'The parent has already approved the corner shop.' };
    case 'pay': {
      const amount = Number(s.typed);
      if (!amount) return { ...s, note: 'Type an amount before you pay.' };
      if (amount > s.balance) return { ...s, note: `The wallet only has $${s.balance}, so this payment cannot go through.` };
      if (s.payee === 'Kofi' || s.spent + amount > s.limit) {
        if (s.request) return { ...s, note: 'A parent still needs to answer the last request.' };
        return {
          ...s, typed: '', request: { to: s.payee, amount }, parentNote: '',
          note: s.payee === 'Kofi' ? 'Kofi is a new payee, so the request went to the parent.' : `This goes over the $${s.limit} daily limit, so the request went to the parent.`,
        };
      }
      return { ...s, typed: '', balance: s.balance - amount, spent: s.spent + amount, note: `The corner shop received $${amount}.`, ...log(s, 'Amara paid the corner shop.', -amount) };
    }
    case 'answer': {
      const r = s.request;
      if (!r) return s;
      if (!a.ok) return { ...s, request: null, note: 'The parent declined this payment.', parentNote: `You declined the $${r.amount} payment.` };
      if (r.amount > s.balance) return { ...s, request: null, note: 'The wallet no longer has enough money for that.', parentNote: `The wallet only has $${s.balance}, so nothing was paid.` };
      return { ...s, request: null, balance: s.balance - r.amount, spent: s.spent + r.amount, note: `The parent approved it, and $${r.amount} went to ${r.to}.`, parentNote: `You approved the $${r.amount} payment.`, ...log(s, `Amara paid ${r.to}.`, -r.amount) };
    }
    case 'save': {
      const amount = Math.min(a.amount, GOAL - s.saved);
      if (amount > s.balance) return { ...s, goalNote: 'The wallet does not have enough money to save that.' };
      const saved = s.saved + amount;
      return { ...s, saved, balance: s.balance - amount, goalNote: saved === GOAL ? 'The goal is met, so the money is unlocked.' : `Amara needs $${GOAL - saved} more.`, ...log(s, 'Amara added to the savings.', -amount) };
    }
    case 'limit':
      return { ...s, limit: Math.min(20, Math.max(1, s.limit + a.by)) };
    case 'clear':
      return { ...s, typed: '' };
    case 'newDay': {
      const next = { ...s, typed: '', spent: 0, payee: start.payee, note: start.note };
      return s.balance < 14 ? { ...next, balance: s.balance + 10, ...log(s, 'The weekly allowance arrived.', 10) } : next;
    }
    case 'newGoal': // The finished goal is paid out, and the demo starts the next one.
      return { ...s, balance: s.balance + s.saved - start.saved, saved: start.saved, goalNote: start.goalNote };
    case 'reset':
      return start;
  }
}

function Jar({ saved }: { saved: number }) {
  const coin = useRef<SVGGElement>(null);
  const before = useRef(saved);
  useEffect(() => {
    if (saved > before.current && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      coin.current?.animate([{ transform: 'translateY(-10px)', opacity: 1 }, { transform: 'translateY(100px) rotate(160deg)', opacity: 1, offset: 0.85 }, { transform: 'translateY(105px)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.4,0,.6,1)' });
    before.current = saved;
  }, [saved]);
  return (
    <svg className="jar" viewBox="0 0 220 190" role="img" aria-label={`The savings jar holds $${saved} of $${GOAL}.`}>
      <defs><clipPath id="jar"><path d="M62 46h96q22 8 22 34v72q0 30-30 30H70q-30 0-30-30V80q0-26 22-34z" /></clipPath></defs>
      <path d="M62 46h96q22 8 22 34v72q0 30-30 30H70q-30 0-30-30V80q0-26 22-34z" fill="#1d1d1d" />
      <g clipPath="url(#jar)"><g className="jar__fill" style={{ transform: `translateY(${182 - (saved / GOAL) * 130}px)` }}>
        <path d="M0 8Q28-6 55 6T110 6T165 6T220 6V200H0z" fill="var(--art-sun)" /><g fill="var(--art-amber)"><circle cx="75" cy="40" r="13" /><circle cx="118" cy="28" r="13" /><circle cx="150" cy="58" r="13" /><circle cx="104" cy="78" r="13" /></g></g></g>
      <g ref={coin} opacity="0"><circle cx="110" cy="40" r="15" fill="var(--art-sun)" stroke="var(--art-amber)" strokeWidth="4" /></g>
      <rect x="54" y="28" width="112" height="18" rx="9" fill="var(--art-sky)" />
      <path d="M58 88v50" stroke="#fff" strokeOpacity=".4" strokeWidth="8" strokeLinecap="round" />
    </svg>
  );
}

export function FamilyDemo() {
  const [s, send] = useReducer(reducer, start);
  const all = useRef<HTMLDivElement>(null);
  const held = { hold: all, onHold: () => send({ type: 'clear' }) };
  const pay = async (h: Hand) => {
    send({ type: 'newDay' });
    await h.wait(1200); await h.tap('Corner shop'); await h.tap('3'); await h.wait(300); await h.tap('Pay the corner shop');
    await h.wait(2300); await h.tap('Kofi'); await h.tap('2'); await h.wait(300); await h.tap('Pay Kofi');
    await h.wait(5200);
  };
  const save = async (h: Hand) => {
    for (const amount of ['Save $5', 'Save $1', 'Save $5', 'Save $1']) { await h.wait(1900); await h.tap(amount); }
    await h.wait(3000);
    send({ type: 'newGoal' });
  };
  const decide = async (h: Hand) => {
    for (let n = 0; n < 6; n++) { await h.wait(1300); if (await h.tap('Approve')) { await h.wait(2500); return; } }
    await h.tap('Raise the daily limit'); await h.wait(1200); await h.tap('Lower the daily limit');
  };
  return (
    <div ref={all}>
      <ul className="demo">
        <li>
          <Stage run={pay} {...held} className="tile"><Phone dark label="Amara’s phone, showing the pay screen" title="Pay" action={<span className="small subtle tnum">${s.balance} in the wallet</span>}>
            <div className="stack">
              <div className="payees">{(['the corner shop', 'Kofi'] as const).map((p) => <button type="button" key={p} aria-pressed={s.payee === p} onClick={() => send({ type: 'payee', payee: p })}><Payee name={p} size={30} /><span>{p === 'Kofi' ? 'Kofi' : 'Corner shop'}<small>{p === 'Kofi' ? 'New payee' : 'Approved'}</small></span></button>)}</div>
              <p className="amount-lg push" aria-live="polite"><span className="sr-only">The amount is </span><span className="bump" key={s.typed}>${s.typed || '0'}</span></p>
              <p className="note" role="status">{s.note}</p>
              <div className="keys">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'].map((k, i) => k ? <button type="button" key={k} aria-label={k === 'back' ? 'Delete the last digit' : k} onClick={() => send({ type: 'key', key: k })}>{k === 'back' ? <Icon name="delete" /> : k}</button> : <span key={i} />)}</div>
              <Button small onClick={() => send({ type: 'pay' })}>Pay {s.payee}</Button>
            </div>
          </Phone></Stage>
          <p className="demo__label blue"><Icon name="send" />Amara makes a payment.</p>
        </li>
        <li id="goals">
          <Stage run={save} {...held} className="tile"><Phone dark label="Amara’s phone, showing a savings goal" title="Football boots" action={s.saved === GOAL ? <Badge tone="leaf">Unlocked</Badge> : <Badge tone="sun">Locked</Badge>}>
            <div className="stack">
              <Jar saved={s.saved} />
              <p className="amount-lg push"><span className="bump" key={s.saved}>${s.saved}</span></p>
              <p className="small subtle center tnum">The goal is ${GOAL}.</p>
              <p className="note" role="status">{s.goalNote}</p>
              <div className="two push"><Button small tone="quiet" disabled={s.saved === GOAL} onClick={() => send({ type: 'save', amount: 1 })}>Save $1</Button><Button small disabled={s.saved === GOAL} onClick={() => send({ type: 'save', amount: 5 })}>Save $5</Button></div>
            </div>
          </Phone></Stage>
          <p className="demo__label leaf"><Icon name="flag" />Amara saves for a goal.</p>
        </li>
        <li>
          <Stage run={decide} {...held} className="tile"><Phone dark label="The parent’s phone, showing requests" title="Requests">
            <div className="stack">
              <div className="card-d" aria-live="polite">
                {s.request ? (<div className="arrive"><div className="row"><Avatar name="Amara" /><div><b>Amara wants to pay {s.request.to}.</b><small>{s.request.to === 'Kofi' ? 'This payee is new.' : 'This is over the daily limit.'}</small></div><span className="amount">${s.request.amount}</span></div>
                  <div className="two"><Button small tone="quiet" onClick={() => send({ type: 'answer', ok: false })}>Decline</Button><Button small tone="leaf" onClick={() => send({ type: 'answer', ok: true })}>Approve</Button></div></div>)
                  : <p className="small subtle">{s.parentNote}</p>}
              </div>
              <div className="card-d"><div className="row"><div><b>Daily limit</b><small>${Math.max(0, s.limit - s.spent)} is left today.</small></div><span className="amount">${s.limit}</span></div>
                <div className="two"><Button small tone="quiet" aria-label="Lower the daily limit" onClick={() => send({ type: 'limit', by: -1 })}><Icon name="minus" /></Button><Button small tone="quiet" aria-label="Raise the daily limit" onClick={() => send({ type: 'limit', by: 1 })}><Icon name="plus" /></Button></div></div>
              <div>{s.log.map((l) => <div className="row arrive" key={l.id}><div><b>{l.text}</b></div><span className="amount">{l.amount > 0 ? '+' : '−'}${Math.abs(l.amount)}</span></div>)}</div>
            </div>
          </Phone></Stage>
          <p className="demo__label ember"><Icon name="lock" />The parent decides.</p>
        </li>
      </ul>
      <p className="center" style={{ marginBlockStart: 32 }}><Button small tone="quiet" onClick={() => send({ type: 'reset' })}>Start the demo again</Button></p>
    </div>
  );
}
