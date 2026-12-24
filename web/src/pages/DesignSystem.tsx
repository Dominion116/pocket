import { useEffect, useRef, useState } from 'react';
import { Footer, Header } from '../components/chrome';
import { Coin, Fern, hop, calm, Penny, Pip, Ruby, useScene } from '../components/art';
import { ArrowLink, Badge, Button, Faq, Glyph, Icon, iconNames, Phone, Range, Switch } from '../components/ui';

const sections = [['colour', 'Colour'], ['type', 'Typography'], ['space', 'Spacing'], ['shape', 'Shape and depth'], ['icons', 'Icons'], ['buttons', 'Buttons'], ['forms', 'Form controls'], ['content', 'Badges and rows'], ['loading', 'Loading'], ['phone', 'Phone frame'], ['cast', 'Illustrations'], ['motion', 'Motion'], ['writing', 'Writing'], ['access', 'Accessibility']] as const;

const textColours = [['ink-strong', 'Headings use this colour.'], ['ink', 'Body text uses this colour.'], ['ink-subtle', 'Notes and labels use it.'], ['primary', 'Links and focus rings use it.'], ['leaf-text', 'It marks earning and success.'], ['sun-text', 'It marks lessons.'], ['ember-text', 'It marks activity and errors.']];
const surfaces = [['canvas', 'The page sits on this.'], ['surface', 'Tiles use this fill.'], ['surface-2', 'Quiet buttons use this fill.'], ['hairline', 'It divides rows and sections.'], ['control-border', 'It outlines form fields.'], ['inverse', 'The main button uses it.']];
const art = ['sky', 'blue', 'leaf', 'leaf-deep', 'sun', 'amber', 'ember', 'sand', 'clay', 'ink'];

const read = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace(/^#(\w)(\w)(\w)$/, '#$1$1$2$2$3$3');
function contrast(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return (1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)).toFixed(2);
}
function Swatch({ token, note, ratio }: { token: string; note?: string; ratio?: boolean }) {
  const [hex, setHex] = useState('');
  useEffect(() => setHex(read(`--${token}`)), [token]);
  return (
    <li className="swatch"><i style={{ background: `var(--${token})` }} /><b>{token.replace(/^(color|art)-/, '')}</b>
      <span className="tnum">{hex}</span>{ratio && hex && <span className="tnum">It has {contrast(hex)}:1 contrast on white.</span>}{note && <span>{note}</span>}</li>
  );
}
const Head = ({ title, children }: { title: string; children: string }) => <header><h2 className="display-md">{title}</h2><p className="lede">{children}</p></header>;

const cast = [
  { name: 'Pip', note: 'Pip is a pocket and the main character.', art: <Pip />, s: 0.68, y: -10 },
  { name: 'Penny', note: 'Penny is a coin that children earn.', art: <Penny />, s: 1, y: -10 },
  { name: 'Fern', note: 'Fern grows when children save.', art: <Fern />, s: 1, y: 6 },
  { name: 'Ruby', note: 'Ruby is the badge for a finished lesson.', art: <Ruby />, s: 1, y: -14 },
];

export function DesignSystem() {
  const scene = useScene<HTMLElement>();
  const nav = useRef<HTMLDetailsElement>(null);
  const ball = useRef<HTMLDivElement>(null);
  const [here, setHere] = useState<string>('colour');
  const [on, setOn] = useState(true);
  const [limit, setLimit] = useState(5);
  const [day, setDay] = useState('Friday');
  const [name, setName] = useState('');
  const [bad, setBad] = useState(false);

  useEffect(() => {
    const wide = matchMedia('(min-width: 1024px)');
    const sync = () => { if (nav.current) nav.current.open = wide.matches; };
    sync();
    wide.addEventListener('change', sync);
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setHere(e.target.id)), { rootMargin: '-25% 0px -70%' });
    document.querySelectorAll('.ds__sec').forEach((s) => io.observe(s));
    return () => { io.disconnect(); wide.removeEventListener('change', sync); };
  }, []);

  const roll = (easing: string, duration: number) => {
    const el = ball.current;
    if (!el || calm()) return;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate([{ transform: 'none' }, { transform: `translateX(${el.parentElement!.clientWidth - 64}px)` }], { duration, easing, fill: 'forwards' });
  };

  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} ref={scene}>
        <div className="container ds__intro">
          <div>
            <h1 className="display-xl">This is how Pocket is designed.</h1>
            <p className="lede">Every page of Pocket is built from the parts below. The rules come from design.md, and one of them has been changed so that illustrations are allowed.</p>
          </div>
          <svg className="scene" viewBox="-150 -140 300 310" aria-hidden="true"><g className="poke" onPointerDown={(e) => hop(e.currentTarget)}><Pip /></g></svg>
        </div>
        <div className="container ds">
          <details className="ds__nav" ref={nav}>
            <summary>Jump to a section<Icon name="chevron" /></summary>
            <nav aria-label="Design system sections"><ul>{sections.map(([id, label]) => <li key={id}><a href={`#${id}`} aria-current={here === id} onClick={() => { if (innerWidth < 1024 && nav.current) nav.current.open = false; }}>{label}</a></li>)}</ul></nav>
          </details>
          <div className="ds__body">
            <section className="ds__sec" id="colour">
              <Head title="Colour is calm, and the art is bright.">Neutral colours cover most of every page. Blue marks actions, and the bright palette belongs to illustrations.</Head>
              <div className="ds__group"><h3>These colours carry text.</h3><ul className="swatches">{textColours.map(([t, n]) => <Swatch key={t} token={`color-${t}`} note={n} ratio />)}</ul></div>
              <div className="ds__group"><h3>These colours build surfaces.</h3><ul className="swatches">{surfaces.map(([t, n]) => <Swatch key={t} token={`color-${t}`} note={n} />)}</ul></div>
              <div className="ds__group"><h3>These colours are only for illustrations.</h3><ul className="swatches">{art.map((t) => <Swatch key={t} token={`art-${t}`} />)}</ul></div>
            </section>
            <section className="ds__sec" id="type">
              <Head title="Two typefaces do all the work.">Plus Jakarta Sans sets the headings. Inter sets everything else, because it stays clear at small sizes.</Head>
              <div>
                <div className="spec"><p className="display-xl" style={{ color: 'var(--color-ink-strong)' }}>Children learn by doing.</p><p className="small subtle">The page title is 40 to 72 px at medium weight.</p></div>
                <div className="spec"><p className="display-md" style={{ color: 'var(--color-ink-strong)' }}>You choose the limit.</p><p className="small subtle">Section titles are 32 to 44 px at medium weight.</p></div>
                <div className="spec"><p className="title-lg">Allowance arrives on the day you choose.</p><p className="small subtle">Card titles are 24 px at medium weight.</p></div>
                <div className="spec"><p className="lede">A child can pay a shop that a parent has already approved.</p><p className="small subtle">Introductions are 18 px at regular weight.</p></div>
                <div className="spec"><p>A payment to somebody new waits until a parent says yes.</p><p className="small subtle">Body text is 16 px at regular weight.</p></div>
                <div className="spec"><p className="tnum title-lg">$24.00 and $1,280.50</p><p className="small subtle">Amounts use figures of equal width.</p></div>
              </div>
            </section>
            <section className="ds__sec" id="space">
              <Head title="Spacing follows a scale of four.">The gap between two groups is always at least twice the gap inside them.</Head>
              <ul className="bars tnum">{[4, 8, 12, 16, 24, 32, 48, 64, 96, 128].map((n) => <li key={n}><span>{n} px</span><i style={{ width: n }} /></li>)}</ul>
            </section>
            <section className="ds__sec" id="shape">
              <Head title="Corners are soft, and shadows are rare.">Tiles are separated by tone. Only things that float, such as menus, have a shadow.</Head>
              <ul className="shapes">{[['sm', '6'], ['md', '8'], ['lg', '12'], ['xl', '16'], ['2xl', '24'], ['3xl', '32'], ['full', 'Full']].map(([k, v]) => <li key={k}><i style={{ borderRadius: `var(--radius-${k})` }} />{k}: {v}{v !== 'Full' && ' px'}</li>)}</ul>
              <ul className="shapes"><li><i style={{ background: '#fff', borderRadius: 16, boxShadow: 'var(--shadow-sm)' }} />Small cards use this shadow.</li><li><i style={{ background: '#fff', borderRadius: 16, boxShadow: 'var(--shadow-md)' }} />Menus use this shadow.</li></ul>
            </section>
            <section className="ds__sec" id="icons">
              <Head title="Icons share one line weight.">Each icon is drawn on a 24 px grid with a 2 px line and round ends.</Head>
              <ul className="icons">{iconNames.map((n) => <li key={n}><Icon name={n} size={24} />{n}</li>)}</ul>
              <div className="wrap"><Glyph icon="calendar" /><Glyph icon="list" tone="leaf" /><Glyph icon="book" tone="sun" /><Glyph icon="send" tone="ember" /><Glyph icon="lock" tone="ink" /></div>
            </section>
            <section className="ds__sec" id="buttons">
              <Head title="Each button says what it does.">Every label starts with a verb. A view has one main button, and the others stay quiet.</Head>
              <div className="wrap"><Button>Try the demo</Button><Button tone="quiet">See how it works</Button><Button tone="primary">Approve payment</Button><Button tone="leaf">Add savings</Button><Button tone="danger">Remove payee</Button></div>
              <div className="wrap"><Button small>Pay $3</Button><Button small tone="quiet">Decline</Button><Button small disabled>Pay $0</Button><ArrowLink href="/#demo">Open the live demo</ArrowLink></div>
              <p className="small subtle">The “Pay $0” button is off because no amount has been entered.</p>
            </section>
            <section className="ds__sec" id="forms">
              <Head title="Controls respond the moment you touch them.">Every control is at least 40 px tall and works with a keyboard.</Head>
              <div className="pairs">
                <div className="panel ds__group"><h3>A switch names what turning it on does.</h3><Switch checked={on} onChange={setOn}>Ask me about new payees</Switch></div>
                <div className="panel ds__group"><h3>A slider sets the daily limit.</h3><Range label="Daily limit" min={1} max={20} value={limit} onChange={setLimit} text={`${limit} dollars`} /><p className="tnum">The daily limit is ${limit}.</p></div>
                <div className="panel ds__group"><h3>Chips offer a short list of choices.</h3><div className="chips">{['Monday', 'Friday', 'Sunday'].map((d) => <button type="button" className="chip" key={d} aria-pressed={d === day} onClick={() => setDay(d)}>{d}</button>)}</div></div>
                <form className="panel ds__group" noValidate onSubmit={(e) => { e.preventDefault(); setBad(!name.trim()); if (!name.trim()) document.getElementById('goal')?.focus(); }}>
                  <div className="field" data-invalid={bad || undefined}><label htmlFor="goal">What is the goal called?</label><input id="goal" autoComplete="off" value={name} aria-invalid={bad} aria-describedby="goal-note" onChange={(e) => { setName(e.target.value); setBad(false); }} /><p id="goal-note">{bad ? 'The goal needs a name before you can save it.' : 'Your child will see this name.'}</p></div>
                  <Button small type="submit">Check the name</Button>
                </form>
              </div>
              <div><Faq q="How does an accordion behave?">It opens in place, and the plus sign turns to show that it can be closed.</Faq></div>
            </section>
            <section className="ds__sec" id="content">
              <Head title="Status always comes with words.">Colour supports the meaning of a badge, and the label states it.</Head>
              <div className="wrap"><Badge tone="leaf">Paid</Badge><Badge tone="sun">Waiting</Badge><Badge tone="ember">Declined</Badge><Badge tone="blue">New payee</Badge><Badge>Draft</Badge></div>
              <div className="panel" style={{ maxWidth: 420 }}>
                <div className="row"><Glyph icon="calendar" /><div><b>Weekly allowance</b><small>It arrived on Friday.</small></div><span className="amount">+$10.00</span></div>
                <div className="row"><Glyph icon="send" tone="ember" /><div><b>Corner shop</b><small>Amara paid today.</small></div><span className="amount">−$3.00</span></div>
              </div>
            </section>
            <section className="ds__sec" id="loading">
              <Head title="Loading looks like what comes next.">Pip appears while a page starts. Grey shapes then hold the place of the content, and a short message tells screen readers what is happening.</Head>
              <div className="panel ds__group" aria-hidden="true"><div className="bone" style={{ width: '50%', height: 28 }} /><div className="bone" style={{ height: 120 }} /><div className="bone" style={{ width: '80%', height: 18 }} /></div>
            </section>
            <section className="ds__sec" id="phone">
              <Head title="The phone frame holds real controls.">The product is shown as working interface, so visitors can press the buttons inside it.</Head>
              <div className="pairs"><div className="panel"><Phone label="A light phone" title="Amara’s wallet"><p className="display-md tnum">$24.00</p><p className="small subtle">This is the light version of the frame.</p></Phone></div><div className="panel"><Phone dark label="A dark phone" title="Pay"><p className="display-md tnum" style={{ color: '#fff' }}>$3.00</p><p className="small subtle">This is the dark version of the frame.</p></Phone></div></div>
            </section>
            <section className="ds__sec" id="cast">
              <Head title="Four characters explain money.">Their eyes follow the pointer, and each one hops when you press it.</Head>
              <ul className="cast">{cast.map((c) => <li key={c.name}><button type="button" onClick={(e) => hop(e.currentTarget.querySelector('.poke')!)}>
                <svg className="scene" viewBox="-110 -110 220 220" aria-hidden="true"><g transform={`translate(0 ${c.y}) scale(${c.s})`}><g className="poke">{c.art}</g></g></svg><span className="title-sm">{c.name}</span><span className="small subtle">{c.note}</span></button></li>)}</ul>
              <div className="wrap"><svg className="scene" width="64" height="64" viewBox="-32 -32 68 68" aria-hidden="true"><Coin r={28} /></svg><p className="small subtle">Small items, such as this coin, use two flat colours and one pale stripe.</p></div>
            </section>
            <section className="ds__sec" id="motion">
              <Head title="Movement shows how things work.">Small demos on the home page play by themselves while they are on screen. They stop when somebody takes over, and one button pauses them all.</Head>
              <div className="panel ds__group"><div className="lane"><div className="ball" ref={ball} /></div><div className="wrap">
                <Button small tone="quiet" onClick={() => roll('cubic-bezier(.23,1,.32,1)', 300)}>Play the menu curve</Button><Button small tone="quiet" onClick={() => roll('cubic-bezier(.16,1,.3,1)', 700)}>Play the entrance curve</Button><Button small tone="quiet" onClick={() => roll('cubic-bezier(.34,1.56,.64,1)', 500)}>Play the playful curve</Button></div>
                <p className="small subtle">All of this stays still when a device asks for reduced motion.</p></div>
            </section>
            <section className="ds__sec" id="writing">
              <Head title="Copy is written in full sentences.">Pocket speaks plainly to parents and children. Short sentences are welcome, and slogans are not.</Head>
              <div className="pairs"><div className="panel ds__group"><Badge tone="leaf">Write this</Badge><p>Your child cannot spend more than $5 a day.</p><p>You need to approve this payment.</p></div><div className="panel ds__group"><Badge tone="ember">Avoid this</Badge><p>Smart limits. Total control.</p><p>Oops! Something went wrong!</p></div></div>
            </section>
            <section className="ds__sec" id="access">
              <Head title="Everybody should be able to use Pocket.">These checks apply to every new screen before it is finished.</Head>
              <ul className="checks">{['Text has a contrast of at least 4.5:1 against its background.', 'Every action works with a keyboard and shows a clear focus ring.', 'Pages fit a screen that is 320 px wide without sideways scrolling.', 'Scrollbars are hidden, and scrolling still works with touch, wheel and keys.', 'Every menu item on a computer is also in the drop-down menu on a phone.'].map((t) => <li key={t}><span style={{ color: 'var(--color-leaf-text)' }}><Icon name="check" /></span>{t}</li>)}</ul>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
