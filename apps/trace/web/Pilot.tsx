import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, GitBranch, KeyRound, LogOut, Mail, Plus } from 'lucide-react'
import { SweetwaterLogo } from '../../../src/components/SweetwaterLogo'
import type { PilotView } from '../pilot-model.ts'
import { isCompanyProfileComplete } from '../interview-model.ts'
import type { WebsiteResearch } from '../company-website-model.ts'
import { CompanySetup } from './CompanySetup.tsx'
import { ParticipantFields } from './ParticipantFields.tsx'
import { PilotRequestError, pilotRequest, studyLink, type SavePilot } from './pilot-client.ts'
import { nextStep, recoverableText } from './pilot-flow.ts'
import { businessExamples } from './business-examples.ts'
import { WorkflowFields } from './WorkflowFields.tsx'
import { PilotStudy } from './PilotStudy.tsx'
import { AutomationMap } from './AutomationMap.tsx'
import { mapWorkflow } from './workflow-map.ts'
import './pilot.css'

const clientId = location.pathname.split('/')[2] || ''
const tokenKey = 'trace-pilot-session:' + clientId
const accessEnded = 'This workspace is no longer available to this account. Ask the owner to check your access.'
const requestedStudy = new URLSearchParams(location.search).get('study')

function SignIn({ onVerify, resume }: { onVerify: (token: string) => Promise<void>; resume?: string }) {
  const [email, setEmail] = useState(resume ?? '')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (sent) {
        const result = await pilotRequest<{ token: string }>(clientId, '', { email: email.trim(), code: code.trim() }, '/verify')
        if (active.current) await onVerify(result.token)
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
    <h1>{sent ? 'Enter your sign-in code' : resume ? 'Sign back in to continue' : 'Open your team workspace'}</h1>
    {resume && <p>Your session ended. Keep this tab open to return to your form. Sign in again, then retry your last action.</p>}
    <p>{sent ? 'Use the code sent to ' + email + ' if this address has access.' : resume ? 'Request a fresh code for the same account.' : 'Enter the email address your team invited to Sweetwater Trace.'}</p>
    <form className="pilot-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        {sent
          ? <label key="code">Sign-in code<input autoFocus required pattern={'.*\\S.*'} title="Enter your sign-in code." type="text" autoComplete="one-time-code" inputMode="numeric" maxLength={12} value={code} onChange={e => setCode(e.target.value)} /></label>
          : <label key="email">Email address<input required readOnly={!!resume} type="email" autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>}
        <button className="primary" type="submit">{busy ? 'Please wait…' : sent ? 'Open workspace' : 'Email me a code'}<ArrowRight size={16} /></button>
        {sent && <button type="button" className="pilot-text" onClick={() => { setSent(false); setCode(''); setError('') }}>{resume ? 'Request a new code' : 'Request a new code or change email'}</button>}
      </fieldset>
    </form>
    {sent && <p className="pilot-hint">No code? Check spam and confirm the invited address. If you haven’t signed in within seven days of the invitation, ask the person who invited you for a fresh link.</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}

function CreateWorkflow({ view, save, onCancel }: {
  view: PilotView; save: SavePilot; onCancel: () => void
}) {
  const remaining = view.credits - 1
  const example = businessExamples(view.companyProfile)
  const [id] = useState(() => crypto.randomUUID())
  const [participants, setParticipants] = useState(view.interviewParticipants ?? [])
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
    <p>Pick one recent job you can describe from start to finish.</p>
    <details className="pilot-example">
      <summary>{example.label ? example.label + ' example' : 'Need a starting point?'}</summary>
      <p>{example.workflow}</p>
    </details>
    <form className="pilot-form" onSubmit={create}>
      <WorkflowFields />
      <fieldset className="pilot-start-choice">
        <legend>How would you like to start?</legend>
        <label><input type="radio" name="entry" defaultChecked value="interview" />
          <span><strong>Guided interview</strong>Answer questions or paste notes. Review the steps and who handles them, then publish on your own.</span></label>
        <label><input type="radio" name="entry" value="walkthrough" />
          <span><strong>Collect team walkthroughs</strong>Describe your steps and invite at least one teammate in Team. Compare your answers before publishing.</span></label>
      </fieldset>
      <details className="pilot-participants-review" onInvalidCapture={event => { event.currentTarget.open = true }}>
        <summary>Interview participants ({participants.length})</summary>
        <ParticipantFields participants={participants} original={view.interviewParticipants} onChange={setParticipants} />
      </details>
      <p>After you start, you’ll have {remaining} workflow {remaining === 1 ? 'credit' : 'credits'} left. Edits use no extra credits.</p>
      <div className="pilot-actions"><button className="primary">Use 1 credit and start</button><button type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  </section>
}

function Workspace({ view, save, lookup, canLeave }: { canLeave: () => boolean; view: PilotView; save: SavePilot; lookup: (website: string) => Promise<WebsiteResearch> }) {
  const [screen, setScreen] = useState<'workflows' | 'map' | 'setup' | 'profile' | 'create'>(() => {
    if (view.isOwner && !view.studies.length && !isCompanyProfileComplete(view.companyProfile)) return 'setup'
    return view.isOwner && location.hash === '#map' ? 'map' : 'workflows'
  })
  const map = screen === 'map'
  function changeView(next: boolean) {
    if (!canLeave()) return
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
        <button onClick={() => { if (canLeave()) setScreen('profile') }}>Company profile</button>
        {view.credits > 0 && screen !== 'create' && <button className="primary" onClick={startWorkflow}><Plus size={16} />Start a workflow</button>}
      </div>}
    </div>
    {view.isOwner && <nav className="am-workspace-nav" aria-label="Workspace views" data-owner-refresh={screen === 'create' ? undefined : screen}>
      <button aria-pressed={!map} onClick={()=>changeView(false)}>Workflows</button>
      <button aria-pressed={map} onClick={()=>changeView(true)}>Automation map</button>
    </nav>}
    {map ? <AutomationMap workflows={view.studies.map(study=>mapWorkflow(view.clientId, study))}/> : <>
    {screen === 'create' && <CreateWorkflow view={view} save={save} onCancel={() => changeView(false)} />}
    {view.isOwner && !view.credits && <p className="pilot-note">Contact <a href="mailto:team@sweetwater.technology?subject=Sweetwater%20Trace%20workflow%20credits">Sweetwater</a> for more workflow credits. Your existing workflows remain available.</p>}
    {!!view.pendingStudyIds?.length && <p className="pilot-note">You have a reader invitation. Your playbook will appear here when the owner publishes it.</p>}
    {!view.studies.length && !view.pendingStudyIds?.length && screen !== 'create' && <div className="pilot-card pilot-empty"><GitBranch size={28} /><h2>{view.isOwner ? 'Your first workflow starts here' : 'Your assignments will appear here'}</h2>
      <p>{!view.isOwner
        ? 'Check with the person who invited you if you expected to see a workflow.'
        : view.credits ? <>Select <strong>Start a workflow</strong> to describe a job your team repeats.</>
          : 'You need a credit to start your first workflow.'}</p></div>}
    <div className="pilot-library">{view.studies.map(study => {
      const { label, tab, fragment } = nextStep(study, view.email)
      const published = study.publications.at(-1)
      return <a key={study.id} className="pilot-study-link" href={studyLink(clientId, study.id) + '#' + (fragment ?? tab.toLowerCase())}>
        <div className="pilot-inline"><BookOpen size={19} /><span className="pilot-tag">{published ? 'Published · v' + published.version : 'In progress'}</span></div>
        <h2>{study.name}</h2><p>{study.start} → {study.end}</p>
        <strong>{label}<ArrowRight size={15} /></strong>
      </a>
    })}</div>
    </>}
  </>
}

const storageHelp = 'Trace needs tab storage to keep you signed in. Allow site data for this site or open your invitation in a browser that allows it.'

function readSessionToken() {
  try { return sessionStorage.getItem(tokenKey) ?? '' }
  catch { return null }
}

function clearSessionToken() {
  try { sessionStorage.removeItem(tokenKey); return true }
  catch { return false }
}

export default function Pilot() {
  const [token, setToken] = useState(readSessionToken)
  const [view, setView] = useState<PilotView | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [expired, setExpired] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [recovered, setRecovered] = useState('')
  const [dirty, setDirty] = useState(false)
  const alert = useRef<HTMLDivElement>(null)
  const workspace = useRef<HTMLFieldSetElement>(null)
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  useEffect(() => { if (error) alert.current?.focus() }, [error])
  function canLeave() {
    return !dirty || window.confirm('Leave this section and discard your unsaved changes? Cancel to keep editing.')
  }
  function leaveWorkspaceForm() {
    if (!canLeave()) return false
    setDirty(false)
    return true
  }
  const [reload, setReload] = useState(0)
  const [formVersion, setFormVersion] = useState(0)
  const saveLock = useRef(false)
  const revision = useRef(0)
  const draftKey = useRef<string | undefined>(undefined)
  function acceptView(next: PilotView) {
    revision.current = next.revision
    draftKey.current = next.studies.find(s => s.id === requestedStudy)?.draftKey
    setView(next)
  }

  const clearWorkspace = useCallback(() => {
    setDirty(false); setRecovered(''); setExpired(false)
    setView(null); setError(''); setNotice(''); setConflict(false)
  }, [])
  const signOut = useCallback((message = '') => {
    const cleared = clearSessionToken()
    setToken(cleared ? '' : null)
    clearWorkspace()
    setError(cleared ? message : 'Trace could not clear this session. Close this tab before leaving the device.')
  }, [clearWorkspace])
  function pauseSession() {
    clearSessionToken()
    setExpired(true)
    setError('')
    window.scrollTo(0, 0)
  }
  async function verify(key: string) {
    let resumeConflict = false
    if (expired && view) {
      setSaving(true)
      let fresh: PilotView
      try { fresh = await pilotRequest<PilotView>(clientId, key) }
      finally { setSaving(false) }
      const role = (data: PilotView) => data.studies.find(s => s.id === requestedStudy)?.role
      if (fresh.email !== view.email || fresh.clientId !== view.clientId) throw new Error('Use the same account to resume this form.')
      // Preserve the revision the person actually edited so a newer save will still conflict.
      const sameAccess = view.resumeKey && fresh.resumeKey === view.resumeKey &&
        fresh.isOwner === view.isOwner && role(fresh) === role(view)
      if (!sameAccess || (!dirty && !conflict && !recovered)) {
        acceptView(fresh)
        setFormVersion(version => version + 1)
        setRecovered(''); setDirty(false); setConflict(false)
        setNotice(sameAccess ? 'Signed back in. Check your workspace before continuing.' : 'Access changed. Trace opened the current workspace without restoring the earlier form.')
      } else {
        resumeConflict = conflict
        setNotice('Signed back in. Retry your last action.')
      }
    }
    try { sessionStorage.setItem(tokenKey, key) }
    catch { throw new Error(storageHelp + ' Then request a new code.') }
    setToken(key)
    setError(resumeConflict ? 'The saved copy changed. Check it before continuing.' : '')
    setExpired(false)
  }
  useEffect(() => {
    if (!token || !clientId || view) return
    let active = true
    pilotRequest<PilotView>(clientId, token).then(next => {
      if (active) { acceptView(next); setError(''); setConflict(false) }
    }).catch((err: Error) => {
      if (!active) return
      if (err instanceof PilotRequestError && err.status === 404) return signOut(accessEnded)
      if (err instanceof PilotRequestError && err.status === 401) signOut()
      setError(err.message)
    })
    return () => { active = false }
  }, [token, reload, view, signOut])
  const study = view?.studies.find(s => s.id === requestedStudy)
  useEffect(() => {
    if (!view || !token || expired || saving) return
    let active = true
    let checking = false
    async function checkAccess() {
      if (!view || !active || checking || saveLock.current || document.hidden) return
      // A page restored with Back can outlive the account that opened it.
      const current = readSessionToken()
      if (current === null) {
        pauseSession()
        setError(storageHelp)
        return
      }
      if (current !== token) {
        clearWorkspace()
        setToken(current)
        return
      }
      // An owner can open an editor while the request is in flight. Only a clean
      // list, map or Team view can safely take a new revision in the background.
      const mayRefresh = () => !view.isOwner || (!dirty && !conflict && !recovered &&
        workspace.current?.querySelector('[data-owner-refresh]'))
      if (!mayRefresh()) return
      checking = true
      try {
        const fresh = await pilotRequest<PilotView>(clientId, token)
        if (!active || saveLock.current || !mayRefresh() || fresh.revision < revision.current) return
        const next = fresh.studies.find(item => item.id === requestedStudy)
        const changed = fresh.resumeKey !== view.resumeKey || fresh.isOwner !== view.isOwner || next?.role !== study?.role
        if (!changed && view.isOwner) {
          // An invitation can expire without changing the stored revision.
          acceptView(fresh)
          return
        }
        if (!changed && (dirty || conflict || recovered || fresh.revision === view.revision)) return
        if (changed || next?.draftKey !== study?.draftKey) {
          setFormVersion(v => v + 1)
          setDirty(false); setRecovered(''); setConflict(false); setError('')
          setNotice(changed ? 'Your workflow access changed. Trace has refreshed this page.' : 'Showing the latest saved walkthrough.')
        }
        acceptView(fresh)
      } catch (err) {
        if (!active || saveLock.current || !mayRefresh()) return
        if (err instanceof PilotRequestError && err.status === 404) signOut(accessEnded)
        else if (err instanceof PilotRequestError && err.status === 401) pauseSession()
        else if (!dirty && !conflict) setNotice('Trace could not check for updates. Reconnect and reload for the latest version.')
      } finally {
        checking = false
      }
    }
    function restored(event: PageTransitionEvent) { if (event.persisted) void checkAccess() }
    document.addEventListener('visibilitychange', checkAccess)
    window.addEventListener('pageshow', restored)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', checkAccess)
      window.removeEventListener('pageshow', restored)
    }
  }, [token, view, study, expired, saving, dirty, conflict, recovered, clearWorkspace, signOut])
  const save: SavePilot = async (change, message) => {
    if (!view || !token || saveLock.current || conflict) return false
    saveLock.current = true
    setSaving(true); setError(''); setNotice('')
    try {
      const next = await pilotRequest<PilotView>(clientId, token, { ...change, revision: revision.current, draftKey: draftKey.current })
      acceptView(next); setNotice(message); setConflict(false); setDirty(false)
      return true
    } catch (err) {
      if (err instanceof PilotRequestError && err.status === 404 && !view.isOwner) {
        // A contributor may have become a reader or lost access entirely.
        // Close the old form and let the normal workspace request resolve it.
        clearWorkspace()
        setNotice('Your workflow access changed. Your last edit was not saved.')
        return false
      }
      if (err instanceof PilotRequestError && err.status === 409) {
        setConflict(true)
        setRecovered(recoverableText(change))
        setDirty(true)
      }
      if (err instanceof PilotRequestError && err.status === 401) pauseSession()
      else setError((err as Error).message)
      return false
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }
  async function refreshStudy(recover = false) {
    if (!token || saveLock.current || (!recover && !canLeave())) return false
    saveLock.current = true
    setSaving(true); setError(''); setNotice('')
    try {
      const next = await pilotRequest<PilotView>(clientId, token)
      const current = next.studies.find(s => s.id === requestedStudy)
      // Reopening an editor refreshes the workflow again. Keep the copy for this account and role.
      if (!view?.resumeKey || next.resumeKey !== view.resumeKey || next.email !== view.email ||
          next.clientId !== view.clientId || next.isOwner !== view.isOwner || study?.role !== current?.role) setRecovered('')
      if (recover) setFormVersion(value => value + 1)
      setDirty(false); setConflict(false)
      acceptView(next)
      return true
    } catch (err) {
      if (err instanceof PilotRequestError && err.status === 404) signOut(accessEnded)
      else if (err instanceof PilotRequestError && err.status === 401) pauseSession()
      else setError((err as Error).message)
      return false
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }
  return <div className="pilot-app shell">
    <a className="skip" href="#pilot-content">Skip to content</a>
    <header className="topbar"><div className="frame top-inner">
      <a className="brand" href={'/pilot/' + encodeURIComponent(clientId)}><SweetwaterLogo markClassName="studio-mark" /><span className="product-name">Trace</span></a>
      {token && <div className="pilot-account">{view && !expired && <span>{view.email}</span>}<button disabled={saving} onClick={() => { if (canLeave()) signOut() }}><LogOut size={15} />Sign out</button></div>}
    </div></header>
    <main className="frame" id="pilot-content">
      {!clientId ? <section className="pilot-gate"><Mail /><h1>Open your invitation</h1><p>Use the workspace link your team shared with you.</p></section>
        : token === null ? <section className="pilot-gate">
          <h1>Allow tab storage to open your workspace</h1>
          <p>{storageHelp}</p>
          {!error && <button className="primary" type="button" onClick={() => location.reload()}>Try again</button>}
        </section>
        : !token || expired ? <SignIn onVerify={verify} resume={expired ? view?.email : undefined} />
        : !view && !error ? <p className="pilot-note" role="status">Opening your workspace…</p> : null}
      {error && <div className="pilot-error" role="alert" tabIndex={-1} ref={alert}><p>{error}</p>
        {conflict ? <>
          <p>{recovered ? 'Your changes are still here. Refresh to compare the saved version with a copy of your last attempted edit.' : 'Refresh to check the latest changes before continuing.'}</p>
          <button type="button" disabled={saving} onClick={() => void refreshStudy(true)}>Reload the saved version</button>
          <button type="button" disabled={saving} onClick={() => { setConflict(false); setError(''); setRecovered('') }}>Keep editing</button>
        </> : token && !view && <button onClick={() => setReload(v => v + 1)}>Try again</button>}
      </div>}
      {view && token && <div hidden={expired}>
        {requestedStudy && <a className="pilot-back" href={'/pilot/' + encodeURIComponent(clientId)}><ArrowLeft size={15} />{view.name}</a>}
        <p className="pilot-feedback" role="status">{saving ? 'Saving…' : dirty ? <span className="pilot-unsaved">Unsaved changes</span> : notice}</p>
        {!conflict && recovered && <section className="pilot-note" aria-label="Recovered changes">
          <label>Your unsaved text<textarea readOnly rows={4} value={recovered} onFocus={e => e.target.select()} /></label>
          <p>The saved version is below. Copy any changes you want to keep before leaving this page.</p>
          <button onClick={() => setRecovered('')}>Dismiss copy</button>
        </section>}
        <fieldset ref={workspace} key={formVersion} className="pilot-workspace" disabled={expired || saving || conflict}
          onClickCapture={e => { if ((e.target as HTMLElement).closest('form .interview-choices button, .participant-fields button, .company-finding button')) setDirty(true) }}
          onChangeCapture={e => { if ((e.target as HTMLElement).closest('form')) setDirty(true) }} aria-label="Pilot workspace" aria-busy={saving}>
          {requestedStudy ? study
            ? <PilotStudy key={study.id} view={view} study={study} save={save} refresh={refreshStudy} onDirtyChange={setDirty} />
            : view.pendingStudyIds?.includes(requestedStudy)
              ? <div className="pilot-card"><h1>Waiting for publication</h1>
                <p>Your invitation is valid. The owner is still preparing this playbook. Return with the same link or check again here.</p>
                <button onClick={() => void refreshStudy()}>Check for publication</button></div>
            : <div className="pilot-card"><h1>Workflow unavailable</h1><p>Ask the owner to check your invitation or select a workflow from your workspace.</p></div>
            : <Workspace canLeave={leaveWorkspaceForm} view={view} save={save} lookup={website => pilotRequest<WebsiteResearch>(clientId, token, { website }, '/website')} />}
        </fieldset>
      </div>}
    </main>
  </div>
}
