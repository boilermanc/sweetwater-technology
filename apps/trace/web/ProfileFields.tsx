import { profileSuggestions } from './business-examples.ts'
import { BusinessInput } from './DraftText.tsx'
import { Check } from 'lucide-react'
import type { Profile } from '../interview-model.ts'

const quickAnswers: Partial<Record<keyof Profile, string[]>> = {
  type: ['Field service', 'Retail', 'Professional services', 'Manufacturing'],
  employees: ['Just me', '2–10', '11–50', '51+'],
  roles: ['Owner', 'Manager', 'Coordinator', 'Sales', 'Support'],
}

function ProfileChoices({ field, label, value, industry, onChange }: {
  field: keyof Profile; label: string; value: string; industry: string; onChange: (value: string) => void
}) {
  const multiple = field === 'services' || field === 'roles'
  const choices = (multiple && profileSuggestions(industry)?.[field]) || quickAnswers[field]
  if (!choices) return null
  const selected = multiple ? value.split(',').map(part => part.trim()).filter(Boolean) : [value.trim()]
  return <div className="interview-choices" role="group" aria-label={label + ' suggestions'}>{choices.map(choice => {
    const active = selected.some(part => part.toLowerCase() === choice.toLowerCase())
    function choose() {
      if (!multiple) return onChange(choice)
      const next = active ? selected.filter(part => part.toLowerCase() !== choice.toLowerCase()) : [...selected, choice]
      onChange(next.join(', '))
    }
    return <button type="button" key={choice} aria-pressed={active} onClick={choose}>
      {multiple && active && <Check size={13} aria-hidden="true" />}{choice}
    </button>
  })}</div>
}

const groups = [
  [
    { key: 'business', label: 'Business name', placeholder: 'The name your team uses' },
    { key: 'type', label: 'Business type', placeholder: 'Your trade or industry' },
    { key: 'location', label: 'Location', placeholder: 'City, region or service area' },
  ],
  [
    { key: 'services', label: 'Service lines', placeholder: 'What do you offer?' },
    { key: 'employees', label: 'Team size', placeholder: 'How many people work here?' },
    { key: 'roles', label: 'Roles', placeholder: 'Your role and others' },
  ],
] as const

export function ProfileFields({ step, profile, original, onChange }: {
  step: 0 | 1; profile: Profile; original?: Profile; onChange: (profile: Profile) => void
}) {
  return groups[step].map(({ key, label, placeholder }) => <div key={key}>
    <label>{label}<BusinessInput required pattern={'.*\\S.*'} title="Enter at least one non-space character."
      maxLength={500} value={profile[key]} original={original?.[key]} placeholder={placeholder}
      onChange={e => onChange({ ...profile, [key]: e.target.value })} /></label>
    <ProfileChoices industry={profile.type} field={key} label={label} value={profile[key]} onChange={value => onChange({ ...profile, [key]: value })} />
  </div>)
}
