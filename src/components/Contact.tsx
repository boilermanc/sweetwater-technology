import { HOME_FAQS } from '../homeContent';
import { ContactForm } from './ServiceContactForm';

export const Contact = () => <>
  <section aria-labelledby="questions-title" className="bg-white">
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <h2 id="questions-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">A few common questions</h2>
      <div className="mt-6 space-y-3">
        {HOME_FAQS.map(faq => <details key={faq.question} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <summary className="cursor-pointer rounded font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">{faq.question}</summary>
          <p className="mt-3 leading-7 text-slate-700">{faq.answer}</p>
        </details>)}
      </div>
    </div>
  </section>
  <section id="contact" aria-labelledby="contact-title" className="scroll-mt-24 border-y border-blue-100 bg-blue-50">
    <div className="mx-auto grid max-w-6xl gap-6 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-2 lg:gap-10">
      <div>
        <h2 id="contact-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">What’s slowing you down?</h2>
        <p className="mt-3 leading-7 text-slate-700">Reach out when a task keeps taking too much time, a website or system is falling short, or you’re ready to build something new. We’ll talk through what you have today and how we can structure solutions.</p>
        <a href="/book/" className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">Book a free 20-minute call</a>
      </div>
      <div id="contact-form" className="scroll-mt-28">
        <h3 className="mb-3 text-xl font-bold text-slate-900">Send us a note</h3>
        <ContactForm />
      </div>
    </div>
  </section>
</>;
