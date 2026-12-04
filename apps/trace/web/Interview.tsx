import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Building2, Check, CircleDot, FileText, GitBranch, MapPin, MessageSquare, Users } from 'lucide-react'
import type { PilotStudyView } from '../pilot-model.ts'
import { ProfileFields } from './ProfileFields.tsx'
import { emptyProfile, profileFields, type Handling, type Interview as InterviewData, type Profile, type PublishedTreeNode, type TreeNode } from '../interview-model.ts'
import type { SavePilot } from './pilot-client.ts'
import './interview.css'

type InterviewProps = { study: PilotStudyView; save: SavePilot; businessName: string; companyProfile?: Profile }
const chapters = ['Business', 'Team', 'Notes', 'Follow-ups', 'Tree review']
const landmarks = [Building2, Users, FileText, MessageSquare, GitBranch]

function FieldMap({ step, profile }: { step: number; profile: Profile }) {
  const focus = Math.min(step, landmarks.length - 1)
  const fields = profileFields.map(key => profile[key])
  const completed = fields.filter(value => value.trim()).length
  return <aside className="interview-map" aria-label="Interview progress">
    <div className="interview-atlas" aria-hidden="true">
      <div className="interview-contours" />
      <div className="interview-track">
        {landmarks.map((Icon, i) => <span key={chapters[i]} className={'interview-marker marker-' + i} data-state={i < focus ? 'visited' : i === focus ? 'here' : 'ahead'}>
          <Icon size={20} strokeWidth={1.8} />
        </span>)}
      </div>
    </div>
    <div className="interview-map-caption"><MapPin size={19} />
      <div><strong>{profile.business || 'Your business'}</strong>{profile.location.trim() && <small>{profile.location}</small>}</div>
    </div>
    {step < 3 && <label className="interview-progress">Company details <span>{completed} / {fields.length}</span>
      <progress aria-label="Completed company details" value={completed} max={fields.length} /></label>}
    <ol className="interview-route">{chapters.map((chapter, i) =>
      <li key={chapter} data-done={i < focus} aria-current={i === focus ? 'step' : undefined}>
        {i < focus ? <Check size={15} aria-hidden="true" /> : <CircleDot size={15} aria-hidden="true" />}
        {chapter}
      </li>)}</ol>
  </aside>
}

function initialStep(profile: Profile, notes: string) {
  if (!profile.business || !profile.location || !profile.type) return 0
  if (!profile.services || !profile.employees || !profile.roles) return 1
  return notes.trim() ? null : 2
}


type ViewNode = PublishedTreeNode & { quote?: string }
const handlingLabels = { agent: 'Agent', shared: 'Agent + human', human: 'Human' } as const

function HandlingMark({ handling }: { handling?: Handling }) {
  return <span className="work-mark" data-handling={handling ?? 'unknown'} aria-hidden="true" />
}

function Responsibility({ label, value }: { label: string; value?: string }) {
  return <div className="work-entry"><h4>{label}</h4><p>{value || 'Unassessed'}</p></div>
}

function edgeLabel(edge: string) {
  if (edge === 'S') return 'Next'
  return edge === 'Y' ? 'Yes' : 'No'
}

function TaskMap({ nodes, path, selected, onSelect }: {
  nodes: Map<string, ViewNode>; path: string; selected: string; onSelect: (path: string) => void
}) {
  const task = nodes.get(path)
  if (!task) return null
  const decision = nodes.has(path + 'Y')
  const sequence = nodes.has(path + 'S')
  return <li className={/^[S]*$/.test(path) ? 'work-branch work-trunk' : 'work-branch'}>
    {path && <span className="work-edge" data-answer={path.at(-1)}>{edgeLabel(path.slice(-1))}</span>}
    <button className="work-node" aria-label={'Inspect ' + task.text} aria-pressed={path === selected}
      onClick={() => onSelect(path)}>
      <span className="work-node-kind">{decision ? <GitBranch size={13} /> : <ArrowRight size={13} />}{decision ? 'Decision' : 'Action'}</span>
      <span className="work-node-name">{task.text}</span>
      <span className="work-node-role"><HandlingMark handling={task.handling} />{task.handling ? handlingLabels[task.handling] : 'Unassessed'}</span>
    </button>
    <div className="work-print">
      {task.agentWork && <p><b>Agent</b> · {task.agentWork}</p>}
      {task.humanWork && <p><b>Human</b> · {task.humanWork}</p>}
      {task.rationale && <p><b>Why</b> · {task.rationale}</p>}
    </div>
    {(decision || sequence) && <ol className={sequence ? 'work-sequence' : 'work-children'}>
      {(sequence ? ['S'] : ['Y', 'N']).map(edge => <TaskMap key={edge} path={path + edge} nodes={nodes} selected={selected} onSelect={onSelect} />)}
    </ol>}
  </li>
}

function Workbench({ tree, onEdit, approved }: {
  tree: ViewNode[]
  onEdit?: (path: string, patch: Partial<TreeNode>) => void
  approved: boolean
}) {
  const nodes = new Map(tree.map(node => [node.path, node]))
  const [selection, setSelection] = useState(() => new URLSearchParams(location.search).get('task') ?? '')
  const selected = nodes.get(selection) ?? nodes.get('')
  const inspector = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  if (!selected) return null
  const { path, text, handling, agentWork, humanWork, rationale, quote } = selected
  const kind = nodes.has(path + 'Y') ? 'Decision' : 'Action'
  const assignment = handling ? handlingLabels[handling] : 'Unassessed'
  function selectTask(next: string) {
    setSelection(next)
    if (window.matchMedia('(max-width: 800px)').matches) {
      requestAnimationFrame(() => inspector.current?.focus())
    }
  }
  const hasAgent = handling === 'agent' || handling === 'shared'
  const hasHuman = handling === 'human' || handling === 'shared'
  function assign(value: Handling) {
    onEdit?.(path, {
      handling: value, rationale: rationale ?? '',
      agentWork: value === 'human' ? '' : agentWork ?? '',
      humanWork: value === 'agent' ? '' : humanWork ?? '',
    })
  }
  const summary = Object.entries(handlingLabels).map(([type, label]) => ({
    type: type as Handling, label, count: tree.filter(node => node.handling === type).length,
  }))
  return <div className="workbench">
    <section className="work-canvas" aria-label="Workflow map">
      <header className="work-bar"><h3>Workflow map</h3><span>{tree.length} {tree.length === 1 ? 'task' : 'tasks'}</span></header>
      <div className="work-legend">{summary.map(({ type, label, count }) =>
        <span key={type}><HandlingMark handling={type} />{label} <b>{count}</b></span>)}
        {tree.some(node => !node.handling) && <span><HandlingMark />Unassessed <b>{tree.filter(node => !node.handling).length}</b></span>}
      </div>
      <div ref={canvas} className="work-grid"><ol className="work-root"><TaskMap nodes={nodes} path="" selected={path} onSelect={selectTask} /></ol></div>
    </section>
    <section className="work-inspector" ref={inspector} tabIndex={-1} aria-label="Task details">
      <header className="work-bar"><h3>Task details</h3><span>{approved ? 'Published' : 'Owner review'}</span></header>
      <div className="work-editor">
        <div className="work-inspector-key">{kind} <span aria-hidden="true">/</span> {path ? [...path].map(edgeLabel).join(' › ') : 'Start'}</div>
        {onEdit
          ? <label className="work-task-label"><span className="interview-sr">{kind} at {path || 'start'}</span>
              <textarea rows={2} maxLength={500} value={text} onChange={e => onEdit(path, { text: e.target.value })} /></label>
          : <h4 className="work-selected-name">{text}</h4>}
        <div className="work-assignment"><HandlingMark handling={handling} /><strong>{assignment}</strong></div>
        {onEdit && <label>Task handling<select value={handling ?? ''} onChange={e => assign(e.target.value as Handling)}>
          <option value="" disabled>Unassessed</option>
          {Object.entries(handlingLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>}
        {onEdit ? <>
          {hasAgent && <label>Agent responsibility<textarea rows={3} maxLength={500} value={agentWork ?? ''} onChange={e => onEdit(path, { agentWork: e.target.value })} /></label>}
          {hasHuman && <label>Human responsibility<textarea rows={3} maxLength={500} value={humanWork ?? ''} onChange={e => onEdit(path, { humanWork: e.target.value })} /></label>}
          {handling && <label>Why this assignment<textarea rows={3} maxLength={500} value={rationale ?? ''} onChange={e => onEdit(path, { rationale: e.target.value })} /></label>}
          {quote && <div className="work-entry"><h4>Interview evidence</h4><blockquote>{quote}</blockquote></div>}
        </> : <>
          {hasAgent && <Responsibility label="Agent responsibility" value={agentWork} />}
          {hasHuman && <Responsibility label="Human responsibility" value={humanWork} />}
          {handling && <Responsibility label="Why this assignment" value={rationale} />}
        </>}
        <button className="work-back" onClick={() => canvas.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()}>
          <ArrowLeft size={14} />Return to map
        </button>
      </div>
    </section>
  </div>
}

export function PublishedTree({ tree }: { tree: ViewNode[] }) {
  return <section className="published-tree"><h3>Decision tree</h3><Workbench tree={tree} approved /></section>
}

function Review({ saved, study, save }: { saved: InterviewData; study: PilotStudyView; save: SavePilot }) {
  const [edits, setEdits] = useState<Record<string, Partial<TreeNode>>>({})
  const tree = saved.tree.map(node => ({ ...node, ...edits[node.path] }))
  const [reviewed, approve] = useState(false)
  const latest = study.publications.at(-1)
  const dirty = JSON.stringify(tree) !== JSON.stringify(saved.tree)
  const published = !!latest?.tree && tree.length === latest.tree.length && tree.every((node, index) => {
    const other = latest.tree?.[index]
    return other?.path === node.path && other.text === node.text && other.handling === node.handling &&
      other.agentWork === node.agentWork && other.humanWork === node.humanWork && other.rationale === node.rationale
  })
  const incomplete = tree.some(node => !node.text.trim() || (node.handling && (
    !node.rationale?.trim() || (node.handling !== 'human' && !node.agentWork?.trim()) ||
    (node.handling !== 'agent' && !node.humanWork?.trim())
  )))
  function edit(path: string, patch: Partial<TreeNode>) {
    setEdits(current => ({ ...current, [path]: { ...current[path], ...patch } }))
    approve(false)
  }
  async function persist(action: 'interviewReview' | 'interviewPublish') {
    const notice = action === 'interviewReview' ? 'Tree edits saved for review.' : 'Decision tree published. Invited readers can open the playbook.'
    if (await save({ action, studyId: study.id, tree }, notice)) {
      setEdits({})
      approve(false)
    }
  }
  return <div className="interview-review">
    <div className="work-review-head"><h2>Review your decision tree</h2>
      <p>Select a task to inspect its source and refine who handles the work.</p></div>
    <Workbench tree={tree} approved={published} onEdit={edit} />
    {published ? <p role="status"><Check size={16} /> Published as version {latest?.version}</p> : <div className="work-signoff">
      <label className="interview-check"><input type="checkbox" checked={reviewed} onChange={e => approve(e.target.checked)} />I reviewed each branch for my team.</label>
      <div className="pilot-actions"><button disabled={!dirty || incomplete}
        onClick={() => persist('interviewReview')}>Save draft edits</button>
      <button className="primary" disabled={!reviewed || incomplete}
        onClick={() => persist('interviewPublish')}><GitBranch size={16} />Publish decision tree</button></div>
    </div>}
  </div>
}

export function Interview({ study, save, businessName, companyProfile }: InterviewProps) {
  const saved = study.interview
  const [profile, setProfile] = useState<Profile>(() => saved?.profile ?? companyProfile ?? { ...emptyProfile, business: businessName })
  const [notes, setNotes] = useState(saved?.notes ?? '')
  const [editing, setEditing] = useState<number | null>(() =>
    saved?.question || saved?.history.length || saved?.tree.length ? null : initialStep(profile, notes))
  const [answer, setAnswer] = useState('')
  const [working, setWorking] = useState(false)
  const step = editing ?? (saved?.tree.length ? 4 : 3)
  const hasDiscoveries = saved && (saved.history.length > 0 || saved.question || saved.tree.length > 0)
  const hasEvidence = Boolean(saved?.notes.trim() || saved?.history.some(turn => turn.answer.trim()))
  const resetsDiscovery = hasDiscoveries && (saved.notes !== notes.trim() || profileFields.some(key => saved.profile[key] !== profile[key].trim()))
  const heading = useRef<HTMLDivElement>(null)
  const previousScreen = useRef('')
  const screen = step + '|' + (saved?.question ?? '')
  useEffect(() => {
    if (previousScreen.current && previousScreen.current !== screen) heading.current?.focus()
    previousScreen.current = screen
  }, [screen])
  async function savePage(e: FormEvent) {
    e.preventDefault()
    if (await save({ action: 'interviewSetup', studyId: study.id, profile, notes }, 'Interview progress saved.')) {
      setEditing(step === 2 ? null : step + 1)
      if (step === 2 && !notes.trim() && (!hasDiscoveries || resetsDiscovery)) await generate(false)
    }
  }
  async function generate(finish: boolean) {
    setWorking(true)
    try {
      await save({ action: 'interviewGenerate', studyId: study.id, finish }, 'Interview updated.')
    } finally {
      setWorking(false)
    }
  }
  async function submitAnswer(value: string) {
    const savedAnswer = await save({ action: 'interviewAnswer', studyId: study.id, answer: value }, value ? 'Answer saved.' : 'Question skipped.')
    if (savedAnswer) {
      setAnswer('')
      await generate(false)
    }
  }
  return <div className={step === 4 ? "interview-layout is-review" : "interview-layout"}>
    {step < 4 && <FieldMap step={step} profile={profile} />}
    <div className="interview-panel" ref={heading} tabIndex={-1} aria-label={chapters[step]}>
      <div className="interview-section"><span />{chapters[step]}</div>
      <div className="interview-page" key={screen}>
        {step <= 2 && <form className="pilot-form" onSubmit={savePage}>
          <h2>{['Where does your team work?', 'Who keeps things moving?', 'Start your interview'][step]}</h2>
          <p>{['Start with the business behind this workflow.', 'Job titles are plenty. “Person who knows where everything is” counts.',
            'Already spoke to the team? Add your notes. Otherwise, Trace will use your company details, workflow and participant roles to ask the first question.'][step]}</p>
          {step === 0 || step === 1 ? <ProfileFields step={step} profile={profile} onChange={setProfile} />
            : <label>Interview notes (optional)<textarea maxLength={16000} rows={7} value={notes} onChange={e => setNotes(e.target.value)}
                placeholder="What triggered the job? Who handled it? Include any moment when the usual plan changed." /></label>}
          {resetsDiscovery && <p className="pilot-note" role="status">Saving these changes starts a fresh interview and clears the current answers and draft tree. You can still read published versions in Playbook.</p>}
          <div className="pilot-actions">{step > 0 && <button type="button" onClick={() => setEditing(step - 1)}><ArrowLeft size={16} />Back</button>}
            <button className="primary">{step === 2 ? (notes.trim() ? 'Save interview notes' : 'Start guided interview') : 'Save and continue'}<ArrowRight size={16} /></button>
          </div>
        </form>}
        {step === 3 && saved && <>
          {saved.question ? <form className="pilot-form" onSubmit={e => { e.preventDefault(); void submitAnswer(answer.trim()) }}>
            <h2>{saved.question}</h2>
            {saved.history.length === 2 && <p>One real example is plenty. The epic trilogy can wait.</p>}
            <label>Your answer<textarea rows={4} maxLength={2000} required value={answer} onChange={e => setAnswer(e.target.value)} placeholder="A recent example works well." /></label>
            <div className="pilot-actions"><button className="primary" disabled={!answer.trim()}>Save answer<Check size={16} /></button>
              <button type="button" onClick={() => submitAnswer('')}>Skip this question</button></div>
          </form> : <>
            <h2>{saved.history.length ? 'Keep exploring this workflow?' : 'Where does the process branch?'}</h2>
            <p>Trace uses OpenAI to read your business profile, notes and answers. It asks about gaps, then drafts a decision tree when it has enough detail.</p>
            <div className="pilot-actions"><button className="primary" onClick={() => generate(false)}><MessageSquare size={16} />Suggest a follow-up</button>
              {hasEvidence && <button onClick={() => generate(true)}><GitBranch size={16} />Draft decision tree</button>}</div>
          </>}
          {saved.question && hasEvidence && <button className="pilot-text" onClick={() => generate(true)}>Finish with the answers so far</button>}
          {working && <p className="interview-thinking" role="status">Reading your interview…</p>}
          {saved.history.length > 0 && <details className="interview-history"><summary>Previous questions ({saved.history.length})</summary>
            {saved.history.map((turn, i) => <div key={i}><strong>{turn.question}</strong><p>{turn.answer || 'Skipped'}</p></div>)}</details>}
        </>}
        {step === 4 && saved && <Review saved={saved} study={study} save={save} />}
        {step >= 3 && <button type="button" className="pilot-text" onClick={() => setEditing(0)}>Edit business profile and notes</button>}
      </div>
    </div>
  </div>
}
