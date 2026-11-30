import { ArrowRight } from 'lucide-react';
import { CHATGPT_FEATURE } from '../news';

export const About = () => (
  <main className="relative z-10 pt-20">
    <section className="bg-linear-to-br from-slate-50 via-blue-50 to-white py-14 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-blue-700">About Sweetwater Technology</p>
        <h1 className="mt-4 max-w-[22ch] text-[clamp(2.25rem,4.5vw,3.5rem)] leading-[1.1] font-black tracking-tight text-balance text-slate-900">
          We build software around the way your business works.
        </h1>
        <p className="mt-6 max-w-[53ch] text-xl leading-relaxed text-slate-800 sm:text-2xl">
          We’re Clint and Sheree Crowe. We build AI tools, web apps and mobile apps for small and growing businesses.
        </p>
        <p className="mt-4 max-w-[65ch] leading-7 text-slate-700">
          Say someone comes to your site for a quote. What does your team need to know before they can give a useful answer? Where does that information go? Who follows up? Those are the questions we ask before we write the first line of code.
        </p>
        <p className="mt-6 max-w-3xl border-l-3 border-blue-600 pl-4 font-semibold leading-7 text-slate-900">
          25+ years each in technology. More than 10 applications built. Freight, home inspection, agriculture, education and consumer mobile.
        </p>
      </div>
    </section>

    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <div className="grid gap-10 py-14 md:grid-cols-2 lg:gap-20 lg:py-24">
        <article className="border-t-3 border-blue-600 pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <img src="/images/clint-crowe-portrait.png" alt="Portrait of Clint Crowe" width="88" height="88" className="rounded-full" />
            <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Meet Clint Crowe</h2>
          </div>
          <p className="mt-4 leading-7 text-slate-700">
            I spent nearly two decades getting software up and running in hospitals and health systems. I spent seven years leading delivery for clients. A demo could show what the software did. Going live meant finding out how well it fit into someone’s working day.
          </p>
          <p className="mt-4 leading-7 text-slate-700">
            At Sweetwater, I build AI tools, websites, and applications. One example is LaneWise, our early-access tool for freight brokers. It takes an incoming quote request and prepares a draft for the broker to review. The broker brings the judgment. The software gives them a place to start.
          </p>
          <a href="https://www.linkedin.com/in/clintcrowe/" className="mt-3 inline-flex min-h-11 items-center font-semibold text-blue-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
            Clint Crowe on LinkedIn
          </a>
        </article>
        <article className="border-t-3 border-blue-600 pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <img src="/images/sheree-crowe-portrait.png" alt="Portrait of Sheree Crowe" width="88" height="88" className="rounded-full" />
            <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Meet Sheree Crowe</h2>
          </div>
          <p className="mt-4 leading-7 text-slate-700">
            I started as a developer at an online learning company. When the dot-com bust took us from more than 100 people to 15, I was one of the 15. Over my time there, I worked as a programmer, designer, support contact, and department manager. I got to see the same software from just about every side.
          </p>
          <p className="mt-4 leading-7 text-slate-700">
            Later, I wrote user guides for patient check-in kiosks and helped organizations improve the way work moved through their teams. At Sweetwater, I lead implementation and training. One question I like to ask is, “If the person who usually handles this is out tomorrow, would someone else know what to do?”
          </p>
          <a href="https://www.linkedin.com/in/shereecrowe/" className="mt-3 inline-flex min-h-11 items-center font-semibold text-blue-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
            Sheree Crowe on LinkedIn
          </a>
        </article>
      </div>

      <section className="pb-14 lg:pb-24">
        <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-5xl">So we built a company together</h2>
        <p className="mt-5 max-w-[65ch] leading-7 text-slate-700">
          Between us, we have worked on both sides. Large companies have whole teams whose only job is making the work flow. In a small business, that job falls to the owner.
        </p>
        <blockquote className="mt-6 border-l-3 border-blue-600 pl-4 text-xl font-bold text-slate-900">
          The software is rarely what fails. The rollout is.
        </blockquote>
        <p className="mt-6 max-w-[65ch] leading-7 text-slate-700">
          Sweetwater Technology is that lesson turned into a company. Clint builds the AI tools, websites and apps. Sheree leads implementation and training.
        </p>
        <p className="mt-4 max-w-[65ch] leading-7 text-slate-700">
          Together we have built more than 10 applications, in freight, home inspection, agriculture, education and consumer mobile. We run a business of our own too, so we know what a dropped handoff costs.
        </p>
        <a href="/work/" className="mt-3 inline-flex min-h-11 items-center font-semibold text-blue-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
          See what we’ve built
        </a>
      </section>

      <section className="rounded-3xl bg-slate-900 p-8 text-white sm:p-12 lg:p-16">
        <h2 className="text-3xl font-black tracking-tight text-balance sm:text-5xl">How we decide where AI fits</h2>
        <p className="mt-5 max-w-[65ch] leading-7 text-slate-200">
          We picked up AI early and use it in our own work, from building software to trying out different ways to explain an idea. Having a first draft to work with is useful. Knowing enough about the job to spot what that draft missed matters just as much.
        </p>
        <p className="mt-4 max-w-[65ch] leading-7 text-slate-200">
          When we teach a team, we start by asking someone to walk us through a task they know well. What takes longer than it should? Which decisions depend on their experience? If we see a place where AI might help, we try it together on a familiar example. The people who do the work can tell us whether the result is useful and how much effort it takes to check.
        </p>
        <p className="mt-4 max-w-[65ch] text-xl leading-8 text-blue-200">
          Sometimes that exercise points to a simpler fix. A clearer checklist may be all the team needs.
        </p>
      </section>

      <aside aria-label="Featured coverage" className="mt-10 rounded-2xl border border-blue-100 bg-blue-50/80 p-5 sm:p-8">
        <p className="text-sm font-bold text-blue-800">Featured in {CHATGPT_FEATURE.publication}</p>
        <p className="mt-2 leading-7 text-slate-600">The {CHATGPT_FEATURE.publishedOn} feature explores the connection between our growing operation and the technology we build.</p>
        <a href={`/news/${CHATGPT_FEATURE.slug}/`} className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-blue-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
          Explore the feature <ArrowRight aria-hidden="true" className="h-4 w-4 flex-none" />
        </a>
      </aside>

      <section className="py-14 lg:py-24">
        <h2 className="max-w-[23ch] text-3xl font-black tracking-tight text-balance text-slate-900 sm:text-5xl">
          Where does work get stuck in your business?
        </h2>
        <p className="mt-5 max-w-[65ch] leading-7 text-slate-700">
          Bring one example to a free 20-minute call. An inquiry you keep answering from scratch. A follow-up that depends on someone remembering. A task your team does twice because two tools don’t talk to each other. We’ll talk through how it works today and where we’d start.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <a href="/book/" className="inline-flex min-h-12 items-center rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
            Book a free 20-minute call
          </a>
          <a href="/#contact-form" className="inline-flex min-h-12 items-center justify-center rounded-full border border-blue-700 px-6 py-3 font-bold text-blue-800 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
            Send us a message
          </a>
        </div>
      </section>
    </div>
  </main>
);
