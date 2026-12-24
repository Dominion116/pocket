import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { lessons } from '../app/lessons';
import { calm } from './art';
import { Payee } from './faces';
import { Morph, Stage, useAuto, type Hand } from './motion';
import { Button, Glyph, Icon, Range, Switch, type Accent, type IconName } from './ui';

const rules: { icon: IconName; tone: Accent; name: string; text: string }[] = [
  { icon: 'calendar', tone: 'blue', name: 'Allowance', text: 'Money arrives on the day you choose.' },
  { icon: 'list', tone: 'leaf', name: 'Chores', text: 'A reward is paid after you approve the job.' },
  { icon: 'flag', tone: 'sun', name: 'Savings goals', text: 'Savings stay locked until the goal is met.' },
  { icon: 'send', tone: 'ember', name: 'Spending', text: 'Children can pay the people you have approved.' },
];
export function RulesTile() {
  const ref = useRef<HTMLDivElement>(null);
  const [rule, setRule] = useState(0);
  useAuto(ref, async (h) => { await h.wait(1300); setRule((r) => (r + 1) % rules.length); });
  return (
    <div className="tile bento__tall" ref={ref}>
      <div className="rules" style={{ '--at': rule } as CSSProperties}><i className="rules__glow" aria-hidden="true" />{rules.map((r, i) => <button type="button" key={r.name} data-icon={r.icon} aria-pressed={rule === i} onClick={() => setRule(i)} onPointerMove={(e) => e.pointerType === 'mouse' && (e.movementX || e.movementY) && setRule(i)}><Glyph icon={r.icon} tone={r.tone} /><span><strong>{r.name}</strong>{r.text}</span></button>)}</div>
      <div><h3 className="title-sm">Four tools cover the basics.</h3><p className="subtle">You decide which of them your child starts with.</p></div>
    </div>
  );
}

export function ApproveTile() {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const [phase, setPhase] = useState(0);
  useAuto(ref, async (h) => { clearTimeout(timer.current); setPhase(0); await h.wait(1500); setPhase(1); await h.wait(1900); setPhase(2); await h.wait(1900); });
  const press = () => { if (phase === 1) return; clearTimeout(timer.current); if (phase === 2) return setPhase(0); setPhase(1); timer.current = window.setTimeout(() => setPhase(2), 1500); };
  return (
    <div className="tile" ref={ref}>
      <div className="bento__art"><button type="button" className="approve" data-phase={phase} aria-live="polite" onClick={press}><span className="approve__mark" aria-hidden="true">{phase === 1 ? <i className="spin" /> : phase === 2 ? <Icon name="check" size={18} stroke={3} /> : null}</span><Morph text={['Approve payment', 'Approving payment', 'Payment approved'][phase]} /></button></div>
      <div><h3 className="title-sm">You have the final say.</h3><p className="subtle">A payment to somebody new waits for your approval.</p></div>
    </div>
  );
}

const chore = [['The job is posted.', 'Monday'], ['Your child finishes it.', 'Tuesday'], ['The reward is paid.', 'Tuesday']];
export function StepsTile() {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(3);
  useAuto(ref, async (h) => { setStep(0); for (const n of [1, 2, 3]) { await h.wait(1000); setStep(n); } await h.wait(1800); });
  return (
    <div className="tile" ref={ref}>
      <div className="bento__art"><button type="button" className="steps" onClick={() => setStep((n) => (n + 1) % 4)}><ul>{chore.map(([t, d], i) => <li key={t} data-on={step > i}><i><Icon name="check" size={12} stroke={3.5} /></i>{t}<small>{d}</small></li>)}</ul><span className="sr-only">Move to the next step of the chore.</span></button></div>
      <div><h3 className="title-sm">Good work gets paid.</h3><p className="subtle">The reward leaves your wallet only after you approve the job.</p></div>
    </div>
  );
}

export function LimitTile() {
  const ref = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(5);
  const now = useRef(limit);
  now.current = limit;
  useAuto(ref, async (h) => {
    for (const goal of [12, 3, 8, 5]) {
      await h.wait(1400);
      while (now.current !== goal) { setLimit((v) => v + Math.sign(goal - v)); await h.wait(75); }
    }
  });
  return (
    <div className="tile" ref={ref}>
      <div className="bento__art"><div className="limit"><p className="tnum">${limit} a day</p><Range label="Daily limit" min={1} max={20} value={limit} onChange={setLimit} text={`${limit} dollars a day`} /></div></div>
      <div><h3 className="title-sm">The limit is real.</h3><p className="subtle">Your child cannot spend more than this in a day without asking you.</p></div>
    </div>
  );
}

const learned = ['This badge is for telling needs from wants.', 'This badge is for learning to save.', 'This badge is for spotting a scam.', 'This badge is for understanding interest.', 'This badge is for planning a budget.'];
export function MedalsTile() {
  const ref = useRef<HTMLDivElement>(null);
  // The previous badge is kept so that the one that wraps round the end can jump instead of sliding across the others.
  const [[medal, last], setPair] = useState([2, 2]);
  const setMedal = (next: (m: number) => number) => setPair(([m]) => [next(m), m]);
  const n = lessons.length;
  useAuto(ref, async (h) => { await h.wait(1500); setMedal((m) => (m + 1) % n); });
  return (
    <div className="tile" ref={ref}>
      <div className="bento__art"><div className="medals">{lessons.map((l, i) => { const place = (from: number) => ((i - from + n + 2) % n) - 2; const at = place(medal); return <button type="button" key={l.id} data-at={Math.abs(at)} data-wrap={Math.abs(at - place(last)) > 2} style={{ '--at': at } as CSSProperties} aria-pressed={at === 0} aria-label={learned[i]} onClick={() => setMedal(() => i)}><span style={{ background: l.color }}><Icon name={l.icon} size={28} /></span></button>; })}</div></div>
      <div><h3 className="title-sm">Lessons earn badges.</h3><p className="subtle medals__note" role="status">{learned[medal]}</p></div>
    </div>
  );
}

/* These are the tiles beside "Small habits add up". */
const news: { icon: IconName; tone: Accent; name: string; text: string; amount: string }[] = [
  { icon: 'calendar', tone: 'blue', name: 'Weekly allowance', text: 'It arrived this morning.', amount: '+$10.00' },
  { icon: 'send', tone: 'ember', name: 'Corner shop', text: 'Amara paid an approved shop.', amount: '−$3.00' },
  { icon: 'list', tone: 'leaf', name: 'Wash the dishes', text: 'You approved the job.', amount: '+$2.00' },
  { icon: 'flag', tone: 'sun', name: 'Football boots', text: 'Amara added to a goal.', amount: '−$5.00' },
];
function Deck() {
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  useAuto(ref, async (h) => { await h.wait(1900); setTop((t) => (t + 1) % news.length); });
  return <div className="tile" ref={ref}><ul className="deck">{news.map((e, i) => <li className="row" key={e.name} data-at={(i - top + news.length) % news.length}>{e.icon === 'send' ? <Payee name={e.name} /> : <Glyph icon={e.icon} tone={e.tone} />}<div><b>{e.name}</b><small>{e.text}</small></div><span className="amount">{e.amount}</span></li>)}</ul></div>;
}
const verdicts = [['Checking payment', 'blue'], ['Payment allowed', 'leaf'], ['Checking payment', 'blue'], ['Payment needs a parent', 'sun']];
function Verdict() {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(1);
  useAuto(ref, async (h) => { await h.wait(at % 2 ? 2100 : 1500); setAt((n) => (n + 1) % verdicts.length); });
  const [text, tone] = verdicts[at];
  return <div className="tile" ref={ref}><p className="verdict" data-tone={tone}><span className="verdict__mark" aria-hidden="true" key={tone}>{tone === 'blue' ? <i className="spin" /> : <Icon name={tone === 'leaf' ? 'check' : 'lock'} size={18} stroke={2.5} />}</span><Morph text={text} /></p></div>;
}
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function Week() {
  const [day, setDay] = useState(4);
  const run = async (h: Hand) => { for (const d of ['Saturday', 'Monday', 'Friday']) { await h.wait(1500); await h.tap(d); } };
  return <Stage run={run} className="tile"><div className="week"><div className="days" style={{ '--at': day } as CSSProperties}><i aria-hidden="true" />{days.map((d, i) => <button type="button" key={d} aria-label={d} aria-pressed={i === day} onClick={() => setDay(i)}>{d[0]}</button>)}</div><p className="title-sm" role="status">The allowance arrives every {days[day]}.</p></div></Stage>;
}
function Streak() {
  const [weeks, setWeeks] = useState(3);
  const run = async (h: Hand) => { await h.wait(1100); if (!(await h.tap('Save this week'))) { await h.wait(1400); await h.tap('Start a new streak'); } };
  return <Stage run={run} className="tile"><div className="week"><div className="streak" aria-hidden="true">{[1, 2, 3, 4, 5, 6].map((n) => <i key={n} data-on={n <= weeks}><Icon name="star" size={18} /></i>)}</div><p className="title-sm" role="status">Amara has saved for {weeks} {weeks === 1 ? 'week' : 'weeks'} in a row.</p><Button small tone="quiet" onClick={() => setWeeks(weeks === 6 ? 1 : weeks + 1)}>{weeks === 6 ? 'Start a new streak' : 'Save this week'}</Button></div></Stage>;
}
function Payees() {
  const [shops, setShops] = useState([true, true, false]);
  const run = async (h: Hand) => { await h.wait(1500); await h.tap('Let Amara pay Kofi'); await h.wait(1900); await h.tap('Let Amara pay Kofi'); };
  return <Stage run={run} className="tile"><div className="week">{['the corner shop', 'the school canteen', 'Kofi'].map((n, i) => <Switch key={n} checked={shops[i]} onChange={(v) => setShops((s) => s.map((x, k) => (k === i ? v : x)))}><Payee name={n} size={32} />Let Amara pay {n}</Switch>)}</div></Stage>;
}
export function DetailTiles() {
  return (
    <div className="details__list">
      <div><Week /><h3>Allowance arrives on time.</h3><p>You choose the amount and the day. The payment then follows the schedule, so you do not have to remember it.</p></div>
      <div><Verdict /><h3>Every payment is checked first.</h3><p>The wallet looks at the payee, the balance and the daily limit. If something needs your attention, the payment waits for you.</p></div>
      <div><Deck /><h3>The list updates as things happen.</h3><p>Each payment, reward and saving appears in the activity list with a plain description.</p></div>
      <div><Streak /><h3>Regular saving builds a streak.</h3><p>The count grows with every week that includes some saving. It starts again after a week without any.</p></div>
      <div><Payees /><h3>You approve people once.</h3><p>Your child can pay the people on your list without asking again, as long as the amount is within the daily limit.</p></div>
    </div>
  );
}

const asked = lessons.flatMap((l) => l.questions.map((q) => ({ q: q.q, title: l.title, icon: l.icon, color: l.color })));
export function QuestionWall() {
  const half = Math.ceil(asked.length / 2);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => ref.current?.classList.toggle('is-offscreen', !e.isIntersecting));
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div className="wall" ref={ref}>{[asked.slice(0, half), asked.slice(half)].map((row, r) => (
      <div className="wall__row" key={r} {...(calm() ? { tabIndex: 0, role: 'group', 'aria-label': `Questions, row ${r + 1}` } : {})}>{[0, 1].map((copy) => <ul key={copy} aria-hidden={copy === 1}>{row.map((x) => <li key={x.q}><p><span className="glyph" style={{ background: x.color, color: 'var(--color-ink-strong)' }}><Icon name={x.icon} size={18} /></span>{x.title}</p><p>{x.q}</p></li>)}</ul>)}</div>))}
    </div>
  );
}
