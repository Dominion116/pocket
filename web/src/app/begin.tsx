/** The screens that begin a family on Stellar. They load only when somebody opens one. */
import { useEffect, useRef, useState } from 'react';
import { Pip, useScene } from '../components/art';
import { Logo } from '../components/chrome';
import { Button, ButtonLink, Icon } from '../components/ui';
import { practiceAddress } from '../stellar/address';
import { passkeysWork } from '../stellar/passkey';
import { explain, newFamily, openDemo, readInvite } from './live';
import { draft } from './session';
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
  const steps = ['We are creating a parent, a family and two wallets.', 'We are adding demo money and approved payees.', 'We are posting chores and setting the allowance.', 'We are filling the goals. This is almost done.'];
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

export function PasskeySetup() {
  const d = draft.now;
  const steps = useRef(d ? newFamily(d) : []);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(passkeysWork() ? '' : 'This browser does not support passkeys. You can still open a demo family.');
  useEffect(() => { document.title = 'Create your passkeys | Pocket'; if (!d) go('/start'); }, []);
  if (!d) return null;
  const run = async () => {
    setBusy(true); setBad('');
    try { await steps.current[at].run(); if (at === steps.current.length - 1) { draft.now = null; go('/parent'); } else setAt(at + 1); } catch (e) { setBad(explain(e)); }
    setBusy(false);
  };
  return (
    <main className="gate" id="main"><Logo />
      <div className="form gate__form"><p className="small subtle">Your family on the Stellar test network</p><h1 className="display-md">Four approvals set everything up.</h1>
        <ol className="setup">{steps.current.map((s, i) => <li key={s.title} data-state={i < at ? 'done' : i === at ? 'now' : 'next'} aria-current={i === at ? 'step' : undefined}><i>{i < at ? <Icon name="check" size={16} /> : i + 1}</i><div><b>{s.title}</b><small>{s.text}</small></div></li>)}</ol>
        <p className="small" role="status" data-bad={!!bad}>{bad || (busy ? 'Confirm on your device if it asks. The network then needs a few seconds.' : 'Your device will ask for your fingerprint, your face or your screen lock.')}</p>
        <Button disabled={busy || !passkeysWork()} onClick={run}>{busy ? 'Please wait' : steps.current[at].title}</Button>
        {at === 0 && !busy && <ButtonLink tone="quiet" href="#/start">Go back</ButtonLink>}
      </div></main>
  );
}

export function Join({ code }: { code: string }) {
  const [invite, setInvite] = useState<Awaited<ReturnType<typeof readInvite>> | null>(null);
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Use your own phone | Pocket'; readInvite(code).then(setInvite, () => setBad('This link does not work. Ask your parent for a new one.')); }, [code]);
  const accept = async () => { setBusy(true); setBad(''); try { await invite!.accept(); go(`/kid/${invite!.child.address}`); } catch (e) { setBad(explain(e)); setBusy(false); } };
  return (
    <main className="gate" id="main"><Logo />
      <h1 className="display-md">{invite ? `Hello, ${invite.child.name}.` : bad ? 'This did not work.' : 'We are opening your invitation.'}</h1>
      {invite && <p className="subtle">You can use your Pocket wallet on this phone. {invite.parent} has to approve it before you can pay for anything.</p>}
      <p className="small" role="status" data-bad={!!bad}>{bad}</p>
      {invite && <Button disabled={busy} onClick={accept}>{busy ? 'Please wait' : 'Make a passkey on this phone'}</Button>}
      <ButtonLink tone="quiet" href="#/">Go back</ButtonLink>
    </main>
  );
}
