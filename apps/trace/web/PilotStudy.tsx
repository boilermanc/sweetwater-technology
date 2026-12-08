import { useState, type FormEvent } from 'react'
import { ArrowRight, BookOpen, Check, CornerDownRight, FileText, GitBranch, Mail, MessageSquare, Printer, Users } from 'lucide-react'
import { Interview, PublishedTree } from './Interview.tsx'
import { ParticipantFields } from './ParticipantFields.tsx'
import type { Decision, PilotStudyView, PilotView, Publication } from '../pilot-model.ts'
import { studyLink, type SavePilot } from './pilot-client.ts'

interface ScreenProps {
  study: PilotStudyView
  view: PilotView
  save: SavePilot
}

function WalkthroughForm({ study, view, save }: ScreenProps) {
  const mine = study.walkthroughs.find(w => w.email === view.email)
  const [steps, setSteps] = useState(mine?.steps ?? '')
  const [exception, setException] = useState(mine?.exception ?? '')
  const [followup, setFollowup] = useState(Boolean(mine?.steps))
  const [editing, setEditing] = useState(!mine?.done)
  const question = study.decision?.question
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!followup) {
      if (await save({ action: 'walkthrough', studyId: study.id, steps, exception, done: false }, 'First part saved.')) setFollowup(true)
      return
    }
    if (await save({ action: 'walkthrough', studyId: study.id, steps, exception, done: true }, 'Walkthrough submitted.')) setEditing(false)
  }
  return <div className="pilot-split">
    <aside className="pilot-card pilot-job"><h2>The job</h2><dl><dt>Starts when</dt><dd>{study.start}</dd><dt>Finished when</dt><dd>{study.end}</dd></dl>
      {question && <div className="pilot-callout"><MessageSquare size={16} /><strong>Owner’s question</strong><p>{question}</p></div>}
    </aside>
    <section className="pilot-card">
      <h2>{editing ? 'Your walkthrough' : 'Your submitted account'}</h2>
      {editing ? <form className="pilot-form" onSubmit={submit}>
        {!followup ? <label>Walk me through the last time you handled this job.
          <span className="pilot-hint">Put each step on its own line. Include who does it and what they check.</span>
          <textarea required rows={7} maxLength={2000} value={steps} onChange={e => setSteps(e.target.value)} />
        </label> : <><blockquote>{steps}</blockquote>
          <button className="pilot-text" type="button" onClick={() => setFollowup(false)}>Edit the main steps</button>
          <label>When does the job go differently?<span className="pilot-hint">Describe an exception and how you handle it. Leave this blank if the steps always apply.</span>
            <textarea rows={4} maxLength={2000} value={exception} onChange={e => setException(e.target.value)} /></label></>}
        <div className="pilot-actions">
          <button className="primary">{followup ? 'Submit walkthrough' : 'Save and continue'}<ArrowRight size={15} /></button>
          <button type="button" onClick={() => save({ action: 'walkthrough', studyId: study.id, steps, exception, done: false }, 'Draft saved. You can return to this workflow later.')}>Save draft</button>
        </div>
      </form> : <><blockquote>{mine?.steps}</blockquote>{mine?.exception && <><h3>When it goes differently</h3><p>{mine.exception}</p></>}
        <button onClick={() => setEditing(true)}>Update your account</button></>}
    </section>
  </div>
}

function Compare({ study, view, save }: ScreenProps) {
  const accounts = study.submittedWalkthroughs
  const owner = accounts.find(w => w.email === view.email)
  const [part, setPart] = useState<'steps' | 'exception'>('steps')
  const [selectedStep, setSelectedStep] = useState(0)
  const [draft, setDraft] = useState<Decision>(() => ({
    standard: study.decision?.standard || owner?.steps || '',
    condition: study.decision?.condition ?? '',
    instruction: study.decision?.instruction ?? '',
    question: study.decision?.question ?? '',
  }))
  const setField = (key: keyof Decision, value: string) => setDraft(d => ({ ...d, [key]: value }))
  const editingException = part === 'exception'
  const stepNames = (owner?.steps ?? accounts[0]?.steps ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  return <section className="pilot-comparison">
    <div className="pilot-map">
      <h2>Compare walkthroughs</h2>
      <div className="pilot-path">
        <span className="pilot-terminal">{study.start}</span>
        {(stepNames.length ? stepNames : ['Usual steps']).map((step, index) =>
          <button key={index} aria-pressed={!editingException && selectedStep === index} onClick={() => { setPart('steps'); setSelectedStep(index) }}><FileText size={17} />{step}</button>)}
        <button className="pilot-branch" aria-pressed={editingException} onClick={() => setPart('exception')}><CornerDownRight size={17} />{draft.condition || 'When the job goes differently'}</button>
        <span className="pilot-terminal">{study.end}</span>
      </div>
    </div>
    <div className="pilot-inspector">
      <h2>{editingException ? 'Review an exception' : 'Review the usual steps'}</h2>
      {!editingException && stepNames[selectedStep] && <p className="pilot-selected-step">{stepNames[selectedStep]}</p>}
      <div className="pilot-evidence">
        {accounts.map(w => <figure key={w.email}><figcaption>{w.email === view.email ? 'Your account' : w.email}</figcaption>
          <blockquote>{w[part] || 'No exception reported.'}</blockquote></figure>)}
        {!accounts.length && <p>Submit a walkthrough to see its source account here.</p>}
      </div>
      <form className="pilot-form" onSubmit={async e => { e.preventDefault(); await save({ action: 'decision', studyId: study.id, ...draft }, 'Decision draft saved.') }}>
        {editingException ? <>
          <label>When does this exception apply?<input maxLength={2000} value={draft.condition} onChange={e => setField('condition', e.target.value)} /></label>
          <label>What should the teammate do?<textarea rows={3} maxLength={2000} value={draft.instruction} onChange={e => setField('instruction', e.target.value)} /></label>
        </> : <label>Standard instructions<span className="pilot-hint">Write one action per line, with the person responsible.</span>
          <textarea rows={4} maxLength={2000} value={draft.standard} onChange={e => setField('standard', e.target.value)} /></label>}
        <label>Question for contributors (optional)<span className="pilot-hint">Contributors see this on their walkthrough. Clear it once you have agreed on the instruction.</span>
          <input maxLength={2000} value={draft.question} onChange={e => setField('question', e.target.value)} /></label>
        <div className="pilot-preview"><h3>Employee preview</h3><p>{draft.standard || 'Add the usual steps to preview them here.'}</p>
          {(draft.condition || draft.instruction) && <p><b>{draft.condition || 'Exception condition'}</b><br />{draft.instruction || 'Add the instruction for this case.'}</p>}
        </div>
        <button className="primary">Save decision</button>
      </form>
    </div>
  </section>
}

function Instructions({ standard, condition, instruction }: Pick<Publication, 'standard' | 'condition' | 'instruction'>) {
  return <>
    <h3>Usual steps</h3>
    <ol className="pilot-instructions">{standard.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}</ol>
    {condition && <div className="pilot-callout"><GitBranch size={17} /><strong>{condition}</strong><p>{instruction}</p></div>}
  </>
}

function Playbook({ study, view, save }: ScreenProps) {
  const latest = study.publications.at(-1)
  const decision = study.decision
  const changed = decision && (!latest || decision.standard !== latest.standard || decision.condition !== latest.condition || decision.instruction !== latest.instruction
    || JSON.stringify(latest.sources) !== JSON.stringify(study.submittedWalkthroughs))
  const [version, setVersion] = useState<number | 'latest' | 'draft'>(study.role === 'owner' && !latest?.tree && (changed || decision?.question) ? 'draft' : 'latest')
  const publication = version === 'latest' ? latest : study.publications.find(p => p.version === version)
  const draft = version === 'draft' && study.role === 'owner' ? study.decision : null
  const selected = draft || publication
  const ready = study.submittedWalkthroughs.some(w => w.email === view.email) && study.submittedWalkthroughs.some(w => w.email !== view.email)
  async function publish() {
    if (await save({ action: 'publish', studyId: study.id }, 'Playbook published. Readers can now open this version.')) setVersion('latest')
  }
  return <section className="pilot-card pilot-playbook">
    <div className="pilot-title"><h2>Team playbook</h2>
      {study.role === 'owner' && (latest || draft) && <label className="pilot-version">Version
        <select value={version} onChange={e => setVersion(e.target.value === 'draft' || e.target.value === 'latest' ? e.target.value : Number(e.target.value))}>
          {study.decision && <option value="draft">Working draft</option>}
          {latest && <option value="latest">Latest · v{latest.version}</option>}
          {study.publications.filter(p => p !== latest).map(p => <option key={p.version} value={p.version}>v{p.version}</option>)}
        </select></label>}
    </div>
    {selected ? <>
      <div className="pilot-status"><BookOpen size={16} />{draft ? 'Working draft' : 'Version ' + publication!.version + ' · ' + new Date(publication!.date).toLocaleDateString(undefined, { dateStyle: 'long' })}</div>
      <dl><dt>Use this when</dt><dd>{study.start}</dd></dl>
      {publication?.tree ? <PublishedTree tree={publication.tree} /> : <Instructions {...selected} />}
      <dl><dt>Finished when</dt><dd>{study.end}</dd></dl>
      {publication?.sources && <details className="pilot-sources"><summary>Sources behind this version</summary>{publication.sources.map(source => <figure key={source.email}><figcaption>{source.email}</figcaption><blockquote>{source.steps}{source.exception && '\n\n' + source.exception}</blockquote></figure>)}</details>}
      {draft ? <div className="pilot-publish"><p>{!ready ? 'Submit your walkthrough and collect one from a teammate before publishing.' : draft.question ? 'Open question: ' + draft.question : changed ? 'Publishing shares this version with invited readers.' : 'The published version already includes these instructions.'}</p>
        <button className="primary" disabled={!ready || !changed || !draft.standard.trim() || Boolean(draft.question.trim()) || Boolean(draft.condition.trim()) !== Boolean(draft.instruction.trim())} onClick={publish}>Publish version {(latest?.version ?? 0) + 1}</button></div>
        : <button className="pilot-no-print" onClick={() => window.print()}><Printer size={16} />Print playbook</button>}
    </> : <p>{study.role === 'owner' ? 'Save the team’s instructions in Compare before publishing a playbook.' : 'Your team has not published a playbook yet.'}</p>}
  </section>
}

function Team({ study, view, save }: ScreenProps) {
  const [invite, setInvite] = useState('')
  const [role, setRole] = useState<'contributor' | 'reader'>('contributor')
  const link = studyLink(view.clientId, study.id)
  const [revoke, setRevoke] = useState('')
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await save({ action: 'invite', studyId: study.id, email: invite.trim(), role }, 'Access granted. Email the private link to your teammate.')) setInvite('')
  }
  return <div className="pilot-split">
    <section className="pilot-card"><h2>Invite a teammate</h2>
      <form className="pilot-form" onSubmit={add}>
        <label>Email address<input type="email" autoComplete="off" required maxLength={254} value={invite} onChange={e => setInvite(e.target.value)} /></label>
        <label>Access<select value={role} onChange={e => setRole(e.target.value as typeof role)}><option value="contributor">Contributor · shares a walkthrough</option><option value="reader">Reader · opens published playbooks</option></select></label>
        <p>Grant access, then send the private link from your email app. New invitations can be claimed for seven days.</p>
        <button className="primary"><Check size={16} aria-hidden="true" />Grant access</button>
      </form>
    </section>
    <section className="pilot-card"><h2>Workflow access</h2>
      <label>Private workflow link<input readOnly value={link} onFocus={e => e.target.select()} /></label>
      {!study.members.length && <p>No teammates invited yet.</p>}
      {study.members.map(member => {
        const subject = 'Sweetwater Trace invitation · ' + study.name.replace(/[\r\n]+/g, ' ')
        const task = member.role === 'reader' ? 'read the published playbook' : 'describe how you do the work in a walkthrough'
        const body = [
          'Your team invited you to ' + study.name + ' in Sweetwater Trace so you can ' + task + '.',
          'Open your private workflow link:\r\n' + link,
          'Enter ' + member.email + ' on the sign-in screen. Trace will email you a one-time code to enter in that same window.',
        ].join('\r\n\r\n')
        const invitation = 'mailto:' + encodeURIComponent(member.email) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)
        return <div className="pilot-member" key={member.email}><strong>{member.email}</strong><p>{member.role === 'reader' ? 'Playbook reader' : 'Walkthrough contributor'}</p>
        <div className="pilot-actions">
          <a className="button" href={invitation}><Mail size={15}/>Email link</a>
          {revoke === member.email ? <><button onClick={async () => { if (await save({ action: 'revoke', studyId: study.id, email: member.email }, 'Access removed.')) setRevoke('') }}>Confirm removal</button><button onClick={() => setRevoke('')}>Cancel</button></>
            : <button className="pilot-text" onClick={() => setRevoke(member.email)}>Remove access</button>}
        </div>
      </div>})}
    </section>
  </div>
}

type Tab = 'Interview' | 'Walkthrough' | 'Compare' | 'Playbook' | 'Team'
function StudyParticipants({ study, save }: Pick<ScreenProps, 'study' | 'save'>) {
  const [editing, setEditing] = useState(false)
  const [people, setPeople] = useState(study.participants ?? [])
  const saved = study.participants ?? []
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (await save({ action: 'interviewParticipants', studyId: study.id, participants: people }, 'Interview participants saved.')) setEditing(false)
  }
  return <details className="study-participants">
    <summary>Interview participants ({saved.length})</summary>
    {editing ? <form className="pilot-form" onSubmit={submit}>
      <ParticipantFields participants={people} onChange={setPeople} />
      <div className="pilot-actions"><button className="primary">Save participants</button>
        <button type="button" onClick={() => setEditing(false)}>Cancel</button></div>
    </form> : <>
      {saved.length > 0 && <ul>{saved.map((person, index) => <li key={index}><strong>{person.name}</strong> · {person.role}</li>)}</ul>}
      <button type="button" onClick={() => { setPeople(saved); setEditing(true) }}>Edit participants</button>
    </>}
  </details>
}
const icons = { Interview: MessageSquare, Walkthrough: FileText, Compare: GitBranch, Playbook: BookOpen, Team: Users }

export function PilotStudy(props: ScreenProps & { refresh: () => Promise<boolean> }) {
  const { study } = props
  const owner = study.role === 'owner'
  const tabs: Tab[] = owner ? ['Walkthrough', 'Interview', 'Compare', 'Playbook', 'Team'] : study.role === 'reader' ? ['Playbook'] : ['Walkthrough']
  const [tab, setTab] = useState<Tab>(() => tabs.find(t => '#' + t.toLowerCase() === location.hash) ?? tabs[0])
  return <>
    <div className="pilot-title"><div><p className="pilot-context">{owner ? 'Workflow owner' : study.role === 'reader' ? 'Shared playbook' : 'Assigned walkthrough'}</p><h1>{study.name}</h1></div></div>
    {owner && <nav className="pilot-nav" aria-label="Workflow sections">{tabs.map(item => {
      const Icon = icons[item]
      return <button key={item} aria-current={tab === item ? 'page' : undefined} onClick={async () => {
        if (item === tab || !await props.refresh()) return
        history.replaceState(null, '', location.pathname + location.search + '#' + item.toLowerCase())
        setTab(item)
      }}><Icon size={16} />{item}</button>
    })}</nav>}
    {tab === 'Interview' && owner && <>
      <StudyParticipants study={study} save={props.save} />
      <Interview study={study} save={props.save} businessName={props.view.name} companyProfile={props.view.companyProfile} />
    </>}
    {tab === 'Walkthrough' && <WalkthroughForm {...props} />}
    {tab === 'Compare' && owner && <Compare {...props} />}
    {tab === 'Playbook' && <Playbook {...props} />}
    {tab === 'Team' && owner && <Team {...props} />}
  </>
}
