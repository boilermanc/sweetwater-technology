const walkthrough = '/media/workflow-walkthrough';

export function WorkflowPreview() {
  return <section id="workflow-explainer" aria-labelledby="workflow-preview-title" className="mx-auto max-w-4xl scroll-mt-24 rounded-3xl border border-slate-700 bg-slate-900 p-4 shadow-lg shadow-slate-900/20 sm:p-6">
    <h3 id="workflow-preview-title" className="mb-3 text-xl font-bold text-white sm:text-2xl">The work you do over and over</h3>
    <video controls playsInline preload="none" poster={`${walkthrough}.webp`} aria-label="Three problems caused by repetitive work and how to address them" className="aspect-video w-full rounded-xl border border-slate-700 bg-slate-950">
      <source src={`${walkthrough}.mp4`} type="video/mp4" />
      <track kind="captions" src={`${walkthrough}.vtt`} srcLang="en" label="English" />
    </video>
    <a href={`${walkthrough}.mp4`} target="_blank" rel="noopener" className="mt-1 inline-flex min-h-11 items-center rounded text-sm font-semibold text-blue-200 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4">
      Open video in a new tab
    </a>
  </section>;
}
