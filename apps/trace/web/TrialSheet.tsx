import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import type { PublishedTreeNode } from '../interview-model.ts'
import type { decisionPath } from './workflow-map.ts'
import { estimateTimeSaved } from './time-estimate.ts'
import './trial-sheet.css'

type Props = {
  workflow: string
  status: string
  task: PublishedTreeNode
  branch?: ReturnType<typeof decisionPath>
}

const fields = [
  ['cases', 'Cases per month'],
  ['usual', 'Usual minutes per case'],
  ['trial', 'AI trial minutes per case'],
] as const

function TimeEstimate() {
  const id = useId()
  const [values, setValues] = useState({ cases: '', usual: '', trial: '' })
  const result = estimateTimeSaved(values.cases, values.usual, values.trial)
  return <details className="trial-estimate">
    <summary>Estimate time saved</summary>
    <p id={id}>Use estimates or measured averages for cases that reach this task. Count staff time, including preparation, human review and corrections. These numbers are temporary and stay on this screen.</p>
    {fields.map(([key, label]) => <label key={key}>
      {label}
      <input type="number" min="0" step={key === 'cases' ? 1 : 'any'}
        inputMode={key === 'cases' ? 'numeric' : 'decimal'} autoComplete="off"
        aria-invalid={result?.field === key} aria-describedby={result?.field === key ? id + '-result' : id}
        value={values[key]} onChange={e => setValues({ ...values, [key]: e.target.value })} />
    </label>)}
    <output id={id + '-result'} aria-live="polite" aria-atomic="true">
      {result?.error || (result?.minutes !== undefined && <>
        <strong>{result.summary}</strong>
        <span>{result.minutes > 0
          ? 'Check the results against past cases. Fix any errors or missed exceptions and retest.'
          : 'Keep the current process. Reconsider the handoff or try another task.'}</span>
      </>)}
    </output>
  </details>
}

export function TrialSheet({ workflow, status, task, branch = [] }: Props) {
  const [printing, setPrinting] = useState(false)
  useEffect(() => {
    if (!printing) return
    function finish() { setPrinting(false) }
    window.addEventListener('afterprint', finish)
    window.print()
    return () => window.removeEventListener('afterprint', finish)
  }, [printing])

  return <>
    <button type="button" className="print-trial" onClick={() => setPrinting(true)}>
      <Printer size={15} />Print test sheet
    </button>
    <TimeEstimate key={JSON.stringify([workflow, task.path, task.text, task.agentWork, task.humanWork, branch])} />
    {printing && createPortal(<article className="trial-sheet">
      <header><strong>Trace &nbsp; / &nbsp; Automation test</strong><span>{status}</span></header>
      <p>{workflow}</p>
      <h1>{task.text}</h1>
      {branch.length > 0 && <section>
        <strong>Use cases that followed this path</strong>
        <ol>{branch.map(({ question, answer }, i) => <li key={i}>{question} <b>{answer}</b></li>)}</ol>
      </section>}
      <p><strong>Proposed agent work</strong> · {task.agentWork}</p>
      <p><strong>Human review</strong> · {task.humanWork || 'The workflow owner checks each result against the expected outcome.'}</p>
      <p>Reviewer _____________________________ &nbsp; Date ___________________</p>
      <h2>Try ten past cases on copies</h2>
      <p>Include an exception if available. Use case numbers only. Write down the expected result first. Include review and correction time in the trial minutes.</p>
      <table>
        <thead><tr><th>Case</th><th>Exception?</th><th>Usual min</th><th>Trial min</th><th>Mistakes</th><th>Expected result / corrections</th></tr></thead>
        <tbody>{Array.from({ length: 10 }, (_, index) => <tr key={index}>
          <th scope="row">{index + 1}</th><td /><td /><td /><td /><td />
        </tr>)}</tbody>
        <tfoot><tr><th scope="row">Total</th><td /><td /><td /><td /><td /></tr></tfoot>
      </table>
      <h2>Review the results</h2>
      <p>Minutes saved per case = (usual total − trial total) ÷ 10. For any error or missed exception, revise the rule and retest. If no time was saved, reconsider the handoff.</p>
      <p>Next action ______________________________________ &nbsp; Owner __________________</p>
    </article>, document.body)}
  </>
}
