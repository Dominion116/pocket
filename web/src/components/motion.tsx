import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { calm } from './art';
import { Icon } from './ui';

/* One switch pauses every animation on the page. */
let paused = false;
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
function setPaused(value: boolean) {
  paused = value;
  document.documentElement.dataset.motion = value ? 'paused' : 'playing';
  listeners.forEach((f) => f());
}
export function PauseButton() {
  const off = useSyncExternalStore(subscribe, () => paused);
  return <button type="button" className="pause" aria-label={off ? 'Play the animations' : 'Pause the animations'} onClick={() => setPaused(!off)}><Icon name={off ? 'play' : 'pause'} /></button>;
}

/** The hand acts out a demo. It presses the same buttons that a visitor would press. */
export type Hand = {
  wait: (ms: number) => Promise<void>;
  tap: (label: string) => Promise<boolean>;
  scroll: (selector: string, by: number) => Promise<void>;
};
type Options = { hold?: RefObject<HTMLElement | null>; onHold?: () => void };
const STOP = Symbol('stop');

/** Plays a script in a loop while the element is on screen. It stops as soon as a visitor takes over. */
export function useAuto(scope: RefObject<HTMLElement | null>, run: (hand: Hand) => Promise<void>, { hold, onHold }: Options = {}) {
  const latest = useRef({ run, onHold });
  latest.current = { run, onHold };
  useEffect(() => {
    const root = scope.current;
    if (!root || calm()) return;
    const area = hold?.current ?? root;
    const ghost = root.querySelector<HTMLElement>(':scope > .ghost');
    let seen = false, held = false, holdTimer = 0, stop: (() => void) | null = null;
    let at: { x: number; y: number } | null = null, mouse = { x: -1, y: -1 };

    // Screen readers should only hear changes that a person makes.
    const hush = (on: boolean) => root.querySelectorAll<HTMLElement>('[role="status"], [aria-live]').forEach((el) => {
      if (on) { el.dataset.live = el.getAttribute('aria-live') ?? ''; el.setAttribute('aria-live', 'off'); }
      else if (el.dataset.live !== undefined) { if (el.dataset.live) el.setAttribute('aria-live', el.dataset.live); else el.removeAttribute('aria-live'); delete el.dataset.live; }
    });
    const show = (on: boolean) => { if (ghost) ghost.dataset.on = String(on); };
    const begin = () => {
      let dead = false;
      const pending = new Map<number, (why: unknown) => void>();
      stop = () => { dead = true; stop = null; pending.forEach((no, t) => { clearTimeout(t); no(STOP); }); pending.clear(); show(false); hush(false); };
      const wait = (ms: number) => new Promise<void>((yes, no) => {
        if (dead) return no(STOP);
        const t = window.setTimeout(() => { pending.delete(t); yes(); }, ms);
        pending.set(t, no);
      });
      const move = async (x: number, y: number, ms: number) => {
        if (!ghost) return;
        const from = at ?? { x: x + 36, y: y + 56 }; // The first tap comes in from close by.
        at = { x, y };
        ghost.style.translate = `${x}px ${y}px`;
        ghost.animate([{ translate: `${from.x}px ${from.y}px` }, { translate: `${x}px ${y}px` }], { duration: ms, easing: 'cubic-bezier(.4,0,.2,1)' });
        await wait(ms);
      };
      const centre = (el: Element) => { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(); return { x: a.x - b.x + a.width / 2, y: a.y - b.y + a.height / 2 }; };
      const hand: Hand = {
        wait,
        tap: async (label) => {
          const find = () => [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => !b.disabled && (b.getAttribute('aria-label') ?? b.textContent ?? '').startsWith(label));
          const target = find();
          if (!target) return false;
          const p = centre(target);
          show(true);
          await move(p.x, p.y, 480);
          const button = find();
          if (!button) return false;
          if (ghost) ghost.dataset.press = 'true';
          button.dataset.tapped = 'true';
          try { await wait(150); } finally { delete button.dataset.tapped; if (ghost) delete ghost.dataset.press; }
          button.click();
          await wait(260);
          show(false);
          return true;
        },
        scroll: async (selector, by) => {
          const box = root.querySelector<HTMLElement>(selector);
          if (!box) return;
          const p = centre(box);
          show(true);
          await move(p.x, p.y + Math.sign(by) * 60, 380);
          if (ghost) ghost.dataset.press = 'true';
          box.scrollBy({ top: by, behavior: 'smooth' });
          try { await move(p.x, p.y - Math.sign(by) * 60, 560); } finally { if (ghost) delete ghost.dataset.press; }
          show(false);
          await wait(300);
        },
      };
      hush(true);
      void (async () => {
        try { while (!dead) { await latest.current.run(hand); await wait(700); } } catch (why) { if (why !== STOP) throw why; }
      })();
    };
    const sync = () => {
      const go = seen && !held && !paused && !document.hidden;
      if (go && !stop) begin();
      else if (!go) stop?.();
    };
    const take = (ms: number) => {
      if (!held && stop) latest.current.onHold?.();
      held = true;
      clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => { held = false; sync(); }, ms);
      sync();
    };
    const press = (e: Event) => { if (e.isTrusted) take(12000); };
    // Scrolling can move the page under a still mouse, so only a real movement counts.
    const hover = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const moved = mouse.x >= 0 && Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) > 3;
      mouse = { x: e.clientX, y: e.clientY };
      if (moved && area.contains(e.target as Node)) take(held ? 6000 : 3000);
    };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.35 });
    io.observe(root);
    const off = subscribe(sync);
    area.addEventListener('pointerdown', press);
    area.addEventListener('keydown', press);
    window.addEventListener('pointermove', hover, { passive: true });
    document.addEventListener('visibilitychange', sync);
    return () => {
      seen = false; stop?.(); io.disconnect(); off(); clearTimeout(holdTimer);
      area.removeEventListener('pointerdown', press);
      area.removeEventListener('keydown', press);
      window.removeEventListener('pointermove', hover);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
}

/** A box that plays its own demo with a visible finger. */
export function Stage({ run, className = '', children, ...options }: Options & { run: (hand: Hand) => Promise<void>; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useAuto(ref, run, options);
  return <div className={`stage ${className}`} ref={ref}>{children}<span className="ghost" aria-hidden="true" /></div>;
}

/** Changes one label into another. Words that appear in both slide to their new place, and new words fade in. */
export function Morph({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const old = useRef(new Map<string, number>());
  const words = text.split(' ');
  useLayoutEffect(() => {
    const root = ref.current!;
    const middle = root.offsetWidth / 2;
    const now = new Map<string, number>();
    [...root.children].forEach((node) => {
      const el = node as HTMLElement;
      const key = el.textContent!.trim().toLowerCase();
      const x = el.offsetLeft - middle;
      now.set(key, x);
      if (!old.current.size || calm()) return;
      const from = old.current.get(key);
      el.animate(from === undefined
        ? [{ opacity: 0, filter: 'blur(4px)', transform: 'translateY(8px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }]
        : [{ transform: `translateX(${from - x}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.23,1,.32,1)' });
    });
    old.current = now;
  }, [text]);
  return <span className="morph" ref={ref}>{words.map((w, i) => <span key={`${w}-${i}`}>{w}{i < words.length - 1 ? '\u00a0' : ''}</span>)}</span>;
}
