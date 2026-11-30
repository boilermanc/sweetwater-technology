const explainerVideo = '/media/trace-explainer.mp4';

export function TraceExplainer({ compact = false }: { compact?: boolean }) {
  const Heading = compact ? 'h4' : 'h2';

  return <section id="trace-explainer" aria-labelledby="trace-explainer-title" className="min-w-0 scroll-mt-24">
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <Heading id="trace-explainer-title" className={compact ? 'font-bold text-slate-950' : 'text-2xl font-black tracking-tight text-slate-950 sm:text-3xl'}>Watch how Trace works</Heading>
      <p className="text-sm font-medium text-slate-600">37 seconds · No audio</p>
    </div>
    <video controls playsInline preload="none" poster="/media/trace-explainer.webp" aria-labelledby="trace-explainer-title" className="aspect-video w-full rounded-2xl border border-blue-100 bg-blue-50">
      <source src={explainerVideo} type="video/mp4" />
      <a href={explainerVideo}>Open the Sweetwater Trace explainer video</a>
    </video>
    <details className="mt-4 max-w-3xl text-slate-700">
      <summary className="cursor-pointer rounded-sm font-semibold text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">Read the video transcript</summary>
      <ol className="mt-3 list-decimal space-y-2 pl-6 leading-7">
        <li>Find what to automate across your business. Trace can map work in customer service, sales, operations, purchasing, finance, and HR. Examples include taking requests, following up on estimates, scheduling jobs, reordering stock, sending invoices and collecting payments, and onboarding new hires.</li>
        <li>A customer texts, “Can someone come out today?” The office usually texts available times. The field team calls back when a customer needs same-day service.</li>
        <li>Trace compares the team’s walkthroughs and maps the steps. Log the request, check the details, and reply. For a same-day request, the field team calls the customer back.</li>
        <li>The owner reviews the map. Logging the request could be automated and AI could help check the details. A person handles the reply.</li>
        <li>Review the opportunities with your team and decide what to tackle first. Examples include logging incoming requests, flagging low stock, and sending routine payment reminders.</li>
        <li>Bring one workflow. Book a 20-minute Trace demo at sweetwater.technology/trace to map the steps and look for automation opportunities.</li>
      </ol>
    </details>
  </section>;
}
