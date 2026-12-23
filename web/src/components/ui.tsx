import { useId, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';

const paths = {
  check: 'M4 12.5l5.5 5.5L20 7',
  arrow: 'M4 12h16M13 5l7 7-7 7',
  chevron: 'M6 9l6 6 6-6',
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  close: 'M6 6l12 12M18 6L6 18',
  lock: 'M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8 11V8a4 4 0 0 1 8 0v3',
  calendar: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 11h16M8 3v5M16 3v5',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.3L12 17.5l-5.5 2.9 1-6.3L3 9.7l6.2-.9z',
  flag: 'M6 21V4M6 4h12l-3 4.5 3 4.5H6',
  book: 'M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14',
  key: 'M11 13a4.5 4.5 0 1 0-3 3l1.5-1.5H12V12h2.5l5-5V4h-3z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  delete: 'M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4.5l12 7.5-12 7.5z',
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  help: 'M9 9a3 3 0 1 1 4.5 2.600c-1 .6-1.5 1.2-1.5 2.400M12 17.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
} as const;
export type IconName = keyof typeof paths;
export const iconNames = Object.keys(paths) as IconName[];

export function Icon({ name, size = 20, stroke = 2 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

type Tone = 'inverse' | 'quiet' | 'primary' | 'leaf' | 'danger';
const btnClass = (tone: Tone, small?: boolean) => `btn btn--${tone}${small ? ' btn--sm' : ''}`;

export function Button({ tone = 'inverse', small, className = '', ...rest }: ComponentProps<'button'> & { tone?: Tone; small?: boolean }) {
  return <button type="button" className={`${btnClass(tone, small)} ${className}`} {...rest} />;
}
export function ButtonLink({ tone = 'inverse', small, className = '', ...rest }: ComponentProps<'a'> & { tone?: Tone; small?: boolean }) {
  return <a className={`${btnClass(tone, small)} ${className}`} {...rest} />;
}
export function ArrowLink({ children, ...rest }: ComponentProps<'a'>) {
  return <a className="link" {...rest}>{children}<Icon name="arrow" /></a>;
}

export type Accent = 'blue' | 'leaf' | 'sun' | 'ember' | 'ink';
export function Glyph({ icon, tone = 'blue' }: { icon: IconName; tone?: Accent }) {
  return <span className={`glyph glyph--${tone}`}><Icon name={icon} size={18} /></span>;
}
export function Badge({ tone = 'ink', children }: { tone?: Accent; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}>
      <i aria-hidden="true" />{children}
    </button>
  );
}
export function Range({ label, value, min, max, onChange, text }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; text: string }) {
  return (
    <input type="range" className="range" aria-label={label} aria-valuetext={text} min={min} max={max} value={value}
      style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
      onChange={(e) => onChange(Number(e.target.value))} />
  );
}
export function Faq({ q, children }: { q: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="faq">
      <h3><button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Icon name="plus" size={24} />{q}</button></h3>
      <p id={id} hidden={!open}>{children}</p>
    </div>
  );
}
export function Phone({ dark, title, action, children, label }: { dark?: boolean; title: string; action?: ReactNode; children: ReactNode; label: string }) {
  return (
    <div className={`phone${dark ? ' phone--dark' : ''}`} role="group" aria-label={label}>
      <div className="phone__screen">
        <div className="phone__status" aria-hidden="true">
          <span>9:41</span>
          <span><svg width="26" height="12" viewBox="0 0 26 12"><rect x=".75" y=".75" width="21.5" height="10.5" rx="3" fill="none" stroke="currentColor" strokeOpacity=".5" /><rect x="2.5" y="2.5" width="16" height="7" rx="1.5" fill="currentColor" /><rect x="23.5" y="4" width="2" height="4" rx="1" fill="currentColor" /></svg></span>
        </div>
        <div className="phone__title"><span>{title}</span>{action}</div>
        {children}
      </div>
    </div>
  );
}
