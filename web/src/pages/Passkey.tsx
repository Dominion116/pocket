import { useState, type ReactNode } from 'react';
import { Brand } from '../components/brands';
import { Footer, Header } from '../components/chrome';
import { Button, Icon } from '../components/ui';
import { createAccount, readSigner, sayHello } from '../stellar/account';
import { askPasskey, createPasskey, passkeysWork, verifyPasskey } from '../stellar/passkey';

const KEY = 'pocket-passkey-test';
type Saved = { id: string; address: string };
type Job = 'create' | 'sign' | 'hello';
type Result = { text: string; hash?: string };

function load(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return typeof s?.id === 'string' && typeof s?.address === 'string' ? s : null;
  } catch { return null; }
}
class Refused extends Error {}
const explain = (e: unknown) => {
  if (e instanceof DOMException && e.name === 'NotAllowedError') return 'The passkey request was cancelled or it ran out of time. You can try again.';
  if (e instanceof DOMException) return 'This device could not use the passkey. Please try another browser or device.';
  if (e instanceof Refused || String(e).includes('Error(Auth')) return 'The account refused this passkey, because a different key controls it.';
  console.error(e);
  return 'The test network did not finish the request. Please wait a moment and try again.';
};
const tx = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: ReactNode }) {
  return <li className="pk__step" data-done={done}><span className="pk__mark" aria-hidden="true">{done ? <Icon name="check" size={18} stroke={3} /> : n}</span><div><h2 className="title-lg">{title}</h2>{children}</div></li>;
}

export function Passkey() {
  const [saved, setSaved] = useState(load);
  const [busy, setBusy] = useState<Job | null>(null);
  const [note, setNote] = useState('');
  const [results, setResults] = useState<Partial<Record<Job, Result>>>({});
  const [failed, setFailed] = useState<{ job: Job; text: string } | null>(null);
  const works = passkeysWork();

  const run = async (job: Job, work: () => Promise<Result>) => {
    if (busy) return;
    setBusy(job);
    setFailed(null);
    setResults((r) => ({ ...r, [job]: undefined }));
    try { const result = await work(); setResults((r) => ({ ...r, [job]: result })); }
    catch (e) { setFailed({ job, text: explain(e) }); }
    setBusy(null);
    setNote('');
  };
  const create = () => run('create', async () => {
    setNote('Follow the steps on your device.');
    const made = await createPasskey('Pocket test');
    setNote('Your account is being created on the test network. This can take half a minute.');
    const { address, hash } = await createAccount(made.publicKey);
    const next = { id: made.id, address };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* The account still works until the page closes. */ }
    setSaved(next);
    return { text: 'Your passkey now controls an account on the test network.', hash };
  });
  const signIn = () => run('sign', async () => {
    setNote('The account is being read from the test network.');
    const signer = await readSigner(saved!.address);
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    setNote('Confirm with your passkey.');
    if (!(await verifyPasskey(signer, challenge, await askPasskey(saved!.id, challenge)))) throw new Refused();
    return { text: 'You are signed in. Your passkey matches the key that is stored in the account.' };
  });
  const hello = () => run('hello', async () => {
    setNote('The call is being prepared. Your device will then ask you to approve it.');
    const { count, hash } = await sayHello(saved!.address, saved!.id);
    return { text: `The network accepted your approval. This account has said hello ${count === 1 ? 'once' : `${count} times`}.`, hash };
  });
  const forget = () => { localStorage.removeItem(KEY); setSaved(null); setResults({}); setFailed(null); };

  const outcome = (job: Job) => (
    <div className="pk__out" role="status">
      {busy === job && <p className="pk__busy"><i aria-hidden="true" />{note}</p>}
      {results[job] && <p className="pk__good">{results[job].text} {results[job].hash && <a className="textlink" href={tx(results[job].hash)} target="_blank" rel="noreferrer">See the public record</a>}</p>}
      {failed?.job === job && <p className="pk__bad">{failed.text}</p>}
    </div>
  );
  return (
    <>
      <Header />
      <main className="container pk" id="main" tabIndex={-1}>
        <span className="pk__brand"><Brand name="stellar" size={30} /></span>
        <h1 className="display-md">Try a passkey on Stellar.</h1>
        <p className="lede">This page tests the part of Pocket that replaces passwords. A contract on the Stellar test network checks your fingerprint, face or PIN approval.</p>
        <p className="small subtle">Your fingerprint and face stay on your device. The account address and its public key are recorded on a public test network, and they cannot be removed. The account holds no money.</p>
        {!works && <p className="pk__bad">This browser does not support passkeys, so the test cannot run here.</p>}
        <ol className="pk__steps">
          <Step n={1} title="Create your account" done={!!saved}>
            {saved ? <p className="pk__id">Your account is <a className="textlink" href={`https://stellar.expert/explorer/testnet/contract/${saved.address}`} target="_blank" rel="noreferrer">{saved.address.slice(0, 6)}…{saved.address.slice(-6)}</a>.</p> : <><p>Your device makes a passkey, and Pocket creates an account that only this passkey can use.</p><Button disabled={!works || !!busy} onClick={create}>Create a passkey</Button></>}
            {outcome('create')}
          </Step>
          <Step n={2} title="Sign in" done={!!results.sign}>
            <p>Pocket reads the key from your account and checks that your passkey matches it.</p>
            <Button tone="quiet" disabled={!saved || !!busy} onClick={signIn}>Sign in with your passkey</Button>
            {outcome('sign')}
          </Step>
          <Step n={3} title="Approve a call" done={!!results.hello}>
            <p>The contract runs only if your passkey approves this exact call.</p>
            <Button disabled={!saved || !!busy} onClick={hello}>Say hello on Stellar</Button>
            {outcome('hello')}
          </Step>
        </ol>
        {saved && <Button small tone="quiet" disabled={!!busy} onClick={forget}>Forget this account</Button>}
      </main>
      <Footer />
    </>
  );
}
