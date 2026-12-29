export const Hero = () => (
  <section id="top" aria-labelledby="hero-title" className="relative isolate scroll-mt-24 overflow-hidden bg-[#0a1e76] px-5 pt-8 text-white sm:px-8 sm:pt-10">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_83%_24%,#172554_0%,transparent_57%)]" />
    <div className="mx-auto grid max-w-6xl gap-y-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center lg:gap-x-12">
      <div className="lg:pb-10">
        <h1 id="hero-title" className="text-[clamp(1.875rem,3.5vw,3.25rem)] leading-[1.12] font-black tracking-tight text-balance">
          Your business runs on you. <span className="lg:block">It doesn’t have to.</span>
        </h1>
        <p className="mt-4 text-base font-bold leading-7 text-blue-200 sm:text-lg">AI takes on the work behind the scenes. You stay in charge.</p>
        <p className="mt-2 max-w-xl text-base leading-7 text-slate-200 sm:text-lg">
          We’re Clint and Sheree. We help small businesses use AI for quotes, email, and paperwork, so you have more time for your customers. We also build the websites and apps you need.
        </p>
        <div className="mt-5 flex flex-col items-start gap-1">
          <a href="/book/" className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300 sm:w-auto">
            Let’s talk · Free 20-minute call
          </a>
          <a href="#how-we-work" className="inline-flex min-h-11 items-center rounded text-sm font-semibold text-slate-300 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300">
            See how we work
          </a>
        </div>
      </div>
      <img
        src="/images/optimized/clint-and-sheree-hero.webp"
        alt="Clint and Sheree Crowe"
        width={1200}
        height={1021}
        fetchPriority="high"
        className="mx-auto h-auto w-full max-w-sm self-end sm:max-w-md lg:max-w-none"
      />
    </div>
  </section>
);
