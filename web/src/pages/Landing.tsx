import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { Brand, type BrandName } from '../components/brands';
import { Footer, Header } from '../components/chrome';
import { Payee } from '../components/faces';
import { Garden, HeroLeft, HeroRight, HeroRow, RestScene, useScene } from '../components/art';
import { FamilyDemo } from '../components/demo';
import { PauseButton, Stage, type Hand } from '../components/motion';
import { ApproveTile, DetailTiles, LimitTile, MedalsTile, QuestionWall, RulesTile, StepsTile } from '../components/tiles';
import { ArrowLink, Badge, Button, ButtonLink, Faq, Glyph, Icon, Phone, Switch, type Accent, type IconName } from '../components/ui';

function Hero() {
  const scene = useScene<HTMLElement>();
  return (
    <section className="hero" ref={scene}>
      <div className="hero__side hero__side--l"><HeroLeft /></div>
      <div className="hero__side hero__side--r"><HeroRight /></div>
      <div className="container"><div className="hero__copy">
        <div className="hero__row"><HeroRow /></div>
        <h1 className="display-xl hero__title">{'Give your child their first wallet.'.split(' ').map((w, i) => <Fragment key={w}><span style={{ '--i': i } as CSSProperties}>{w}</span> </Fragment>)}</h1>
        <p className="lede">Pocket lets children earn, save and spend their own money. You set the limits, and the wallet keeps to them.</p>
        <div className="hero__cta"><ButtonLink href="#demo">Try the demo</ButtonLink><ButtonLink tone="quiet" href="#rules">See how it works</ButtonLink></div>
      </div></div>
    </section>
  );
}

function Bento() {
  return (
    <section className="section" id="rules"><div className="container">
      <h2 className="display-md center">Pocket money works better with a few rules.</h2>
      <div className="bento"><RulesTile /><ApproveTile /><StepsTile /><LimitTile /><MedalsTile /></div>
    </div></section>
  );
}

const jobs = [['Wash the dishes', 2], ['Walk the dog', 3], ['Tidy the bedroom', 4]] as const;
function Chores() {
  const [state, setState] = useState([2, 0, 0]);
  const set = (i: number) => setState((s) => s.map((v, n) => (n === i ? v + 1 : v)));
  const run = async (h: Hand) => {
    setState([2, 0, 0]);
    for (let n = 0; n < 2; n++) { await h.wait(1300); await h.tap('Mark it as done'); await h.wait(1200); await h.tap('Approve as the parent'); }
    await h.wait(2600);
  };
  const earned = jobs.reduce((sum, [, pay], i) => sum + (state[i] === 2 ? pay : 0), 0);
  return (
    <Stage run={run} className="tile"><Phone label="A phone showing chores" title="Chores" action={<span className="small subtle tnum bump" key={earned}>${earned} earned</span>}>
      <div className="stack">{jobs.map(([name, pay], i) => (
        <div className="job" key={name}>
          <div className="row"><Glyph icon={state[i] === 2 ? 'check' : 'list'} tone={state[i] === 2 ? 'leaf' : 'ink'} /><div><b>{name}</b><small>This job pays ${pay}.</small></div><Badge tone={(['ink', 'sun', 'leaf'] as const)[state[i]]}>{['To do', 'Waiting', 'Paid'][state[i]]}</Badge></div>
          {state[i] === 0 && <Button small tone="quiet" onClick={() => set(i)}>Mark it as done</Button>}
          {state[i] === 1 && <Button small tone="leaf" onClick={() => set(i)}>Approve as the parent</Button>}
        </div>))}
        <p className="small subtle center push" role="status">{state.every((v) => v === 2) ? 'Every job is finished and paid.' : 'Finish a job to earn the reward.'}</p>
      </div>
    </Phone></Stage>
  );
}

const answers = [['Send the $5 quickly.', 'A friend who asks for money first may be a scammer.'], ['Ask a parent about it.', 'That is right. Nobody can promise to double your money.'], ['Send $1 to test it.', 'A small amount can be lost in the same way.']];
function Lesson() {
  const [pick, setPick] = useState<number | null>(null);
  const run = async (h: Hand) => { setPick(null); await h.wait(1900); await h.tap('Send the $5'); await h.wait(2300); await h.tap('Ask a parent'); await h.wait(3400); };
  return (
    <Stage run={run} className="tile"><Phone label="A phone showing a money lesson" title="Spotting a scam" action={<Badge tone={pick === 1 ? 'leaf' : 'sun'}>{pick === 1 ? 'Badge earned' : 'Question 1 of 3'}</Badge>}>
      <div className="stack">
        <p className="title-sm" style={{ paddingBlock: 12, color: 'var(--color-ink-strong)' }}>A message says it will double your $5 if you send it first. What should you do?</p>
        <div className="answers">{answers.map(([a], i) => <button type="button" key={a} aria-pressed={pick === i} data-state={pick === i ? (i === 1 ? 'right' : 'wrong') : undefined} onClick={() => setPick(i)}>{a}{i === 1 && pick === 1 && <span className="award" aria-hidden="true"><b><Icon name="lock" size={20} /></b>{[0, 1, 2, 3, 4, 5].map((n) => <i key={n} style={{ '--n': n } as CSSProperties} />)}</span>}</button>)}</div>
        <p className="small" role="status" style={{ minHeight: 60 }}>{pick === null ? 'Choose the answer you think is best.' : answers[pick][1]}</p>
      </div>
    </Phone></Stage>
  );
}

const events: { who: string; icon: IconName; tone: Accent; name: string; text: string; amount: string }[] = [
  { who: 'Money in', icon: 'calendar', tone: 'blue', name: 'Weekly allowance', text: 'It arrived on Friday.', amount: '+$10.00' },
  { who: 'Money out', icon: 'send', tone: 'ember', name: 'Corner shop', text: 'You approved this shop.', amount: '−$3.00' },
  { who: 'Money in', icon: 'list', tone: 'leaf', name: 'Washing the dishes', text: 'You approved the job.', amount: '+$2.00' },
  { who: 'Money out', icon: 'flag', tone: 'sun', name: 'Football boots', text: 'Amara saved this.', amount: '−$5.00' },
  { who: 'Money in', icon: 'star', tone: 'sun', name: 'Lesson bonus', text: 'Amara passed a lesson.', amount: '+$1.00' },
  { who: 'Money out', icon: 'send', tone: 'ember', name: 'School canteen', text: 'You approved it.', amount: '−$2.50' },
  { who: 'Money in', icon: 'list', tone: 'leaf', name: 'Walking the dog', text: 'You approved the job.', amount: '+$3.00' },
  { who: 'Money out', icon: 'send', tone: 'ember', name: 'Kofi', text: 'You approved it.', amount: '−$2.00' },
  { who: 'Money in', icon: 'calendar', tone: 'blue', name: 'Earlier allowance', text: 'It arrived on time.', amount: '+$10.00' },
];
function Activity() {
  const [tab, setTab] = useState('Everything');
  const run = async (h: Hand) => {
    setTab('Everything');
    await h.wait(1400); await h.scroll('.rows', 150);
    await h.wait(700); await h.scroll('.rows', 150);
    await h.wait(900); await h.scroll('.rows', -400);
    await h.wait(900); await h.tap('Money in');
    await h.wait(1700); await h.tap('Money out');
    await h.wait(1700); await h.tap('Everything');
  };
  return (
    <Stage run={run} className="tile"><Phone label="A phone showing activity" title="Amara’s activity">
      <div className="stack activity"><div className="seg">{['Everything', 'Money in', 'Money out'].map((t) => <button type="button" key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
        <div className="rows" key={tab} tabIndex={0} role="group" aria-label="Payments">{events.filter((e) => tab === 'Everything' || e.who === tab).map((e) => <div className="row" key={e.name}>{e.icon === 'send' ? <Payee name={e.name} size={36} /> : <Glyph icon={e.icon} tone={e.tone} />}<div><b>{e.name}</b><small>{e.text}</small></div><span className="amount">{e.amount}</span></div>)}</div></div>
    </Phone></Stage>
  );
}

/** A heading whose words brighten one after another while it scrolls into view. */
function Words({ children }: { children: string }) {
  const words = children.split(' ');
  return <h2 className="display-md words">{words.map((w, i) => <Fragment key={i}><span style={{ '--w': i / words.length } as CSSProperties}>{w}</span> </Fragment>)}</h2>;
}

const Checks = ({ tone, items }: { tone: string; items: string[] }) => <ul className={`checks ${tone}`}>{items.map((t, i) => <li key={t} style={{ '--n': i } as CSSProperties}><Icon name="check" />{t}</li>)}</ul>;

function Safety() {
  const scene = useScene<HTMLElement>();
  const [frozen, setFrozen] = useState(false);
  return (
    <section className="section" id="safety" ref={scene}><div className="container split">
      <div className="rest"><RestScene frozen={frozen} /></div>
      <div className="split__copy">
        <p className="split__who blue">This part is for parents.</p>
        <Words>You can freeze the wallet in one tap.</Words>
        <p className="lede">A frozen wallet cannot send money until you unfreeze it. Nothing is lost while you decide what to do.</p>
        <Switch checked={frozen} onChange={setFrozen}>Freeze Pip’s wallet</Switch>
        <p className="small subtle" role="status">{frozen ? 'The wallet is frozen, and Pip is keeping still.' : 'The wallet is working as usual.'}</p>
        <Checks tone="blue" items={['You sign in with your fingerprint or face.', 'There is no secret phrase to lose.', 'You and your child each have your own key.']} />
      </div>
    </div></section>
  );
}

function Details() {
  return (
    <section className="section" id="allowance"><div className="container details">
      <div className="details__head"><h2 className="display-md">Small habits add up.</h2><p className="lede">Pocket makes the routine easy to keep, for you and for your child.</p></div>
      <DetailTiles />
    </div></section>
  );
}

const facts: [IconName | 'usdc', string, string][] = [
  ['lock', 'The rules live in the wallet.', 'Your limits are written into the wallet itself. A payment that breaks them is refused, even if somebody changes the app.'],
  ['send', 'Children never pay a fee.', 'Pocket covers the small network fee on every payment. Fifty cents stays fifty cents.'],
  ['usdc', 'The money is digital dollars.', 'Pocket uses USDC, a digital currency from Circle that is designed to stay worth one US dollar. For now, it is the test network’s USDC, which has no real value.'],
  ['home', 'There is no card to order.', 'Pocket works in a browser, so a family can start without a bank card or a delivery address.'],
  ['flag', 'Savings need a reason to be opened.', 'Money in a goal stays there until the target is reached. You can approve an early release if plans change.'],
  ['list', 'Every change leaves a record.', 'Payments, chores and approvals all appear in the activity list. You and your child see the same history.'],
];

/** The cards stack on top of each other as the page scrolls. */
function Facts() {
  return (
    <section className="section facts"><div className="container facts__grid">
      <div className="facts__head"><h2 className="display-md">These are the facts behind Pocket.</h2><p className="lede">Six things stay true for every family.</p><div className="facts__bar" aria-hidden="true"><i /></div></div>
      <dl>{facts.map(([icon, title, text], i) => <div key={title} style={{ '--n': i } as CSSProperties}><dt><span className="facts__icon">{icon === 'usdc' ? <Brand name="usdc" size={52} /> : <Icon name={icon} size={24} />}</span>{title}</dt><dd>{text}</dd></div>)}</dl>
    </div></section>
  );
}

const tools: [BrandName, string][] = [['stellar', 'Stellar'], ['rust', 'Rust'], ['react', 'React'], ['typescript', 'TypeScript'], ['vite', 'Vite'], ['cloudflare', 'Cloudflare']];
/** The real tools behind Pocket. */
function BuiltWith() {
  return (
    <section className="built" aria-labelledby="built"><div className="container">
      <h2 className="small subtle" id="built">Pocket is built with these tools</h2>
      <ul>{tools.map(([brand, name]) => <li key={name}><Brand name={brand} size={28} />{name}</li>)}</ul>
    </div></section>
  );
}

function Closing() {
  const scene = useScene<HTMLElement>();
  return (
    <section className="closing" ref={scene}><div className="container split">
      <Garden />
      <div className="split__copy" style={{ order: -1 }}><Words>Start with a little pocket money.</Words><p className="lede">You can open a sample family on the Stellar test network in about half a minute. You do not need an account, and the testnet USDC in it has no real value.</p><ArrowLink href="/app/#/demo">Open a demo family</ArrowLink></div>
    </div></section>
  );
}

/** On small screens this bar keeps the main action in reach. It hides while the opening, the closing or the footer is on screen, because they have their own links. */
function StickyCta() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const seen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      setShow(seen.size === 0);
    });
    document.querySelectorAll('.hero, .closing, .footer').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return <div className="sticky-cta" data-show={show}><ButtonLink href="/app/#/start">Create a family</ButtonLink></div>;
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
        <Facts />
        <section className="section" id="chores"><div className="container split">
          <Chores />
          <div className="split__copy"><p className="split__who leaf">This part is for children.</p><Words>Chores turn into real money.</Words><p className="lede">You post a job and its reward. Your child marks it as done, and the money moves once you agree.</p><Checks tone="leaf" items={['You set the reward for each job.', 'You can send a job back if it is not finished.', 'The reward arrives as soon as you approve it.']} /></div>
        </div></section>
        <section className="section" id="lessons" style={{ paddingBlockStart: 0 }}><div className="container split split--flip">
          <Lesson />
          <div className="split__copy"><p className="split__who sun">This part is for children.</p><Words>Five short lessons explain money.</Words><p className="lede">Each lesson ends with three questions. A child who passes earns a badge, and you can add a small bonus.</p><Checks tone="sun" items={['One lesson compares needs with wants.', 'One lesson shows how a scam works.', 'The others cover saving, interest and budgets.']} /></div>
        </div></section>
        <section className="section" id="activity" style={{ paddingBlockStart: 0 }}><div className="container split">
          <Activity />
          <div className="split__copy"><p className="split__who ember">This part is for parents.</p><Words>You can see where the money went.</Words><p className="lede">Every payment is listed with a name, a reason and an amount. You do not need to know anything about crypto to read it.</p><Checks tone="ember" items={['Each entry is written in plain words.', 'You can view money in and money out separately.', 'Your child sees the same list.']} /></div>
        </div></section>
        <Safety />
        <Details />
        <section className="section asked"><div className="container demo__head"><h2 className="display-md">Could you answer these?</h2><p className="lede">Each question comes from one of the five lessons.</p></div><QuestionWall /></section>
        <section className="section" id="questions" style={{ paddingBlockStart: 0 }}><div className="container details">
          <div className="details__head"><h2 className="display-md">Parents often ask these questions.</h2></div>
          <div className="faqs__list">
            <Faq q="Can I use Pocket with real money today?">Not yet. Pocket is being built on the Stellar test network, where the USDC has no real value.</Faq>
            <Faq q="What age is Pocket for?">Pocket is designed for children between 8 and 16 who have a parent to set the wallet up with them.</Faq>
            <Faq q="What happens if my child loses their phone?">Your own key still controls the wallet. You can freeze it first and then move the money.</Faq>
            <Faq q="Do I need to understand crypto?">No. You will see dollar amounts and plain descriptions, and Pocket handles the network in the background.</Faq>
            <Faq q="Can my child get around the limit?">The wallet checks the limit before it sends anything. A payment above the limit needs your approval as well as your child’s.</Faq>
          </div>
        </div></section>
        <BuiltWith />
        <Closing />
      </main>
      <Footer />
      <StickyCta />
      <PauseButton />
    </>
  );
}
