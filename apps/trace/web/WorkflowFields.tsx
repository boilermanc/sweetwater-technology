import { useState } from 'react'
import { BusinessInput } from './DraftText.tsx'
import type { PilotStudyView } from '../pilot-model.ts'

function boundary(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase().normalize()
}

export function WorkflowFields({ study }: { study?: PilotStudyView }) {
  const [start, setStart] = useState(study?.start ?? '')
  const [end, setEnd] = useState(study?.end ?? '')
  const sameBoundary = Boolean(start.trim()) && boundary(start) === boundary(end)
  const required = { required: true, pattern: '.*\\S.*', title: 'Enter at least one non-space character.' }
  return <>
    <label>Workflow name<BusinessInput autoFocus name="name" {...required} maxLength={120} defaultValue={study?.name} original={study?.name} placeholder="A short name your team recognizes" /></label>
    <label>What starts the job?<BusinessInput name="start" {...required} maxLength={500} value={start} original={study?.start} onChange={event => setStart(event.target.value)} placeholder="The event or request that starts the work" /></label>
    <label>How do you know it is finished?<BusinessInput name="end" {...required} maxLength={500} value={end} original={study?.end} onChange={event => setEnd(event.target.value)} placeholder="The result someone can check" /></label>
    {sameBoundary && <p className="pilot-hint" role="status">
      The start and finish match. What result can someone check when the job is done?
    </p>}
  </>
}
