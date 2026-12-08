import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, GitBranch, KeyRound, LogOut, Mail, Plus } from 'lucide-react'
import { SweetwaterLogo } from '../../../src/components/SweetwaterLogo'
import type { PilotView } from '../pilot-model.ts'
import { isCompanyProfileComplete, type InterviewParticipant } from '../interview-model.ts'
import type { WebsiteResearch } from '../company-website-model.ts'
import { CompanySetup } from './CompanySetup.tsx'
import { ParticipantFields } from './ParticipantFields.tsx'
import { PilotRequestError, pilotRequest, studyLink, type SavePilot } from './pilot-client.ts'
import { PilotStudy } from './PilotStudy.tsx'
import { AutomationMap } from './AutomationMap.tsx'
import { mapWorkflow } from './workflow-map.ts'
import './pilot.css'

const clientId = location.pathname.split('/')[2] || ''
const tokenKey = 'trace-pilot-session:' + clientId
const requestedStudy = new URLSearchParams(location.search).get('study')

function SignIn({ onVerify }: { onVerify: (token: string) => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (sent) {
        const result = await pilotRequest<{ token: string }>(clientId, '', { email: email.trim(), code: code.trim() }, '/verify')
        onVerify(result.token)
      } else {
        await pilotRequest(clientId, '', { email: email.trim() }, '/code')
        setSent(true)
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return <section className="pilot-gate">
    <div className="pilot-gate-icon"><KeyRound aria-hidden="true" /></div>
    <h1>{sent ? 'Enter your sign-in code' : 'Open your team workspace'}</h1>
    <p>{sent ? 'Use the code sent to ' + email + ' if this address has access.' : 'Enter the email address your team invited to Sweetwater Trace.'}</p>
    <form className="pilot-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        {sent
          ? <label>Sign-in code<input autoFocus required type="text" autoComplete="one-time-code" inputMode="numeric" maxLength={12} value={code} onChange={e => setCode(e.target.value)} /></label>
          : <label>Email address<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>}
        <button className="primary" type="submit">{busy ? 'Please wait…' : sent ? 'Open workspace' : 'Email me a code'}<ArrowRight size={16} /></button>
        {sent && <button type="button" className="pilot-text" onClick={() => { setSent(false); setCode(''); setError('') }}>Request a new code or change email</button>}
      </fieldset>
    </form>
    {error && <p role="alert">{error}</p>}
  </section>
}

function CreateWorkflow({ credits, initialParticipants, save, onCancel }: {
  credits: number; initialParticipants: InterviewParticipant[]; save: SavePilot; onCancel: () => void
}) {
  const [id] = useState(() => crypto.randomUUID())
  const [participants, setParticipants] = useState(initialParticipants)
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const field = (key: string) => String(data.get(key) ?? '').trim()
    const entry = data.get('entry') === 'walkthrough' ? 'walkthrough' : 'interview'
    if (await save({ action: 'create', id, name: field('name'), start: field('start'), end: field('end'), entry, participants }, 'Workflow created.')) {
      location.assign(studyLink(clientId, id) + '#' + entry)
    }
  }
  return <section className="pilot-card pilot-create">
    <h2>Which job do you explain over and over?</h2>
    <form className="pilot-form" onSubmit={create}>
      <label>Workflow name<input autoFocus name="name" required maxLength={120} placeholder="From quote request to booked visit" /></label>
      <label>What starts the job?<input name="start" required maxLength={500} placeholder="A customer asks for a quote" /></label>
      <label>How do you know it is finished?<input name="end" required maxLength={500} placeholder="A visit is confirmed on the calendar" /></label>
      <label>How would you like to start?<select name="entry" defaultValue="interview"><option value="interview">Guided interview</option><option value="walkthrough">Collect team walkthroughs</option></select></label>
      <details className="pilot-participants-review" onInvalidCapture={event => { event.currentTarget.open = true }}>
        <summary>Interview participants ({participants.length})</summary>
        <ParticipantFields participants={participants} onChange={setParticipants} />
      </details>
      <p>Starting this workflow uses 1 of your {credits} remaining {credits === 1 ? 'credit' : 'credits'}.</p>
      <div className="pilot-actions"><button className="primary">Use 1 credit and start</button><button type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  </section>
}

function Workspace({ view, save, lookup }: { view: PilotView; save: SavePilot; lookup: (website: string) => Promise<WebsiteResearch> }) {
  const [screen, setScreen] = useState<'workflows' | 'map' | 'setup' | 'profile' | 'create'>(() => {
    if (view.isOwner && !view.studies.length && !isCompanyProfileComplete(view.companyProfile)) return 'setup'
    return view.isOwner && location.hash === '#map' ? 'map' : 'workflows'
  })
  const map = screen === 'map'
  function changeView(next: boolean) {
    setScreen(next ? 'map' : 'workflows')
    history.replaceState(null, '', location.pathname + (next ? '#map' : ''))
  }
  function startWorkflow() {
    history.replaceState(null, '', location.pathname)
    setScreen(isCompanyProfileComplete(view.companyProfile) ? 'create' : 'setup')
  }
  if (screen === 'setup' || screen === 'profile') return <CompanySetup view={view} save={save} lookup={lookup}
    onCancel={view.studies.length || screen === 'profile' ? () => changeView(false) : undefined}
    onComplete={() => setScreen(screen === 'setup' && view.credits > 0 ? 'create' : 'workflows')} />
  return <>
    <div className="pilot-title"><div><p className="pilot-context">{view.name}</p><h1>{map ? 'Automation map' : 'Your workflows'}</h1></div>
      {view.isOwner && <div className="pilot-actions"><span className="pilot-credit">{view.credits} workflow {view.credits === 1 ? 'credit' : 'credits'}</span>
        <button onClick={() => setScreen('profile')}>Company profile</button>
        {view.credits > 0 && screen !== 'create' && <button className="primary" onClick={startWorkflow}><Plus size={16} />Start a workflow</button>}
      </div>}
    </div>
    {view.isOwner && <nav className="am-workspace-nav" aria-label="Workspace views">
      <button aria-pressed={!map} onClick={()=>changeView(false)}>Workflows</button>
      <button aria-pressed={map} onClick={()=>changeView(true)}>Automation map</button>
    </nav>}
    {map ? <AutomationMap workflows={view.studies.map(study=>mapWorkflow(view.clientId, study))}/> : <>
    {screen === 'create' && <CreateWorkflow credits={view.credits} initialParticipants={view.interviewParticipants ?? []} save={save} onCancel={() => changeView(false)} />}
    {view.isOwner && !view.credits && <p className="pilot-note">Contact <a href="mailto:team@sweetwater.technology?subject=Sweetwater%20Trace%20workflow%20credits">Sweetwater</a> for more workflow credits. Your existing workflows remain available.</p>}
    {!view.studies.length && screen !== 'create' && <div className="pilot-card pilot-empty"><GitBranch size={28} /><h2>{view.isOwner ? 'Your first workflow starts here' : 'Your assignments will appear here'}</h2>
      <p>{view.isOwner ? 'Choose a recurring job your team should be able to handle consistently.' : 'Check with the person who invited you if you expected to see a workflow.'}</p></div>}
    <div className="pilot-library">{view.studies.map(study => {
      const mine = study.walkthroughs.find(w => w.email === view.email)
      const published = study.publications.at(-1)
      let action = mine?.done ? 'Review your walkthrough' : 'Continue walkthrough'
      let section = 'walkthrough'
      if (study.role === 'reader' || (study.role === 'owner' && published && !study.decision?.question)) {
        action = 'Read playbook'; section = 'playbook'
      } else if (study.role === 'owner' && study.interview) {
        action = study.interview.tree.length ? 'Review decision tree' : 'Continue interview'
        section = 'interview'
      } else if (study.role === 'owner' && mine?.done) {
        const hasTeamAccount = study.submittedWalkthroughs.some(w => w.email !== view.email)
        action = hasTeamAccount ? 'Review team accounts' : 'Invite a teammate'
        section = hasTeamAccount ? 'compare' : 'team'
      }
      return <a key={study.id} className="pilot-study-link" href={studyLink(clientId, study.id) + '#' + section}>
        <div className="pilot-inline"><BookOpen size={19} /><span className="pilot-tag">{published ? 'Published · v' + published.version : 'In progress'}</span></div>
        <h2>{study.name}</h2><p>{study.start} → {study.end}</p>
        <strong>{action}<ArrowRight size={15} /></strong>
      </a>
    })}</div>
    </>}
  </>
}

export default function Pilot() {
  const [token, setToken] = useState(() => sessionStorage.getItem(tokenKey) ?? '')
  const [view, setView] = useState<PilotView | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [reload, setReload] = useState(0)
  const saveLock = useRef(false)
  const revision = useRef(0)
  function acceptView(next: PilotView) {
    revision.current = next.revision
    setView(next)
  }

  function signOut() {
    sessionStorage.removeItem(tokenKey)
    setToken(''); setView(null); setError(''); setNotice(''); setConflict(false)
  }
  useEffect(() => {
    if (!token || !clientId) return
    let active = true
    pilotRequest<PilotView>(clientId, token).then(next => {
      if (active) { acceptView(next); setError(''); setConflict(false) }
    }).catch((err: Error) => {
      if (!active) return
      if (err instanceof PilotRequestError && err.status === 401) signOut()
      setError(err.message)
    })
    return () => { active = false }
  }, [token, reload])
  const save: SavePilot = async (change, message) => {
    if (!view || saveLock.current || conflict) return false
    saveLock.current = true
    setSaving(true); setError(''); setNotice('')
    try {
      const next = await pilotRequest<PilotView>(clientId, token, { ...change, revision: revision.current })
      acceptView(next); setNotice(message)
      return true
    } catch (err) {
      if (err instanceof PilotRequestError && err.status === 409) setConflict(true)
      if (err instanceof PilotRequestError && err.status === 401) signOut()
      setError((err as Error).message)
      return false
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }
  async function refreshStudy() {
    if (saveLock.current) return false
    saveLock.current = true
    setSaving(true); setError(''); setNotice('')
    try {
      const next = await pilotRequest<PilotView>(clientId, token)
      acceptView(next)
      return true
    } catch (err) {
      if (err instanceof PilotRequestError && err.status === 401) signOut()
      setError((err as Error).message)
      return false
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }
  const study = view?.studies.find(s => s.id === requestedStudy)
  return <div className="pilot-app shell">
    <a className="skip" href="#pilot-content">Skip to content</a>
    <header className="topbar"><div className="frame top-inner">
      <a className="brand" href={'/pilot/' + encodeURIComponent(clientId)}><SweetwaterLogo markClassName="studio-mark" /><span className="product-name">Trace</span></a>
      {token && <div className="pilot-account">{view && <span>{view.email}</span>}<button disabled={saving} onClick={signOut}><LogOut size={15} />Sign out</button></div>}
    </div></header>
    <main className="frame" id="pilot-content">
      {!clientId ? <section className="pilot-gate"><Mail /><h1>Open your invitation</h1><p>Use the workspace link your team shared with you.</p></section>
        : !token ? <SignIn onVerify={key => { sessionStorage.setItem(tokenKey, key); setError(''); setToken(key) }} />
        : !view && !error ? <p className="pilot-note" role="status">Opening your workspace…</p> : null}
      {error && <div className="pilot-error" role="alert"><p>{error}</p>
        {conflict ? <a href={location.href}>Reload the saved version</a> : token && !view && <button onClick={() => setReload(v => v + 1)}>Try again</button>}
      </div>}
      {view && token && <>
        {requestedStudy && <a className="pilot-back" href={'/pilot/' + encodeURIComponent(clientId)}><ArrowLeft size={15} />{view.name}</a>}
        <p className="pilot-feedback" role="status">{saving ? 'Saving…' : notice}</p>
        <fieldset className="pilot-workspace" disabled={saving || conflict} aria-label="Pilot workspace" aria-busy={saving}>
          {requestedStudy ? study
            ? <PilotStudy key={study.id} view={view} study={study} save={save} refresh={refreshStudy} />
            : <div className="pilot-card"><h1>Workflow unavailable</h1><p>Ask the owner to check your invitation or select a workflow from your workspace.</p></div>
            : <Workspace view={view} save={save} lookup={website => pilotRequest<WebsiteResearch>(clientId, token, { website }, '/website')} />}
        </fieldset>
      </>}
    </main>
  </div>
}
