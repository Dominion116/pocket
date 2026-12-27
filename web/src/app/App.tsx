import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { Brand } from '../components/brands';
import { FacePicker, freeFace } from '../components/faces';
import { Logo } from '../components/chrome';
import { Pip, useScene } from '../components/art';
import { Button, ButtonLink, Icon, Range, type IconName } from '../components/ui';
import { days, FamilyContext, money, parseMoney, useFamily, useFamilyStore } from './state';
import { draft, openMode, useSaved } from './session';
import { Avatar, focusBad, go, Skeleton, Text, useRoute } from './shared';

const Parent = lazy(() => import('./Parent'));
const Kid = lazy(() => import('./Kid'));
const Live = lazy(() => import('./live'));
const DemoSetup = lazy(() => import('./begin').then((m) => ({ default: m.DemoSetup })));
const PasskeySetup = lazy(() => import('./begin').then((m) => ({ default: m.PasskeySetup })));
const Join = lazy(() => import('./begin').then((m) => ({ default: m.Join })));

function SignIn() {
  const [s] = useFamily();
  const saved = useSaved();
  const live = s.live;
  const can = (id: string) => !live || live.here.includes(id);
  const scene = useScene<HTMLElement>();
  useEffect(() => { document.title = 'Sign in | Pocket'; }, []);
  return (
    <main className="gate" id="main" ref={scene}>
      <Logo />
      <svg className="scene" viewBox="-150 -140 300 310" aria-hidden="true"><Pip /></svg>
      <h1 className="display-md">Who is using Pocket?</h1>
      <p className="subtle">{!live ? 'This preview runs in your browser with pretend money.' : live.demo ? 'This demo family is on the Stellar test network. Every action is a real transaction with testnet USDC, which has no real value.' : 'Your family is on the Stellar test network. Each action asks for a passkey.'}</p>
      <div className="gate__list">
        {can('parent') && <a href="#/parent"><Avatar name={s.parent} face={s.parentFace} size={48} /><span><b>{s.parent}</b><small>Open the parent’s app.</small></span><Icon name="arrow" /></a>}
        {s.children.filter((c) => can(c.id)).map((c) => <a key={c.id} href={`#/kid/${c.id}`}><Avatar name={c.name} face={c.face} size={48} /><span><b>{c.name}</b><small>Open the child’s app.</small></span><Icon name="arrow" /></a>)}
      </div>
      {live ? <Button tone="quiet" onClick={() => openMode('preview')}>Go to the browser preview</Button> : (
        <section className="gate__stellar"><h2 className="title-sm named"><Brand name="stellar" size={22} />Use Pocket on Stellar</h2><p className="small subtle">These families use real contracts and testnet USDC. The money is free and has no real value.</p>
          {saved.demo ? <Button onClick={() => openMode('demo')}>Open your demo family</Button> : <ButtonLink href="#/demo">Open a demo family</ButtonLink>}
          {saved.family ? <Button tone="quiet" onClick={() => openMode('family')}>Open your own family</Button> : <ButtonLink tone="quiet" href="#/start">Create your own family</ButtonLink>}</section>)}
      {live && <ButtonLink tone="quiet" href={live.demo ? '#/demo' : '#/start'}>{live.demo ? 'Make a new demo family' : 'Create a new family'}</ButtonLink>}
      <p className="small subtle"><a className="textlink" href="/privacy/">Read the privacy policy</a> <a className="textlink" href="/terms/">Read the terms of service</a></p>
    </main>
  );
}

function Start() {
  const [, send] = useFamily();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ parent: '', parentFace: 'ruby', face: 'pip', name: '', age: 10, allowance: '10', day: 4, limit: 5 });
  const [bad, setBad] = useState('');
  useEffect(() => { document.title = 'Create a family | Pocket'; }, []);
  const put = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setBad(''); };
  const saved = useSaved();
  const next = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const error = step === 0 && !f.parent.trim() ? 'Enter a name to continue.' : step === 1 && !f.name.trim() ? 'Enter your child’s first name or a nickname.' : step === 2 && !parseMoney(f.allowance) ? 'Enter an amount above zero, such as 5.' : '';
    if (error) { setBad(error); focusBad(e.currentTarget); return; }
    if (step < 3) return setStep(step + 1);
    draft.now = details();
    go('/passkeys');
  };
  const details = () => ({ parent: f.parent.trim(), parentFace: f.parentFace, face: f.face, name: f.name.trim(), age: f.age, allowance: parseMoney(f.allowance), day: f.day, limit: f.limit * 100 });
  const preview = () => { openMode('preview'); send({ type: 'create', ...details() }); go('/parent'); };
  const titles = ['What should we call you?', 'Who is the wallet for?', 'What are the first rules?', 'Check the details.'];
  return (
    <main className="gate" id="main"><Logo />
      <form className="form gate__form" onSubmit={next} noValidate>
        <p className="small subtle">Step {step + 1} of 4</p><h1 className="display-md">{titles[step]}</h1>
        {step === 0 && <Text key="p" autoFocus label="Your name" note="A nickname is fine. Only your family can read it." value={f.parent} error={bad} maxLength={24} onChange={(e) => put({ parent: e.target.value })} />}
        {step === 0 && <FacePicker label="Choose your character" value={f.parentFace} onChange={(parentFace) => put({ parentFace, face: f.face === parentFace ? freeFace([parentFace]) : f.face })} />}
        {step === 1 && <><Text key="c" autoFocus label="Your child’s name" note="A nickname is fine. It is never written on Stellar." value={f.name} error={bad} maxLength={24} onChange={(e) => put({ name: e.target.value })} /><FacePicker label="Choose a character for your child" value={f.face} onChange={(face) => put({ face })} /><div className="field"><label>Age</label><p className="title-lg">{f.age} years old</p><Range label="Age" min={8} max={16} value={f.age} onChange={(age) => put({ age })} text={`${f.age} years old`} /></div></>}
        {step === 2 && <><Text key="a" autoFocus label="Weekly allowance in USDC" note="Pocket writes 1 USDC as $1." inputMode="decimal" value={f.allowance} error={bad} onChange={(e) => put({ allowance: e.target.value })} /><fieldset><legend>It arrives on</legend><div className="chips">{days.map((d, i) => <button type="button" className="chip" key={d} aria-pressed={i === f.day} onClick={() => put({ day: i })}>{d}</button>)}</div></fieldset><div className="field"><label>Daily limit</label><p className="title-lg tnum">${f.limit}</p><Range label="Daily limit" min={1} max={50} value={f.limit} onChange={(limit) => put({ limit })} text={`${f.limit} USDC`} /></div></>}
        {step === 3 && <><dl className="facts-list"><div><dt>Parent</dt><dd className="named">{f.parent}<Avatar name={f.parent} face={f.parentFace} size={32} /></dd></div><div><dt>Child</dt><dd className="named">{f.name}, {f.age}<Avatar name={f.name} face={f.face} size={32} /></dd></div><div><dt>Allowance</dt><dd>{money(parseMoney(f.allowance))} every {days[f.day]}</dd></div><div><dt>Daily limit</dt><dd>${f.limit}</dd></div></dl><p className="small subtle">{saved.family ? 'This replaces your own family that is saved in this browser. ' : ''}You will make one passkey for yourself and one for {f.name}. The money is testnet USDC, which is free and has no real value.</p></>}
        <Button type="submit">{step === 3 ? 'Continue with passkeys' : 'Continue'}</Button>
        {step === 3 && <Button tone="quiet" onClick={preview}>Try it in this browser without passkeys</Button>}
        {step ? <Button tone="quiet" onClick={() => { setBad(''); setStep(step - 1); }}>Go back</Button> : <ButtonLink tone="quiet" href="#/">Go back</ButtonLink>}
      </form></main>
  );
}

function Toast() {
  const [s, send] = useFamily();
  const id = s.toast?.id;
  const [hold, setHold] = useState(false);
  useEffect(() => { if (!id || hold) return; const t = setTimeout(() => send({ type: 'hush' }), 6000); return () => clearTimeout(t); }, [id, hold]);
  return <div className="toast-area" role="status">{s.live?.busy && <div className="toast"><span className="spin" aria-hidden="true" /><span>{s.live.busy}</span></div>}{s.toast && !s.live?.busy && <div className="toast" key={id} data-bad={s.toast.bad} onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)}><span>{s.toast.text}</span><button type="button" aria-label="Close this message" onClick={() => send({ type: 'hush' })}><Icon name="close" size={16} /></button></div>}</div>;
}

function Shell({ route }: { route: string }) {
  const [s, send] = useFamily();
  const [area, ...rest] = route.split('/').filter(Boolean);
  const isParent = area === 'parent';
  const kid = s.children.find((c) => c.id === rest[0]);
  const live = s.live;
  if (isParent ? live && !live.here.includes('parent') : area !== 'kid' || !kid || (live && !live.here.includes(kid.id))) return <SignIn />;
  const base = isParent ? '#/parent' : `#/kid/${kid!.id}`;
  const path = isParent ? rest : rest.slice(1);
  const waiting = s.requests.length + s.chores.filter((c) => c.status === 'waiting').length;
  const nav: [string, string, IconName][] = isParent
    ? [['', 'Home', 'home'], ['requests', 'Requests', 'lock'], ['chores', 'Chores', 'list'], ['activity', 'Activity', 'send']]
    : [['', 'Home', 'home'], ['pay', 'Pay', 'send'], ['goals', 'Goals', 'flag'], ['chores', 'Chores', 'list'], ['lessons', 'Lessons', 'book']];
  const here = path[0] === 'child' || path[0] === 'allowance' || path[0] === 'add' ? '' : path[0] ?? '';
  const who = isParent ? s.parent : kid!.name;
  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to the main content</a>
      <aside className="app__side">
        <div className="app__top"><Logo /><a className="who" href="#/"><Avatar name={who} face={isParent ? s.parentFace : kid!.face} /><span>{who}<span className="sr-only"> is using Pocket. Change person.</span></span></a></div>
        <nav className="tabs" aria-label="App"><ul>{nav.map(([to, label, icon]) => <li key={label}><a href={to ? `${base}/${to}` : base} aria-current={here === to ? 'page' : undefined}><Icon name={icon} />{label}{to === 'requests' && waiting > 0 && <span className="count">{waiting}<span className="sr-only"> waiting</span></span>}</a></li>)}</ul></nav>
        <div className="app__foot">{live ? <><p className="small subtle">This family is on the Stellar test network. The money has no value.</p><a className="textlink small" href={`https://stellar.expert/explorer/testnet/contract/${live.family}`} target="_blank" rel="noreferrer"><span className="named"><Brand name="stellar" size={16} />See the family contract</span></a></> : <><p className="small subtle">This is a preview with pretend money. It is saved only in this browser.</p><Button small tone="quiet" onClick={() => { send({ type: 'reset' }); go(isParent ? '/parent' : '/kid/amara'); }}>Reset the preview</Button></>}<a className="textlink small" href="/docs/">Read the docs</a></div>
      </aside>
      <main id="main" tabIndex={-1} aria-busy={!!live?.busy}>{kid && !isParent && live?.waiting.includes(kid.id) && <p className="banner">This phone cannot be used yet. A parent has to open Requests and approve it. If you have moved to another phone, use that one.</p>}<Suspense fallback={<Skeleton />}>{isParent ? <Parent path={path} key={path.join('/')} /> : <Kid c={kid!} path={path} key={path.join('/') + kid!.id} />}</Suspense></main>
    </div>
  );
}

export function App() {
  const store = useFamilyStore();
  const route = useRoute();
  const saved = useSaved();
  const loading = <main className="gate" id="main"><Skeleton /></main>;
  const [, first, code] = route.split('/');
  if (first === 'demo') return <Suspense fallback={loading}><DemoSetup /></Suspense>;
  if (first === 'passkeys') return <Suspense fallback={loading}><PasskeySetup /></Suspense>;
  if (first === 'join') return <Suspense fallback={loading}><Join code={code ?? ''} /></Suspense>;
  if (route === '/start') return <FamilyContext value={store}><Start /></FamilyContext>;
  const session = saved.mode === 'preview' ? undefined : saved[saved.mode];
  const screens = <><Shell route={route} /><Toast /></>;
  if (!session) return <FamilyContext value={store}>{screens}</FamilyContext>;
  const broken = (message: string, retry: () => void) => (
    <main className="gate" id="main"><Logo /><h1 className="display-md">Your family could not be opened.</h1><p className="subtle" role="status">{message}</p><Button onClick={retry}>Try again</Button><Button tone="quiet" onClick={() => { openMode('preview'); go('/'); }}>Go to the browser preview</Button></main>);
  return <Suspense fallback={loading}><Live key={session.family} session={session} fallback={loading} broken={broken}>{screens}</Live></Suspense>;
}
