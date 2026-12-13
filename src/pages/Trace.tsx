import { ArrowRight } from 'lucide-react';
import { TraceExplainer } from '../components/TraceExplainer';

export function Trace() {
  return <main className="relative z-10 mx-auto max-w-6xl px-5 pt-32 pb-8 sm:px-8 sm:pt-36 lg:pb-20">
    <header className="mb-10 grid items-center gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
      <div>
        <p className="mb-4 font-bold text-blue-700">Sweetwater Trace</p>
        <h1 className="max-w-3xl text-4xl leading-[1.06] font-black tracking-tight text-slate-950 sm:text-6xl">Turn a recurring job into a team playbook.</h1>
      </div>
      <div>
        <p className="max-w-lg text-lg leading-8 text-slate-700">Describe a recent job or compare two teammates’ walkthroughs. Trace helps you agree on the steps, document exceptions and spot work you could automate.</p>
        <a href="/book/?demo=trace" className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">Book a 20-minute Trace demo <ArrowRight size={17} aria-hidden="true" /></a>
        <p className="mt-3 text-sm leading-6 text-slate-600">Workspaces are by invitation. Already invited? Use the private link your team shared with you.</p>
      </div>
    </header>
    <div className="grid gap-10 border-t border-slate-200 pt-8 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
      <TraceExplainer />
      <section aria-labelledby="trace-example-title">
        <h2 id="trace-example-title" className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Example playbook</h2>
        <h3 className="mt-4 text-xl font-bold text-slate-950">Handling a service request</h3>
        <ol className="mt-3 list-decimal space-y-3 pl-5 leading-7 text-slate-700 marker:font-semibold">
          <li>The office logs the customer’s request and checks the address and preferred date.</li>
          <li><strong>Service needed today?</strong> The field lead checks crew availability and calls the customer. Otherwise, the office texts available times.</li>
          <li>The office records the agreed time and sends a confirmation.</li>
        </ol>
        <p className="mt-5 border-t border-slate-200 pt-4 leading-7 text-slate-700"><strong>First automation to try</strong> — Copy incoming texts into the request log. Have the office check each entry for a week before relying on it. Trace documents the plan. Connecting your tools is a separate step.</p>
      </section>
    </div>
  </main>;
}
