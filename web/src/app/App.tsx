import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { Logo } from '../components/chrome';
import { Pip, useScene } from '../components/art';
import { Button, ButtonLink, Icon, Range, type IconName } from '../components/ui';
import { days, FamilyContext, money, parseMoney, useFamily, useFamilyStore } from './state';
import { Avatar, focusBad, go, Skeleton, Text, useRoute } from './shared';

const Parent = lazy(() => import('./Parent'));
const Kid = lazy(() => import('./Kid'));

function SignIn() {
  const [s] = useFamily();
  const scene = useScene<HTMLElement>();
  useEffect(() => { document.title = 'Sign in | Pocket'; }, []);
  return (
    <main className="gate" id="main" ref={scene}>
      <Logo />
      <svg className="scene" viewBox="-150 -140 300 310" aria-hidden="true"><Pip /></svg>
      <h1 className="display-md">Who is using Pocket?</h1>
      <p className="subtle">This is a preview with test money. Passkeys are not connected yet, so each button opens the app directly.</p>
      <div className="gate__list">
        <a href="#/parent"><Avatar name={s.parent} /><span><b>{s.parent}</b><small>Open the parent’s app.</small></span><Icon name="arrow" /></a>
        {s.children.map((c) => <a key={c.id} href={`#/kid/${c.id}`}><Avatar name={c.name} /><span><b>{c.name}</b><small>Open the child’s app.</small></span><Icon name="arrow" /></a>)}
      </div>
      <ButtonLink tone="quiet" href="#/start">Create a new family</ButtonLink>
      <p className="small subtle"><a className="textlink" href="/privacy/">Read the privacy policy</a> <a className="textlink" href="/terms/">Read the terms of service</a></p>
    </main>
  );
}

function Start() {
  const [, send] = useFamily();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ parent: '', name: '', age: 10, allowance: '10', day: 4, limit: 5 });
  const [bad, setBad] = useState('');
  useEffect(() => { document.title = 'Create a family | Pocket'; }, []);
  const put = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setBad(''); };
  const next = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const error = step === 0 && !f.parent.trim() ? 'Enter a name to continue.' : step === 1 && !f.name.trim() ? 'Enter your child’s first name or a nickname.' : step === 2 && !parseMoney(f.allowance) ? 'Enter an amount above zero, such as 5.' : '';
    if (error) { setBad(error); focusBad(e.currentTarget); return; }
    if (step < 3) return setStep(step + 1);
    send({ type: 'create', parent: f.parent.trim(), name: f.name.trim(), age: f.age, allowance: parseMoney(f.allowance), day: f.day, limit: f.limit * 100 });
    go('/parent');
  };
  const titles = ['What should we call you?', 'Who is the wallet for?', 'What are the first rules?', 'Check the details.'];
  return (
    <main className="gate" id="main"><Logo />
      <form className="form gate__form" onSubmit={next} noValidate>
        <p className="small subtle">Step {step + 1} of 4</p><h1 className="display-md">{titles[step]}</h1>
        {step === 0 && <Text key="p" autoFocus label="Your name" note="A nickname is fine. It stays in this browser." value={f.parent} error={bad} maxLength={24} onChange={(e) => put({ parent: e.target.value })} />}
        {step === 1 && <><Text key="c" autoFocus label="Your child’s name" note="Please use a nickname in this preview." value={f.name} error={bad} maxLength={24} onChange={(e) => put({ name: e.target.value })} /><div className="field"><label>Age</label><p className="title-lg">{f.age} years old</p><Range label="Age" min={8} max={16} value={f.age} onChange={(age) => put({ age })} text={`${f.age} years old`} /></div></>}
        {step === 2 && <><Text key="a" autoFocus label="Weekly allowance in dollars" inputMode="decimal" value={f.allowance} error={bad} onChange={(e) => put({ allowance: e.target.value })} /><fieldset><legend>It arrives on</legend><div className="chips">{days.map((d, i) => <button type="button" className="chip" key={d} aria-pressed={i === f.day} onClick={() => put({ day: i })}>{d}</button>)}</div></fieldset><div className="field"><label>Daily limit</label><p className="title-lg tnum">${f.limit}</p><Range label="Daily limit" min={1} max={50} value={f.limit} onChange={(limit) => put({ limit })} text={`${f.limit} dollars`} /></div></>}
        {step === 3 && <><dl className="facts-list"><div><dt>Parent</dt><dd>{f.parent}</dd></div><div><dt>Child</dt><dd>{f.name}, {f.age}</dd></div><div><dt>Allowance</dt><dd>{money(parseMoney(f.allowance))} every {days[f.day]}</dd></div><div><dt>Daily limit</dt><dd>${f.limit}</dd></div></dl><p className="small subtle">This replaces the family saved in this browser. The finished app will ask each of you to create a passkey here.</p></>}
        <Button type="submit">{step === 3 ? 'Create the family' : 'Continue'}</Button>
        {step ? <Button tone="quiet" onClick={() => { setBad(''); setStep(step - 1); }}>Go back</Button> : <ButtonLink tone="quiet" href="#/">Go back</ButtonLink>}
      </form></main>
  );
}

function Toast() {
  const [s, send] = useFamily();
  const id = s.toast?.id;
  const [hold, setHold] = useState(false);
  useEffect(() => { if (!id || hold) return; const t = setTimeout(() => send({ type: 'hush' }), 6000); return () => clearTimeout(t); }, [id, hold]);
  return <div className="toast-area" role="status">{s.toast && <div className="toast" key={id} data-bad={s.toast.bad} onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)}><span>{s.toast.text}</span><button type="button" aria-label="Close this message" onClick={() => send({ type: 'hush' })}><Icon name="close" size={16} /></button></div>}</div>;
}

function Shell({ route }: { route: string }) {
  const [s, send] = useFamily();
  const [area, ...rest] = route.split('/').filter(Boolean);
  const isParent = area === 'parent';
  const kid = s.children.find((c) => c.id === rest[0]);
  if (!isParent && (area !== 'kid' || !kid)) return <SignIn />;
  const base = isParent ? '#/parent' : `#/kid/${kid!.id}`;
  const path = isParent ? rest : rest.slice(1);
  const waiting = s.requests.length + s.chores.filter((c) => c.status === 'waiting').length;
  const nav: [string, string, IconName][] = isParent
    ? [['', 'Home', 'home'], ['requests', 'Requests', 'lock'], ['chores', 'Chores', 'list'], ['activity', 'Activity', 'send']]
    : [['', 'Home', 'home'], ['pay', 'Pay', 'send'], ['goals', 'Goals', 'flag'], ['chores', 'Chores', 'list'], ['lessons', 'Lessons', 'book']];
  const here = path[0] === 'child' || path[0] === 'allowance' ? '' : path[0] ?? '';
  const who = isParent ? s.parent : kid!.name;
  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to the main content</a>
      <aside className="app__side">
        <div className="app__top"><Logo /><a className="who" href="#/" aria-label={`You are viewing Pocket as ${who}. Change person.`}><Avatar name={who} /><span>{who}</span></a></div>
        <nav className="tabs" aria-label="App"><ul>{nav.map(([to, label, icon]) => <li key={label}><a href={to ? `${base}/${to}` : base} aria-current={here === to ? 'page' : undefined}><Icon name={icon} />{label}{to === 'requests' && waiting > 0 && <span className="count">{waiting}<span className="sr-only"> waiting</span></span>}</a></li>)}</ul></nav>
        <div className="app__foot"><p className="small subtle">This is a preview with test money. It is saved only in this browser.</p><Button small tone="quiet" onClick={() => { send({ type: 'reset' }); go(isParent ? '/parent' : '/kid/amara'); }}>Reset the preview</Button><a className="textlink small" href="/docs/">Read the docs</a></div>
      </aside>
      <main id="main" tabIndex={-1}><Suspense fallback={<Skeleton />}>{isParent ? <Parent path={path} key={path.join('/')} /> : <Kid c={kid!} path={path} key={path.join('/') + kid!.id} />}</Suspense></main>
    </div>
  );
}

export function App() {
  const store = useFamilyStore();
  const route = useRoute();
  return <FamilyContext value={store}>{route === '/start' ? <Start /> : <Shell route={route} />}<Toast /></FamilyContext>;
}
