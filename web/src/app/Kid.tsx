import { useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, ButtonLink, Glyph, Icon } from '../components/ui';
import { days, goalOpen, judge, leftToday, levelOf, money, nextLevel, parseMoney, streakOf, unitOf, useFamily, type Child, type Goal } from './state';
import { lessons } from './lessons';
import { Payee, MoneyMark, SavingsJar } from '../components/faces';
import { isAddress } from '../stellar/address';
import { AddressField, Card, Empty, EntryRow, focusBad, Meter, Screen, Sheet, Text } from './shared';

type P = { c: Child; base: string };
function Home({ c, base }: P) {
  const [s] = useFamily();
  const weeks = streakOf(c);
  const next = nextLevel(weeks);
  const log = s.log.filter((e) => e.childId === c.id).slice(0, 4);
  return (
    <Screen title={`Hello, ${c.name}.`} lede={c.allowance ? `${money(c.allowance)} arrives every ${days[c.day]}.` : 'You do not have an allowance yet.'}>
      <div className="hero-card" data-frozen={c.frozen}><div><p>{c.frozen ? 'Your wallet is frozen at' : 'You have'}</p><p className="big tnum with-coin"><MoneyMark usdc={s.live?.usdc} />{money(c.balance)}</p><p>You can spend {money(leftToday(c))} more today.</p></div><ButtonLink small tone="quiet" href={`${base}/pay`}>Pay someone</ButtonLink></div>
      <div className="stats"><Card><Glyph icon="star" tone="sun" /><p className="title-lg">{weeks} {weeks === 1 ? 'week' : 'weeks'}</p><p className="small subtle">{!weeks ? 'Save this week to plant your first seed.' : next ? `Your streak is a ${levelOf(weeks)!.toLowerCase()}. Reach ${next[0]} weeks to grow a ${next[1].toLowerCase()}.` : 'Your streak has grown into a tree.'}</p></Card><Card><Glyph icon="book" tone="blue" /><p className="title-lg">{c.badges.length} of {lessons.length}</p><p className="small subtle">These are the badges you have earned.</p></Card></div>
      <Card title="Your goals" action={<a className="textlink" href={`${base}/goals`}>See your goals</a>}>{c.goals.length ? c.goals.slice(0, 2).map((g) => <div className="mini" key={g.id}><p><b>{g.name}</b><span className="tnum">{money(g.saved)} of {money(g.target)}</span></p><Meter value={g.saved} max={g.target} label={g.name} /></div>) : <p className="subtle">You have not made a goal yet.</p>}</Card>
      <Card title="What happened lately">{log.length ? <ul className="list">{log.map((e) => <EntryRow e={e} key={e.id} />)}</ul> : <p className="subtle">Your payments and rewards will appear here.</p>}</Card>
    </Screen>
  );
}

function Pay({ c }: P) {
  const [s, send] = useFamily();
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [bad, setBad] = useState<{ to?: string; amount?: string; address?: string }>({});
  const [ask, setAsk] = useState(false);
  const [address, setAddress] = useState('');
  const isNew = !!s.live && !!to.trim() && !c.payees.some((p) => p.name.toLowerCase() === to.trim().toLowerCase());
  const cents = parseMoney(amount);
  const verdict = to.trim() && cents ? judge(c, to, cents) : null;
  const pay = async () => { setAsk(false); if (await send({ type: 'pay', childId: c.id, to: to.trim(), amount: cents, address: isNew ? address : undefined })) { setTo(''); setAmount(''); setAddress(''); } };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = { to: to.trim() ? undefined : 'Say who you want to pay.', amount: !cents ? 'Enter an amount above zero, such as 3 or 2.50.' : verdict?.kind === 'stop' ? verdict.text : undefined, address: isNew && !isAddress(address) ? 'This is not a full Stellar address. Check every letter, or use a practice address.' : undefined };
    setBad(errs);
    if (errs.to || errs.amount || errs.address) return focusBad(e.currentTarget);
    if (verdict?.kind === 'ask') return setAsk(true);
    pay();
  };
  const mine = s.requests.filter((r) => r.childId === c.id && r.kind === 'pay');
  return (
    <Screen title="Pay someone" lede={`You can spend ${money(leftToday(c))} more today without asking.`}>
      <Card><form className="form" onSubmit={submit} noValidate>
        {c.payees.length > 0 && <fieldset><legend>People and shops you can pay</legend><div className="chips">{c.payees.map((p) => <button type="button" className="chip" key={p.id} aria-pressed={to === p.name} onClick={() => { setTo(p.name); setBad({ ...bad, to: undefined }); }}><Payee name={p.name} size={26} />{p.name}</button>)}</div></fieldset>}
        <Text label="Who do you want to pay?" value={to} error={bad.to} maxLength={30} onChange={(e) => { setTo(e.target.value); setBad({ ...bad, to: undefined }); }} />
        {isNew && <AddressField value={address} error={bad.address} onChange={(v) => { setAddress(v); setBad({ ...bad, address: undefined }); }} />}
        <Text label={`Amount in ${unitOf(s)}`} inputMode="decimal" value={amount} error={bad.amount} onChange={(e) => { setAmount(e.target.value); setBad({ ...bad, amount: undefined }); }} />
        <p className="small subtle" role="status">{verdict?.text ?? 'We will tell you whether the payment needs a parent.'}</p>
        <Button type="submit">{cents ? `Pay ${money(cents)}` : 'Pay'}</Button></form></Card>
      {mine.length > 0 && <Card title="Waiting for your parent"><ul className="list">{mine.map((r) => <li className="row" key={r.id}><Payee name={r.to} /><div><b>{r.to}</b><small>{r.reason}</small></div><Badge tone="sun">Waiting</Badge><span className="amount">{money(r.amount)}</span></li>)}</ul></Card>}
      <Sheet open={ask} title="Ask your parent?" onClose={() => setAsk(false)}><p>{verdict?.text}</p><div className="row"><Payee name={to || 'Shop'} /><div><b>{to}</b><small>The money stays in your wallet until they answer.</small></div><span className="amount">{money(cents)}</span></div><div className="two"><Button small tone="quiet" onClick={() => setAsk(false)}>Go back</Button><Button small onClick={pay}>Send the request</Button></div></Sheet>
    </Screen>
  );
}

function GoalCard({ c, g }: { c: Child; g: Goal }) {
  const [s, send] = useFamily();
  const open = goalOpen(g);
  const asked = s.requests.some((r) => r.kind === 'release' && r.goalId === g.id);
  const left = g.target - g.saved;
  return (
    <Card title={g.name} action={<Badge tone={open ? 'leaf' : 'sun'}>{open ? 'Unlocked' : 'Locked'}</Badge>}>
      <p className="big tnum with-coin"><SavingsJar part={g.target ? g.saved / g.target : 0} />{money(g.saved)}</p><Meter value={g.saved} max={g.target} label={g.name} /><p className="small subtle tnum">{left > 0 ? `You need ${money(left)} more to reach ${money(g.target)}.` : 'You reached this goal.'}</p>
      <div className="acts acts--fill">{left > 0 && [100, 500].map((n) => <Button small tone="quiet" key={n} onClick={() => send({ type: 'save', childId: c.id, id: g.id, amount: n })}>Save ${n / 100}</Button>)}
        {open && g.saved > 0 && <Button small tone="leaf" onClick={() => send({ type: 'take', childId: c.id, id: g.id })}>Use this money</Button>}
        {!open && g.saved > 0 && <Button small tone="quiet" disabled={asked} onClick={() => send({ type: 'askRelease', childId: c.id, id: g.id })}>{asked ? 'Your parent has been asked' : 'Ask to open it early'}</Button>}</div>
    </Card>
  );
}
function Goals({ c }: P) {
  const [s, send] = useFamily();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [bad, setBad] = useState<{ name?: string; target?: string }>({});
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cents = parseMoney(target);
    const errs = { name: name.trim() ? undefined : 'Give the goal a name.', target: cents ? undefined : 'Enter an amount above zero, such as 20.' };
    setBad(errs);
    if (errs.name || errs.target) return focusBad(e.currentTarget);
    if (await send({ type: 'goal', childId: c.id, name: name.trim(), target: cents })) { setName(''); setTarget(''); }
  };
  return (
    <Screen title="Goals" lede="Money in a goal stays locked until you reach it.">
      {c.goals.length ? <div className="cards">{c.goals.map((g) => <GoalCard c={c} g={g} key={g.id} />)}</div> : <Card><Empty who="fern" title="You have not made a goal yet.">Think of something you would like to save for.</Empty></Card>}
      <Card title="Make a new goal"><form className="form" onSubmit={add} noValidate><div className="pair"><Text label="What are you saving for?" value={name} error={bad.name} maxLength={30} onChange={(e) => { setName(e.target.value); setBad({ ...bad, name: undefined }); }} /><Text label={s.live?.usdc ? 'How much USDC do you need?' : 'How many dollars do you need?'} inputMode="decimal" value={target} error={bad.target} onChange={(e) => { setTarget(e.target.value); setBad({ ...bad, target: undefined }); }} /></div><Button type="submit">Create the goal</Button></form></Card>
    </Screen>
  );
}
function Chores({ c }: P) {
  const [s, send] = useFamily();
  const jobs = s.chores.filter((j) => j.childId === c.id);
  return (
    <Screen title="Chores" lede="Finish a job, and your parent will pay you for it.">
      <Card>{jobs.length ? <ul className="list">{jobs.map((j) => <li className="row row--wrap" key={j.id}><Glyph icon={j.status === 'paid' ? 'check' : 'list'} tone={j.status === 'paid' ? 'leaf' : 'ink'} /><div><b>{j.name}</b><small>This job pays {money(j.reward)}.</small></div>{j.status === 'open' ? <Button small onClick={() => send({ type: 'done', id: j.id })}>Mark as done</Button> : <Badge tone={j.status === 'paid' ? 'leaf' : 'sun'}>{j.status === 'paid' ? 'Paid' : 'Waiting for a check'}</Badge>}</li>)}</ul> : <Empty who="penny" title="There are no jobs right now.">Your parent can post one for you.</Empty>}</Card>
    </Screen>
  );
}
function Lessons({ c, base }: P) {
  const [s] = useFamily();
  const earned = (title: string) => s.log.find((e) => e.childId === c.id && e.kind === 'bonus' && e.title === title);
  return (
    <Screen title="Lessons" lede="Pass a short quiz to earn each badge.">
      <Card title="Your badges"><ul className="badges">{lessons.map((l) => { const got = c.badges.includes(l.id); const e = got ? earned(l.title) : undefined; const day = e && new Date(e.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); return <li key={l.id} data-got={got}><span style={got ? { background: l.color } : undefined}><Icon name={got ? l.icon : 'lock'} size={26} /></span><small>{l.title}<span className="sr-only">{got ? ' has been earned.' : ' has not been earned yet.'}</span>{day && <><br />{e.tx ? <a className="textlink" href={`https://stellar.expert/explorer/testnet/tx/${e.tx}`} target="_blank" rel="noreferrer" aria-label={`Earned on ${day}. See this badge on Stellar.`}>{day}</a> : <span className="subtle">{day}</span>}</>}</small></li>; })}</ul></Card>
      <Card title="All lessons"><ul className="list">{lessons.map((l) => <li key={l.id}><a className="row row--link" href={`${base}/lessons/${l.id}`}><span className="glyph" style={{ background: l.color, color: 'var(--color-ink-strong)' }}><Icon name={l.icon} size={18} /></span><div><b>{l.title}</b><small>It has three questions.</small></div>{c.badges.includes(l.id) && <Badge tone="leaf">Passed</Badge>}<Icon name="arrow" size={16} /></a></li>)}</ul></Card>
    </Screen>
  );
}
/** Mixes the answers, so that nobody can pass by always choosing the same place. */
function mix(options: string[]) {
  const order = options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}
function Quiz({ c, base, id }: P & { id: string }) {
  const [, send] = useFamily();
  const at = Math.max(0, lessons.findIndex((l) => l.id === id));
  const l = lessons[at];
  const [step, setStep] = useState(-1);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const q = l.questions[step];
  const order = useMemo(() => (q ? mix(q.options) : []), [q]);
  const passed = score === l.questions.length;
  const next = async () => {
    // The badge has to be saved before the next page can say that it was earned.
    if (step === l.questions.length - 1 && passed && !c.badges.includes(l.id) && !(await send({ type: 'badge', childId: c.id, lesson: l.id, title: l.title }))) return;
    setStep(step + 1); setPick(null);
  };
  const following = lessons[(at + 1) % lessons.length];
  return (
    <Screen title={l.title} back={[`${base}/lessons`, 'Back to all lessons']}>
      <Meter value={Math.max(0, step + (pick === null ? 0 : 1))} max={l.questions.length} label="Lesson progress" />
      {step < 0 && <Card>{l.intro.map((t) => <p className="lede" key={t}>{t}</p>)}<div className="example" style={{ borderColor: l.color }}><h2 className="title-sm">Here is an example</h2><p>{l.example}</p></div><Button onClick={() => setStep(0)}>Start the questions</Button></Card>}
      {q && <Card title={`Question ${step + 1} of ${l.questions.length}`}><p className="lede">{q.q}</p><div className="answers">{order.map((i) => [q.options[i], i] as const).map(([o, i]) => <button type="button" key={o} aria-pressed={pick === i} disabled={pick !== null} data-state={pick === null ? undefined : i === q.right ? 'right' : pick === i ? 'wrong' : undefined} onClick={() => { setPick(i); if (i === q.right) setScore(score + 1); }}>{o}</button>)}</div>
        <p role="status">{pick !== null && <><b>{pick === q.right ? 'That is right. ' : 'That is not the best answer. '}</b>{q.why}</>}</p>{pick !== null && <Button onClick={next}>{step === l.questions.length - 1 ? 'See the result' : 'Go to the next question'}</Button>}</Card>}
      {step >= l.questions.length && <Card><div className="empty"><span className="medal" style={{ background: passed ? l.color : 'var(--color-surface-2)' }}><Icon name={passed ? l.icon : 'book'} size={44} /></span><p className="title-lg">{passed ? 'You earned the badge.' : `You got ${score} of ${l.questions.length} right.`}</p><p className="subtle">{passed ? 'It joins your other badges.' : 'All the answers have to be right to earn the badge.'}</p></div>
        {passed && <div className="example" style={{ borderColor: l.color }}><h2 className="title-sm">Try this next</h2><p>{l.tip}</p></div>}
        <div className="acts acts--fill">{passed ? <ButtonLink href={`${base}/lessons/${following.id}`}>Open the next lesson</ButtonLink> : <Button onClick={() => { setStep(-1); setScore(0); }}>Try the lesson again</Button>}<ButtonLink tone="quiet" href={`${base}/lessons`}>See all lessons</ButtonLink></div></Card>}
    </Screen>
  );
}
export default function Kid({ c, path }: { c: Child; path: string[] }) {
  const p = { c, base: `#/kid/${c.id}` };
  switch (path[0]) {
    case 'pay': return <Pay {...p} />;
    case 'goals': return <Goals {...p} />;
    case 'chores': return <Chores {...p} />;
    case 'lessons': return path[1] ? <Quiz {...p} id={path[1]} key={path[1]} /> : <Lessons {...p} />;
    default: return <Home {...p} />;
  }
}
