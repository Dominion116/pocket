/** The screens that begin a family on Stellar. They load only when somebody opens one. */
import { useEffect, useRef, useState } from 'react';
import { Pip, useScene } from '../components/art';
import { Brand } from '../components/brands';
import { Logo } from '../components/chrome';
import { Avatar } from '../components/faces';
import { Button, ButtonLink, Icon } from '../components/ui';
import { practiceAddress } from '../stellar/address';
import { passkeysWork } from '../stellar/passkey';
import { explain, newChild, newFamily, openDemo, readInvite } from './live';
import { draft, useSaved, type Draft } from './session';
import { go } from './shared';

export function DemoSetup() {
  const scene = useScene<HTMLElement>();
  const [bad, setBad] = useState('');
  const [step, setStep] = useState(0);
  const busy = useRef(false);
  const begin = () => {
    if (busy.current) return;
    busy.current = true;
    setBad(''); setStep(0);
    openDemo(practiceAddress()).then(() => go('/')).catch((e) => setBad(explain(e))).finally(() => { busy.current = false; });
  };
  useEffect(() => { document.title = 'Open a demo family | Pocket'; begin(); const t = setInterval(() => setStep((n) => Math.min(n + 1, 3)), 7000); return () => clearInterval(t); }, []);
  const steps = ['We are creating a parent, a family and two wallets.', 'We are adding testnet USDC and approved payees.', 'We are posting chores and setting the allowance.', 'We are filling the goals. This is almost done.'];
  return (
    <main className="gate" id="main" ref={scene}><Logo />
      <svg className="scene" viewBox="-150 -140 300 310" aria-hidden="true"><Pip /></svg>
      <h1 className="display-md">{bad ? 'The demo family could not be made.' : 'Your demo family is on its way.'}</h1>
      <p className="subtle" role="status">{bad || steps[step]}</p>
      {bad ? <Button onClick={begin}>Try again</Button> : <><div className="working" aria-hidden="true"><i /></div><p className="small subtle">This takes about half a minute, because every step is a real transaction on the Stellar test network.</p></>}
      <ButtonLink tone="quiet" href="#/">Go back</ButtonLink>
    </main>
  );
}

type Step = { title: string; text: string; run: () => Promise<void> };
/** Walks through the approvals one by one. With `auto`, it goes on by itself, because nobody has to confirm anything. */
function Steps({ steps, auto, needsPasskey, onDone }: { steps: Step[]; auto?: boolean; needsPasskey: boolean; onDone: () => void }) {
  const works = !needsPasskey || passkeysWork();
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(works ? '' : 'This browser does not support passkeys. You can still open a demo family.');
  const begun = useRef(false);
  const run = async (from: number) => {
    setBusy(true); setBad('');
    try {
      for (let i = from; i < steps.length; i += 1) {
        await steps[i].run();
        if (i === steps.length - 1) return onDone();
        setAt(i + 1);
        if (!auto) break;
      }
    } catch (e) { setBad(explain(e)); }
    setBusy(false);
  };
  useEffect(() => { if (auto && !begun.current) { begun.current = true; void run(0); } }, []);
  return (
    <><ol className="setup">{steps.map((s, i) => <li key={s.title} data-state={i < at ? 'done' : i === at ? 'now' : 'next'} aria-current={i === at ? 'step' : undefined}><i>{i < at ? <Icon name="check" size={16} /> : i + 1}</i><div><b>{s.title}</b><small>{s.text}</small></div></li>)}</ol>
      <p className="small" role="status" data-bad={!!bad}>{bad || (auto ? 'Each step is a transaction on the Stellar test network.' : busy ? 'Confirm on your device if it asks. The network then needs a few seconds.' : 'Your device will ask for your fingerprint, your face or your screen lock.')}</p>
      <Button disabled={busy || !works} onClick={() => run(at)}>{busy ? 'Please wait' : steps[at].title}</Button></>
  );
}

export function PasskeySetup() {
  const d = draft.now;
  const steps = useRef(d ? newFamily(d) : []);
  useEffect(() => { document.title = 'Create your passkeys | Pocket'; if (!d) go('/start'); }, []);
  if (!steps.current.length) return null;
  return (
    <main className="gate" id="main"><Logo />
      <div className="form gate__form"><p className="small subtle named"><Brand name="stellar" size={18} />Your family on the Stellar test network</p><h1 className="display-md">Four approvals set everything up.</h1>
        <Steps steps={steps.current} needsPasskey onDone={() => { draft.now = null; go('/parent'); }} />
        <ButtonLink tone="quiet" href="#/start">Start again</ButtonLink>
      </div></main>
  );
}

/** Adds a child to the family that is open. */
export function ChildSteps({ details, onDone }: { details: Omit<Draft, 'parent' | 'parentFace'>; onDone: () => void }) {
  const saved = useSaved();
  const session = saved.mode === 'preview' ? undefined : saved[saved.mode];
  const steps = useRef(session ? newChild(session, details) : []);
  return steps.current.length ? <Steps steps={steps.current} auto={session?.demo} needsPasskey={!session?.demo} onDone={onDone} /> : null;
}

export function Join({ code }: { code: string }) {
  const [invite, setInvite] = useState<Awaited<ReturnType<typeof readInvite>> | null>(null);
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Use your own phone | Pocket'; readInvite(code).then(setInvite, () => setBad('This link does not work. Ask your parent for a new one.')); }, [code]);
  const accept = async () => { setBusy(true); setBad(''); try { await invite!.accept(); go(`/kid/${invite!.child.address}`); } catch (e) { setBad(explain(e)); setBusy(false); } };
  return (
    <main className="gate" id="main"><Logo />
      {invite && <Avatar name={invite.child.name} face={invite.child.face} size={96} />}
      <h1 className="display-md">{invite ? `Hello, ${invite.child.name}.` : bad ? 'This did not work.' : 'We are opening your invitation.'}</h1>
      {invite && <p className="subtle">You can use your Pocket wallet on this phone. {invite.parent} has to approve it before you can pay for anything.</p>}
      <p className="small" role="status" data-bad={!!bad}>{bad}</p>
      {invite && <Button disabled={busy} onClick={accept}>{busy ? 'Please wait' : 'Make a passkey on this phone'}</Button>}
      <ButtonLink tone="quiet" href="#/">Go back</ButtonLink>
    </main>
  );
}
