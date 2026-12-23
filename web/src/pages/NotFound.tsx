import { Footer, Header } from '../components/chrome';
import { hop, Pip, useScene } from '../components/art';
import { ButtonLink } from '../components/ui';
export function NotFound() {
  const scene = useScene<HTMLElement>();
  return <><Header /><main className="container lost" id="main" tabIndex={-1} ref={scene}><svg className="scene" viewBox="-150 -140 300 310" aria-hidden="true"><g className="poke" onPointerDown={(e) => hop(e.currentTarget)}><Pip /></g></svg><h1 className="display-md">Pip could not find that page.</h1><p className="lede">The address may be wrong, or the page may have moved.</p><ButtonLink href="/">Go to the home page</ButtonLink></main><Footer /></>;
}
