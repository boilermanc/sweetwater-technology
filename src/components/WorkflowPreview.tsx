import { ArrowRight } from 'lucide-react';

const walkthrough = '/media/workflow-walkthrough';

export function WorkflowPreview() {
  return <section id="workflow-explainer" aria-labelledby="workflow-preview-title" className="grid scroll-mt-24 gap-4 rounded-3xl border border-slate-700 bg-slate-900 p-5 shadow-lg shadow-slate-900/20 sm:p-6 md:grid-cols-[1fr_1.4fr] md:items-center md:gap-6">
    <div>
      <h3 id="workflow-preview-title" className="text-2xl font-bold text-white">See what this looks like</h3>
      <p className="mt-2 leading-7 text-slate-200">Follow an inspection request, a freight quote, and a question customers ask all the time.</p>
      <a href="#week-section" className="mt-2 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-blue-200 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
        Find a task to start with <ArrowRight size={16} aria-hidden="true" />
      </a>
    </div>
    <video controls playsInline preload="none" poster={`${walkthrough}.webp`} aria-label="Narrated walkthrough of the three workflow examples" className="aspect-video w-full rounded-xl border border-slate-700 bg-slate-950">
      <source src={`${walkthrough}.mp4`} type="video/mp4" />
      <track kind="captions" src={`${walkthrough}.vtt`} srcLang="en" label="English" />
      <a href={`${walkthrough}.mp4`}>Open the walkthrough video</a>
    </video>
  </section>;
}
