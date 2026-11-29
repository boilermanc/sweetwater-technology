import { ArrowRight } from 'lucide-react';

export const Hero = () => (
  <section id="top" className="relative isolate scroll-mt-24 overflow-hidden bg-slate-950 px-5 py-14 text-white sm:px-8 sm:py-20 xl:py-28">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_83%_24%,#172554_0%,transparent_57%)]" />
    <div className="mx-auto max-w-7xl">
      <h1 className="max-w-[51rem] text-[clamp(2.375rem,4.8vw,4.25rem)] leading-[1.06] font-black tracking-tight text-balance">
        Put AI to work in your business, <span className="text-blue-300">not just in another chat.</span>
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-slate-200 sm:text-xl">
        We coach leaders and train teams to build AI workflows they’ll use every week. When you need more, we build custom software around the way you work.
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
        <a href="/ai-lab/" className="inline-flex min-h-12 items-center rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300">
          Explore the January AI Cohort <ArrowRight size={17} className="ml-2" aria-hidden="true" />
        </a>
        <a href="/book/" className="inline-flex min-h-12 items-center justify-center rounded-full border border-blue-200 px-6 py-3 font-bold text-blue-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300">
          Book a coaching or project call
        </a>
      </div>
    </div>
  </section>
);
