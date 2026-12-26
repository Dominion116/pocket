/** Small pictures for people, places and money. They are drawn for small sizes, so they stay still and have few details. */
import type { CSSProperties, ReactNode } from 'react';
import { Book } from './art';
import { Brand } from './brands';

const ink = 'var(--art-ink)';
/** Two eyes and a smile that can still be seen at 24 pixels. */
function Look({ y = 0, size = 1 }: { y?: number; size?: number }) {
  return (
    <g transform={`translate(0 ${y}) scale(${size})`}>
      <ellipse cx="-12" rx="5" ry="6.5" fill={ink} /><ellipse cx="12" rx="5" ry="6.5" fill={ink} />
      <path d="M-8 11q8 9 16 0" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}
const ring = (n: number, r: number, size: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return <circle key={i} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={size} />; });

const people = {
  pip: { name: 'Pip the pocket', back: '#fff1d6', art: <><circle cx="11" cy="-29" r="12" fill="var(--art-sun)" /><path d="M-26-22H26V14L0 32-26 14z" fill="var(--art-sky)" stroke="var(--art-sky)" strokeWidth="14" strokeLinejoin="round" /><path d="M-26-22H26V14L0 32-26 14z" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2.5" strokeDasharray="5 5" /><Look y={-3} /></> },
  penny: { name: 'Penny the coin', back: '#dff1ff', art: <><circle cx="4" cy="2" r="34" fill="var(--art-amber)" /><circle r="34" fill="var(--art-sun)" /><path d="M-30-14L14 30" stroke="#fff" strokeOpacity=".45" strokeWidth="8" /><Look y={-2} /></> },
  fern: { name: 'Fern the sprout', back: '#ffe8e2', art: <><path d="M0-22v-8" stroke="var(--art-leaf-deep)" strokeWidth="6" /><path d="M0-26q-3-18-24-16 1 18 24 16zM0-28q3-16 20-15-1 16-20 15z" fill="var(--art-leaf-deep)" /><path d="M-34 8C-34-14-19-24 0-24S34-14 34 8 19 36 0 36-34 30-34 8z" fill="var(--art-leaf)" /><Look y={5} /></> },
  ruby: { name: 'Ruby the rosette', back: '#d9f7e5', art: <><g fill="#ff7a5c">{ring(8, 24, 13)}<circle r="28" /></g><circle r="24" fill="#ffb39c" /><Look y={-2} size={0.95} /></> },
  bloom: { name: 'Bloom the flower', back: '#ece9ff', art: <><g fill="#fff">{ring(6, 23, 15)}</g><circle r="24" fill="var(--art-sun)" /><Look y={-2} size={0.9} /></> },
  buzz: { name: 'Buzz the bee', back: '#cdeeff', art: <><ellipse cx="-14" cy="-27" rx="11" ry="15" fill="#fff" transform="rotate(-24 -14 -27)" /><ellipse cx="14" cy="-27" rx="11" ry="15" fill="#fff" transform="rotate(24 14 -27)" /><circle cy="6" r="30" fill="var(--art-sun)" /><path d="M-26 21q26 12 52 0M-18 30q18 8 36 0" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" /><Look y={-2} size={0.95} /></> },
  beat: { name: 'Beat the heart', back: '#fff1d6', art: <><path d="M0 32C-46 6-36-28-14-28-4-28 0-19 0-17 0-19 4-28 14-28 36-28 46 6 0 32z" fill="#ff8a8a" stroke="#ff8a8a" strokeWidth="9" strokeLinejoin="round" /><Look y={-6} size={0.95} /></> },
  twinkle: { name: 'Twinkle the star', back: '#dcd6ff', art: <><path d="M0-34L10-12 34-9 17 9 21 32 0 21-21 32-17 9-34-9-10-12z" fill="var(--art-sun)" stroke="var(--art-sun)" strokeWidth="10" strokeLinejoin="round" /><Look y={0} size={0.85} /></> },
} satisfies Record<string, { name: string; back: string; art: ReactNode }>;
export type FaceName = keyof typeof people;
export const faceNames = Object.keys(people) as FaceName[];

const usual: Record<string, FaceName> = { ngozi: 'ruby', amara: 'pip', tobi: 'fern', kofi: 'penny' };
/** Gives a name the same character every time, for people who did not choose one. */
export function faceFor(name: string): FaceName {
  const key = name.trim().toLowerCase();
  return usual[key] ?? faceNames[[...key].reduce((n, c) => (n * 31 + c.codePointAt(0)!) % 9973, 7) % faceNames.length];
}
/** The first character that nobody in the family has yet. */
export const freeFace = (taken: string[]) => faceNames.find((f) => !taken.includes(f)) ?? 'pip';

const dark = '#2f4858';
const places = {
  shop: { back: '#dff1ff', art: <><path d="M-26-4H26V30H-26z" fill="#fff" /><path d="M-32-26H32L36-6H-36z" fill="var(--art-ember)" /><path d="M-18-26h12v20h-14zM6-26h12l2 20H6z" fill="#fff" /><path d="M-36-6a9 9 0 0 0 18 0 9 9 0 0 0 18 0 9 9 0 0 0 18 0 9 9 0 0 0 18 0z" fill="#ff7a5c" /><rect x="-18" y="10" width="16" height="20" rx="2" fill={dark} /><rect x="5" y="10" width="15" height="11" rx="2" fill="var(--art-sky)" /></> },
  food: { back: '#fff1d6', art: <><path d="M-10-34q6 6 0 12M4-36q6 6 0 12" fill="none" stroke="#c8b8a4" strokeWidth="4" strokeLinecap="round" /><path d="M-32-10H32C32 14 18 26 0 26S-32 14-32-10z" fill="var(--art-sky)" /><ellipse cy="-10" rx="32" ry="8" fill="#fff" /><ellipse cy="-10" rx="25" ry="5" fill="var(--art-amber)" /><rect x="-15" y="25" width="30" height="6" rx="3" fill="var(--art-blue)" /></> },
  bakery: { back: '#ffe8e2', art: <><path d="M-34 4c0-18 14-24 34-24S34-14 34 4c0 5-4 7-8 7v13q0 5-5 5h-42q-5 0-5-5V11c-4 0-8-2-8-7z" fill="#e5a05a" /><path d="M-14-8l5 12M2-10l5 12M17-8l5 12" stroke="#fff4e0" strokeWidth="5" strokeLinecap="round" /></> },
  bus: { back: '#d9f7e5', art: <><rect x="-34" y="-26" width="68" height="46" rx="10" fill="var(--art-sun)" /><path d="M-27-17h17v15h-17zM-5-17h14v15H-5zM14-17h13v15H14z" fill="#fff" /><path d="M-34 5h68" stroke="var(--art-ember)" strokeWidth="5" /><circle cx="-17" cy="22" r="8" fill={dark} /><circle cx="17" cy="22" r="8" fill={dark} /></> },
  book: { back: '#ece9ff', art: <g transform="scale(.86)"><Book /></g> },
  play: { back: '#dff1ff', art: <><rect x="-34" y="-18" width="68" height="40" rx="19" fill="#8b7bff" /><path d="M-19-6v16M-27 2h16" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><circle cx="14" cy="8" r="5" fill="var(--art-sun)" /><circle cx="24" cy="-4" r="5" fill="#ff8a8a" /></> },
} satisfies Record<string, { back: string; art: ReactNode }>;
type PlaceName = keyof typeof places;

const clues: [RegExp, PlaceName][] = [
  [/\b(baker|bread|cake)/, 'bakery'], [/\b(canteen|lunch|food|caf|kitchen|restaurant|snack|pizza|buka)/, 'food'],
  [/\b(bus|taxi|train|tram|transport|fare)/, 'bus'], [/\b(book|librar|school|stationer|pens?\b|art\b)/, 'book'],
  [/\b(game|toy|arcade|sport|cinema|club)/, 'play'], [/\b(shop|store|market|kiosk|mall|super)/, 'shop'],
];
/** Finds a picture for a payee. A single ordinary word is probably a person, and everything else is a shop. */
export function placeFor(name: string): PlaceName | null {
  const key = name.trim().toLowerCase();
  const found = clues.find(([word]) => word.test(key));
  if (found) return found[1];
  return /^\p{L}[\p{L}'’-]*$/u.test(key) ? null : 'shop';
}

const Circle = ({ back, size, children }: { back: string; size: number; children: ReactNode }) => (
  <span className="avatar" style={{ '--size': `${size}px`, background: back } as CSSProperties} aria-hidden="true"><svg viewBox="-50 -50 100 100">{children}</svg></span>
);
/** The character of somebody in the family. */
export function Avatar({ name, face, size = 40 }: { name: string; face?: string; size?: number }) {
  const p = people[face && face in people ? (face as FaceName) : faceFor(name)];
  return <Circle back={p.back} size={size}>{p.art}</Circle>;
}
/** The picture of a payee, who can be a person or a place. */
export function Payee({ name, size = 40 }: { name: string; size?: number }) {
  const place = placeFor(name);
  if (!place) return <Avatar name={name} size={size} />;
  return <Circle back={places[place].back} size={size}>{places[place].art}</Circle>;
}

/** Lets a parent choose a character. */
export function FacePicker({ value, onChange, label = 'Choose a character' }: { value: string; onChange: (face: FaceName) => void; label?: string }) {
  return (
    <fieldset className="faces"><legend>{label}</legend><div>{faceNames.map((f) => (
      <button type="button" key={f} aria-label={people[f].name} aria-pressed={value === f} onClick={() => onChange(f)}><Avatar name={f} face={f} size={48} /></button>))}</div></fieldset>
  );
}

/** A Pocket coin, for large amounts. */
export const PocketCoin = ({ size = 36 }: { size?: number }) => (
  <svg className="coin" width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true"><circle cx="4" cy="3" r="43" fill="var(--art-amber)" /><circle r="43" fill="var(--art-sun)" /><circle r="34" fill="none" stroke="var(--art-amber)" strokeWidth="4" /><path d="M-16-15H16V7L0 18-16 7z" fill="#fff" stroke="#fff" strokeWidth="7" strokeLinejoin="round" /><path d="M-9-6H9" stroke="var(--art-amber)" strokeWidth="5" strokeLinecap="round" strokeDasharray="4 7" /></svg>
);
/** The mark beside a large amount: the USDC logo for a family that uses USDC, and a Pocket coin for pretend money. */
export const MoneyMark = ({ usdc }: { usdc?: boolean }) => (usdc ? <Brand name="usdc" size={36} /> : <PocketCoin />);
/** A jar that fills up as a goal gets closer. `part` goes from 0 to 1. */
export function SavingsJar({ part, size = 64 }: { part: number; size?: number }) {
  const level = 40 - Math.max(0, Math.min(1, part)) * 58;
  return (
    <svg className="coin" width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      <path d="M-30-20q0-8 8-8h44q8 0 8 8v50q0 12-12 12h-36q-12 0-12-12z" fill="#eaf7ff" />
      {part > 0 && <><path d={`M-28 ${level}q14-6 28 0t28 0V30q0 10-10 10h-36q-10 0-10-10z`} fill="var(--art-sun)" /><circle cx="-10" cy="28" r="6" fill="var(--art-amber)" /><circle cx="11" cy="31" r="5" fill="var(--art-amber)" /></>}
      <path d="M-30-20q0-8 8-8h44q8 0 8 8v50q0 12-12 12h-36q-12 0-12-12z" fill="none" stroke="#a9dcf7" strokeWidth="4" /><rect x="-27" y="-43" width="54" height="15" rx="6" fill="var(--art-sky)" />
    </svg>
  );
}
