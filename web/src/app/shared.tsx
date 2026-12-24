import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Fern, Penny, Pip } from '../components/art';
import { Button, Glyph, type Accent, type IconName } from '../components/ui';
import { practiceAddress } from '../stellar/address';
import { money, type Entry } from './state';

export const go = (path: string) => { location.hash = path; };
export function useRoute() {
  const read = () => location.hash.replace(/^#/, '') || '/';
  const [route, set] = useState(read);
  useEffect(() => { const f = () => set(read()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return route;
}
export function Screen({ title, lede, back, children }: { title: string; lede?: string; back?: [string, string]; children: ReactNode }) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { document.title = `${title} | Pocket`; scrollTo({ top: 0, behavior: 'instant' }); h.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="screen">
      <header className="screen__head">{back && <a className="screen__back" href={back[0]}>{back[1]}</a>}<h1 ref={h} tabIndex={-1}>{title}</h1>{lede && <p className="subtle">{lede}</p>}</header>
      {children}
    </div>
  );
}
export function Card({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return <section className="card">{title && <div className="card__head"><h2>{title}</h2>{action}</div>}{children}</section>;
}
export function Text({ label, note, error, ...rest }: ComponentProps<'input'> & { label: string; note?: string; error?: string }) {
  const id = useId();
  return (
    <div className="field" data-invalid={error ? true : undefined}>
      <label htmlFor={id}>{label}</label>
      <input id={id} autoComplete="off" aria-invalid={!!error} aria-describedby={error || note ? `${id}-n` : undefined} {...rest} />
      {(error || note) && <p id={`${id}-n`}>{error || note}</p>}
    </div>
  );
}
/** Moves focus to the first field that has a problem. */
export const focusBad = (form: HTMLFormElement) => requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

export function Empty({ who = 'pip', title, children }: { who?: 'pip' | 'fern' | 'penny'; title: string; children: ReactNode }) {
  return (
    <div className="empty"><svg className="scene" viewBox="-140 -140 280 290" aria-hidden="true">{who === 'pip' ? <Pip mood="asleep" pose="rest" /> : who === 'fern' ? <g transform="scale(1.3)"><Fern /></g> : <g transform="scale(1.3)"><Penny /></g>}</svg>
      <p className="title-sm">{title}</p><div className="small subtle">{children}</div></div>
  );
}
/** Asks for the address of somebody who is not on the list yet. Only a family on Stellar needs one. */
export function AddressField({ value, error, onChange }: { value: string; error?: string; onChange: (value: string) => void }) {
  return (
    <div className="address"><Text label="Their Stellar address" note="It starts with the letter C or G." value={value} error={error} spellCheck={false} maxLength={56} onChange={(e) => onChange(e.target.value.trim())} />
      <Button small tone="quiet" onClick={() => onChange(practiceAddress())}>Use a practice address</Button></div>
  );
}
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const part = max ? Math.min(1, value / max) : 0;
  return <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}><i style={{ transform: `scaleX(${part})` }} /></div>;
}
export const Avatar = ({ name }: { name: string }) => <span className="avatar" data-hue={name.charCodeAt(0) % 4} aria-hidden="true">{name[0]}</span>;

const looks: Record<Entry['kind'], [IconName, Accent]> = { allowance: ['calendar', 'blue'], chore: ['list', 'leaf'], pay: ['send', 'ember'], save: ['flag', 'sun'], bonus: ['star', 'sun'], note: ['close', 'ink'] };
export function EntryRow({ e }: { e: Entry }) {
  const when = new Date(e.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return (
    <li className="row"><Glyph icon={looks[e.kind][0]} tone={looks[e.kind][1]} /><div><b>{e.title}</b><small>{e.note}</small></div>
      <span className="amount row__end" data-in={e.amount > 0}>{e.amount === 0 ? (e.kind === 'bonus' ? 'Badge' : 'Not paid') : `${e.amount > 0 ? '+' : '−'}${money(e.amount)}`}<small>{e.tx ? <a className="textlink" href={`https://stellar.expert/explorer/testnet/tx/${e.tx}`} target="_blank" rel="noreferrer" aria-label={`${when}. See this transaction on Stellar.`}>{when}</a> : when}</small></span></li>
  );
}
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog className="dialog" ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}><div className="dialog__in"><h2 id={id} className="title-lg">{title}</h2>{children}</div></dialog>;
}
export function Skeleton() {
  return (
    <div className="screen" role="status"><span className="sr-only">Your family is loading.</span>
      <div className="skel" style={{ width: '55%', height: 36 }} /><div className="skel" style={{ width: '80%', height: 18 }} />
      <div className="skel" style={{ height: 148, borderRadius: 24 }} /><div className="skel" style={{ height: 220, borderRadius: 24 }} /></div>
  );
}
