import { Footer, Header } from '../components/chrome';

type Part = [string, string[], string[]?];
const pages: Record<'privacy' | 'terms', { title: string; lede: string; parts: Part[] }> = {
  privacy: { title: 'Privacy policy', lede: 'Pocket is a preview, and it is built to know as little about you as possible.', parts: [
    ['What this policy covers', ['This policy covers the Pocket website, its docs and the preview app. It describes how they work today, before the finished wallet is released.']],
    ['What we collect', ['Pocket does not ask you to create an account. The site has no advertising, no analytics and no tracking cookies.']],
    ['What stays in your browser', ['The preview saves the family you create so that it is still there when you return. This includes the names, ages, amounts and activity that you enter.', 'That information is kept in your browser’s local storage. It is not sent to us, and we cannot see it.']],
    ['What our host can see', ['The site is delivered by Cloudflare. Like any web host, Cloudflare processes technical details such as your IP address and browser type in order to send you a page and protect the service.', 'Cloudflare explains how it handles this information in its own privacy policy.']],
    ['Children', ['Pocket is designed for families, so we take extra care with information about children. A parent or guardian should open the preview and set it up.', 'Please use a nickname for your child in the preview. You do not need to enter a real name.']],
    ['How to delete your information', ['You can remove everything the preview has saved by clearing the data for this site in your browser settings. The “Reset the preview” button also replaces your family with the sample one.']],
    ['The passkey test page', ['The page that tests passkeys creates an account on the public Stellar test network. The account address, its public key and the calls you approve are recorded there, and we cannot remove them.', 'Your browser saves the account address and the ID of the passkey, and you can delete both with the button on that page. Your fingerprint or face never leaves your device. The page connects to services run by the Stellar Development Foundation, which receive your IP address.']],
    ['What will change later', ['The finished wallet will record payments on the Stellar network, and those records will be public and permanent. They will include the names of chores and savings goals, but not the name of a child. It will also use passkeys, which keep your fingerprint or face on your own device.', 'We will update this page before any of that begins.']],
    ['Changes to this policy', ['If this policy changes, we will post the new version here and change the date at the top.']],
  ] },
  terms: { title: 'Terms of service', lede: 'These terms explain what you can expect from the Pocket preview.', parts: [
    ['Agreeing to these terms', ['By using this website or the preview app, you agree to these terms. If you do not agree with them, please do not use Pocket.']],
    ['What the preview is', ['Pocket is an unfinished project that shows how a family wallet could work. It uses test money, which has no value and cannot be exchanged for real money.', 'Pocket is not a bank, and the preview does not provide a financial service.']],
    ['Who can use it', ['A parent or guardian should set up the preview and stay involved while a child uses it.']],
    ['Using it fairly', ['We ask everybody to follow a few rules.'], ['You must not use Pocket to break the law or to harm anybody.', 'You must not try to disrupt the site or get around its security.', 'You must not present test money as real money.', 'You must not send real money to any address because of something you saw in the preview.']],
    ['Lessons are for learning', ['The money lessons explain general ideas. They are not financial advice, and they do not take your own situation into account.']],
    ['Saved information', ['The preview keeps its information in your browser. It can be lost if you clear your browser or change devices, and we cannot recover it.']],
    ['No promises about the service', ['The preview is offered as it is. We may change it, pause it or remove it at any time, and we cannot promise that it will always work without errors.']],
    ['Our responsibility', ['As far as the law allows, we are not responsible for losses that come from using the preview. Nothing in these terms removes a right that the law gives you.']],
    ['Changes to these terms', ['If these terms change, we will post the new version here and change the date at the top. New terms will be published before Pocket handles real money.']],
  ] },
};
export function Legal() {
  const page = pages[location.pathname.startsWith('/terms') ? 'terms' : 'privacy'];
  return <><Header /><main className="container" id="main" tabIndex={-1}><article className="article legal"><header><p className="small subtle">This page was last updated on December 24, 2026.</p><h1>{page.title}</h1><p className="lede" style={{ margin: 0 }}>{page.lede}</p></header>
    {page.parts.map(([t, ps, list]) => <section key={t}><h2>{t}</h2>{ps.map((p) => <p key={p}>{p}</p>)}{list && <ul>{list.map((l) => <li key={l}>{l}</li>)}</ul>}</section>)}</article></main><Footer /></>;
}
