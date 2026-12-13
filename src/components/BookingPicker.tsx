import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { ContactForm } from './ServiceContactForm';
import { homeContactEmail } from '../lib/homeContact';
import { BookingSecurity } from './BookingSecurity';
import { BookingError, bookSlot, loadAvailability, type Slot, type BookingConfirmation } from '../lib/booking';
const subscribe = () => () => {};
const mock = import.meta.env.DEV && import.meta.env.VITE_BOOKING_MOCK === 'true';
const availabilityUrl = mock ? '/__booking/availability' : 'https://n8n.sproutify.app/webhook/sweetwater-booking-availability';
const bookingUrl = mock ? '/__booking/create' : 'https://n8n.sproutify.app/webhook/sweetwater-booking-create';
const field = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 focus:outline-2 focus:outline-blue-600';
import { traceBookingTextError, traceDemoPrompt, traceDemoTitle, traceDemoTopic } from '../lib/traceBooking';

export function BookingPicker({ trace = false }: { trace?: boolean }) {
  const [slots,setSlots] = useState<Slot[]>([]);
  const [loading,setLoading] = useState(true);
  const [loadError,setLoadError] = useState(false);
  const [refresh,setRefresh] = useState(0);
  const [selected,setSelected] = useState('');
  const [day,setDay] = useState('');
  const zone = useSyncExternalStore(subscribe, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => 'America/New_York');
  const [requestTime, setRequestTime] = useState(false);
  const feedback = useRef<HTMLDivElement>(null);
  const [details,setDetails] = useState({name:'',email:'',topic:'',website:''});
  const [token,setToken] = useState('');
  const [challenge,setChallenge] = useState(0);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState('');
  const [confirmed,setConfirmed] = useState<BookingConfirmation | null>(null);
  const retry = useRef<{fingerprint:string;id:string} | null>(null);
  const lock = useRef(false);
  const dayFormat = new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  const dateLabel = (start: string) => new Intl.DateTimeFormat(undefined,{timeZone:zone,weekday:'short',month:'short',day:'numeric'}).format(new Date(start));
  const timeLabel = (start: string) => new Intl.DateTimeFormat(undefined,{timeZone:zone,hour:'numeric',minute:'2-digit'}).format(new Date(start));
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(),15000);
    loadAvailability(availabilityUrl,controller.signal).then(data => { if (!disposed) { setSlots(data.slots.filter(s=>Date.parse(s.start)>Date.now()));setLoadError(false); } }).catch(() => { if (!disposed) setLoadError(true); }).finally(() => { if (!disposed) setLoading(false); });
    let disposed = false;
    return () => { disposed = true;clearTimeout(timer);controller.abort(); };
  },[refresh]);
  useEffect(() => {
    if (confirmed || requestTime || error) feedback.current?.focus();
  }, [confirmed, requestTime, error]);
  const days = [...new Set(slots.map(s=>dayFormat.format(new Date(s.start))))];
  const activeDay = days.includes(day) ? day : days[0];
  const visible = slots.filter(s=>dayFormat.format(new Date(s.start))===activeDay);
  function reload() { setLoading(true);setLoadError(false);setRefresh(v=>v+1); }
  function chooseDay(value: string) {
    setDay(value);
    setSelected('');
    setToken('');
    setError('');
  }
  const textError = trace && traceBookingTextError({ name: details.name, email: details.email, message: details.topic });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || textError || !selected || !token || details.website) return;
    lock.current=true;setPending(true);setError('');
    const topic = trace ? traceDemoTopic(details.topic) : details.topic;
    const fingerprint=JSON.stringify({...details,topic,start:selected});
    if(retry.current?.fingerprint!==fingerprint)retry.current={fingerprint,id:crypto.randomUUID()};
    try { setConfirmed(await bookSlot(bookingUrl,{...details,topic,start:selected,requestId:retry.current.id,turnstileToken:token})); }
    catch(e) {
      if(e instanceof BookingError && e.status===409){setError('That time has just become unavailable. Your details are still here.');setSelected('');retry.current=null;reload();}
      else if(e instanceof BookingError && e.status===400)setError('Please check your details and complete the security check again.');
      else setError('We could not confirm your booking. Your details are still here. Complete the security check and retry with the same details to check it safely.');
    } finally {setPending(false);lock.current=false;setToken('');setChallenge(v=>v+1);}
  }
  const { name, email, topic } = details;
  if (requestTime) return <div tabIndex={-1} ref={feedback} className="scroll-mt-24">
    <h2 className="text-2xl font-black text-slate-900">Request a demo time</h2>
    <p className="mt-3 mb-5 leading-7 text-slate-600">Clint will follow up to confirm a time. This request won’t reserve a calendar slot.</p>
    <ContactForm booking trace initialDetails={{ name, email, message: topic }} />
  </div>;
  const unavailable = !loading && (loadError || !slots.length);
  const emailLink = trace && !textError
    ? homeContactEmail({ name, email, business: '', phone: '', website: '', message: traceDemoTopic(topic) }, traceDemoTitle)
    : 'mailto:team@sweetwater.technology?subject=' + encodeURIComponent('Free 20-minute call');
  if(confirmed)return <div tabIndex={-1} ref={feedback} role="status" className="scroll-mt-24 rounded-3xl border border-blue-200 bg-blue-50 p-7"><h2 className="text-2xl font-black text-slate-900">{trace ? 'Your Sweetwater Trace demo is booked.' : 'Your call is booked.'}</h2><p className="mt-4">{dateLabel(confirmed.start)} at {timeLabel(confirmed.start)} ({zone}) · 20 minutes</p><p className="mt-4 leading-7">Your appointment is saved in our calendar. Look for the calendar invitation in your email. We’ll follow up with call details.</p><p className="mt-4 text-sm">Need to change it? Email <a className="text-blue-700 underline" href="mailto:team@sweetwater.technology">team@sweetwater.technology</a>.</p></div>;
  return <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 sm:p-8">
    {mock&&<p className="mb-5 rounded bg-amber-50 p-3 text-sm">Local booking demo. No calendar events or emails are created.</p>}
    <h2 className="text-2xl font-black text-slate-900">{trace ? 'Choose your demo time' : 'Choose your free call'}</h2>
    <p className="mt-3 text-sm text-slate-600">20 minutes · Times shown in {zone}</p>
    {error && <div ref={feedback} tabIndex={-1} role="alert" className="mt-5 scroll-mt-24 text-sm leading-6 text-red-800">{error}</div>}
    {loading && <p role="status" className="mt-6">Checking available times…</p>}
    {unavailable ? <div className="mt-6">
      <p role={loadError ? 'alert' : 'status'}>
        {loadError ? 'We couldn’t load available times.' : 'No open times right now.'}
        {trace ? ' You can request a time directly.' : ' Email us and we’ll find a time together.'}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" className="min-h-11 font-bold text-blue-700 underline" onClick={reload}>Try again</button>
        {trace && <button type="button" className="min-h-11 rounded-xl bg-blue-700 px-4 py-2 font-bold text-white" onClick={() => setRequestTime(true)}>Request a demo time</button>}
      </div>
    </div> : !loading && <fieldset disabled={pending} className="mt-6">
      <legend className="font-bold text-slate-800">Available appointments</legend>
      <label className="mt-3 block text-sm" htmlFor="booking-day">Choose a day</label>
      <select id="booking-day" value={activeDay} onChange={event => chooseDay(event.target.value)} className={field}>
        {days.map(d => <option key={d} value={d}>{dateLabel(slots.find(s => dayFormat.format(new Date(s.start)) === d)!.start)}</option>)}
      </select>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {visible.map(slot => <button type="button" key={slot.start} aria-pressed={selected === slot.start} onClick={() => { setSelected(slot.start); setError(''); }}
          className={'min-h-12 rounded-xl border px-3 py-2 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ' +
            (selected === slot.start ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 text-blue-700 hover:bg-blue-50')}>
          {timeLabel(slot.start)}
        </button>)}
      </div>
    </fieldset>}
    {selected && <form onSubmit={submit} className="mt-7">
      <fieldset disabled={pending} className="space-y-4">
        <legend className="mb-4 font-bold">{dateLabel(selected)} · {timeLabel(selected)} ({zone})</legend>
        <label className="block font-semibold" htmlFor="booking-name">Your name
          <input id="booking-name" required pattern={'.*\\S.*'} title="Enter your name." maxLength={trace ? undefined : 120} autoComplete="name"
            value={name} onChange={e => setDetails({ ...details, name: e.target.value })} className={field} />
        </label>
        <label className="block font-semibold" htmlFor="booking-email">Email
          <input id="booking-email" type="email" required pattern={'.+@.+\\..+'} title="Enter a full email address, such as name@example.com."
            maxLength={trace ? undefined : 254} autoComplete="email" value={email} onChange={e => setDetails({ ...details, email: e.target.value })} className={field} />
        </label>
        <label className="block font-semibold" htmlFor="booking-topic">{trace ? traceDemoPrompt : 'What would you like to discuss?'} (optional)
          <textarea id="booking-topic" rows={3} maxLength={trace ? undefined : 1000} value={topic} onChange={e => setDetails({ ...details, topic: e.target.value })} className={field} />
        </label>
        <p className="text-sm text-slate-600">Keep it general—no private customer or patient information.</p>
        <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
          <label htmlFor="booking-website">Website</label>
          <input id="booking-website" tabIndex={-1} autoComplete="off" value={details.website} onChange={e => setDetails({ ...details, website: e.target.value })} />
        </div>
        {textError && <p role="alert" className="text-sm font-semibold text-red-800">{textError}</p>}
        <BookingSecurity key={challenge} onToken={setToken} />
        <p className="text-sm leading-6 text-slate-600">Confirming saves the appointment to our Google Calendar and requests an invitation to your email.</p>
        <button disabled={pending || !!textError || !token || loadError || loading} className="min-h-12 w-full rounded-xl bg-blue-600 p-3 font-bold text-white hover:bg-blue-700 disabled:opacity-50">
          {pending ? 'Confirming…' : trace ? 'Confirm my demo' : 'Confirm my free call'}
        </button>
      </fieldset>
    </form>}
    {!textError && <a href={emailLink} className="mt-6 inline-block text-sm font-bold text-blue-700 underline">Prefer to email us?</a>}
  </div>;
}
