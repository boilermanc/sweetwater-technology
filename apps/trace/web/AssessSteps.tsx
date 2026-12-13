import { useState } from 'react'
import type { PilotStudyView } from '../pilot-model.ts'
import { evidenceOptions, type AssessmentSource } from './pilot-flow.ts'

export function AssessSteps({ study, email, useDraft, onContinue, onCancel }: {
  study: PilotStudyView
  email: string
  useDraft: AssessmentSource
  onContinue: (notes: string, sources: string[]) => void
  onCancel: () => void
}) {
  const options = evidenceOptions(study, email, useDraft)
  const [selected, setSelected] = useState<boolean[]>(() => options.map((_, i) => useDraft !== 'walkthroughs' && i === 0))
  const existing = study.assessmentNeedsReview ? '' : study.interview?.notes ?? ''
  const [keep, setKeep] = useState(() => Boolean(existing) && useDraft !== 'walkthroughs')
  const chosen = options.filter((_, i) => selected[i])
  const retained = keep ? study.assessmentSources ?? [] : []
  const sources = [...new Set([...retained, ...chosen.map(item => item.label)])]
  // A previously selected source may have been redacted by the owner. Do not
  // silently append the original private text again when keeping those notes.
  const added = chosen.flatMap(({ label, text }) => {
    const block = label + '\n' + text
    const inNotes = ('\n\n' + existing + '\n\n').includes('\n\n' + block + '\n\n')
    return keep && (retained.includes(label) || inNotes) ? [] : [block]
  })
  const notes = [keep ? existing : '', ...added].filter(Boolean).join('\n\n')
  const tooLong = notes.length > 16000
  return <section className="pilot-card pilot-playbook">
    <h2>Choose what to assess</h2>
    <p>Bring the chosen instructions or selected walkthroughs into the guided interview. This uses no additional credit.</p>
    <p>Check the notes on the next screen. Remove private details before asking OpenAI to suggest who should handle each step.</p>
    {study.assessmentNeedsReview && <p className="pilot-note">A source changed. Start with the updated material below. Your earlier interview stays available until you save the new notes.</p>}
    {existing && <label className="pilot-check"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} />Include existing interview notes</label>}
    {keep && added.length < chosen.length && <p className="pilot-hint" role="status">A source is already in your notes. We’ll keep your edits and include it once. To use the original text instead, uncheck “Include existing interview notes”.</p>}
    {options.map(({ label, text }, i) => <div className="pilot-option" key={label}>
      <label className="pilot-check"><input type="checkbox" checked={selected[i] ?? false}
        onChange={e => setSelected(selected.map((value, index) => index === i ? e.target.checked : value))} />{label}</label>
      <blockquote>{text}</blockquote>
    </div>)}
    {tooLong && <p role="alert">Choose fewer sources. Your selection is {notes.length - 16000} characters over the limit.</p>}
    <div className="pilot-actions">
      <button className="primary" disabled={tooLong || !selected.some(Boolean)} onClick={() => onContinue(notes, sources)}>Review interview notes</button>
      <button onClick={onCancel}>Back to playbook</button>
    </div>
  </section>
}
