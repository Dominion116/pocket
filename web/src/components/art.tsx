import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Makes a drawing hop when it is pressed. */
export function hop(el: Element) {
  if (calm()) return;
  el.animate(
    [
      { transform: 'none' },
      { transform: 'scale(1.12,.84)', offset: 0.18 },
      { transform: 'translateY(-26px) scale(.94,1.08) rotate(8deg)', offset: 0.48 },
      { transform: 'scale(1.06,.93)', offset: 0.78 },
      { transform: 'none' },
    ],
    { duration: 620, easing: 'cubic-bezier(.23,1,.32,1)' },
  );
}

/** Tracks the pointer so that loose items drift and eyes follow it. It also pauses loops when the scene is off screen. */
export function useScene<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const io = new IntersectionObserver(([e]) => root.classList.toggle('is-offscreen', !e.isIntersecting));
    io.observe(root);
    if (calm()) return () => io.disconnect();
    let frame = 0;
    const move = (e: globalThis.PointerEvent) => {
      if (frame || root.classList.contains('is-offscreen')) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        root.style.setProperty('--mx', String((e.clientX / innerWidth) * 2 - 1));
        root.style.setProperty('--my', String((e.clientY / innerHeight) * 2 - 1));
        const eyes = [...root.querySelectorAll<SVGElement>('.gaze')].map((el) => ({ el, box: el.getBoundingClientRect() }));
        for (const { el, box } of eyes) {
          const x = e.clientX - box.x - box.width / 2;
          const y = e.clientY - box.y - box.height / 2;
          const far = Math.hypot(x, y) || 1;
          const reach = Math.min(1, far / 160) * 6;
          el.style.setProperty('--gx', String((x / far) * reach));
          el.style.setProperty('--gy', String((y / far) * reach));
        }
      });
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { io.disconnect(); removeEventListener('pointermove', move); cancelAnimationFrame(frame); };
  }, []);
  return ref;
}

type Place = { x?: number; y?: number; s?: number; r?: number; d?: number; delay?: number; still?: boolean };
export function Item({ x = 0, y = 0, s = 1, r = 0, d = 10, delay = 0, still, children }: Place & { children: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <g className="drift" style={{ '--d': d, '--delay': `${-delay}s` } as CSSProperties}>
        <g className="poke" onPointerDown={(e: PointerEvent<SVGGElement>) => hop(e.currentTarget)}>
          <g className="pop" style={{ '--pop': `${(0.15 + ((x * 3 + (620 - y) * 5) % 620) / 900).toFixed(2)}s` } as CSSProperties}><g className={still ? undefined : 'float'}>{children}</g></g>
        </g>
      </g>
    </g>
  );
}

const ink = 'var(--art-ink)';
const limb = { fill: 'none', stroke: ink, strokeWidth: 15, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const boot = (color: string) => ({ ...limb, stroke: color, strokeWidth: 17 });
const round = (color: string, width: number) => ({ fill: color, stroke: color, strokeWidth: width, strokeLinejoin: 'round' }) as const;

type Mood = 'open' | 'asleep' | 'happy';
function Face({ mood = 'open', gap = 22, size = 1 }: { mood?: Mood; gap?: number; size?: number }) {
  const line = { fill: 'none', stroke: ink, strokeWidth: 5, strokeLinecap: 'round' } as const;
  return (
    <g transform={`scale(${size})`}>
      {mood === 'open' ? (
        <g className="gaze"><g className="lids"><ellipse cx={-gap} rx="8" ry="10.5" fill={ink} /><ellipse cx={gap} rx="8" ry="10.5" fill={ink} /></g></g>
      ) : mood === 'happy' ? (
        <><path d={`M${-gap - 9} 3q9-13 18 0`} {...line} /><path d={`M${gap - 9} 3q9-13 18 0`} {...line} /></>
      ) : (
        <><path d={`M${-gap - 10}-3q10 14 20 0`} {...line} /><path d={`M${gap - 10}-3q10 14 20 0`} {...line} /></>
      )}
      <path d="M-9 17q9 10 18 0" {...line} />
    </g>
  );
}

/** Pip is a pocket. It is the main Pocket character. */
export function Pip({ mood = 'open', pose = 'walk' }: { mood?: Mood; pose?: 'walk' | 'rest' | 'sit' }) {
  return (
    <g>
      {pose === 'walk' && (<>
        <g className="limb-a"><path d="M-32 86q0 26-22 42" {...limb} /><path d="M-56 130l-8 18 14 6" {...boot('var(--art-sun)')} /></g>
        <g className="limb-b"><path d="M32 86q10 26 4 46" {...limb} /><path d="M36 134l2 14 18 0" {...boot('var(--art-sun)')} /></g>
        <path d="M94 18q24-2 34-22" {...limb} />
      </>)}
      {pose === 'rest' && (<>
        <path d="M-92 18q-28 0-34-26M92 18q28 0 34-26" {...limb} />
        <path d="M-40 84q-6 40 44 44M40 84q6 40-44 44" {...limb} />
        <path d="M-6 128l-14 2M6 128l14 2" {...boot('var(--art-sun)')} />
      </>)}
      {pose === 'sit' && (<><path d="M-30 74q-52 0-66 20M94 6q26 22 24 66l12 2" {...limb} /><path d="M-98 96l-4-14" {...boot('var(--art-sun)')} /></>)}
      <circle cx="28" cy="-88" r="30" fill="var(--art-sun)" /><circle cx="28" cy="-88" r="19" fill="none" stroke="var(--art-amber)" strokeWidth="5" />
      <path d="M-78-70H78V38L0 88-78 38z" className="bodyfill" {...round('var(--art-sky)', 40)} strokeWidth={40} />
      <path className="bodyfill" d="M-78-70H78V38L0 88-78 38z" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="5" strokeLinecap="round" strokeDasharray="12 13" />
      <rect x="-54" y="-44" width="108" height="86" rx="14" className="panelfill" fill="var(--art-blue)" />
      <g transform="translate(0 -6)"><Face mood={mood} /></g>
      {pose === 'walk' && <path d="M-94 16q-14 26-42 32" {...limb} />}
      {pose === 'sit' && (<><path d="M14 92q18-44 50-20t30 26" {...limb} /><path d="M96 98l14-4" {...boot('var(--art-sun)')} /></>)}
      <g className="ice" pointerEvents="none">
        <path d="M-98-88H98" stroke="#fff" strokeWidth="16" strokeLinecap="round" />
        <path d="M-80-84v26M-52-84v40M-22-84v20M22-84v34M52-84v18M80-84v42" stroke="#fff" strokeWidth="13" strokeLinecap="round" />
      </g>
    </g>
  );
}

export function Coin({ r = 30 }: { r?: number }) {
  return (<g><circle cx={r * 0.12} cy={r * 0.06} r={r} fill="var(--art-amber)" /><circle r={r} fill="var(--art-sun)" /><path d={`M${-r * 0.95} ${-r * 0.3}L${r * 0.3} ${r * 0.95}M${-r * 0.55} ${-r * 0.83}L${r * 0.83} ${r * 0.55}`} stroke="#fff" strokeOpacity=".35" strokeWidth={r * 0.28} /></g>);
}
export function Penny({ mood = 'happy' }: { mood?: Mood }) {
  return (<g>
    <g className="limb-a"><path d="M-18 52q-4 18-20 26" {...limb} strokeWidth={12} /><path d="M-40 80l-10-10" {...boot('var(--art-ember)')} strokeWidth={14} /></g>
    <g className="limb-b"><path d="M18 52q12 14 10 30" {...limb} strokeWidth={12} /><path d="M28 84l14 2" {...boot('var(--art-ember)')} strokeWidth={14} /></g>
    <path d="M-56 8q-16 0-22-14" {...limb} strokeWidth={12} /><Coin r={60} /><path d="M50 14l28 18" {...limb} strokeWidth={12} /><Face mood={mood} size={0.9} />
  </g>);
}
export function Fern({ mood = 'open' }: { mood?: Mood }) {
  return (<g>
    <path d="M0-50v-26" stroke="var(--art-leaf-deep)" strokeWidth="9" /><path d="M0-70q-4-34-40-30 2 32 40 30zM0-74q4-28 34-26-2 28-34 26z" fill="var(--art-leaf-deep)" />
    <g className="limb-a"><path d="M-20 44v24" {...limb} strokeWidth={12} /><path d="M-20 70l-12 2" {...boot('var(--art-sun)')} strokeWidth={14} /></g>
    <g className="limb-b"><path d="M20 44v24" {...limb} strokeWidth={12} /><path d="M20 70l12 2" {...boot('var(--art-sun)')} strokeWidth={14} /></g>
    <path d="M-62 4C-62-34-34-54 0-54S62-34 62 4 34 52 0 52-62 42-62 4z" fill="var(--art-leaf)" /><Face mood={mood} size={0.9} />
    <path d="M54 12q18-2 24-18" {...limb} strokeWidth={12} />
  </g>);
}
const petals = (n: number, r: number, size: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return <circle key={i} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={size} />; });
export function Ruby({ mood = 'asleep' }: { mood?: Mood }) {
  return (<g><path d="M-22 48l-14 46 20-10 10 18 6-46M22 48l14 46-20-10-10 18-6-46" fill="var(--art-amber)" /><g fill="var(--art-ember)">{petals(8, 40, 22)}<circle r="46" /></g><Face mood={mood} size={0.85} /></g>);
}
export function Flower({ color = 'var(--art-sun)', eye = 'var(--art-ember)' }) { return <g><g fill={color}>{petals(5, 25, 19)}</g><circle r="15" fill={eye} /></g>; }
export const Heart = () => (<g><path d="M0 34C-50 4-38-32-14-32-4-32 0-22 0-20 0-22 4-32 14-32 38-32 50 4 0 34z" {...round('var(--art-ember)', 10)} /><circle cx="22" cy="-16" r="5" fill="#fff" fillOpacity=".4" /></g>);
export const Star = ({ color = 'var(--art-sun)' }) => <path d="M0-20L6-7 20-5 10 5 12 19 0 12-12 19-10 5-20-5-6-7z" {...round(color, 8)} />;
export const Spark = ({ color = 'var(--art-sun)' }) => <path d="M0-16Q2-2 16 0 2 2 0 16-2 2-16 0-2-2 0-16z" {...round(color, 4)} />;
export const Dot = ({ color = 'var(--art-blue)', r = 14 }) => <circle r={r} fill={color} />;
export const Plane = () => <path d="M-26-2L26-24 8 28-2 8z" {...round('var(--art-sky)', 9)} />;
export const Padlock = ({ color = 'var(--art-sun)' }) => (<g><path className="shackle" d="M-16-8v-16a16 16 0 0 1 32 0v16" fill="none" stroke={color} strokeWidth="12" /><rect x="-32" y="-10" width="64" height="52" rx="14" fill={color} /><path d="M-32 4L8 42M-14-10L32 30" stroke="#fff" strokeOpacity=".35" strokeWidth="10" /></g>);
export const Tick = ({ color = 'var(--art-leaf)' }) => <path d="M-20 2L-6 16 20-14" fill="none" stroke={color} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />;
export const Tile = ({ children }: { children: ReactNode }) => <g><rect x="-46" y="-46" width="92" height="92" rx="26" fill="var(--art-clay)" fillOpacity=".55" />{children}</g>;
export const Book = () => (<g><path d="M0-18Q-18-30-38-26V22Q-18 18 0 30 18 18 38 22V-26Q18-30 0-18z" {...round('var(--art-ember)', 8)} /><path d="M0-14Q-15-23-31-20V14Q-15 12 0 21 15 12 31 14V-20Q15-23 0-14z" fill="#fff" /><path d="M0-14v35" stroke="var(--art-clay)" strokeWidth="4" /></g>);
export const Calendar = () => (<g><rect x="-30" y="-26" width="60" height="56" rx="12" fill="#fff" /><path d="M-30-6v-8q0-12 12-12h36q12 0 12 12v8z" fill="var(--art-ember)" /><circle cx="-12" cy="10" r="5" fill="var(--art-clay)" /><circle cx="8" cy="12" r="9" fill="var(--art-leaf)" /></g>);
export const Bee = () => (<g><ellipse cx="-4" cy="-18" rx="9" ry="13" fill="var(--art-clay)" /><ellipse cx="12" cy="-17" rx="9" ry="13" fill="var(--art-clay)" /><ellipse rx="27" ry="17" fill="var(--art-sun)" /><path d="M4-16v32M16-13v26" stroke="var(--art-ember)" strokeWidth="6" /><circle cx="-14" cy="-3" r="3.5" fill={ink} /><circle cx="-4" cy="-3" r="3.5" fill={ink} /></g>);

export function HeroLeft() {
  return (
    <svg className="scene" viewBox="0 0 420 620" aria-hidden="true">
      <circle cx="270" cy="110" r="90" fill="var(--art-sand)" /><circle cx="250" cy="390" r="96" fill="var(--art-sand)" /><circle cx="40" cy="500" r="90" fill="var(--art-sand)" />
      <Item x={160} y={270} s={1.18} r={-4} d={8}><Pip /></Item>
      <Item x={300} y={66} d={18} delay={1}><Coin r={36} /></Item>
      <Item x={378} y={120} d={-14} delay={2}><g className="dart"><Plane /></g></Item>
      <path className="doodle" pathLength={1} d="M214 40q26-34 44-8t-16 30-18-22 34-26" fill="none" stroke="var(--art-leaf)" strokeWidth="9" strokeLinecap="round" />
      <Item x={350} y={214} r={10} s={1.05} d={22} delay={3}><Heart /></Item>
      <Item x={362} y={330} r={-8} d={-16} delay={1.5}><Tile><Calendar /></Tile></Item>
      <Item x={300} y={150} s={0.6} d={12} delay={2.5}><Star /></Item>
      <Item x={104} y={60} s={0.7} d={-10} delay={0.5}><Spark color="var(--art-sky)" /></Item>
      <Item x={46} y={82} d={14} delay={3.5}><Dot color="var(--art-leaf)" r={13} /></Item>
      <Item x={334} y={450} r={12} s={0.9} d={20} delay={2}><Padlock /></Item>
      <Item x={122} y={556} d={-20} delay={1}><Dot color="var(--art-ember)" r={28} /></Item>
      <Item x={234} y={520} d={10} delay={4}><Dot color="var(--art-sky)" r={13} /></Item>
      <Item x={282} y={566} s={1} d={16} delay={3}><Star color="var(--art-clay)" /></Item>
      <Item x={30} y={530} d={12} delay={2}><Spark /></Item>
    </svg>
  );
}
export function HeroRight() {
  return (
    <svg className="scene" viewBox="0 0 420 620" aria-hidden="true">
      <circle cx="170" cy="270" r="84" fill="var(--art-sand)" /><circle cx="370" cy="400" r="90" fill="var(--art-sand)" /><circle cx="320" cy="70" r="60" fill="var(--art-sand)" />
      <Item x={130} y={190} s={1.05} r={-6} d={16}><Fern mood="happy" /></Item>
      <Item x={334} y={160} s={1.05} r={8} d={-10} delay={2}><Ruby /></Item>
      <Item x={286} y={430} s={1.05} r={5} d={12} delay={1}><Penny mood="open" /></Item>
      <Item x={222} y={74} r={-8} d={20} delay={3}><Tile><g transform="scale(.8)"><Book /></g></Tile></Item>
      <Item x={222} y={290} d={-18} delay={1.5}><Coin r={28} /></Item>
      <Item x={52} y={330} s={0.9} d={20} delay={2.5}><Tick /></Item>
      <path className="doodle doodle--late" pathLength={1} d="M18 236q22-26 40-4t40-6" fill="none" stroke="var(--art-sky)" strokeWidth="8" strokeLinecap="round" />
      <Item x={120} y={440} r={6} d={-14} delay={0.5}><Tile><g transform="scale(.8) translate(0 -2)"><Padlock color="var(--art-blue)" /></g></Tile></Item>
      <Item x={366} y={292} s={0.8} d={14} delay={1}><Heart /></Item>
      <Item x={60} y={72} s={0.7} d={-12} delay={3}><Star color="var(--art-clay)" /></Item>
      <Item x={132} y={48} d={10} delay={2}><Dot color="var(--art-sun)" r={13} /></Item>
      <Item x={40} y={410} d={-10} delay={3.5}><Dot color="var(--art-sky)" r={15} /></Item>
      <Item x={196} y={360} s={0.8} d={18} delay={4}><Spark /></Item>
      <Item x={166} y={560} s={0.9} d={12} delay={2}><Star /></Item>
      <Item x={378} y={560} d={-16} delay={1}><Dot color="var(--art-leaf)" r={17} /></Item>
    </svg>
  );
}
export function HeroRow() {
  return (
    <svg className="scene" viewBox="0 0 440 130" aria-hidden="true">
      <Item x={54} y={68} d={5}><Coin r={42} /></Item>
      <Item x={160} y={70} r={-4} s={1.1} d={-6} delay={1}><Heart /></Item>
      <Item x={272} y={68} s={0.52} r={-5} d={4} delay={2}><Pip mood="open" pose="rest" /></Item>
      <Item x={388} y={74} s={0.75} r={6} d={-5} delay={3}><Fern mood="happy" /></Item>
    </svg>
  );
}
export function RestScene({ frozen }: { frozen: boolean }) {
  return (
    <svg className="scene" viewBox="0 0 520 480" aria-hidden="true" data-frozen={frozen}>
      <ellipse className="shade" cx="260" cy="440" rx="170" ry="16" fill="var(--art-sky)" fillOpacity=".4" />
      <path d="M190 440a26 26 0 0 1 52 0zM232 440a34 34 0 0 1 68 0zM292 440a20 20 0 0 1 40 0z" fill="#555" />
      <Item x={260} y={192} s={1.3} d={6} still><g className="levitate"><Pip mood="asleep" pose="rest" /></g></Item>
      <Item x={56} y={210} r={-8} s={1.1} d={-14} delay={1}><Padlock color="var(--art-sky)" /></Item>
      <Item x={76} y={78} d={16} delay={2}><Tick color="var(--art-sky)" /></Item>
      <Item x={462} y={92} r={8} d={14} delay={3}><Coin r={32} /></Item>
      <Item x={472} y={236} d={-12} delay={1.5}><Star color="var(--art-sky)" /></Item>
      <Item x={436} y={318} s={0.7} d={10} delay={2.5}><Spark color="var(--art-sky)" /></Item>
    </svg>
  );
}
export function Garden() {
  return (
    <svg className="scene" viewBox="0 0 620 250" aria-hidden="true">
      <path className="trail" d="M70 90Q190 130 300 70T440 130" fill="none" stroke="var(--art-clay)" strokeOpacity=".6" strokeWidth="5" strokeLinecap="round" />
      <path d="M176 90V200M330 150v55" stroke="var(--art-leaf-deep)" strokeWidth="11" strokeLinecap="round" />
      <path d="M190 204a24 24 0 0 1 14-44 38 38 0 0 1 70-6 26 26 0 0 1 28 50z" fill="var(--art-leaf-deep)" />
      <g className="sway"><Item x={176} y={84} s={1.35} d={5} still><Flower /></Item></g>
      <g className="sway sway--late"><Item x={330} y={144} s={0.85} d={-5} still><Flower color="var(--art-sky)" eye="var(--art-sun)" /></Item></g>
      <path d="M52 224a26 26 0 0 1 4-52 52 52 0 0 1 98-10 32 32 0 0 1 46 62z" fill="var(--art-leaf)" />
      <g className="bee"><Item x={0} y={0} d={0} delay={1}><Bee /></Item></g>
      <ellipse cx="506" cy="222" rx="104" ry="15" fill="var(--art-leaf)" />
      <Item x={506} y={136} s={0.86} d={2} still><Pip pose="sit" /></Item>
      <Item x={394} y={46} s={0.7} d={12} delay={3}><Star /></Item><Item x={352} y={40} s={0.5} d={-8} delay={1}><Spark color="var(--art-clay)" /></Item>
    </svg>
  );
}
