export const Hero = () => (
  <section id="top" aria-labelledby="hero-title" className="relative isolate scroll-mt-24 overflow-hidden bg-slate-950 px-5 py-10 text-white sm:px-8 sm:py-14">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_83%_24%,#172554_0%,transparent_57%)]" />
    <div className="mx-auto max-w-6xl">
      <h1 id="hero-title" className="text-[clamp(2.375rem,4.8vw,4.25rem)] leading-[1.06] font-black tracking-tight text-balance">
        Make everyday work easier
      </h1>
      <p className="mt-4 text-lg font-bold leading-7 text-blue-200 sm:text-xl">You’re entering the same job in three places.</p>
      <p className="mt-2 max-w-[66rem] text-base leading-7 text-slate-200 sm:text-xl sm:leading-8">
        We’re Clint and Sheree. We help small-business owners and the people who keep things running spend less time on everyday work, from scheduling jobs and answering customers to checking stock and getting new hires up to speed.
      </p>
      <div className="mt-5 flex flex-col items-start gap-1">
        <a href="/book/" className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300 sm:w-auto">
          Book a free 20-minute call
        </a>
        <a href="#workflow-explainer" className="inline-flex min-h-11 items-center rounded text-sm font-semibold text-slate-300 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300">
          Watch the 34-second example
        </a>
      </div>
    </div>
  </section>
);
