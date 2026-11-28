import { ArrowRight, CheckCircle2, FileText, Inbox, MessageSquareReply } from 'lucide-react';
import { useState } from 'react';

const workflows = [
  {
    label: 'Inspection intake',
    icon: FileText,
    before: ['Read the inquiry and pull out the property details.', 'Copy the details into the estimate and keep track of the next step.'],
    after: ['Keep the inquiry, estimate, and next step together.', 'Review the estimate and decide who should follow up.'],
  },
  {
    label: 'Freight quotes',
    icon: Inbox,
    before: ['Read the freight email and copy the lane, weight, and equipment.', 'Prepare the quote and double-check the details.'],
    after: ['Use the inbound email to prepare a quote draft.', 'Review and edit the draft before sending it yourself.'],
  },
  {
    label: 'Repeat questions',
    icon: MessageSquareReply,
    before: ['Search old replies for an answer to a familiar question.', 'Rewrite it for the customer who asked this time.'],
    after: ['Draft from answers your team has already approved.', 'Check the details and personalize the reply before sending.'],
  },
];

export function WorkflowPreview() {
  const [scenario, setScenario] = useState(0);
  const [after, setAfter] = useState(true);
  const workflow = workflows[scenario];
  return <section aria-labelledby="workflow-preview-title" className="rounded-3xl border border-slate-700 bg-slate-900 p-5 shadow-2xl shadow-blue-950/50 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
      <h2 id="workflow-preview-title" className="text-lg font-bold text-white">See a workflow in practice</h2>
      <div role="group" aria-label="Workflow view" className="flex flex-wrap gap-1 rounded-2xl bg-slate-950 p-1">
        {([{ label: 'Before', selected: !after }, { label: 'With help', selected: after }]).map((view, index) => (
          <button key={view.label} type="button" aria-pressed={view.selected} onClick={() => setAfter(index === 1)} className={'min-h-10 rounded-xl px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-300 ' + (view.selected ? 'bg-blue-700 text-white' : 'text-slate-300 hover:text-white')}>
            {view.label}
          </button>
        ))}
      </div>
    </div>
    <div role="group" aria-label="Workflow examples" className="mt-4 flex flex-wrap gap-2">
      {workflows.map((item, index) => <button key={item.label} type="button" aria-pressed={scenario === index} onClick={() => setScenario(index)} className={'inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-300 ' + (scenario === index ? 'border-blue-400 bg-blue-950 text-blue-100' : 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700')}>
        <item.icon size={16} aria-hidden="true" />{item.label}
      </button>)}
    </div>
    <div aria-live="polite" className="mt-4 min-h-36 rounded-2xl border border-slate-700 bg-slate-950 p-4">
      <p className="text-sm font-bold text-blue-200">{workflow.label} · {after ? 'With help' : 'Before'}</p>
      <ol className="mt-3 space-y-3 text-sm leading-6 text-slate-200">
        {(after ? workflow.after : workflow.before).map((step, index) => <li key={step} className="flex items-start gap-2">
          {after ? <CheckCircle2 size={17} className="mt-1 shrink-0 text-blue-300" aria-hidden="true" /> : <span className="mt-px shrink-0 font-semibold text-slate-400" aria-hidden="true">{index + 1}.</span>}
          <span>{step}</span>
        </li>)}
      </ol>
    </div>
    <a href="#week-section" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-blue-200 underline underline-offset-4">
      Find a task to start with <ArrowRight size={16} aria-hidden="true" />
    </a>
  </section>;
}
