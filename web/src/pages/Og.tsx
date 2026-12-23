import { Coin, Fern, Heart, Penny, Pip, Ruby, Spark, Star } from '../components/art';
/** This page is the source of public/og.png. Open it at 1200 by 630 and take a screenshot to export it again. */
export function Og() {
  return (
    <main style={{ position: 'relative', width: 1200, height: 630, overflow: 'hidden', background: '#fff' }}>
      <svg className="scene" width="1200" height="630" viewBox="0 0 1200 630" style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
        <circle cx="1040" cy="130" r="120" fill="var(--art-sand)" /><circle cx="740" cy="520" r="110" fill="var(--art-sand)" /><circle cx="1120" cy="500" r="120" fill="var(--art-sand)" />
        <g transform="translate(900 290) rotate(-4) scale(1.5)"><Pip /></g><g transform="translate(1110 160) rotate(8)"><Ruby /></g><g transform="translate(1108 470) scale(.95)"><Fern mood="happy" /></g><g transform="translate(676 520) scale(.85)"><Penny /></g>
        <g transform="translate(694 120)"><Coin r={36} /></g><g transform="translate(664 330) rotate(-10) scale(.9)"><Heart /></g><g transform="translate(790 58)"><Star /></g><g transform="translate(1144 320)"><Spark /></g><g transform="translate(588 250)"><Spark color="var(--art-sky)" /></g>
      </svg>
      <div style={{ position: 'absolute', left: 72, top: 64, bottom: 64, width: 540, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <svg width="250" height="64" viewBox="0 0 250 64" aria-hidden="true"><path d="M12 12h40v26L32 53 12 38z" fill="none" stroke="#111" strokeWidth="8" strokeLinejoin="round" /><path d="M22 25h20" stroke="#111" strokeWidth="5.5" strokeDasharray="5 8" strokeLinecap="round" /><text x="72" y="46" fontSize="42" fontWeight="600" letterSpacing="-1.7" fill="#111" fontFamily="var(--font-display)">Pocket</text></svg>
        <div><h1 style={{ font: '500 78px/80px var(--font-display)', letterSpacing: '-.04em', color: '#111', textWrap: 'initial' }}>Give your child their first wallet.</h1><p style={{ marginTop: 28, fontSize: 29, lineHeight: '41px', color: '#555', maxWidth: 480 }}>Children earn, save and spend. Parents set the limits.</p></div>
      </div>
    </main>
  );
}
