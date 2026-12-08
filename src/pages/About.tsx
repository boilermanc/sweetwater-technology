import { ArrowRight } from 'lucide-react';
import { CHATGPT_FEATURE } from '../news';
import { SERVICE_AREA_COPY } from '../servicesContent';

const section = 'mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16';
const heading = 'text-3xl font-black tracking-tight text-slate-900 sm:text-4xl';
const textLink = 'inline-flex min-h-11 items-center gap-2 rounded font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4';

const waysWeHelp = [
  { id: 'learn', label: 'Learn', copy: 'We coach you through everyday work like sorting email or keeping work and family schedules in view. We use the tools you have and bring in AI or another tool when it helps.' },
  { id: 'improve', label: 'Improve', copy: 'We assess the website or system you rely on, find where the work gets stuck, and agree on fixes that fit the way you work.' },
  { id: 'build', label: 'Build', copy: 'When you need a new website, app, or connection between tools, we build it around what you, your team, and your customers need to do.' },
];

export const About = () => (
  <main className="relative z-10 pt-20">
    <section aria-labelledby="about-title" className="overflow-hidden bg-[#0a1e76] px-5 pt-14 text-white sm:px-8 sm:pt-16">
      <div className="mx-auto grid max-w-6xl items-end gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <div className="max-w-2xl lg:self-center lg:pb-12">
          <h1 id="about-title" className="text-[clamp(2rem,4.2vw,3.6rem)] leading-[1.1] font-black tracking-tight text-balance">
            Business owners helping business owners
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-blue-50 sm:text-xl">
            We are Clint and Sheree Crowe. We each have more than 25 years of experience in technology. Then we became aeroponic farmers and found traditional farm management tools didn't fit so we built our own. Now we are helping others solve specific problems in their own businesses.
          </p>
        </div>
        <img
          src="/images/optimized/clint-and-sheree-hero.webp"
          alt="Clint and Sheree Crowe"
          width={1200}
          height={1021}
          fetchPriority="high"
          className="mx-auto h-auto w-full max-w-sm lg:max-w-none"
        />
      </div>
    </section>

    <section className="bg-slate-50" aria-labelledby="farm-story-title">
      <div className={`${section} grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12`}>
        <div>
          <h2 id="farm-story-title" className={`scroll-mt-24 ${heading}`}>What running a farm taught us</h2>
          <p className="mt-4 leading-7 text-slate-700">
            At Sweetwater Urban Farms, we had orders to fill, seedlings to start, and harvests to track. When our tools didn’t fit the way we worked in the greenhouse, it took more time to keep everything straight. We built Sproutify Farm to bring those jobs together.
          </p>
          <p className="mt-3 leading-7 text-slate-700">
            At ATL Urban Farms, selling live seedlings online meant coordinating customer orders with when plants were ready to ship or pick up. We built a custom website and order system around those steps.
          </p>
          <p className="mt-3 leading-7 text-slate-700">
            Supporting our aeroponic customers showed us where home growers needed help, from choosing what to plant in their towers to figuring out what was damaging their plants. We built Sproutify Home so they could plan their gardens, track what they’re growing, and get help with pests in one app.
          </p>
          <p className="mt-3 leading-7 text-slate-700">
            We had to make those changes while keeping the businesses running. That’s why, when an owner brings us a problem, we ask how the work gets done today, who does it, and what they have time to change.
          </p>
          <a href="/work/" className={`mt-3 ${textLink}`}>See our work <ArrowRight size={17} aria-hidden="true" /></a>
        </div>
        <figure>
          <div className="border-4 border-slate-800 bg-white">
            <img
              src="/images/optimized/sweetwater-atl-greenhouses.jpg"
              alt="Greenhouses with seedling tables and outdoor seating"
              width={1600}
              height={900}
              loading="lazy"
              className="h-auto w-full"
            />
          </div>
          <figcaption className="mt-2 text-sm text-slate-600">Sweetwater Urban Farms and ATL Urban Farms</figcaption>
        </figure>
      </div>
    </section>

    <section className="bg-white" aria-labelledby="founders-about-title">
      <div className={section}>
        <h2 id="founders-about-title" className={`scroll-mt-24 ${heading}`}>Meet Clint and Sheree</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-4">
              <img src="/images/clint-crowe-portrait.png" alt="" width={88} height={88} loading="lazy" className="h-16 w-16 shrink-0 rounded-full object-cover sm:h-[88px] sm:w-[88px]" />
              <h3 className="text-2xl font-black text-slate-900">Clint Crowe</h3>
            </div>
            <p className="mt-4 leading-7 text-slate-700">
              I spent nearly two decades getting software up and running in hospitals and health systems. I spent seven years leading delivery for clients. I learned to pay close attention to what happens when people start using a system in the middle of a busy day.
            </p>
            <p className="mt-3 leading-7 text-slate-700">
              At Sweetwater, I build websites, apps, and the connections between tools. I want to see who needs the information, where it comes from, and what they need to do with it next.
            </p>
            <a href="https://www.linkedin.com/in/clintcrowe/" className={`mt-3 ${textLink}`}>Clint Crowe on LinkedIn</a>
          </article>
          <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-4">
              <img src="/images/sheree-crowe-portrait.png" alt="" width={88} height={88} loading="lazy" className="h-16 w-16 shrink-0 rounded-full object-cover sm:h-[88px] sm:w-[88px]" />
              <h3 className="text-2xl font-black text-slate-900">Sheree Crowe</h3>
            </div>
            <p className="mt-4 leading-7 text-slate-700">
              I started as a developer at an online learning company and took on design, support, and management along the way. Later, I wrote guides for patient check-in kiosks and helped organizations improve how work moved through their teams.
            </p>
            <p className="mt-3 leading-7 text-slate-700">
              At Sweetwater, I assess existing systems, design solutions, and help put them into practice. Through coaching and training, I help people get comfortable enough to use and adapt what we set up together.
            </p>
            <a href="https://www.linkedin.com/in/shereecrowe/" className={`mt-3 ${textLink}`}>Sheree Crowe on LinkedIn</a>
          </article>
        </div>
      </div>
    </section>

    <section className="border-y border-blue-100 bg-blue-50" aria-labelledby="how-experience-helps-title">
      <div className={section}>
        <h2 id="how-experience-helps-title" className={heading}>How our experience helps you</h2>
        <p className="mt-4 max-w-3xl leading-7 text-slate-700">
          Show us one job that takes too long or a system that’s falling short. We’ll work through it with you and choose a next step that fits your tools, your time, and your budget.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {waysWeHelp.map(({ id, label, copy }) => (
            <article key={id} className="rounded-2xl border border-blue-100 bg-white p-5">
              <h3 className="text-xl font-black text-slate-900">{label}</h3>
              <p className="mt-2 leading-7 text-slate-700">{copy}</p>
              <a href={`/services/#${id}`} className={`mt-2 ${textLink}`}>Explore {label} <ArrowRight size={17} aria-hidden="true" /></a>
            </article>
          ))}
        </div>
      </div>
    </section>

    <div className={section}>
      <aside aria-label="Featured coverage" className="rounded-2xl border border-blue-100 bg-blue-50/80 p-5 sm:p-8">
        <p className="text-sm font-bold text-blue-800">Featured in {CHATGPT_FEATURE.publication}</p>
        <p className="mt-2 leading-7 text-slate-600">The {CHATGPT_FEATURE.publishedOn} feature explores the connection between our growing operation and the technology we build.</p>
        <div className="mt-3 flex flex-wrap gap-x-6">
          <a href={`/news/${CHATGPT_FEATURE.slug}/`} className={textLink}>Explore the feature <ArrowRight size={17} aria-hidden="true" /></a>
          <a href="/news/" className={textLink}>See all news <ArrowRight size={17} aria-hidden="true" /></a>
        </div>
      </aside>

      <section className="mt-12" aria-labelledby="about-contact-title">
        <h2 id="about-contact-title" className={heading}>Where does work get stuck for you?</h2>
        <p className="mt-4 max-w-2xl leading-7 text-slate-700">
          Bring one example to a free 20-minute call. We’ll talk through how you handle it today and where we could help. {SERVICE_AREA_COPY}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <a href="/book/" className="inline-flex min-h-12 items-center rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">
            Book a free 20-minute call
          </a>
          <a href="/#contact-form" className={textLink}>Send us a message</a>
        </div>
      </section>
    </div>
  </main>
);
