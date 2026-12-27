import { Footer, Header } from '../components/chrome';

type Part = [string, string[], string[]?];
const pages: Record<'privacy' | 'terms', { title: string; lede: string; parts: Part[] }> = {
  privacy: { title: 'Privacy policy', lede: 'Pocket is a preview, and it is built to know as little about you as possible.', parts: [
    ['What this policy covers', ['This policy covers the Pocket website, its docs and the preview app. It describes how they work today, while Pocket uses only testnet USDC and pretend money.']],
    ['What we collect', ['Pocket does not ask for an email address or a password. The site has no advertising, no analytics and no tracking cookies.']],
    ['What stays in your browser', ['The preview saves the family you create so that it is still there when you return. This includes the names, ages, amounts and activity that you enter.', 'That information is kept in your browser’s local storage. If you use only the browser preview, it is not sent to us.']],
    ['Families on the Stellar test network', ['When you open a demo family or create your own, the app uses contracts on the public Stellar test network. Payments, amounts, addresses, public keys, and the names of chores and savings goals are recorded there. Anybody can read them, and we cannot remove them. The names of parents, children and payees are never written there.', 'Those names, together with ages, characters and payment requests, are kept in a notebook that is encrypted in your browser. Our server stores the encrypted text and cannot read it. The notebook is deleted after 90 days without a change.', 'Your fingerprint or face never leaves your device. The app connects to services run by the Stellar Development Foundation, which receive your IP address. Our server counts recent requests from each IP address to prevent misuse.']],
    ['What our host can see', ['Cloudflare delivers the site and runs our server. Like any web host, Cloudflare processes technical details such as your IP address and browser type in order to send you a page and protect the service.', 'Cloudflare explains how it handles this information in its own privacy policy.']],
    ['Children', ['Pocket is designed for families, so we take extra care with information about children. A parent or guardian should open the preview and set it up.', 'Please use a nickname for your child. You do not need to enter a real name, and personal details should stay out of the names of chores and goals.']],
    ['How to delete your information', ['You can remove everything the preview has saved by clearing the data for this site in your browser settings. The “Reset the preview” button also replaces your family with the sample one. Clearing the data also removes this device’s access to a family on Stellar, so please keep another device that can open it.']],
    ['The passkey test page', ['The page that tests passkeys creates an account on the public Stellar test network. The account address, its public key and the calls you approve are recorded there, and we cannot remove them.', 'Your browser saves the account address and the ID of the passkey, and you can delete both with the button on that page. Your fingerprint or face never leaves your device. The page connects to services run by the Stellar Development Foundation, which receive your IP address.']],
    ['What will change later', ['Pocket does not handle real money yet. We will update this page before that begins.']],
    ['Changes to this policy', ['If this policy changes, we will post the new version here and change the date at the top.']],
  ] },
  terms: { title: 'Terms of service', lede: 'These terms explain what you can expect from the Pocket preview.', parts: [
    ['Agreeing to these terms', ['By using this website or the preview app, you agree to these terms. If you do not agree with them, please do not use Pocket.']],
    ['What the preview is', ['Pocket is an unfinished project that shows how a family wallet could work. It uses USDC on the Stellar test network and pretend money in the browser. Neither has any real value, and neither can be exchanged for real money.', 'Pocket is not a bank, and the preview does not provide a financial service.']],
    ['Who can use it', ['A parent or guardian should set up the preview and stay involved while a child uses it.']],
    ['Using it fairly', ['We ask everybody to follow a few rules.'], ['You must not use Pocket to break the law or to harm anybody.', 'You must not try to disrupt the site or get around its security.', 'You must not present testnet USDC or pretend money as real money.', 'You must not send real money to any address because of something you saw in the preview.']],
    ['Lessons are for learning', ['The money lessons explain general ideas. They are not financial advice, and they do not take your own situation into account.']],
    ['Saved information', ['Pocket keeps its information, and the way into a family on Stellar, in your browser. Both can be lost if you clear your browser or change devices, and we cannot recover them. The Stellar test network is also wiped from time to time.']],
    ['Names and logos of others', ['Stellar, USDC, GitHub, X, Cloudflare and the other names and logos on this site belong to their owners. We show them to say which products Pocket uses or mentions. It does not mean that their owners support Pocket.']],
    ['No promises about the service', ['The preview is offered as it is. We may change it, pause it or remove it at any time, and we cannot promise that it will always work without errors.']],
    ['Our responsibility', ['As far as the law allows, we are not responsible for losses that come from using the preview. Nothing in these terms removes a right that the law gives you.']],
    ['Changes to these terms', ['If these terms change, we will post the new version here and change the date at the top. New terms will be published before Pocket handles real money.']],
  ] },
};
export function Legal() {
  const page = pages[location.pathname.startsWith('/terms') ? 'terms' : 'privacy'];
  return <><Header /><main className="container" id="main" tabIndex={-1}><article className="article legal"><header><p className="small subtle">This page was last updated on December 26, 2026.</p><h1>{page.title}</h1><p className="lede" style={{ margin: 0 }}>{page.lede}</p></header>
    {page.parts.map(([t, ps, list]) => <section key={t}><h2>{t}</h2>{ps.map((p) => <p key={p}>{p}</p>)}{list && <ul>{list.map((l) => <li key={l}>{l}</li>)}</ul>}</section>)}</article></main><Footer /></>;
}
