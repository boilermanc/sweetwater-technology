import { useCallback, useRef, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { BookingSecurity } from '../components/BookingSecurity';
import { submitRequest } from '../lib/aiHelp';
import { HOME_CONTACT_ENDPOINT } from '../lib/contactEndpoint';
import { READINESS_CHECKLIST } from '../resources';

const sections = [
  {
    title: 'Catch every lead',
    items: [
      'We reply to every new inquiry the same day',
      'Missed calls get a text or a call back',
      'We follow up on quotes that go quiet',
      'We know where our last 10 customers came from',
    ],
    quickWin: 'Send your own website form a test message and call your own number after hours. See what a customer gets.',
  },
  {
    title: 'Get found when customers ask AI',
    items: [
      'Our website says what we do, who we serve, where we are, and how to reach us',
      'Our name, phone, and hours match everywhere online',
      'We have recent reviews, and we’ve answered them',
      'Our website is easy to use on a phone',
    ],
    quickWin: 'Ask ChatGPT for the “best [your service] in [your town]” and see who comes up.',
    link: <a className="mt-2 inline-flex min-h-11 items-center font-semibold text-blue-700 underline underline-offset-4" href="/ai-visibility-checker/">Try our free AI Visibility Checker</a>,
  },
  {
    title: 'Put AI to work on one job',
    items: [
      'AI helps with at least one task we do every week',
      'The steps for that task are written down',
      'A person checks AI’s work before a customer sees it',
      'I know which AI tools my team uses',
    ],
    quickWin: 'List five tasks that only live in someone’s head. Try AI on the most repetitive one.',
  },
  {
    title: 'Spot the scam that looks real',
    items: [
      'If anyone asks to change payment details, we call back on a number we already have',
      'Two-step login is on for email, banking, and payroll',
      'We’ve tested that our backups work',
      'More than one trusted person can get into our website and key accounts',
    ],
    quickWin: 'Give your team the call-back rule today. It takes one minute and costs nothing.',
  },
  {
    title: 'Do more with the same people',
    items: [
      'Quotes and follow-ups start from a template',
      'A new hire could start from written instructions',
      'If our busiest person were out for a week, we know what would stall',
      'We have a busy-season plan that doesn’t depend on hiring',
    ],
    quickWin: 'List every task that would stop if one key person left. Write down the steps for two of them.',
  },
  {
    title: 'Know where customer info lives',
    items: [
      'I can name every place we keep customer information',
      'I know which AI tools can see it',
      'We only collect what we actually use',
      'We’ve checked which state privacy and AI rules apply to us',
    ],
    quickWin: 'Make that list this week. You don’t need a lawyer to start. You need a list.',
  },
];

const total = sections.reduce((sum, section) => sum + section.items.length, 0);
const ranges = [
  { min: 18, max: total, copy: 'You’re in good shape. Pick one weak spot and fix it before spring.' },
  { min: 10, max: 17, copy: 'You have a good start. Look at the boxes you left empty and choose the three that worry you most.' },
  { min: 0, max: 9, copy: 'Don’t panic. Pick one section and do its quick win this week.' },
];

const formEnabled = import.meta.env.VITE_READINESS_CHECKLIST_ENABLED === 'true'
  && Boolean(import.meta.env.VITE_BOOKING_TURNSTILE_SITE_KEY?.trim())
  && HOME_CONTACT_ENDPOINT.startsWith('https://');
const emailLink = 'mailto:team@sweetwater.technology?subject=2027%20Small%20Business%20Readiness%20Checklist';
const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
const heading = 'text-2xl font-black tracking-tight text-slate-900 sm:text-3xl';
const button = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700';
const link = 'inline-flex min-h-11 items-center font-bold text-blue-700 underline underline-offset-4 hover:text-blue-900';
const field = 'mt-2 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 focus:outline-2 focus:outline-offset-2 focus:outline-blue-600';
const optIn = 'mt-0.5 size-5 shrink-0 cursor-pointer accent-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

function Checklist() {
  const [checked, setChecked] = useState(new Set<string>());
  const score = checked.size;

  function update(item: string, selected: boolean) {
    setChecked(current => {
      const next = new Set(current);
      if (selected) next.add(item);
      else next.delete(item);
      return next;
    });
  }

  return <section id="checklist" className="mt-10 scroll-mt-24">
    <p className="text-lg font-semibold text-slate-900">Check every box that’s already true for you. It takes about 15 minutes.</p>
    <div className="sticky top-18 z-10 mt-4 flex items-center gap-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 shadow-sm">
      <p role="status" aria-live="polite" aria-atomic="true" className="font-bold text-blue-950 tabular-nums">{`Your score: ${score} out of ${total}`}</p>
      <div aria-hidden="true" className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-blue-200">
        <div className="h-full rounded-full bg-blue-700" style={{ width: `${score / total * 100}%` }} />
      </div>
    </div>
    {sections.map(({ title, items, quickWin, link }, index) => (
      <div key={title} className="mt-5 rounded-2xl border border-slate-200 bg-white/95 p-5 sm:p-6">
        <fieldset className="min-w-0">
          <legend className="mb-3 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl"><span className="text-blue-700">{index + 1}.</span> {title}</legend>
          {items.map(item => (
            <label key={item} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 leading-7 text-slate-700">
              <input type="checkbox" className="mt-1 size-5 shrink-0 scroll-mt-36 cursor-pointer accent-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                checked={checked.has(item)} onChange={event => update(item, event.target.checked)} />
              {item}
            </label>
          ))}
        </fieldset>
        <p className="mt-3 border-t border-slate-200 pt-4 leading-7 text-slate-700"><strong className="text-blue-800">Quick win:</strong> {quickWin}</p>
        {link}
      </div>
    ))}
    <h2 className={heading + ' mt-10'}>Score ranges</h2>
    <ul className="mt-4 space-y-2">
      {ranges.map(({ min, max, copy }) => {
        const current = score >= min && score <= max;
        return <li key={min} aria-current={current || undefined}
          className={`rounded-xl border-2 p-4 leading-7 ${current ? 'border-blue-700 bg-blue-50 font-medium text-blue-950' : 'border-transparent text-slate-700'}`}>
          <strong>{`${min} to ${max}:`}</strong> {copy}
        </li>;
      })}
    </ul>
  </section>;
}

function ChecklistForm() {
  const [token, setToken] = useState('');
  const [securityKey, setSecurityKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const retry = useRef<{ fingerprint: string; id: string } | null>(null);
  const onToken = useCallback((value: string) => setToken(value), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const fields = new FormData(event.currentTarget);
    const read = (key: string) => String(fields.get(key) ?? '').trim();
    const name = read('firstName');
    const email = read('email').toLowerCase();
    if (!name) { setError('Please enter your first name.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Please enter a valid email address.'); return; }
    if (!token) { setError('Please complete the security check.'); return; }
    const params = new URLSearchParams(window.location.search);
    const campaignValue = (key: string) => params.get(key)?.trim().slice(0, 100);
    const utm = Object.fromEntries(utmKeys.filter(key => params.has(key)).map(key => [key, campaignValue(key)]));
    const payload = {
      event: 'intro_contact_request',
      intent: 'readiness-checklist',
      contact: { name, email },
      context: { business: read('business'), utm, src: campaignValue('src') || undefined },
      consent: { checklistUpdates: fields.has('checklistUpdates'), newsletter: fields.has('newsletter') },
    };
    const fingerprint = JSON.stringify(payload);
    if (retry.current?.fingerprint !== fingerprint) retry.current = { fingerprint, id: crypto.randomUUID() };
    lock.current = true;
    setPending(true);
    setError('');
    try {
      await submitRequest(HOME_CONTACT_ENDPOINT, { ...payload, requestId: retry.current.id, turnstileToken: token });
      setSaved(true);
    } catch {
      setError('We couldn’t confirm your request. Please try again with the same details.');
    } finally {
      lock.current = false;
      setPending(false);
      setToken('');
      setSecurityKey(key => key + 1);
    }
  }

  return <>
    <div role="status" aria-live="polite">
      {saved && <p className="mt-5 rounded-xl bg-blue-100 p-4 font-semibold">Thanks. Your checklist is on its way. If you don’t see it in a few minutes, check your spam folder or email team@sweetwater.technology.</p>}
    </div>
    {!saved && <form method="post" onSubmit={submit} className="mt-6" aria-labelledby="get-checklist-title">
      <fieldset disabled={pending} className="grid min-w-0 gap-5">
        <legend className="sr-only">Checklist delivery details</legend>
        <label className="font-semibold">First name<input className={field} name="firstName" type="text" required maxLength={100} autoComplete="given-name" /></label>
        <label className="font-semibold">Email<input className={field} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
        <label className="font-semibold">Business name <span className="font-normal">(optional)</span><input className={field} name="business" type="text" maxLength={120} autoComplete="organization" /></label>
        <fieldset className="min-w-0 space-y-3">
          <legend className="font-semibold">Optional emails</legend>
          <p className="text-sm text-slate-600">You’ll get the PDF either way. Unsubscribe anytime.</p>
          <label className="flex cursor-pointer items-start gap-3">
            <input className={optIn} name="checklistUpdates" type="checkbox" />
            <span><strong className="block">Send me tips on putting this checklist into action.</strong>
              Get two helpful emails over the next five days, including an invitation to a free consultation.</span>
          </label>
          <label className="flex cursor-pointer items-start gap-3">
            <input className={optIn} name="newsletter" type="checkbox" />
            <span><strong className="block">Subscribe to the Sweetwater Technology newsletter.</strong>
              Get practical AI tips, technology advice and ideas for saving time in your business.</span>
          </label>
        </fieldset>
        <div className="min-w-0 overflow-x-auto"><BookingSecurity key={securityKey} onToken={onToken} action="sweetwater-contact" /></div>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error} You can also email <a className="underline" href={emailLink}>team@sweetwater.technology</a>.</p>}
        <div><button type="submit" disabled={pending || !token} className={button + ' disabled:opacity-60'}>{pending ? 'Sending…' : 'Email me the checklist'}</button></div>
      </fieldset>
      <a className={link + ' mt-2 text-sm'} href="/privacy/">Privacy policy</a>
    </form>}
    <noscript><a className={link} href={emailLink}>Email us for the checklist</a></noscript>
  </>;
}

export function ReadinessChecklist() {
  return <main className="relative z-10 mx-auto max-w-3xl px-5 pb-24 pt-24 text-slate-800 sm:px-8 sm:pt-32">
    <article>
      <h1 className="text-4xl font-black tracking-tight text-balance text-slate-900 sm:text-6xl">{`The ${READINESS_CHECKLIST.title}`}</h1>
      <p className="mt-5 leading-7 text-slate-600 sm:text-xl sm:leading-8">We see big changes coming for small businesses in 2027: AI doing everyday work, scams that look real, customers asking AI who to hire, small teams stretched further, and new rules on customer data. This checklist shows you where you stand and where to focus first.</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
        <a className={button} href="#get-checklist">Get the free PDF <ArrowRight size={18} aria-hidden="true" /></a>
        <a className={link} href="#checklist">Fill it out here</a>
      </div>

      <Checklist />

      <section id="get-checklist" aria-labelledby="get-checklist-title" className="mt-10 scroll-mt-24 rounded-3xl border border-blue-200 bg-blue-50 p-4 max-sm:-mx-3 sm:p-8">
        <h2 id="get-checklist-title" className={heading}>Get the free PDF</h2>
        <p className="mt-3 leading-7 text-slate-700">Tell us where to send it and we’ll email you a copy to print or share with your team.</p>
        {formEnabled ? <ChecklistForm /> : <a href={emailLink} className={link + ' mt-4'}>Email team@sweetwater.technology for the checklist</a>}
      </section>

      <section className="mt-12">
        <h2 className={heading}>What help can look like</h2>
        <p className="mt-4 leading-8 text-slate-600">Rand Carpenter runs a marketing and brand communications business. Sheree walked her through setting up an AI assistant that sends her a morning brief with her calendar, her to-do list, and the emails that need her.</p>
        <figure className="mt-5 border-l-4 border-blue-600 pl-5">
          <blockquote className="text-xl leading-8 font-semibold text-slate-900">“It feels like having a sharp assistant who never forgets anything.”</blockquote>
          <figcaption className="mt-2 text-slate-600">Rand Carpenter</figcaption>
        </figure>
      </section>
      <section className="mt-12">
        <h2 className={heading}>Want a hand with the empty boxes?</h2>
        <p className="mt-4 leading-8 text-slate-600">Book a free 20-minute call with Clint and Sheree. We’ll talk through what you left unchecked and where to start.</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
          <a className={button} href="/book/">Book a free call <ArrowRight size={18} aria-hidden="true" /></a>
          <a className={link} href="/ai-lab/">See the free January AI Lab</a>
        </div>
      </section>
      <p className="mt-10 text-sm leading-6 text-slate-600">This checklist is general guidance, not legal, security, or financial advice.</p>
    </article>
  </main>;
}
