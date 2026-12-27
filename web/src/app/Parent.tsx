import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Badge, Button, ButtonLink, Glyph, Icon, Range, Switch } from '../components/ui';
import { days, leftToday, money, parseMoney, spentToday, thisWeek, unitOf, useFamily, type Child } from './state';
import { FacePicker, faceFor, freeFace, Payee, MoneyMark } from '../components/faces';
import { isAddress } from '../stellar/address';
import { useSaved } from './session';
import { AddressField, Avatar, Card, Empty, EntryRow, focusBad, go, Screen, Sheet, Text } from './shared';

const MOST_CHILDREN = 8;
const ChildSteps = lazy(() => import('./begin').then((m) => ({ default: m.ChildSteps })));

function AddChild() {
  const [s, send] = useFamily();
  const [f, setF] = useState({ face: freeFace([s.parentFace ?? faceFor(s.parent), ...s.children.map((c) => c.face ?? faceFor(c.name))]) as string, name: '', age: 10, allowance: '5', day: 4, limit: 5 });
  const [bad, setBad] = useState<{ name?: string; allowance?: string }>({});
  const [ready, setReady] = useState(false);
  const put = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const details = { face: f.face, name: f.name.trim(), age: f.age, allowance: parseMoney(f.allowance), day: f.day, limit: f.limit * 100 };
  const taken = s.children.some((c) => c.name.toLowerCase() === details.name.toLowerCase());
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = { name: !details.name ? 'Enter a first name or a nickname.' : taken && !ready ? 'Somebody in your family already has this name.' : undefined, allowance: details.allowance ? undefined : 'Enter an amount above zero, such as 5.' };
    setBad(errs);
    if (errs.name || errs.allowance) { focusBad(e.currentTarget); return; }
    if (s.live) return setReady(true);
    if (await send({ type: 'addChild', ...details })) go('/parent');
  };
  return (
    <Screen title={ready ? `Set up ${details.name}’s wallet` : 'Add a child'} lede={ready ? 'Each step finishes before the next one begins.' : 'Choose the first rules. You can change them later.'} back={['#/parent', 'Back to your family']}>
      <Card>{ready ? <div className="form"><Suspense fallback={<p className="subtle">This is loading.</p>}><ChildSteps details={details} onDone={() => { void send({ type: 'look' }).then(() => go('/parent')); }} /></Suspense></div> : (
        <form className="form" onSubmit={submit} noValidate>
          <Text label="Your child’s name" note={s.live ? 'A nickname is fine. It is never written on Stellar.' : undefined} value={f.name} error={bad.name} maxLength={24} onChange={(e) => { put({ name: e.target.value }); setBad({ ...bad, name: undefined }); }} />
          <FacePicker label="Choose a character" value={f.face} onChange={(face) => put({ face })} />
          <div className="field"><label>Age</label><p className="title-lg">{f.age} years old</p><Range label="Age" min={8} max={16} value={f.age} onChange={(age) => put({ age })} text={`${f.age} years old`} /></div>
          <Text label={`Weekly allowance in ${unitOf(s)}`} inputMode="decimal" value={f.allowance} error={bad.allowance} onChange={(e) => { put({ allowance: e.target.value }); setBad({ ...bad, allowance: undefined }); }} />
          <fieldset><legend>It arrives on</legend><div className="chips">{days.map((d, i) => <button type="button" className="chip" key={d} aria-pressed={i === f.day} onClick={() => put({ day: i })}>{d}</button>)}</div></fieldset>
          <div className="field"><label>Daily limit</label><p className="title-lg tnum">${f.limit}</p><Range label="Daily limit" min={1} max={50} value={f.limit} onChange={(limit) => put({ limit })} text={`${f.limit} ${unitOf(s)}`} /></div>
          <Button type="submit">{s.live ? 'Continue' : 'Add this child'}</Button></form>)}</Card>
    </Screen>
  );
}

function Home() {
  const [s, send] = useFamily();
  const waiting = s.requests.length + s.chores.filter((c) => c.status === 'waiting').length;
  return (
    <Screen title={`Hello, ${s.parent}.`} lede={waiting ? `${waiting} ${waiting === 1 ? 'thing needs' : 'things need'} your answer.` : 'Nothing needs your answer right now.'}>
      <div className="hero-card"><div><p>The family pot holds</p><p className="big tnum with-coin"><MoneyMark usdc={s.live?.usdc} />{money(s.vault)}</p><p>Allowances and rewards are paid from this money.</p></div><Button small tone="quiet" onClick={() => send({ type: 'fund', amount: 2000 })}>{s.live?.usdc ? 'Add 20 testnet USDC' : 'Add $20 of test money'}</Button></div>
      {waiting > 0 && <ButtonLink href="#/parent/requests" className="wide">See what needs an answer</ButtonLink>}
      <Card title="Your children" action={s.children.length < MOST_CHILDREN && <a className="textlink" href="#/parent/add">Add a child</a>}><ul className="list">{s.children.map((c) => (
        <li key={c.id}><a className="row row--link" href={`#/parent/child/${c.id}`}><Avatar name={c.name} face={c.face} /><div><b>{c.name}</b><small>{money(leftToday(c))} is left to spend today.</small></div>{c.frozen && <Badge tone="blue">Frozen</Badge>}<span className="amount">{money(c.balance)}</span><Icon name="arrow" size={16} /></a></li>))}</ul></Card>
      <Card title="Recent activity" action={<a className="textlink" href="#/parent/activity">See all activity</a>}>
        {s.log.length ? <ul className="list">{s.log.slice(0, 4).map((e) => <EntryRow e={e} key={e.id} />)}</ul> : <Empty title="Nothing has happened yet.">Payments and rewards will appear here.</Empty>}</Card>
    </Screen>
  );
}

/** Shows a link that lets a child use a phone of their own. */
function PhoneCard({ c }: { c: Child }) {
  const saved = useSaved();
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const make = async () => setLink((await import('./live')).inviteLink(saved.family!, c.id));
  return (
    <Card title="Use another phone"><p className="small subtle">Send this link to {c.name}’s phone, for example when they get a new one. The old passkey stops working once you approve the new phone.</p>
      {link ? <><p className="invite">{link}</p><Button small onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'The link is copied' : 'Copy the link'}</Button><p className="small subtle">Anybody with this link can see your family’s names and requests, so please keep it private.</p></> : <Button small tone="quiet" onClick={make}>Make a link</Button>}</Card>
  );
}

function ChildDetail({ c }: { c: Child }) {
  const [s, send] = useFamily();
  const [address, setAddress] = useState('');
  const [badAddress, setBadAddress] = useState('');
  const [limit, setLimit] = useState(c.limit / 100);
  const [name, setName] = useState('');
  const [bad, setBad] = useState('');
  const [drop, setDrop] = useState<number | null>(null);
  const gone = c.payees.find((p) => p.id === drop);
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const wrong = !!s.live && !isAddress(address);
    setBad(name.trim() ? '' : 'Enter the name of a person or a shop.');
    setBadAddress(wrong ? 'This is not a full Stellar address. Check every letter, or use a practice address.' : '');
    if (!name.trim() || wrong) { focusBad(e.currentTarget); return; }
    if (await send({ type: 'payee', childId: c.id, name: name.trim(), address: s.live ? address : undefined })) { setName(''); setAddress(''); }
  };
  return (
    <Screen title={c.name} lede={`${c.name} is ${c.age} years old.`} back={['#/parent', 'Back to your family']}>
      <div className="hero-card" data-frozen={c.frozen}><div><p>{c.frozen ? 'This wallet is frozen at' : 'The wallet holds'}</p><p className="big tnum with-coin"><MoneyMark usdc={s.live?.usdc} />{money(c.balance)}</p><p>{money(spentToday(c))} was spent today.</p></div></div>
      <Card title={`${c.name}’s character`}><FacePicker label="It appears wherever this child does." value={c.face ?? faceFor(c.name)} onChange={(face) => send({ type: 'face', childId: c.id, face })} /></Card>
      <Card title="Freeze the wallet"><Switch checked={c.frozen} onChange={(v) => send({ type: 'edit', childId: c.id, patch: { frozen: v }, text: v ? `${c.name}’s wallet is frozen.` : `${c.name}’s wallet is working again.` })}>Stop all payments</Switch><p className="small subtle">Nothing can leave a frozen wallet. You can unfreeze it whenever you like.</p></Card>
      <Card title="Daily limit"><p className="big tnum">${limit}</p><Range label="Daily limit" min={1} max={50} value={limit} onChange={setLimit} text={`${limit} ${unitOf(s)} a day`} /><p className="small subtle">{c.name} has to ask you before spending more than this in a day.</p>
        <Button small disabled={limit * 100 === c.limit} onClick={() => send({ type: 'edit', childId: c.id, patch: { limit: limit * 100 }, text: `The daily limit is now $${limit}.` })}>Save the limit</Button>{limit * 100 === c.limit && <p className="small subtle">Move the slider to change the limit.</p>}</Card>
      <Card title="Allowance" action={<a className="textlink" href={`#/parent/allowance/${c.id}`}>Change the allowance</a>}><p>{c.allowance ? `${money(c.allowance)} arrives every ${days[c.day]}.` : 'There is no allowance yet.'}</p></Card>
      <Card title="Approved payees">
        {c.payees.length ? <ul className="list">{c.payees.map((p) => <li className="row" key={p.id}><Payee name={p.name} /><div><b>{p.name}</b><small>{c.name} can pay without asking.</small></div><Button small tone="quiet" onClick={() => setDrop(p.id)} aria-label={`Remove ${p.name}`}>Remove</Button></li>)}</ul> : <p className="subtle">The list is empty, so {c.name} has to ask before every payment.</p>}
        <form className={s.live ? 'form' : 'inline'} onSubmit={add} noValidate><Text label="Add a person or a shop" value={name} error={bad} maxLength={30} onChange={(e) => { setName(e.target.value); setBad(''); }} />{s.live && <AddressField value={address} error={badAddress} onChange={(v) => { setAddress(v); setBadAddress(''); }} />}<Button small type="submit">Add payee</Button></form></Card>
      {s.live && !s.live.demo && <PhoneCard c={c} />}
      <Sheet open={!!gone} title={`Remove ${gone?.name ?? 'this payee'}?`} onClose={() => setDrop(null)}><p>{c.name} will need your approval to pay them again.</p><div className="two"><Button small tone="quiet" onClick={() => setDrop(null)}>Keep payee</Button><Button small tone="danger" onClick={() => { if (gone) send({ type: 'unpayee', childId: c.id, id: gone.id }); setDrop(null); }}>Remove payee</Button></div></Sheet>
    </Screen>
  );
}

function Allowance({ c }: { c: Child }) {
  const [s, send] = useFamily();
  const [amount, setAmount] = useState((c.allowance / 100).toFixed(2));
  const [day, setDay] = useState(c.day);
  const [bad, setBad] = useState('');
  const paid = c.paidWeek === thisWeek();
  const early = !!c.nextPay && c.nextPay * 1000 > Date.now();
  const due = early ? new Date(c.nextPay! * 1000).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cents = parseMoney(amount);
    if (!cents) { setBad('Enter an amount above zero, such as 5 or 7.50.'); focusBad(e.currentTarget); return; }
    send({ type: 'edit', childId: c.id, patch: { allowance: cents, day }, text: `${c.name} will get ${money(cents)} every ${days[day]}.` });
  };
  return (
    <Screen title={`${c.name}’s allowance`} lede="Choose how much arrives and on which day." back={[`#/parent/child/${c.id}`, `Back to ${c.name}`]}>
      <Card><form className="form" onSubmit={save} noValidate>
        <Text label={`Amount each week, in ${unitOf(s)}`} inputMode="decimal" value={amount} error={bad} onChange={(e) => { setAmount(e.target.value); setBad(''); }} />
        <fieldset><legend>Day of the week</legend><div className="chips">{days.map((d, i) => <button type="button" className="chip" key={d} aria-pressed={i === day} onClick={() => setDay(i)}>{d}</button>)}</div></fieldset>
        <Button type="submit">Save the allowance</Button></form></Card>
      <Card title="This week"><p>{paid ? `This week’s allowance has been paid.${due ? ` The next one arrives on ${due}.` : ''}` : early ? `The first payment of ${money(c.allowance)} arrives on ${due}.` : `The payment of ${money(c.allowance)} has not been sent yet.`}</p><Button small tone="quiet" disabled={paid || early} onClick={() => send({ type: 'allowance', childId: c.id })}>Pay this week’s allowance</Button><p className="small subtle tnum">The family pot holds {money(s.vault)}.</p></Card>
    </Screen>
  );
}

function Chores() {
  const [s, send] = useFamily();
  const [who, setWho] = useState(s.children[0].id);
  const [name, setName] = useState('');
  const [pay, setPay] = useState('');
  const [bad, setBad] = useState<{ name?: string; pay?: string }>({});
  const post = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const reward = parseMoney(pay);
    const errs = { name: name.trim() ? undefined : 'Say what the job is.', pay: reward ? undefined : 'Enter a reward above zero, such as 2.' };
    setBad(errs);
    if (errs.name || errs.pay) { focusBad(e.currentTarget); return; }
    if (await send({ type: 'post', childId: who, name: name.trim(), reward })) { setName(''); setPay(''); }
  };
  return (
    <Screen title="Chores" lede="Post a job, and pay for it when it is done.">
      <Card title="Post a new job"><form className="form" onSubmit={post} noValidate>
        <fieldset><legend>Who is it for?</legend><div className="chips">{s.children.map((c) => <button type="button" className="chip" key={c.id} aria-pressed={who === c.id} onClick={() => setWho(c.id)}>{c.name}</button>)}</div></fieldset>
        <div className="pair"><Text label="What is the job?" value={name} error={bad.name} maxLength={40} onChange={(e) => { setName(e.target.value); setBad({ ...bad, name: undefined }); }} /><Text label={`Reward in ${unitOf(s)}`} inputMode="decimal" value={pay} error={bad.pay} onChange={(e) => { setPay(e.target.value); setBad({ ...bad, pay: undefined }); }} /></div>
        <Button type="submit">Post the job</Button></form></Card>
      <Card title="All jobs">{s.chores.length ? <ul className="list">{s.chores.map((j) => { const c = s.children.find((x) => x.id === j.childId)!; return (
        <li className="row row--wrap" key={j.id}><Glyph icon={j.status === 'paid' ? 'check' : 'list'} tone={j.status === 'paid' ? 'leaf' : 'ink'} /><div><b>{j.name}</b><small>{c.name} earns {money(j.reward)}.</small></div>
          {j.status === 'waiting' ? <span className="acts"><Button small tone="quiet" onClick={() => send({ type: 'grade', id: j.id, ok: false })}>Send back</Button><Button small tone="leaf" onClick={() => send({ type: 'grade', id: j.id, ok: true })}>Approve</Button></span> : <Badge tone={j.status === 'paid' ? 'leaf' : 'ink'}>{j.status === 'paid' ? 'Paid' : 'To do'}</Badge>}</li>); })}</ul> : <Empty who="penny" title="There are no jobs yet.">Post the first one with the form above.</Empty>}</Card>
    </Screen>
  );
}

function Requests() {
  const [s, send] = useFamily();
  const jobs = s.chores.filter((c) => c.status === 'waiting');
  const faceOf = (id: string) => s.children.find((c) => c.id === id)!.face;
  const nameOf = (id: string) => s.children.find((c) => c.id === id)!.name;
  return (
    <Screen title="Requests" lede="These are the things your children cannot do without you.">
      {!s.requests.length && !jobs.length && <Card><Empty title="Nothing needs your answer.">New requests will appear here.</Empty></Card>}
      {s.requests.map((r) => (
        <Card key={r.id}><div className="row"><Avatar name={nameOf(r.childId)} face={faceOf(r.childId)} /><div><b>{r.kind === 'pay' ? `${nameOf(r.childId)} wants to pay ${r.to}.` : r.kind === 'phone' ? `${nameOf(r.childId)} wants to use a new phone.` : `${nameOf(r.childId)} wants to open “${r.to}” early.`}</b><small>{r.reason}{r.kind === 'pay' && r.address && ` The address is ${r.address.slice(0, 4)}…${r.address.slice(-4)}.`}</small></div>{r.kind !== 'phone' && <span className="amount">{money(r.amount)}</span>}</div>
          <div className="acts acts--fill"><Button small tone="quiet" onClick={() => send({ type: 'answer', id: r.id, ok: false })}>Decline</Button><Button small tone="leaf" onClick={() => send({ type: 'answer', id: r.id, ok: true })}>{r.kind === 'pay' ? 'Approve once' : 'Approve'}</Button>{r.reason === 'This payee is new.' && <Button small tone="quiet" onClick={() => send({ type: 'answer', id: r.id, ok: true, remember: true })}>Approve and remember {r.to}</Button>}</div></Card>))}
      {jobs.map((j) => <Card key={j.id}><div className="row"><Avatar name={nameOf(j.childId)} face={faceOf(j.childId)} /><div><b>{nameOf(j.childId)} finished a job.</b><small>{j.name}</small></div><span className="amount">{money(j.reward)}</span></div><div className="acts acts--fill"><Button small tone="quiet" onClick={() => send({ type: 'grade', id: j.id, ok: false })}>Send back</Button><Button small tone="leaf" onClick={() => send({ type: 'grade', id: j.id, ok: true })}>Approve and pay</Button></div></Card>)}
    </Screen>
  );
}

function Activity() {
  const [s] = useFamily();
  const [who, setWho] = useState('all');
  const rows = s.log.filter((e) => who === 'all' || e.childId === who);
  return (
    <Screen title="Activity" lede="Every payment and approval is listed here.">
      <div className="chips"><button type="button" className="chip" aria-pressed={who === 'all'} onClick={() => setWho('all')}>Everyone</button>{s.children.map((c) => <button type="button" className="chip" key={c.id} aria-pressed={who === c.id} onClick={() => setWho(c.id)}>{c.name}</button>)}</div>
      <Card>{rows.length ? <ul className="list">{rows.map((e) => <EntryRow e={e} key={e.id} />)}</ul> : <Empty title="Nothing has happened yet.">Payments and rewards will appear here.</Empty>}</Card>
    </Screen>
  );
}

export default function Parent({ path }: { path: string[] }) {
  const [s] = useFamily();
  const c = s.children.find((x) => x.id === path[1]) ?? s.children[0];
  switch (path[0]) {
    case 'child': return <ChildDetail c={c} key={c.id} />;
    case 'allowance': return <Allowance c={c} key={c.id} />;
    case 'add': return <AddChild />;
    case 'chores': return <Chores />;
    case 'requests': return <Requests />;
    case 'activity': return <Activity />;
    default: return <Home />;
  }
}
