import { useEffect, useRef, useState } from 'react';
import { Brand } from './brands';
import { ButtonLink, Glyph, Icon, type Accent, type IconName } from './ui';

type Item = { href: string; name: string; note: string; icon: IconName; tone: Accent };
const groups: { name: string; items: Item[] }[] = [
  {
    name: 'For children',
    items: [
      { href: '/#chores', name: 'Chores', note: 'Children earn money for jobs at home.', icon: 'list', tone: 'leaf' },
      { href: '/#lessons', name: 'Lessons', note: 'Short lessons explain how money works.', icon: 'book', tone: 'sun' },
      { href: '/#goals', name: 'Savings goals', note: 'Savings stay locked until the goal is met.', icon: 'flag', tone: 'blue' },
    ],
  },
  {
    name: 'For parents',
    items: [
      { href: '/#allowance', name: 'Allowance', note: 'You choose the amount and the day.', icon: 'calendar', tone: 'blue' },
      { href: '/#activity', name: 'Activity', note: 'You can see every payment.', icon: 'send', tone: 'ember' },
      { href: '/#safety', name: 'Safety', note: 'You can freeze the wallet at any time.', icon: 'lock', tone: 'ink' },
    ],
  },
];
const singles: Item[] = [
  { href: '/#questions', name: 'Questions', note: 'We answer what parents ask first.', icon: 'help', tone: 'ink' },
  { href: '/docs/', name: 'Docs', note: 'Read how each part works.', icon: 'book', tone: 'blue' },
  { href: '/design-system/', name: 'Design system', note: 'See how Pocket is designed.', icon: 'star', tone: 'sun' },
];

export function Logo() {
  return (
    <a className="logo" href="/" aria-label="Pocket home">
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d="M4 4h18v11.5L13 22l-9-6.5z" strokeWidth="3.5" /><path d="M8.5 9.5h9" strokeWidth="2.5" strokeDasharray="2 3.5" />
      </svg>
      Pocket
    </a>
  );
}

const Entry = ({ item, onClick }: { item: Item; onClick: () => void }) => (
  <a href={item.href} onClick={onClick}><Glyph icon={item.icon} tone={item.tone} /><span><strong>{item.name}</strong><span>{item.note}</span></span></a>
);

export function Header() {
  const [open, setOpen] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const close = () => setOpen(null);

  useEffect(() => {
    const scroll = () => setStuck(window.scrollY > 8);
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    return () => window.removeEventListener('scroll', scroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      ref.current?.querySelector<HTMLElement>(`[data-menu="${open}"]`)?.focus();
      close();
    };
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const wide = window.matchMedia('(min-width: 1024px)');
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    wide.addEventListener('change', close);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      wide.removeEventListener('change', close);
    };
  }, [open]);
  const toggle = (name: string) => setOpen(open === name ? null : name);

  return (
    <>
      <a className="skip" href="#main">Skip to the main content</a>
      <header className="header" data-stuck={stuck || open === 'all'} ref={ref}>
        <nav className="container header__bar" aria-label="Main">
          <Logo />
          <ul className="header__links">
            {groups.map((g) => (
              <li key={g.name}>
                <button type="button" className="header__link" data-menu={g.name} aria-expanded={open === g.name} onClick={() => toggle(g.name)}>{g.name}<Icon name="chevron" size={14} stroke={2.5} /></button>
                <div className="menu" hidden={open !== g.name}>{g.items.map((i) => <Entry key={i.name} item={i} onClick={close} />)}</div>
              </li>
            ))}
            {singles.map((i) => <li key={i.name}><a className="header__link" href={i.href}>{i.name}</a></li>)}
          </ul>
          <div className="header__actions">
            <ButtonLink small href="/app/" onClick={close}>Open the app</ButtonLink>
            <button type="button" className="burger" data-menu="all" aria-expanded={open === 'all'} aria-controls="mobile-menu" aria-label={open === 'all' ? 'Close the menu' : 'Open the menu'} onClick={() => toggle('all')}><i /><i /></button>
          </div>
          <div className="sheet" id="mobile-menu" hidden={open !== 'all'}>
            {[...groups, { name: 'About Pocket', items: singles }].map((g) => (
              <div className="sheet__group" key={g.name}>
                <p>{g.name}</p>
                <div className="sheet__links">{g.items.map((i) => <Entry key={i.name} item={i} onClick={close} />)}</div>
              </div>
            ))}
          </div>
        </nav>
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Logo />
          <p className="small subtle">Pocket is a wallet for children that a parent helps to control. It is being built on the Stellar test network.</p>
          <p className="small subtle">© 2026 Pocket</p>
        </div>
        {[...groups, { name: 'About Pocket', items: singles }].map((g) => (
          <div key={g.name}><h2>{g.name}</h2><ul>{g.items.map((i) => <li key={i.name}><a href={i.href}>{i.name}</a></li>)}
            {g.name === 'About Pocket' && <>
              <li><a href="https://github.com/Dominion116/pocket" rel="noreferrer"><Brand name="github" size={16} />GitHub</a></li>
              <li><a href="https://x.com/pocketxlm" rel="noreferrer"><Brand name="x" size={16} />Pocket on X</a></li>
              <li><a href="https://stellar.org" rel="noreferrer"><Brand name="stellar" size={16} />Stellar</a></li>
              <li><a href="/privacy/">Privacy policy</a></li>
              <li><a href="/terms/">Terms of service</a></li>
            </>}</ul></div>
        ))}
      </div>
    </footer>
  );
}
