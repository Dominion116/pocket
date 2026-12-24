import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Footer, Header } from '../components/chrome';
import { Icon } from '../components/ui';
import { docHref, docs, type Doc } from '../docs-content';

const anchor = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');
function Code({ name, code }: { name: string; code: string }) {
  const [state, setState] = useState('Copy');
  const copy = async () => { try { await navigator.clipboard.writeText(code); setState('Copied'); } catch { setState('Select the text to copy it'); } setTimeout(() => setState('Copy'), 2000); };
  return <div className="code"><div className="code__bar"><span>{name}</span><button type="button" onClick={copy} aria-live="polite">{state}</button></div><pre tabIndex={0}><code>{code}</code></pre></div>;
}
function Body({ b }: { b: Doc['sections'][number]['body'][number] }): ReactNode {
  if ('p' in b) return <p>{b.p}</p>;
  if ('code' in b) return <Code {...b} />;
  if ('note' in b) return <div className="callout" data-warn={b.warn}><Icon name="help" /><p>{b.note}</p></div>;
  if ('list' in b) { const items = b.list.map((x, i) => <li key={i}>{x}</li>); return b.ordered ? <ol>{items}</ol> : <ul>{items}</ul>; }
  return <div className="table"><table><thead><tr>{b.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table></div>;
}
export function Docs() {
  const slug = location.pathname.replace(/^\/docs\/?/, '').replace(/\/(index\.html)?$/, '');
  const at = Math.max(0, docs.findIndex((d) => d.slug === slug));
  const doc = docs[at];
  const nav = useRef<HTMLDetailsElement>(null);
  const [find, setFind] = useState('');
  const [here, setHere] = useState(anchor(doc.sections[0].title));
  useEffect(() => {
    const wide = matchMedia('(min-width: 900px)');
    const sync = () => { if (nav.current) nav.current.open = wide.matches; };
    sync(); wide.addEventListener('change', sync);
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setHere(e.target.id)), { rootMargin: '-90px 0px -65%' });
    document.querySelectorAll('.article h2[id]').forEach((h) => io.observe(h));
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    return () => { wide.removeEventListener('change', sync); io.disconnect(); };
  }, []);
  const q = find.trim().toLowerCase();
  const shown = docs.filter((d) => !q || [d.title, d.lede, ...d.sections.map((x) => x.title)].join(' ').toLowerCase().includes(q));
  const prev = docs[at - 1], next = docs[at + 1];
  return (
    <><Header /><div className="container docs">
      <details className="docs__nav" ref={nav}><summary>Browse the docs<Icon name="chevron" /></summary>
        <div className="field" role="search"><label htmlFor="find">Find a page</label><input id="find" type="search" value={find} onChange={(e) => setFind(e.target.value)} /></div>
        <nav aria-label="Docs">{[...new Set(shown.map((d) => d.group))].map((g) => <Fragment key={g}><h2>{g}</h2><ul>{shown.filter((d) => d.group === g).map((d) => <li key={d.slug}><a href={docHref(d)} aria-current={d === doc ? 'page' : undefined}>{d.title}</a></li>)}</ul></Fragment>)}</nav>
        <p className="small subtle" role="status" style={{ padding: 12 }}>{shown.length ? '' : 'No page matches that. Try a shorter word.'}</p></details>
      <main className="article" id="main" tabIndex={-1}><header><p className="small subtle">{doc.group}</p><h1>{doc.title}</h1><p className="lede" style={{ margin: 0 }}>{doc.lede}</p></header>
        {doc.sections.map((s) => <section key={s.title}><h2 id={anchor(s.title)}>{s.title}</h2>{s.body.map((b, i) => <Body b={b} key={i} />)}</section>)}
        <nav className="turn" aria-label="Other pages">{prev && <a href={docHref(prev)}><small>Previous page</small>{prev.title}</a>}{next && <a href={docHref(next)}><small>Next page</small>{next.title}</a>}</nav></main>
      <aside className="docs__toc"><h2>On this page</h2><ul>{doc.sections.map((s) => <li key={s.title}><a href={`#${anchor(s.title)}`} aria-current={here === anchor(s.title) || undefined}>{s.title}</a></li>)}</ul></aside>
    </div><Footer /></>
  );
}
