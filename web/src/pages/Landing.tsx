import { useEffect, useRef, useState } from 'react';
import { Footer, Header } from '../components/chrome';
import { Garden, HeroLeft, HeroRight, HeroRow, RestScene, useScene } from '../components/art';
import { FamilyDemo } from '../components/demo';
import { ArrowLink, Badge, Button, ButtonLink, Faq, Glyph, Icon, Phone, Range, Switch, type Accent, type IconName } from '../components/ui';

function Hero() {
  const scene = useScene<HTMLElement>();
  const [paused, setPaused] = useState(false);
  useEffect(() => { scene.current?.querySelectorAll('.scene').forEach((s) => s.setAttribute('data-paused', String(paused))); }, [paused, scene]);
  return (
    <section className="hero" ref={scene}>
      <div className="hero__side hero__side--l"><HeroLeft /></div>
      <div className="hero__side hero__side--r"><HeroRight /></div>
      <div className="container"><div className="hero__copy">
        <div className="hero__row"><HeroRow /></div>
        <h1 className="display-xl">Give your child their first wallet.</h1>
        <p className="lede">Pocket lets children earn, save and spend their own money. You set the limits, and the wallet keeps to them.</p>
        <div className="hero__cta"><ButtonLink href="#demo">Try the demo</ButtonLink><ButtonLink tone="quiet" href="#rules">See how it works</ButtonLink></div>
      </div></div>
      <button type="button" className="hero__pause" aria-label={paused ? 'Play the moving picture' : 'Pause the moving picture'} onClick={() => setPaused(!paused)}><Icon name={paused ? 'play' : 'pause'} /></button>
    </section>
  );
}

const rules: { icon: IconName; tone: Accent; name: string; text: string }[] = [
  { icon: 'calendar', tone: 'blue', name: 'Allowance', text: 'Money arrives on the day you choose.' },
  { icon: 'list', tone: 'leaf', name: 'Chores', text: 'A reward is paid after you approve the job.' },
  { icon: 'flag', tone: 'sun', name: 'Savings goals', text: 'Savings stay locked until the goal is met.' },
  { icon: 'send', tone: 'ember', name: 'Spending', text: 'Children can pay the people you have approved.' },
];
const medals: { icon: IconName; color: string; text: string }[] = [
  { icon: 'list', color: 'var(--art-sky)', text: 'This badge is for telling needs from wants.' },
  { icon: 'flag', color: 'var(--art-leaf)', text: 'This badge is for learning to save.' },
  { icon: 'lock', color: '#ff8a66', text: 'This badge is for spotting a scam.' },
  { icon: 'star', color: 'var(--art-sun)', text: 'This badge is for understanding interest.' },
  { icon: 'calendar', color: 'var(--art-clay)', text: 'This badge is for planning a budget.' },
];

function Bento() {
  const [rule, setRule] = useState(0);
  const [phase, setPhase] = useState(0);
  const [step, setStep] = useState(0);
  const [limit, setLimit] = useState(5);
  const [medal, setMedal] = useState(2);
  const steps = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const run = () => { setStep(0); [1, 2, 3].forEach((n) => later(() => setStep(n), n * 650)); };
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { run(); io.disconnect(); } }, { threshold: 0.6 });
    if (steps.current) io.observe(steps.current);
    return () => { io.disconnect(); timers.current.forEach(clearTimeout); };
  }, []);
  const approve = () => { if (phase === 1) return; if (phase === 2) return setPhase(0); setPhase(1); later(() => setPhase(2), 1100); };
  return (
    <section className="section" id="rules"><div className="container">
      <h2 className="display-md center">Pocket money works better with a few rules.</h2>
      <div className="bento">
        <div className="tile bento__tall">
          <div className="rules">{rules.map((r, i) => <button type="button" key={r.name} aria-pressed={rule === i} onClick={() => setRule(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setRule(i)}><Glyph icon={r.icon} tone={r.tone} /><span><strong>{r.name}</strong>{r.text}</span></button>)}</div>
          <div><h3 className="title-sm">Four tools cover the basics.</h3><p className="subtle">You decide which of them your child starts with.</p></div>
        </div>
        <div className="tile">
          <div className="bento__art"><Button tone="leaf" className="approve" aria-live="polite" onClick={approve}>{phase === 2 && <Icon name="check" />}{['Approve payment', 'Approving…', 'Payment approved'][phase]}</Button></div>
          <div><h3 className="title-sm">You have the final say.</h3><p className="subtle">A payment to somebody new waits for your approval.</p></div>
        </div>
        <div className="tile">
          <div className="bento__art"><button type="button" ref={steps} className="steps" aria-label="Replay the steps of a chore" onClick={run}><ul>{['The job is posted.', 'Your child finishes it.', 'The reward is paid.'].map((t, i) => <li key={t} data-on={step > i}><i><Icon name="check" size={12} stroke={3.5} /></i>{t}</li>)}</ul></button></div>
          <div><h3 className="title-sm">Good work gets paid.</h3><p className="subtle">The reward leaves your wallet only after you approve the job.</p></div>
        </div>
        <div className="tile">
          <div className="bento__art"><div className="limit"><p className="tnum">${limit} a day</p><Range label="Daily limit" min={1} max={20} value={limit} onChange={setLimit} text={`${limit} dollars a day`} /></div></div>
          <div><h3 className="title-sm">The limit is real.</h3><p className="subtle tnum">Your child cannot spend more than ${limit} a day without asking you.</p></div>
        </div>
        <div className="tile">
          <div className="bento__art"><div className="medals">{medals.map((m, i) => <button type="button" key={m.icon} aria-pressed={medal === i} aria-label={m.text} onClick={() => setMedal(i)}><span style={{ background: m.color }}><Icon name={m.icon} size={26} /></span></button>)}</div></div>
          <div><h3 className="title-sm">Lessons earn badges.</h3><p className="subtle" role="status">{medals[medal].text}</p></div>
        </div>
      </div>
    </div></section>
  );
}

const jobs = [['Wash the dishes', 2], ['Walk the dog', 3], ['Tidy the bedroom', 4]] as const;
function Chores() {
  const [state, setState] = useState([2, 0, 0]);
  const set = (i: number) => setState(state.map((v, n) => (n === i ? v + 1 : v)));
  const earned = jobs.reduce((sum, [, pay], i) => sum + (state[i] === 2 ? pay : 0), 0);
  return (
    <Phone label="A phone showing chores" title="Chores" action={<span className="small subtle tnum">${earned} earned</span>}>
      <div className="stack">{jobs.map(([name, pay], i) => (
        <div className="job" key={name}>
          <div className="row"><Glyph icon={state[i] === 2 ? 'check' : 'list'} tone={state[i] === 2 ? 'leaf' : 'ink'} /><div><b>{name}</b><small>This job pays ${pay}.</small></div><Badge tone={(['ink', 'sun', 'leaf'] as const)[state[i]]}>{['To do', 'Waiting', 'Paid'][state[i]]}</Badge></div>
          {state[i] === 0 && <Button small tone="quiet" onClick={() => set(i)}>Mark it as done</Button>}
          {state[i] === 1 && <Button small tone="leaf" onClick={() => set(i)}>Approve as the parent</Button>}
        </div>))}
        <p className="small subtle center push" role="status">{state.every((v) => v === 2) ? 'Every job is finished and paid.' : 'Finish a job to earn the reward.'}</p>
      </div>
    </Phone>
  );
}

const answers = [['Send the $5 quickly.', 'A friend who asks for money first may be a scammer.'], ['Ask a parent about it.', 'That is right. Nobody can promise to double your money.'], ['Send $1 to test it.', 'A small amount can be lost in the same way.']];
function Lesson() {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <Phone label="A phone showing a money lesson" title="Spotting a scam" action={<Badge tone={pick === 1 ? 'leaf' : 'sun'}>{pick === 1 ? 'Badge earned' : 'Question 1 of 3'}</Badge>}>
      <div className="stack">
        <p className="title-sm" style={{ paddingBlock: 12, color: 'var(--color-ink-strong)' }}>A message says it will double your $5 if you send it first. What should you do?</p>
        <div className="answers">{answers.map(([a], i) => <button type="button" key={a} aria-pressed={pick === i} data-state={pick === i ? (i === 1 ? 'right' : 'wrong') : undefined} onClick={() => setPick(i)}>{a}</button>)}</div>
        <p className="small" role="status" style={{ minHeight: 60 }}>{pick === null ? 'Choose the answer you think is best.' : answers[pick][1]}</p>
      </div>
    </Phone>
  );
}

const events: { who: string; icon: IconName; tone: Accent; name: string; text: string; amount: string }[] = [
  { who: 'Money in', icon: 'calendar', tone: 'blue', name: 'Weekly allowance', text: 'It arrived on Friday.', amount: '+$10.00' },
  { who: 'Money out', icon: 'send', tone: 'ember', name: 'Corner shop', text: 'You approved this shop.', amount: '−$3.00' },
  { who: 'Money in', icon: 'list', tone: 'leaf', name: 'Washing the dishes', text: 'You approved the job.', amount: '+$2.00' },
  { who: 'Money out', icon: 'flag', tone: 'sun', name: 'Football boots', text: 'Amara saved this.', amount: '−$5.00' },
  { who: 'Money in', icon: 'star', tone: 'sun', name: 'Lesson bonus', text: 'Amara passed a lesson.', amount: '+$1.00' },
];
function Activity() {
  const [tab, setTab] = useState('Everything');
  return (
    <Phone label="A phone showing activity" title="Amara’s activity">
      <div className="stack"><div className="seg">{['Everything', 'Money in', 'Money out'].map((t) => <button type="button" key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
        <div className="rows">{events.filter((e) => tab === 'Everything' || e.who === tab).map((e) => <div className="row" key={e.name}><Glyph icon={e.icon} tone={e.tone} /><div><b>{e.name}</b><small>{e.text}</small></div><span className="amount">{e.amount}</span></div>)}</div></div>
    </Phone>
  );
}

const Checks = ({ tone, items }: { tone: string; items: string[] }) => <ul className={`checks ${tone}`}>{items.map((t) => <li key={t}><Icon name="check" />{t}</li>)}</ul>;

function Safety() {
  const scene = useScene<HTMLElement>();
  const [frozen, setFrozen] = useState(false);
  return (
    <section className="section" id="safety" ref={scene}><div className="container split">
      <div className="rest"><RestScene frozen={frozen} /></div>
      <div className="split__copy">
        <p className="split__who blue">This part is for parents.</p>
        <h2 className="display-md">You can freeze the wallet in one tap.</h2>
        <p className="lede">A frozen wallet cannot send money until you unfreeze it. Nothing is lost while you decide what to do.</p>
        <Switch checked={frozen} onChange={setFrozen}>Freeze Pip’s wallet</Switch>
        <p className="small subtle" role="status">{frozen ? 'The wallet is frozen, and Pip is keeping still.' : 'The wallet is working as usual.'}</p>
        <Checks tone="blue" items={['You sign in with your fingerprint or face.', 'There is no secret phrase to lose.', 'You and your child each have your own key.']} />
      </div>
    </div></section>
  );
}

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function Details() {
  const [day, setDay] = useState(4);
  const [weeks, setWeeks] = useState(3);
  const [shops, setShops] = useState([true, true, false]);
  return (
    <section className="section" id="allowance"><div className="container details">
      <div className="details__head"><h2 className="display-md">Small habits add up.</h2><p className="lede">Pocket makes the routine easy to keep, for you and for your child.</p></div>
      <div className="details__list">
        <div><div className="tile"><div className="week"><div className="days">{days.map((d, i) => <button type="button" key={d} aria-label={d} aria-pressed={i === day} onClick={() => setDay(i)}>{d[0]}</button>)}</div><p className="title-sm" role="status">The allowance arrives every {days[day]}.</p></div></div>
          <h3>Allowance arrives on time.</h3><p>You choose the amount and the day. The payment then follows the schedule, so you do not have to remember it.</p></div>
        <div><div className="tile"><div className="week"><div className="streak" aria-hidden="true">{[1, 2, 3, 4, 5, 6].map((n) => <i key={n} data-on={n <= weeks}><Icon name="star" size={18} /></i>)}</div><p className="title-sm" role="status">Amara has saved for {weeks} {weeks === 1 ? 'week' : 'weeks'} in a row.</p><Button small tone="quiet" onClick={() => setWeeks(weeks === 6 ? 1 : weeks + 1)}>{weeks === 6 ? 'Start a new streak' : 'Save this week'}</Button></div></div>
          <h3>Regular saving builds a streak.</h3><p>The count grows with every week that includes some saving. It starts again after a week without any.</p></div>
        <div><div className="tile"><div className="week">{['Corner shop', 'School canteen', 'Kofi'].map((n, i) => <Switch key={n} checked={shops[i]} onChange={(v) => setShops(shops.map((x, k) => (k === i ? v : x)))}>Let Amara pay {n === 'Kofi' ? n : `the ${n.toLowerCase()}`}</Switch>)}</div></div>
          <h3>You approve people once.</h3><p>Your child can pay the people on your list without asking again, as long as the amount is within the daily limit.</p></div>
      </div>
    </div></section>
  );
}

const facts = [
  ['The rules live in the wallet.', 'Your limits are written into the wallet itself. A payment that breaks them is refused, even if somebody changes the app.'],
  ['Children never pay a fee.', 'Pocket covers the small network fee on every payment. Fifty cents stays fifty cents.'],
  ['The money is digital dollars.', 'Balances are held in USDC, a digital currency designed to stay worth one US dollar. Your child sees an ordinary dollar amount.'],
  ['There is no card to order.', 'Pocket works in a browser, so a family can start without a bank card or a delivery address.'],
  ['Savings need a reason to be opened.', 'Money in a goal stays there until the target is reached. You can approve an early release if plans change.'],
  ['Every change leaves a record.', 'Payments, chores and approvals all appear in the activity list. You and your child see the same history.'],
];

function Closing() {
  const scene = useScene<HTMLElement>();
  return (
    <section className="closing" ref={scene}><div className="container split">
      <Garden />
      <div className="split__copy" style={{ order: -1 }}><h2 className="display-md">Start with a little pocket money.</h2><p className="lede">The full app opens in your browser with a sample family and test money. You do not need an account.</p><ArrowLink href="/app/">Open the full app</ArrowLink></div>
    </div></section>
  );
}

export function Landing() {
  useEffect(() => {
    const jump = () => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }); };
    jump();
    document.fonts.ready.then(jump); // The page grows a little when the fonts arrive.
  }, []);
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Bento />
        <section className="section" id="demo" style={{ paddingBlockStart: 0 }}><div className="container">
          <div className="demo__head"><h2 className="display-md">Try it from both sides.</h2><p className="lede">These three phones share one family. Ask to pay Kofi on the first phone, and then approve it on the last one.</p></div>
          <FamilyDemo />
        </div></section>
        <section className="section facts"><div className="container"><h2 className="sr-only">These are the facts behind Pocket.</h2><dl>{facts.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></div></section>
        <section className="section" id="chores"><div className="container split">
          <div className="tile"><Chores /></div>
          <div className="split__copy"><p className="split__who leaf">This part is for children.</p><h2 className="display-md">Chores turn into real money.</h2><p className="lede">You post a job and its reward. Your child marks it as done, and the money moves once you agree.</p><Checks tone="leaf" items={['You set the reward for each job.', 'You can send a job back if it is not finished.', 'The reward arrives as soon as you approve it.']} /></div>
        </div></section>
        <section className="section" id="lessons" style={{ paddingBlockStart: 0 }}><div className="container split split--flip">
          <div className="tile"><Lesson /></div>
          <div className="split__copy"><p className="split__who sun">This part is for children.</p><h2 className="display-md">Five short lessons explain money.</h2><p className="lede">Each lesson ends with three questions. A child who passes earns a badge, and you can add a small bonus.</p><Checks tone="sun" items={['One lesson compares needs with wants.', 'One lesson shows how a scam works.', 'The others cover saving, interest and budgets.']} /></div>
        </div></section>
        <section className="section" id="activity" style={{ paddingBlockStart: 0 }}><div className="container split">
          <div className="tile"><Activity /></div>
          <div className="split__copy"><p className="split__who ember">This part is for parents.</p><h2 className="display-md">You can see where the money went.</h2><p className="lede">Every payment is listed with a name, a reason and an amount. You do not need to know anything about crypto to read it.</p><Checks tone="ember" items={['Each entry is written in plain words.', 'You can view money in and money out separately.', 'Your child sees the same list.']} /></div>
        </div></section>
        <Safety />
        <Details />
        <section className="section" id="questions" style={{ paddingBlockStart: 0 }}><div className="container details">
          <div className="details__head"><h2 className="display-md">Parents often ask these questions.</h2></div>
          <div className="faqs__list">
            <Faq q="Can I use Pocket with real money today?">Not yet. Pocket is being built on the Stellar test network, where every balance is test money with no value.</Faq>
            <Faq q="What age is Pocket for?">Pocket is designed for children between 8 and 16 who have a parent to set the wallet up with them.</Faq>
            <Faq q="What happens if my child loses their phone?">Your own key still controls the wallet. You can freeze it first and then move the money.</Faq>
            <Faq q="Do I need to understand crypto?">No. You will see dollar amounts and plain descriptions, and Pocket handles the network in the background.</Faq>
            <Faq q="Can my child get around the limit?">The wallet checks the limit before it sends anything. A payment above the limit needs your approval as well as your child’s.</Faq>
          </div>
        </div></section>
        <Closing />
      </main>
      <Footer />
    </>
  );
}
