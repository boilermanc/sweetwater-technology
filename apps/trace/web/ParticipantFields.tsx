import { BusinessInput } from './DraftText.tsx'
import { Plus, X } from 'lucide-react'
import type { InterviewParticipant } from '../interview-model.ts'
import './participants.css'

export function ParticipantFields({ participants, original = [], onChange }: {
  participants: InterviewParticipant[]
  original?: InterviewParticipant[]
  onChange: (participants: InterviewParticipant[]) => void
}) {
  // Align with the server's roster matching. Deleting a row shifts the others,
  // but each saved name or role can only be reused once.
  function savedField(index: number, field: keyof InterviewParticipant) {
    const value = participants[index][field].trim()
    const used = participants.slice(0, index).filter(person => person[field].trim() === value).length
    return original.filter(person => person[field] === value)[used]?.[field]
  }
  function update(index: number, field: keyof InterviewParticipant, value: string) {
    onChange(participants.map((person, i) => i === index ? { ...person, [field]: value } : person))
  }
  return <fieldset className="participant-fields">
    <legend>Interview participants</legend>
    <p>Optional. This private list helps tailor the questions. To give someone access, invite them separately in Team.</p>
    {participants.map((person, i) => <div className="participant-row" key={i}>
      <label>Name<BusinessInput required pattern={'.*\\S.*'} title="Enter a participant name." maxLength={120} value={person.name} original={savedField(i, 'name')} onChange={e => update(i, 'name', e.target.value)} /></label>
      <label>Role in the work<BusinessInput required pattern={'.*\\S.*'} title="Enter the participant’s role." maxLength={120} value={person.role} original={savedField(i, 'role')} onChange={e => update(i, 'role', e.target.value)} /></label>
      <button type="button" aria-label={'Remove ' + (person.name || 'participant ' + (i + 1))}
        onClick={() => onChange(participants.filter((_, index) => index !== i))}><X size={16} /></button>
    </div>)}
    {participants.length < 30 && <button type="button" onClick={() => onChange([...participants, { name: '', role: '' }])}>
      <Plus size={15} />Add participant
    </button>}
  </fieldset>
}
