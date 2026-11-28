import { useCallback, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { BookingSecurity } from '../components/BookingSecurity';
import { submitRequest } from '../lib/aiHelp';
import { HOME_CONTACT_ENDPOINT } from '../lib/contactEndpoint';

const emailLink = 'mailto:team@sweetwater.technology?subject=Sweetwater%20AI%20Lab%20January%202027%20details';
const interestEnabled = import.meta.env.VITE_AI_LAB_INTEREST_ENABLED === 'true'
  && Boolean(import.meta.env.VITE_BOOKING_TURNSTILE_SITE_KEY)
  && HOME_CONTACT_ENDPOINT.startsWith('https://');
const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
const businessTypes = ['Home services', 'Professional services', 'Health and wellness', 'Real estate and inspection', 'Logistics and freight', 'Construction and trades', 'Retail or e-commerce', 'Other'];
const button = 'inline-flex min-h-12 items-center justify-center rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700';
const field = 'mt-2 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 focus:outline-2 focus:outline-offset-2 focus:outline-blue-600';
const subscribe = () => () => {};

function InterestForm() {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => '');
  const params = new URLSearchParams(search);
  const utm = Object.fromEntries(utmKeys.filter(key => params.has(key)).map(key => [key, (params.get(key) ?? '').trim().slice(0, 100)]));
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
    const payload = {
      event: 'intro_contact_request',
      intent: 'ai-lab-interest',
      contact: { name, email },
      context: { business: read('business'), businessType: read('businessType'), utm },
      consent: { aiLabUpdates: fields.has('aiLabUpdates') },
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
      setError('Something went wrong and we didn’t get that. Please try again, or email team@sweetwater.technology.');
    } finally {
      lock.current = false;
      setPending(false);
      setToken('');
      setSecurityKey(key => key + 1);
    }
  }

  return <>
    <div role="status" aria-live="polite">
      {saved && <p className="mt-5 rounded-xl bg-blue-100 p-4 font-semibold">Thanks. You’re on the January list. We’ll send the details as soon as they’re set.</p>}
    </div>
    {!saved && <form method="post" onSubmit={submit} className="mt-6" aria-labelledby="interest-title">
      {Object.entries(utm).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
      <fieldset disabled={pending} className="grid gap-5">
        <legend className="sr-only">Interest list details</legend>
        <label className="font-semibold">First name<input className={field} name="firstName" type="text" required maxLength={100} autoComplete="given-name" /></label>
        <label className="font-semibold">Email<input className={field} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
        <label className="font-semibold">Business name <span className="font-normal">(optional)</span><input className={field} name="business" type="text" maxLength={120} autoComplete="organization" /></label>
        <label className="font-semibold">Type of business <span className="font-normal">(optional)</span>
          <select className={field} name="businessType" defaultValue="">
            <option value="">Select a type</option>
            {businessTypes.map(type => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label className="flex items-start gap-3"><input className="mt-1 size-5 shrink-0" name="aiLabUpdates" type="checkbox" />Also send me practical AI tips and future program updates.</label>
        <BookingSecurity key={securityKey} onToken={onToken} action="sweetwater-contact" />
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
        <div><button type="submit" disabled={pending || !token} className={button + ' disabled:opacity-60'}>{pending ? 'Joining…' : 'Join the January list'}</button></div>
      </fieldset>
      <p className="mt-4 text-sm leading-6 text-slate-700">Joining the list costs nothing and doesn’t reserve a seat. The Lab itself is a paid program. Unsubscribe any time. <a className="font-semibold text-blue-700 underline" href="/privacy/">Privacy policy</a></p>
    </form>}
    <noscript><p className="mt-4"><a className="font-semibold text-blue-700 underline" href={emailLink}>Email us for January details</a></p></noscript>
  </>;
}

export function AiLab() {
  return <main className="relative z-10 mx-auto max-w-6xl px-5 pb-24 pt-16 sm:px-8">
    <section className="max-w-4xl">
      <p className="text-sm font-bold text-blue-700">Sweetwater AI Lab · Founding cohort · January 2027</p>
      <h1 className="mt-4 text-4xl font-black tracking-tight text-balance text-slate-900 sm:text-6xl">Build practical AI workflows. Help your team use them.</h1>
      <p className="mt-6 max-w-2xl text-xl leading-8 text-slate-700">Bring a task your team already does. Work alongside Clint and Sheree Crowe to try AI on real examples, build in review steps, and teach someone else how to use what works.</p>
      <p className="mt-4 max-w-2xl font-bold text-slate-900">The goal: an AI-assisted workflow your team uses in everyday work.</p>
      <p className="mt-4 max-w-2xl leading-7 text-slate-700">Sweetwater AI Lab is a hands-on program by Sweetwater Technology for owners and teams in service businesses. Our founding cohort runs in January 2027.</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
        <a href="#interest" className={button}>{interestEnabled ? 'Join the January list' : 'Get January program details'}</a>
        <a href="#executive-coaching" className="inline-flex min-h-11 items-center font-semibold text-blue-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">Explore executive coaching</a>
      </div>
    </section>

    <section id="executive-coaching" aria-labelledby="coaching-title" className="mt-12 max-w-4xl scroll-mt-28 rounded-3xl border border-slate-800 bg-slate-950 p-6 text-white sm:p-8">
      <h2 id="coaching-title" className="text-3xl font-black tracking-tight">One-on-one executive coaching</h2>
      <p className="mt-4 max-w-2xl leading-7 text-slate-200">Work with Sheree Crowe on a task that keeps taking up your week. Together, you’ll try AI on work you already know, decide what needs your judgment, and work out how to bring what helps back to your team.</p>
      <p className="mt-3 max-w-2xl leading-7 text-slate-200">If your team is ready to learn together, bring one shared task to Sweetwater AI Lab and build a workflow with Clint and Sheree.</p>
      <a href="/book/" className={button + ' mt-5 focus-visible:outline-blue-300'}>Book a coaching call</a>
    </section>

    <section className="mt-14 max-w-3xl space-y-4 leading-7 text-slate-700">
      <h2 className="text-3xl font-black tracking-tight text-slate-900">Start with work your team already knows</h2>
      <p>Maybe the same customer questions keep landing in your inbox. Maybe getting a proposal ready means hunting through old documents. Or maybe follow-up depends on one person remembering to do it.</p>
      <p>We’ll start by walking through a task like that with you. Where does it slow down? What information does the team need? Which decisions depend on someone’s experience? That gives us a place to try AI and a way to judge whether it helped.</p>
    </section>

    <section className="mt-12 max-w-3xl space-y-4 leading-7 text-slate-700">
      <h2 className="text-3xl font-black tracking-tight text-slate-900">Try it, check it, teach it</h2>
      <p>We’ll try AI together on a familiar example. That could mean organizing the information your team uses for proposals or preparing a follow-up for someone to review. You’ll look at what the draft got right, what it missed, and how much effort it took to check.</p>
      <p>Then walk another person through it. Can they tell when to use it, what to check, and when to take over? That’s how you find out whether it fits the way your team works.</p>
    </section>

    <section className="mt-14">
      <h2 className="text-3xl font-black tracking-tight text-slate-900">Meet Clint and Sheree</h2>
      <p className="mt-4 max-w-3xl leading-7 text-slate-700">We each have more than 25 years in technology and have built more than 10 applications together. We use AI in our own work, and we bring that experience to the Lab.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <img src="/images/clint-crowe-portrait.png" alt="Portrait of Clint Crowe" width="88" height="88" className="rounded-full" loading="lazy" />
          <h3 className="mt-4 text-xl font-bold text-slate-900">Clint Crowe</h3>
          <p className="mt-2 leading-7 text-slate-700">Clint builds AI tools, websites, and apps. He’ll help you test what the tools can do with the information your team already uses.</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <img src="/images/sheree-crowe-portrait.png" alt="Portrait of Sheree Crowe" width="88" height="88" className="rounded-full" loading="lazy" />
          <h3 className="mt-4 text-xl font-bold text-slate-900">Sheree Crowe</h3>
          <p className="mt-2 leading-7 text-slate-700">Sheree leads executive coaching, implementation, and team training. She’ll help you work out how to teach the process, where to put a review step, and who handles the next decision.</p>
        </article>
      </div>
      <a href="/about/" className="mt-4 inline-flex min-h-11 items-center font-semibold text-blue-700 underline">Meet Clint and Sheree</a>
    </section>

    <section className="mt-14 max-w-3xl space-y-4 leading-7 text-slate-700">
      <h2 className="text-3xl font-black tracking-tight text-slate-900">January program details</h2>
      <p>Sweetwater AI Lab is a paid program. Founding-cohort pricing, the schedule, team participation details and tool requirements go to the January list first, before enrollment opens.</p>
      <p>If a workflow needs to connect to the systems you already use, we can <a className="font-semibold text-blue-700 underline underline-offset-4" href="/services/">build the software or integration with you</a>.</p>
      <a href="#interest" className={button}>{interestEnabled ? 'Join the January list' : 'Get January program details'}</a>
    </section>

    <section className="mt-10 max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-2xl font-black text-slate-900">Not ready for January? Start now.</h2>
      <p className="mt-3 leading-7 text-slate-700">Our free guide, Try AI This Week, walks you through one practical task you can test on your own.</p>
      <a href="/resources/try-ai-this-week/" className="mt-2 inline-flex min-h-11 items-center font-semibold text-blue-700 underline">Read Try AI This Week</a>
    </section>

    <section id="interest" aria-labelledby="interest-title" className="mt-14 max-w-2xl scroll-mt-28 rounded-3xl border border-blue-200 bg-blue-50 p-5 sm:p-8">
      <h2 id="interest-title" className="text-3xl font-black tracking-tight text-slate-900">Join the January list</h2>
      <p className="mt-4 text-slate-700">Get the schedule, price and scope before anyone else.</p>
      <p className="mt-2 text-slate-700">Get the first chance at a seat in the founding cohort.</p>
      {interestEnabled ? <InterestForm /> : <a href={emailLink} className={button + ' mt-6'}>Email us for January details</a>}
    </section>
  </main>;
}
