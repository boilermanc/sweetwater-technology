import { containsEmoji } from '../text-policy.ts'
import { BusinessInput } from './DraftText.tsx'
import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Building2, Check, Globe2, Users } from 'lucide-react'
import type { WebsiteResearch } from '../company-website-model.ts'
import { emptyProfile, isCompanyProfileComplete } from '../interview-model.ts'
import type { PilotView } from '../pilot-model.ts'
import type { SavePilot } from './pilot-client.ts'
import { ParticipantFields } from './ParticipantFields.tsx'
import { ProfileFields } from './ProfileFields.tsx'
import './company-setup.css'

type Props = {
  view: PilotView
  save: SavePilot
  lookup: (website: string) => Promise<WebsiteResearch>
  onComplete: () => void
  onCancel?: () => void
}

const suggestionLabels = { business: 'Business name', type: 'Business type', location: 'Location', services: 'Service lines' }

export function CompanySetup({ view, save, lookup, onComplete, onCancel }: Props) {
  const [profile, setProfile] = useState(view.companyProfile ?? { ...emptyProfile, business: view.name })
  const [website, setWebsite] = useState(view.companyWebsite ?? '')
  const [participants, setParticipants] = useState(view.interviewParticipants ?? [])
  const [step, setStep] = useState<0 | 1>(() =>
    !isCompanyProfileComplete(view.companyProfile) && profile.business.trim() && profile.type.trim() && profile.location.trim() ? 1 : 0)
  const [results, setResults] = useState<WebsiteResearch | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const searchVersion = useRef(0)
  const title = useRef<HTMLHeadingElement>(null)

  const firstWorkflow = !view.studies.length && view.credits > 0
  const introduction = step === 0
    ? 'Trace uses these details to tailor interview questions to your business.' + (firstWorkflow ? ' Setting up your profile uses no credits.' : '')
    : firstWorkflow
      ? 'Pick suggestions or type your own answers. After saving, choose one recurring job to turn into a team playbook.'
      : 'Describe your team. You can change the list of participants for each workflow.'

  function editWebsite(value: string) {
    searchVersion.current++
    setWebsite(value)
    setResults(null)
    setSearchError('')
    setSearching(false)
  }

  async function findCompany() {
    const version = ++searchVersion.current
    setSearching(true)
    setResults(null)
    setSearchError('')
    try {
      const research = await lookup(website.trim())
      if (version === searchVersion.current) setResults(research)
    } catch (error) {
      if (version === searchVersion.current) setSearchError(error instanceof Error ? error.message : 'Website lookup failed.')
    } finally {
      if (version === searchVersion.current) setSearching(false)
    }
  }

  async function savePage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step === 1 && !isCompanyProfileComplete(profile)) {
      // The visible team fields passed native validation. Reveal the missing company field.
      const form = event.currentTarget
      setStep(0)
      requestAnimationFrame(() => form.reportValidity())
      return
    }
    if (!await save({
      action: 'companyProfile', profile, website, ...(step === 1 ? { participants } : {}),
    }, 'Company details saved.')) return
    if (step === 1) return onComplete()
    setStep(1)
    title.current?.focus()
  }

  return <section className="company-setup" aria-labelledby="company-setup-title">
    <aside className="company-steps" aria-label="Company setup progress">
      <p>Company profile</p>
      <ol>
        <li aria-current={step === 0 ? 'step' : undefined}>{step === 0 ? <Building2 /> : <Check />}Company details</li>
        <li aria-current={step === 1 ? 'step' : undefined}><Users />Team and participants</li>
      </ol>
    </aside>
    <div className="company-panel">
      <h1 id="company-setup-title" tabIndex={-1} ref={title}>{step === 0 ? 'Tell us about your company' : 'Who’s taking part?'}</h1>
      <p>{introduction}</p>
      <form className="pilot-form" onSubmit={savePage}>
        {step === 0 ? <>
          <section className="company-website">
            <label>Company website (optional)
              <BusinessInput inputMode="url" autoComplete="url" maxLength={2048} value={website} placeholder="yourcompany.com"
                onChange={e => editWebsite(e.target.value)} />
            </label>
            <button type="button" disabled={!website.trim() || searching || containsEmoji(website)} onClick={findCompany}>
              <Globe2 size={15} />{searching ? 'Searching website…' : 'Search website'}
            </button>
            <p className="company-hint">Search sends your public website address to OpenAI. Review suggestions or fill in the fields yourself.</p>
            {searching && <p role="status">Looking for company details…</p>}
            {searchError && <p role="alert">{searchError} You can enter your details below.</p>}
            {results && <div className="company-findings">
              <p role="status">{results.suggestions.length ? 'Choose which website suggestions to use.' : 'No company details found. Enter the fields below.'}</p>
              {results.suggestions.map(suggestion => {
                const applied = profile[suggestion.field] === suggestion.value
                return <div className="company-finding" key={suggestion.field}>
                  <div><small>{suggestionLabels[suggestion.field]}</small><p>{suggestion.value}</p>
                    <a target="_blank" rel="noreferrer" href={suggestion.source} aria-label={'Source for ' + suggestionLabels[suggestion.field]}>
                      {new URL(suggestion.source).hostname}<ArrowUpRight size={12} /></a>
                  </div>
                  <button type="button" aria-label={(applied ? 'Applied ' : 'Use ') + suggestionLabels[suggestion.field]} disabled={applied}
                    onClick={() => setProfile({ ...profile, [suggestion.field]: suggestion.value })}>
                    {applied && <Check size={14} />}{applied ? 'Applied' : 'Use'}
                  </button>
                </div>
              })}
            </div>}
          </section>
          <ProfileFields step={0} profile={profile} original={view.companyProfile} onChange={setProfile} />
        </> : <>
          <ProfileFields step={1} profile={profile} original={view.companyProfile} onChange={setProfile} />
          <ParticipantFields participants={participants} original={view.interviewParticipants} onChange={setParticipants} />
        </>}
        <div className="pilot-actions">
          {step === 1 && <button type="button" onClick={() => { setStep(0); title.current?.focus() }}><ArrowLeft size={16} />Back</button>}
          <button className="primary">{step === 0 ? 'Save and continue' : 'Save company profile'}<ArrowRight size={16} /></button>
          {onCancel && <button type="button" onClick={onCancel}>Back to workflows</button>}
        </div>
      </form>
    </div>
  </section>
}
