import { draftError } from '../text-policy.ts'
import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, BookOpen, Check, Copy, FileText, GitBranch, Mail, MessageSquare, Users } from 'lucide-react'
import { Interview } from './Interview.tsx'
import { PublishedInstructions, WrittenInstructions } from './PublishedInstructions.tsx'
import { ParticipantFields } from './ParticipantFields.tsx'
import { omittedExceptions, type Decision, type PilotStudyView, type PilotView } from '../pilot-model.ts'
import { studyLink, type SavePilot } from './pilot-client.ts'

import { assessmentTab, canAssessDraft, manualStatus, nextStep, reassess, type AssessmentSource, type Tab } from './pilot-flow.ts'
import { AssessSteps } from './AssessSteps.tsx'
import { DraftPreview } from './ReadingGuide.tsx'
import { DraftText } from './DraftText.tsx'
import { comparableText, stepFeedback } from './written-review.ts'
import { businessExamples } from './business-examples.ts'
import { WorkflowFields } from './WorkflowFields.tsx'

interface ScreenProps {
  go: (tab: Tab, source?: AssessmentSource) => void
  study: PilotStudyView
  view: PilotView
  save: SavePilot
}

function WalkthroughForm({ study, view, save, go }: ScreenProps) {
  const mine = study.walkthroughs.find(w => w.email === view.email)
  const [steps, setSteps] = useState(mine?.steps ?? '')
  const [exception, setException] = useState(mine?.exception ?? '')
  const [followup, setFollowup] = useState(Boolean(mine?.steps))
  const [editing, setEditing] = useState(!mine?.done)
  const invalid = Boolean(draftError(steps, 2000, mine?.steps) || draftError(exception, 2000, mine?.exception))
  const feedback = stepFeedback(steps, study)
  const example = businessExamples(study.interview?.profile ?? view.companyProfile)
  const waiting = study.members.some(m => m.role === 'contributor')
  const question = study.role === 'contributor' && study.decision?.question
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (invalid || !steps.trim()) return
    if (!followup) {
      if (await save({ action: 'walkthrough', studyId: study.id, steps, exception, done: false }, 'First part saved.')) setFollowup(true)
      return
    }
    if (await save({ action: 'walkthrough', studyId: study.id, steps, exception, done: true }, 'Walkthrough submitted.')) setEditing(false)
  }
  return <div className="pilot-split">
    <aside className="pilot-card pilot-job"><h2>The job</h2><dl><dt>Starts when</dt><dd>{study.start}</dd><dt>Finished when</dt><dd>{study.end}</dd></dl>
      {editing && <details className="pilot-example">
        <summary>{example.label ? example.label + ' example' : 'Help me get started'}</summary>
        <p>{example.walkthrough}</p>
        <p>{example.exception}</p>
        <p>Use a real example from your own job. It’s fine if yours works differently.</p>
      </details>}
      {question && <div className="pilot-callout"><MessageSquare size={16} /><strong>Owner’s question</strong><p>{question}</p>
        <p>Include your answer in your steps or exception and submit the walkthrough again.</p></div>}
    </aside>
    <section className="pilot-card">
      <h2>{editing ? 'Your walkthrough' : 'Your submitted walkthrough'}</h2>
      {editing ? <form className="pilot-form" onSubmit={submit}>
        <p className="pilot-hint">Part {followup ? '2' : '1'} of 2 · {study.role === 'owner' ? 'Only submitted steps appear in Compare.' : 'The owner sees your answers only after you submit. Saving a draft keeps any earlier submission in place.'}</p>
        {!followup ? <label>Walk me through the last time you handled this job.
          <span className="pilot-hint">Use one line per action. Say who did it, what they checked and what happened next. Leave out private details.</span>
          <DraftText required rows={7} limit={2000} value={steps} original={mine?.steps} onChange={e => setSteps(e.target.value)} />
        </label> : <><blockquote>{steps}</blockquote>
          {feedback && <p className="pilot-coach">{feedback}</p>}
          <button className="pilot-text" type="button" disabled={!!draftError(exception, 2000, mine?.exception)} onClick={() => setFollowup(false)}>Edit the main steps</button>
          <label>When does the job go differently?<span className="pilot-hint">Think of a delay, missing detail or unusual request. What changes and who handles it? Leave blank if the steps always apply.</span>
            <DraftText rows={4} limit={2000} value={exception} original={mine?.exception} onChange={e => setException(e.target.value)} /></label></>}
        {!invalid && !followup && feedback && <p className="pilot-coach" role="status">{feedback}</p>}
        {!invalid && followup && exception.trim() && comparableText(steps) === comparableText(exception) &&
          <p className="pilot-coach" role="status">This repeats the usual steps. Describe what changes or leave the exception blank.</p>}
        <div className="pilot-actions">
          <button className="primary" disabled={invalid || !steps.trim()}>{followup ? 'Submit walkthrough' : 'Save and continue'}<ArrowRight size={15} /></button>
          <button type="button" disabled={invalid} onClick={() => save({ action: 'walkthrough', studyId: study.id, steps, exception, done: false }, 'Draft saved. You can return to this workflow later.')}>Save draft</button>
        </div>
      </form> : <><blockquote>{mine?.steps}</blockquote>{mine?.exception && <><h3>When it goes differently</h3><p>{mine.exception}</p></>}
        {study.role === 'contributor' && <p>The owner can now compare your answers. You can close this page or return with the same link.</p>}
        <div className="pilot-actions">
          {study.role === 'owner' && <button className="primary" onClick={() => go(study.submittedWalkthroughs.some(w => w.email !== view.email) ? 'Compare' : 'Team')}>
            {study.submittedWalkthroughs.some(w => w.email !== view.email) ? 'Compare answers' : waiting ? 'Check team progress' : 'Invite a teammate'}<ArrowRight size={15} />
          </button>}
          <button onClick={() => setEditing(true)}>Edit your walkthrough</button>
        </div></>}
    </section>
  </div>
}

function Compare({ study, view, save, go }: ScreenProps) {
  const accounts = study.submittedWalkthroughs
  const owner = accounts.find(w => w.email === view.email)
  const existing = study.decision && Object.values(study.decision).some(Boolean) ? study.decision : null
  const reports = accounts.filter(w => w.exception.trim())
  const [draft, setDraft] = useState<Decision>(() => ({
    standard: existing?.standard ?? owner?.steps ?? '',
    condition: study.decision?.condition ?? '',
    instruction: study.decision?.instruction ?? '',
    question: study.decision?.question ?? '',
  }))
  const setField = (key: keyof Decision, value: string) => setDraft(d => ({ ...d, [key]: value }))
  const { mine, teammate, reason } = manualStatus(study, view.email)
  const fieldError = (key: keyof Decision) => draftError(draft[key], 2000, study.decision?.[key])
  const exceptionInvalid = fieldError('condition') || fieldError('instruction')
  const invalid = Boolean(exceptionInvalid || fieldError('standard') || fieldError('question'))
  const feedback = stepFeedback(draft.standard, study)
  const original = owner && draft.standard.trim() === owner.steps && accounts.some(w => w.steps !== owner.steps)
  const partial = !!draft.condition.trim() !== !!draft.instruction.trim()
  const empty = !Object.values(draft).some(value => value.trim())
  const clearingQuestion = empty && existing?.question && !existing.standard && !existing.condition && !existing.instruction
  const cannotSave = invalid || (empty && !clearingQuestion)
  const saved = Boolean(!invalid && existing && !study.needsReview &&
    (Object.keys(draft) as (keyof Decision)[]).every(key => draft[key].trim() === study.decision?.[key]))
  return <section className="pilot-comparison">
    <div className="pilot-map">
      <h2>Compare walkthroughs</h2>
      <p>Check where the accounts differ. Agree on the order, who takes over and when to make an exception.</p>
      {!mine && <button onClick={() => go('Walkthrough')}>Add your walkthrough</button>}
      {!teammate && <button onClick={() => go('Team')}>{study.members.some(m => m.role === 'contributor') ? 'Check team progress' : 'Invite a contributor'}</button>}
      <div className="pilot-evidence">
        {accounts.map(w => <figure key={w.email}>
          <figcaption>{w.email === view.email ? 'Your steps' : w.email}</figcaption>
          <blockquote>{w.steps}</blockquote>
          <p><strong>When it changes</strong></p><p>{w.exception || 'No exception reported.'}</p>
        </figure>)}
      </div>
    </div>
    <div className="pilot-inspector">
      <h2>Agree on one procedure</h2>
      {study.needsReview && <p className="pilot-note">A walkthrough changed. Check the latest answers and save your decision to confirm your review.</p>}
      <form className="pilot-form" onSubmit={async e => {
        e.preventDefault()
        if (cannotSave) return
        await save({ action: 'decision', studyId: study.id, ...draft }, clearingQuestion ? 'Question cleared.' : 'Decision draft saved.')
      }}>
        <label>Standard instructions<span className="pilot-hint">Write one action per line, with the person responsible.</span>
          <DraftText rows={5} limit={2000} value={draft.standard} original={study.decision?.standard} onChange={e => setField('standard', e.target.value)} /></label>
        {!invalid && (feedback || original) && <p className="pilot-coach" role="status">
          {feedback || 'These are still your steps. Check the other walkthroughs for actions to add or put in a different order.'}
        </p>}
        <details open={Boolean(reports.length || study.decision?.condition || study.decision?.instruction)}>
          <summary>When the job goes differently{exceptionInvalid && ' · Check the exception'}</summary>
          {reports.length > 0 && <p className="pilot-coach">{reports.length === 1 ? 'One walkthrough reports an exception.' :
            reports.length + ' walkthroughs report exceptions.'} Only the rule you write here goes into the playbook.</p>}
          <label>When does this exception apply?<span className="pilot-hint">What would someone notice that tells them to change course?</span><DraftText rows={2} limit={2000} value={draft.condition} original={study.decision?.condition} onChange={e => setField('condition', e.target.value)} /></label>
          <label>What should the teammate do?<span className="pilot-hint">Say who takes over and what they do instead.</span><DraftText rows={3} limit={2000} value={draft.instruction} original={study.decision?.instruction} onChange={e => setField('instruction', e.target.value)} /></label>
        </details>
        <label>Question for contributors (optional)<span className="pilot-hint">Contributors see this when they reopen the workflow. Send them the link from Team, then clear the question once you agree.</span>
          <DraftText rows={2} limit={2000} value={draft.question} original={study.decision?.question} onChange={e => setField('question', e.target.value)} /></label>
        {!invalid && partial && <p className="pilot-coach" role="status">{draft.condition.trim() ?
          'Add the action to take in this case.' : 'Explain when to take this action.'} You can save this draft and finish it later.</p>}
        {saved && reason && !partial && <p className="pilot-note">{reason}</p>}
        <div className="pilot-actions">
          <button disabled={cannotSave} className={saved ? '' : 'primary'}>Save decision</button>
          {saved && !reason && <button type="button" className="primary" onClick={() => go('Playbook', true)}>Review playbook</button>}
          {saved && draft.question.trim() && <button type="button" onClick={() => go('Team')}>Contact contributors</button>}
        </div>
      </form>
      {saved && canAssessDraft(study) && <button className="pilot-text" onClick={() => go('Assess', true)}>Assess these steps for automation</button>}
      {study.needsReview && accounts.length > 0 && <button className="pilot-text" onClick={() => go('Assess', 'walkthroughs')}>Assess current walkthroughs</button>}
    </div>
  </section>
}

function Playbook({ study, view, save, go, showDraft, share }: ScreenProps & { showDraft: boolean; share: () => void }) {
  const owner = study.role === 'owner'
  const latest = study.publications.at(-1)
  const { hasDraft, changed, reason } = manualStatus(study, view.email)
  const guided = study.interview
  const [version, setVersion] = useState<number | 'latest' | 'draft'>(() =>
    owner && hasDraft && (showDraft || ((!latest || location.hash !== '#published') && !latest?.tree && (changed || study.needsReview || study.decision?.question))) ? 'draft' : 'latest')
  const publication = version === 'latest' ? latest : study.publications.find(p => p.version === version)
  const draft = version === 'draft' && owner ? study.decision : null
  const selected = draft || publication
  const [reviewedExceptions, confirmExceptions] = useState(false)
  const checkExceptions = !!draft && !!changed && !reason && omittedExceptions(draft, study.submittedWalkthroughs)
  async function publish() {
    if (checkExceptions && !reviewedExceptions) return
    if (await save({ action: 'publish', studyId: study.id, reviewedExceptions: checkExceptions && reviewedExceptions }, 'Playbook published. Readers can now open this version.')) {
      history.replaceState(null, '', location.pathname + location.search + '#published')
      setVersion('latest')
    }
  }
  return <section className="pilot-card pilot-playbook">
    <div className="pilot-title"><h2>Team playbook</h2>
      {owner && (latest || draft) && <label className="pilot-version">Version
        <select value={version} onChange={e => setVersion(e.target.value === 'draft' || e.target.value === 'latest' ? e.target.value : Number(e.target.value))}>
          {hasDraft && <option value="draft">Written instructions · draft</option>}
          {latest && <option value="latest">Published · v{latest.version}</option>}
          {study.publications.filter(p => p !== latest).map(p => <option key={p.version} value={p.version}>v{p.version}</option>)}
        </select></label>}
    </div>
    {owner && guided && !draft && <div className="pilot-guided pilot-no-print">
      <p>{guided.tree.length ? 'Review assignments and publish the decision tree in Interview.' :
        'You can complete the guided interview and publish a decision tree on your own.'}</p>
      <button className={selected ? '' : 'primary'} onClick={() => go('Interview')}>
        {guided.tree.length ? 'Review decision tree' : 'Continue interview'}<ArrowRight size={15} />
      </button>
    </div>}
    {selected ? <>
      <div className="pilot-status"><BookOpen size={16} />{draft ? 'Written instructions · draft' : 'Version ' + publication!.version + ' · ' + new Date(publication!.date).toLocaleDateString(undefined, { dateStyle: 'long' })}</div>
      {publication && <h3 className={publication.name && publication.name !== study.name ? undefined : 'pilot-print-title'}>{publication.name ?? study.name}</h3>}
      <dl><dt>Use this when</dt><dd>{publication?.start ?? study.start}</dd></dl>
      {publication ? <PublishedInstructions key={publication.version} publication={publication} finish={publication.end ?? study.end} />
        : <WrittenInstructions {...selected} />}
      <dl className="playbook-finish"><dt>Finished when</dt><dd>{publication?.end ?? study.end}</dd></dl>
      {publication?.sources && <details className="pilot-sources"><summary>Sources behind this version</summary>
        {publication.sources.map(source => <figure key={source.email}><figcaption>{source.email}</figcaption>
          <blockquote>{source.steps}{source.exception && '\n\n' + source.exception}</blockquote></figure>)}</details>}
      {owner && publication && publication === latest && <div className="pilot-actions pilot-no-print">
        <button onClick={share}>Share with readers</button>
        <p className="pilot-hint">Grant reader access in Team, then send the private link. Publishing does not send email.</p>
      </div>}
      {draft && !reason && changed && <DraftPreview publication={draft} finish={study.end} />}
      {draft && <div className="pilot-publish">
        <p>{reason || (changed ? latest?.tree ? 'Publishing makes these written instructions the current playbook for readers. The previous decision tree stays in version history.' : 'Publishing shares these written instructions with invited readers.' : 'Readers already have these instructions.')}</p>
        {checkExceptions && <div className="pilot-exceptions">
          <h3>Check the exceptions before publishing</h3>
          <p>Readers won’t see these reports. Choose Edit instructions to add a rule if any case needs a different action.</p>
          <ul>{study.submittedWalkthroughs.filter(item => item.exception).map(item =>
            <li key={item.email}>{item.exception}</li>)}</ul>
          <label className="pilot-check"><input type="checkbox" checked={reviewedExceptions}
            onChange={e => confirmExceptions(e.target.checked)} />I reviewed these cases. The usual steps cover them or they don’t apply.</label>
        </div>}
        <div className="pilot-actions"><button className="primary" disabled={!changed || !!reason || (checkExceptions && !reviewedExceptions)} onClick={publish}>Publish version {(latest?.version ?? 0) + 1}</button>
          <button onClick={() => go('Compare')}>Edit instructions</button></div>
      </div>}
      {owner && !publication?.tree && typeof version !== 'number' && selected.standard && (!draft || canAssessDraft(study)) && <div className="pilot-no-print">
        <button onClick={() => go('Assess', !!draft)}>Assess these steps for automation</button>
      </div>}
    </> : !guided && <div className="pilot-actions">
      <p>{reason || 'Agree on the steps before publishing.'}</p>
      <button onClick={() => go(nextStep(study, view.email).tab)}>{nextStep(study, view.email).label}</button>
    </div>}
  </section>
}

function Team({ study, view, save, go }: ScreenProps) {
  const { mine, teammate } = manualStatus(study, view.email)
  const pendingQuestion = study.decision?.question
  const [invite, setInvite] = useState('')
  const [role, setRole] = useState<'contributor' | 'reader'>(() => location.hash === '#team-reader' ? 'reader' : 'contributor')
  function selectRole(next: typeof role) {
    setRole(next)
    // Keep the intended access after reloading a conflict. Never put the recipient in the URL.
    history.replaceState(null, '', location.pathname + location.search + (next === 'reader' ? '#team-reader' : '#team'))
  }
  const link = studyLink(view.clientId, study.id)
  const [revoke, setRevoke] = useState('')
  const [copyMessage, setCopyMessage] = useState('')
  const linkField = useRef<HTMLInputElement>(null)
  const member = study.members.find(person => person.email === invite.trim().toLowerCase())
  const changing = member && member.role !== role
  const duplicate = member && !changing && member.status !== 'expired'
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      setCopyMessage('Link copied. Share it only with people listed below.')
    } catch {
      linkField.current?.focus()
      linkField.current?.select()
      setCopyMessage('The link is selected. Use Copy on your device to share it.')
    }
  }
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (duplicate) return
    if (await save({ action: 'invite', studyId: study.id, email: invite.trim(), role }, changing ? 'Access changed. Your teammate can use the same link.' : 'Access granted. Email the private link to your teammate.')) {
      setInvite('')
      setCopyMessage('')
    }
  }
  async function renew(member: PilotStudyView['members'][number]) {
    await save({ action: 'invite', studyId: study.id, email: member.email, role: member.role },
      'Invitation renewed for seven days. Send your teammate the private link.')
  }
  return <div className="pilot-split" data-owner-refresh={invite || revoke ? undefined : 'team'}>
    <section className="pilot-card"><h2>Invite a teammate</h2>
      <form className="pilot-form" onSubmit={add}>
        <label>Email address<input type="email" autoComplete="off" required maxLength={254} value={invite} onChange={e => setInvite(e.target.value)} /></label>
        <label>Access<select value={role} onChange={e => selectRole(e.target.value as typeof role)}><option value="contributor">Contributor · shares a walkthrough</option><option value="reader">Reader · opens published playbooks</option></select></label>
        {role === 'reader' && !study.publications.length && <p className="pilot-note">Readers will see a waiting screen until you publish the first playbook.</p>}
        <p>Grant access, then send the private link from your email app. New invitations can be claimed for seven days.</p>
        {changing && <p className="pilot-note">This person already has {member.role} access. Changing to {role} replaces their current role.</p>}
        {duplicate && <p className="pilot-note">This person already has {role} access. Send the link from Workflow access.</p>}
        <button className="primary" disabled={duplicate}><Check size={16} aria-hidden="true" />{changing ? 'Change to ' + role : duplicate ? 'Already has access' : member ? 'Renew invitation' : 'Grant access'}</button>
      </form>
    </section>
    <section className="pilot-card"><h2>Workflow access</h2>
      {pendingQuestion && <div className="pilot-callout"><strong>Waiting on a question</strong><p>{pendingQuestion}</p>
        <p>Send the link to a contributor. They can update their walkthrough. Clear the question in Compare when you agree.</p>
        <button className="pilot-text" onClick={() => go('Compare')}>Return to Compare</button></div>}
      <label>Private workflow link<input ref={linkField} readOnly value={link} onFocus={e => e.target.select()} /></label>
      {!!study.members.length && <button type="button" onClick={copyLink}><Copy size={15} />Copy link</button>}
      {copyMessage && <p role="status">{copyMessage}</p>}
      {!study.members.length && <p>No teammates invited yet.</p>}
      {study.members.map(member => {
        const title = member.role === 'reader' ? study.publications.at(-1)?.name ?? 'your team playbook' : study.name
        const subject = 'Sweetwater Trace invitation · ' + title.replace(/[\r\n]+/g, ' ')
        const task = member.role === 'reader' ? (study.publications.length ? 'read the published playbook' : 'read the playbook when it is published') : pendingQuestion ? 'answer a question in your walkthrough and resubmit it' : 'describe how you do the work in a walkthrough'
        const body = [
          'Your team invited you to ' + title + ' in Sweetwater Trace so you can ' + task + '.',
          'Open your private workflow link:\r\n' + link,
          'Enter ' + member.email + ' on the sign-in screen. Trace will email you a one-time code to enter in that same window.',
        ].join('\r\n\r\n')
        const invitation = 'mailto:' + encodeURIComponent(member.email) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)
        return <div className="pilot-member" key={member.email}><strong>{member.email}</strong><p>{member.role === 'reader' ? 'Playbook reader' : 'Walkthrough contributor'}</p>
        <p>{member.status === 'active' ? member.role === 'contributor'
          ? study.submittedWalkthroughs.some(w => w.email === member.email) ? 'Walkthrough submitted' : 'Signed in · awaiting walkthrough'
          : 'Signed in' : member.status === 'expired' ? 'Invitation expired' :
          member.expires ? 'Pending · expires ' + new Date(member.expires).toLocaleDateString() : 'Invitation pending'}</p>
        <div className="pilot-actions">
          {member.status === 'expired' ? <button onClick={() => renew(member)}>Renew invitation</button> :
            <a className="button" href={invitation}><Mail size={15}/>Email link</a>}
          {revoke === member.email ? <><button onClick={async () => { if (await save({ action: 'revoke', studyId: study.id, email: member.email }, 'Access removed.')) setRevoke('') }}>Confirm removal</button><button onClick={() => setRevoke('')}>Cancel</button></>
            : <button className="pilot-text" onClick={() => setRevoke(member.email)}>Remove access</button>}
        </div>
      </div>})}
      {!pendingQuestion && study.members.some(m => m.role === 'contributor') && <div className="pilot-member">
        {!mine ? <button onClick={() => go('Walkthrough')}>Add your walkthrough</button> :
          teammate ? <button onClick={() => go('Compare')}>Compare answers</button> :
            <p>Once a teammate submits a walkthrough, you can compare it with yours and write the team’s instructions.</p>}
      </div>}
    </section>
  </div>
}

function StudyParticipants({ study, save, close }: Pick<ScreenProps, 'study' | 'save'> & { close: () => void }) {
  const [people, setPeople] = useState(study.participants ?? [])
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (await save({ action: 'interviewParticipants', studyId: study.id, participants: people }, 'Interview participants saved.')) close()
  }
  return <form className="pilot-form pilot-card pilot-create" onSubmit={submit}>
    <ParticipantFields participants={people} original={study.participants} onChange={setPeople} />
    <div className="pilot-actions"><button className="primary">Save participants</button>
      <button type="button" onClick={close}>Cancel</button></div>
  </form>
}
const icons = { Interview: MessageSquare, Walkthrough: FileText, Compare: GitBranch, Playbook: BookOpen, Team: Users }
const sections = ['Walkthrough', 'Compare', 'Interview', 'Playbook', 'Team'] as const

export function PilotStudy(props: Omit<ScreenProps, 'go'> & {
  refresh: () => Promise<boolean>
  onDirtyChange: (dirty: boolean) => void
}) {
  const { study, view, save, refresh, onDirtyChange } = props
  const owner = study.role === 'owner'
  const [source, setSource] = useState<AssessmentSource>(() => location.hash === '#assess-walkthroughs'
    ? 'walkthroughs' : location.hash === '#draft' || location.hash === '#assess-draft')
  const [requestedTab, setTab] = useState<Tab>(() => {
    if (!owner) return study.role === 'reader' ? 'Playbook' : 'Walkthrough'
    if (location.hash === '#published' || location.hash === '#draft') return 'Playbook'
    if (location.hash === '#team-reader') return 'Team'
    if (['#assess', '#assess-draft', '#assess-walkthroughs'].includes(location.hash)) return assessmentTab(study, source)
    return sections.find(t => '#' + t.toLowerCase() === location.hash) ?? nextStep(study, view.email).tab
  })
  // A submission can arrive between clicking Assess and loading the current workflow.
  const tab = requestedTab === 'Assess' ? assessmentTab(study, source) : requestedTab
  const [initialNotes, setInitialNotes] = useState<string>()
  const [initialSources, setInitialSources] = useState<string[]>([])
  const review = reassess(study)
  const [edit, setEdit] = useState<'scope' | 'participants' | null>(null)
  const people = study.participants ?? []
  function closeEdit() {
    onDirtyChange(false)
    setEdit(null)
  }
  async function editDetails(which: 'scope' | 'participants') {
    if (!await refresh()) return
    setInitialNotes(undefined)
    setEdit(which)
  }
  function show(next: Tab, notes?: string, from: AssessmentSource = false, share = false) {
    let section = next.toLowerCase()
    if (next === 'Playbook' && from) section = 'draft'
    if (next === 'Assess' && from) section = from === 'walkthroughs' ? 'assess-walkthroughs' : 'assess-draft'
    if (next === 'Team' && share) section = 'team-reader'
    history.replaceState(null, '', location.pathname + location.search + '#' + section)
    setInitialNotes(notes)
    setSource(from)
    setTab(next)
    setEdit(null)
    window.scrollTo(0, 0)
  }
  async function go(next: Tab, from: AssessmentSource = false, share = false) {
    if (next !== tab && await refresh()) show(next, undefined, from, share)
  }
  async function saveScope(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '').trim()
    if (await save({ action: 'updateWorkflow', studyId: study.id, name: field('name'), start: field('start'), end: field('end') },
      'Workflow details saved. Readers keep the published version until you publish again.')) closeEdit()
  }
  return <>
    <div className="pilot-title pilot-no-print"><div><p className="pilot-context">{owner ? 'Workflow owner' : study.role === 'reader' ? 'Shared playbook' : 'Assigned walkthrough'}</p><h1>{study.name}</h1></div>
      {owner && !edit && <button className="pilot-text pilot-no-print" onClick={() => editDetails('scope')}>Edit workflow details</button>}
    </div>
    {edit === 'participants' ? <StudyParticipants study={study} save={save} close={closeEdit} /> :
      edit === 'scope' ? <form className="pilot-form pilot-card pilot-create" onSubmit={saveScope}>
      <WorkflowFields study={study} />
      <p>Check any existing instructions against the new details. Published versions stay unchanged.</p>
      <div className="pilot-actions"><button className="primary">Save workflow details</button>
        <button type="button" onClick={closeEdit}>Cancel</button></div>
    </form> : <>
      {owner && <nav className="pilot-nav" aria-label="Workflow sections">{sections.map(item => {
        const Icon = icons[item]
        return <button key={item} aria-current={(tab === 'Assess' ? 'Interview' : tab) === item ? 'page' : undefined}
          onClick={() => go(item)}><Icon size={16} />{item}</button>
      })}</nav>}
      {tab === 'Assess' && owner && <AssessSteps study={study} email={view.email} useDraft={source}
        onContinue={(notes, sources) => { setInitialSources(sources); show('Interview', notes) }}
        onCancel={() => go('Playbook', source === true)} />}
      {tab === 'Interview' && owner && <>
        {study.assessmentNeedsReview && <div className="pilot-note pilot-no-print">
          <p>The source material for this assessment changed. Check the latest instructions and walkthroughs before using the proposed assignments.</p>
          <button onClick={() => go(review.tab, review.source)}>{review.label}</button>
        </div>}
        <details className="study-participants">
          <summary>Interview participants ({people.length})</summary>
          {!!people.length && <ul>{people.map((person, i) => <li key={i}><strong>{person.name}</strong> · {person.role}</li>)}</ul>}
          <button onClick={() => editDetails('participants')}>Edit participants</button>
        </details>
        <Interview study={study} save={save} businessName={view.name} companyProfile={view.companyProfile}
          initialNotes={initialNotes} initialSources={initialNotes !== undefined ? initialSources : undefined}
          onDirtyChange={onDirtyChange} onRead={() => go('Playbook')} />
      </>}
      {tab === 'Walkthrough' && <WalkthroughForm {...props} go={go} />}
      {tab === 'Compare' && owner && <Compare {...props} go={go} />}
      {tab === 'Playbook' && <Playbook {...props} go={go} showDraft={source === true} share={() => go('Team', false, true)} />}
      {tab === 'Team' && owner && <Team {...props} go={go} />}
    </>}
  </>
}
