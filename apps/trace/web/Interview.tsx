import { changedEmoji, draftError } from '../text-policy.ts'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, GitBranch, MessageSquare } from 'lucide-react'
import type { PilotStudyView } from '../pilot-model.ts'
import { ProfileFields } from './ProfileFields.tsx'
import { emptyProfile, hasInterviewEvidence, interviewSources, profileFields, type Handling, type Interview as InterviewData, type Profile, type PublishedTreeNode, type TreeNode } from '../interview-model.ts'
import type { SavePilot } from './pilot-client.ts'
import { interviewProgress, reviewPrompts } from './interview-guide.ts'
import { activeInterviewTree, decisionPath, firstTest, matchesPublication, trialHeading, trialInstructions, trialMeasure } from './workflow-map.ts'
import { DraftPreview } from './ReadingGuide.tsx'
import { DraftText } from './DraftText.tsx'
import { ExploreTopic } from './ExploreTopic.tsx'
import { TrialSheet } from './TrialSheet.tsx'
import './interview.css'

type InterviewProps = {
  study: PilotStudyView
  save: SavePilot
  businessName: string
  companyProfile?: Profile
  initialNotes?: string
  initialSources?: string[]
  onRead: () => void
  onDirtyChange?: (dirty: boolean) => void
}
const chapters = ['Business', 'Team', 'Interview notes', 'Follow-ups', 'Review']

function AiNotice() {
  return <p className="interview-disclosure">For questions and drafts, Trace sends your company profile, workflow, participant roles, notes and answers to OpenAI. Remove private details first.</p>
}

function initialStep(profile: Profile, notes: string) {
  if (!profile.business || !profile.location || !profile.type) return 0
  if (!profile.services || !profile.employees || !profile.roles) return 1
  return hasInterviewEvidence(notes) ? null : 2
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
  const name = task.text.trim() || 'Untitled task'
  return <li className={/^[S]*$/.test(path) ? 'work-branch work-trunk' : 'work-branch'}>
    {path && <span className="work-edge" data-answer={path.at(-1)}>{edgeLabel(path.slice(-1))}</span>}
    <button className="work-node" aria-label={'Inspect ' + name} aria-pressed={path === selected}
      onClick={() => onSelect(path)}>
      <span className="work-node-kind">{decision ? <GitBranch size={13} /> : <ArrowRight size={13} />}{decision ? 'Decision' : 'Action'}</span>
      <span className="work-node-name">{name}</span>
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

function taskProblem(node: TreeNode, saved: TreeNode[] = []) {
  const original = saved.find(task => task.path === node.path)
  const fields: [string, keyof TreeNode][] = [['task name', 'text']]
  if (node.handling) {
    if (node.handling !== 'human') fields.push(['agent responsibility', 'agentWork'])
    if (node.handling !== 'agent') fields.push(['human responsibility', 'humanWork'])
    fields.push(['reason for this assignment', 'rationale'])
  }
  for (const [label, key] of fields) {
    const value = node[key]
    if (!value?.trim()) return 'Enter the ' + label
    if (changedEmoji(value, original?.[key])) return 'Remove emoji from the ' + label
    if (value.length > 500) return 'Shorten the ' + label
  }
}

function missingExcerpt(node: ViewNode) {
  return !!node.quote && !hasInterviewEvidence(node.quote)
}

function Workbench({ tree, onEdit, approved, incomplete, finish, interview }: {
  interview?: InterviewData
  finish?: string
  incomplete?: TreeNode
  tree: ViewNode[]
  onEdit?: (path: string, patch: Partial<TreeNode>) => void
  approved: boolean
}) {
  const nodes = new Map(tree.map(node => [node.path, node]))
  const [selection, setSelection] = useState(() => new URLSearchParams(location.search).get('task') ?? '')
  const selected = nodes.get(selection) ?? nodes.get('')
  const [showTask, setShowTask] = useState(() => new URLSearchParams(location.search).has('task') && nodes.has(selection))
  const inspector = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const [checkIndex, setCheckIndex] = useState(0)
  if (!selected) return null
  const { path, text, handling, agentWork, humanWork, rationale, quote } = selected
  const missing = interview && tree.find(missingExcerpt)
  const original = interview?.tree.find(node => node.path === path)
  const choices = interview && original && missingExcerpt(original) ? interviewSources(interview) : []
  const kind = nodes.has(path + 'Y') ? 'Decision' : 'Action'
  const assignment = handling ? handlingLabels[handling] : 'Unassessed'
  const index = tree.indexOf(selected)
  const branch = onEdit && decisionPath(tree, path).at(-1)
  const checks = onEdit && !approved && !incomplete ? reviewPrompts(tree) : []
  const check = checks[checkIndex] ?? checks[0]
  function selectTask(next: string, focus?: 'missing' | 'assignment' | 'outcomes' | 'review') {
    setSelection(next)
    setShowTask(true)
    const inspectorTop = inspector.current?.getBoundingClientRect().top ?? 0
    if (!focus && !window.matchMedia('(max-width: 800px)').matches && inspectorTop >= 0) return
    requestAnimationFrame(() => {
      const selector = focus === 'missing' ? 'textarea[aria-invalid="true"]'
        : focus === 'assignment' ? '.work-human textarea'
        : focus === 'outcomes' ? '.work-task-label textarea' : ''
      const field = selector && inspector.current?.querySelector<HTMLTextAreaElement>(selector)
      const target = field || inspector.current
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: field ? 'center' : 'start' })
    })
  }
  function returnToMap() {
    setShowTask(false)
    requestAnimationFrame(() => canvas.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus())
  }
  const hasAgent = handling === 'agent' || handling === 'shared'
  const hasHuman = handling === 'human' || handling === 'shared'
  function assign(value: Handling) {
    onEdit?.(path, { handling: value })
  }
  const summary = Object.entries(handlingLabels).map(([type, label]) => ({
    type: type as Handling, label, count: tree.filter(node => node.handling === type).length,
  }))
  return <div className="workbench" data-owner-view={onEdit ? (showTask ? 'task' : 'map') : undefined}>
    <section className="work-canvas" aria-label="Workflow map">
      <header className="work-bar"><h3>Workflow map</h3><span>{tree.length} {tree.length === 1 ? 'task' : 'tasks'}</span></header>
      <div className="work-legend">{summary.map(({ type, label, count }) =>
        <span key={type}><HandlingMark handling={type} />{label} <b>{count}</b></span>)}
        {tree.some(node => !node.handling) && <span><HandlingMark />Unassessed <b>{tree.filter(node => !node.handling).length}</b></span>}
      </div>
      <div ref={canvas} className="work-grid"><ol className="work-root"><TaskMap nodes={nodes} path="" selected={path} onSelect={selectTask} /></ol></div>
    </section>
    <section className="work-inspector" ref={inspector} tabIndex={-1} aria-label="Task details">
      <header className="work-bar">
        <h3>Task details</h3>
        <span>{approved ? 'Published' : 'Owner review'}</span>
        {onEdit && <button type="button" className="work-back" onClick={returnToMap}><ArrowLeft size={14} />Return to map</button>}
      </header>
      <div className="work-editor">
        <div className="work-inspector-key" aria-live="polite">
          {onEdit && <span>Task {index + 1} of {tree.length} · </span>}{kind} <span aria-hidden="true">/</span> {path ? [...path].map(edgeLabel).join(' › ') : 'Start'}
        </div>
        {branch && <p className="work-branch-context">{branch.question} <strong>{branch.answer}</strong></p>}
        {onEdit
          ? <label className="work-task-label"><span className="interview-sr">{kind} at {path || 'start'}</span>
              <DraftText required showMissing rows={2} limit={500} original={original?.text} value={text} onChange={e => onEdit(path, { text: e.target.value })} /></label>
          : <h4 className="work-selected-name">{text}</h4>}
        {!onEdit && <div className="work-assignment"><HandlingMark handling={handling} /><strong>{assignment}</strong></div>}
        {onEdit && <label>Task handling<select value={handling ?? ''} onChange={e => assign(e.target.value as Handling)}>
          <option value="" disabled>Unassessed</option>
          {Object.entries(handlingLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>}
        {onEdit ? <>
          {hasAgent && <label>Agent responsibility<DraftText required showMissing rows={3} limit={500} original={original?.agentWork} value={agentWork ?? ''} onChange={e => onEdit(path, { agentWork: e.target.value })} /></label>}
          {hasHuman && <label className="work-human">Human responsibility<DraftText required showMissing rows={3} limit={500} original={original?.humanWork} value={humanWork ?? ''} onChange={e => onEdit(path, { humanWork: e.target.value })} /></label>}
          {handling && <label>Why this assignment<DraftText required showMissing rows={3} limit={500} original={original?.rationale} value={rationale ?? ''} onChange={e => onEdit(path, { rationale: e.target.value })} /></label>}
          {choices.length > 0 && <label>Supporting excerpt
            <select value={missingExcerpt(selected) ? '' : quote} onChange={e => onEdit(path, { quote: e.target.value })}>
              <option value="" disabled>Choose a saved excerpt</option>
              {choices.map(source => <option key={source.id} value={source.text}>{source.origin} · {source.text}</option>)}
            </select>
          </label>}
          {quote && !missingExcerpt(selected) && <div className="work-entry"><h4>Interview evidence</h4><blockquote>{quote}</blockquote></div>}
          {tree.length > 1 && <div className="work-review-nav">
            {index > 0 && <button type="button" onClick={() => selectTask(tree[index - 1].path, 'review')}><ArrowLeft size={14} />Previous task</button>}
            {index + 1 < tree.length && <button type="button" onClick={() => selectTask(tree[index + 1].path, 'review')}>Next to review<ArrowRight size={14} /></button>}
          </div>}
        </> : <>
          {hasAgent && <Responsibility label="Agent responsibility" value={agentWork} />}
          {hasHuman && <Responsibility label="Human responsibility" value={humanWork} />}
          {handling && <Responsibility label="Why this assignment" value={rationale} />}
        </>}
        {!onEdit && <button type="button" className="work-back" onClick={returnToMap}><ArrowLeft size={14} />Return to map</button>}
      </div>
    </section>
    {onEdit && finish && !approved && !incomplete && <DraftPreview finish={finish}
      publication={{ tree, standard: '', condition: '', instruction: '' }}
      onEditTask={next => selectTask(next, 'outcomes')} />}
    {incomplete && <div className="work-problem">
      <span role="alert">{taskProblem(incomplete, interview?.tree)} for {incomplete.path ? [...incomplete.path].map(edgeLabel).join(' › ') : 'Start'} before saving.</span>
      <button type="button" onClick={() => selectTask(incomplete.path, 'missing')}>Go to field</button>
    </div>}
    {missing && <div className="work-problem">
      <span role="status">Task {tree.indexOf(missing) + 1} cites a heading. Choose an excerpt that supports the step, or update the interview notes before publishing.</span>
      <button type="button" onClick={() => selectTask(missing.path, 'review')}>Check source</button>
    </div>}
    {check && !missing && <div className="work-problem">
      <span role="status"><strong>Task {tree.findIndex(task => task.path === check.path) + 1}</strong> · {check.kind === 'assignment'
        ? 'The agent and the person have the same responsibility. What should the person check or decide?'
        : 'Yes and No lead to the same instruction. Should the No branch do something different?'}</span>
      <button type="button" onClick={() => selectTask(check.path, check.kind)}>
        {check.kind === 'assignment' ? 'Check human role' : 'Check No branch'}
      </button>
      {checks.length > 1 && <button type="button" onClick={() => setCheckIndex((checks.indexOf(check) + 1) % checks.length)}>Next check</button>}
    </div>}
  </div>
}

export function PublishedTree({ tree }: { tree: ViewNode[] }) {
  return <section className="published-tree"><h3>Decision tree</h3>
    <p>Follow the steps in order. Choose Yes or No at a decision. Agent assignments describe proposed work. Trace doesn’t run these tasks.</p>
    <Workbench tree={tree} approved /></section>
}

function Review({ saved, study, save, onDirtyChange, onRead, editNotes, ask, topic, setTopic }: Pick<InterviewProps, 'study' | 'save' | 'onDirtyChange' | 'onRead'> & {
  saved: InterviewData; editNotes: () => void; ask: (topic: string) => void
  topic: string; setTopic: (value: string) => void
}) {
  const [edits, setEdits] = useState<Record<string, Partial<TreeNode>>>({})
  // Preserve both responsibilities while the owner tries different roles.
  // Only the selected responsibilities belong in the preview or save request.
  const tree = saved.tree.map(node => {
    const change = edits[node.path]
    if (!change) return node
    const task = { ...node, ...change }
    if (task.handling === 'agent') task.humanWork = ''
    if (task.handling === 'human') task.agentWork = ''
    return task
  })
  const [reviewed, approve] = useState(false)
  const latest = study.publications.at(-1)
  const dirty = JSON.stringify(tree) !== JSON.stringify(saved.tree)
  const matchesLatest = matchesPublication(study, tree, latest)
  const published = !dirty && matchesLatest
  const earlier = !dirty && !activeInterviewTree(study) ? study.publications.findLast(version => version.tree) : undefined
  const { skipped, atLimit } = interviewProgress(saved)
  const needsSource = tree.some(missingExcerpt)
  const trial = needsSource ? undefined : firstTest(tree)
  const measure = trial && trialMeasure(trial)
  const [justSaved, setJustSaved] = useState(false)
  const [revision, setRevision] = useState(0)
  const stale = study.assessmentNeedsReview
  useEffect(() => { onDirtyChange?.(dirty || !!topic.trim()) }, [dirty, topic, onDirtyChange, study])
  const incomplete = tree.find(task => taskProblem(task, saved.tree))
  function edit(path: string, patch: Partial<TreeNode>) {
    setEdits(current => ({ ...current, [path]: { ...current[path], ...patch } }))
    approve(false)
    setJustSaved(false)
  }
  async function restore() {
    if (await save({ action: 'interviewRestoreDraft', studyId: study.id }, 'Previous draft restored. Your answers are unchanged.')) {
      setEdits({})
      approve(false)
      setJustSaved(false)
      setRevision(current => current + 1)
    }
  }
  async function persist(action: 'interviewReview' | 'interviewPublish') {
    const notice = action === 'interviewReview' ? 'Tree edits saved for review.' : 'Decision tree published. Invited readers can open the playbook.'
    if (await save({ action, studyId: study.id, tree }, notice)) {
      setEdits({})
      approve(false)
      setJustSaved(action === 'interviewReview')
    }
  }
  return <div className="interview-review">
    <div className="work-review-head"><h2>Review your decision tree</h2>
      <p>Open the first task and compare it with the interview evidence. {tree.length === 1 ? 'Check who does the work and whether the proposed role fits.' : 'Check who does the work and where each decision leads.'} Publishing shares instructions without turning on automation.</p></div>
    {!published && skipped.length > 0 && <details className="interview-history pilot-no-print">
      <summary>Check {skipped.length === 1 ? 'one skipped question' : skipped.length + ' skipped questions'} before publishing</summary>
      <p>Would any answer change these instructions? Update the affected task before you share it.</p>
      <ul>{skipped.map(turn => <li key={turn.question}>{turn.question}</li>)}</ul>
    </details>}
    {latest && !latest.tree && <p className="pilot-note">
      {earlier && 'This tree comes from version ' + earlier.version + '. '}
      Readers currently see written instructions in version {latest.version}. Publishing this tree will replace those instructions for readers. The written version stays in Playbook history.
    </p>}
    {!!saved.previousTree?.length && <div className="work-restore pilot-no-print">
      <p>{dirty ? 'Save your edits before switching drafts.' : 'Switch between the last two drafts without changing your answers. Publishing, starting over or redrafting again replaces this backup.'}</p>
      <button type="button" disabled={dirty} onClick={restore}>Restore previous draft</button>
    </div>}
    <Workbench key={revision} interview={saved} tree={tree} finish={study.end} approved={published} onEdit={edit} incomplete={incomplete} />
    {published ? <div className="pilot-actions">
      <p className="work-saved" role="status"><Check size={16} /> Published as version {latest?.version}</p>
      <button onClick={onRead}>Open published playbook</button>
    </div> : <div className="work-signoff">
      {!incomplete && (dirty || justSaved) && <p role="status">{dirty ? 'You have unsaved edits.' : 'Draft edits saved.'}</p>}
      {!stale && !needsSource && !matchesLatest && <label className="interview-check"><input type="checkbox" checked={reviewed} onChange={e => approve(e.target.checked)} />{tree.some(task => task.path.endsWith('Y')) ? 'I reviewed each branch and who handles it.' : 'I checked the steps and who handles them.'}</label>}
      <div className="pilot-actions"><button disabled={!dirty || !!incomplete}
        onClick={() => persist('interviewReview')}>Save draft edits</button>
      {!stale && !needsSource && !matchesLatest && <button className="primary" disabled={!reviewed || !!incomplete}
        onClick={() => persist('interviewPublish')}><GitBranch size={16} />Publish decision tree</button>}</div>
    </div>}
    {!stale && !dirty && !atLimit && <ExploreTopic mode="review" onAsk={ask} topic={topic} setTopic={setTopic} />}
    {!stale && trial && !incomplete && <section className="work-trial">
      <h3>{trialHeading(trial)}</h3>
      <p><strong>{trial.text}</strong></p>
      {measure && <p className="pilot-hint">One possible use of AI. Check it against the actual work before testing.</p>}
      {trial.agentWork && <p><strong>Possible AI role</strong> · {trial.agentWork}</p>}
      {trial.humanWork && <p><strong>Human role</strong> · {trial.humanWork}</p>}
      {trial.quote && <details className="trial-source pilot-no-print">
        <summary>Check the source and reasoning</summary>
        <blockquote>{trial.quote}</blockquote>
        {trial.rationale && <p>{trial.rationale}</p>}
        <p>If the proposal doesn’t fit, revise the assignment above. You can keep the work with a person.</p>
      </details>}
      <p>{trialInstructions(trial)}</p>
      {measure && <><p>{measure}</p>
        <TrialSheet workflow={study.name} status={published ? 'Published · v' + latest?.version : 'Working draft'} task={trial} branch={decisionPath(tree, trial.path)} />
      </>}
    </section>}
    <button type="button" className="pilot-text" onClick={() => {
      if (!dirty || window.confirm('Discard your unsaved tree edits and open the interview notes?')) editNotes()
    }}>Edit business profile and notes</button>
  </div>
}

export function Interview({ study, save, businessName, companyProfile, initialNotes, initialSources, onDirtyChange, onRead }: InterviewProps) {
  const saved = study.interview
  const baseline = saved?.profile ?? companyProfile ?? { ...emptyProfile, business: businessName }
  const [profile, setProfile] = useState<Profile>(baseline)
  const [notes, setNotes] = useState(initialNotes ?? saved?.notes ?? '')
  const [editing, setEditing] = useState<number | null>(() =>
    initialNotes !== undefined ? initialStep(profile, '') :
    saved?.question || saved?.history.length || saved?.tree.length ? null : initialStep(profile, notes))
  const [answer, setAnswer] = useState('')
  const [topic, setTopic] = useState('')
  const [imported, setImported] = useState(initialNotes !== undefined)
  const stale = study.assessmentNeedsReview
  const [working, setWorking] = useState(false)
  const revisiting = !!(saved?.tree.length && saved.question)
  const step = editing ?? (saved?.tree.length && !revisiting ? 4 : 3)
  const invalidNotes = !!draftError(notes, 16000, saved?.notes)
  const invalidAnswer = !answer.trim() || !!draftError(answer, 2000)
  const hasDiscoveries = saved && (saved.history.length > 0 || saved.question || saved.tree.length > 0)
  const { answered, skipped, hasEvidence, atLimit, lastQuestion, needsNotes } = interviewProgress(saved)
  const emptyNotes = !hasInterviewEvidence(notes)
  const requiredNotes = emptyNotes && (needsNotes || imported || !!notes.trim())
  const profileChanged = profileFields.some(key => baseline[key] !== profile[key].trim())
  const notesChanged = (saved?.notes ?? '') !== notes.trim()
  const resetsDiscovery = hasDiscoveries && (profileChanged || (step === 2 && notesChanged))
  const dirty = profileChanged || notesChanged || !!answer.trim()
  useEffect(() => {
    if (step !== 4) onDirtyChange?.(dirty || !!topic.trim())
  }, [dirty, topic, step, onDirtyChange, study])
  const heading = useRef<HTMLDivElement>(null)
  const previousScreen = useRef('')
  const screen = step + '|' + (saved?.question ?? '')
  useEffect(() => {
    if (previousScreen.current && previousScreen.current !== screen) heading.current?.focus()
    previousScreen.current = screen
  }, [screen])
  async function savePage(e: FormEvent) {
    e.preventDefault()
    // Changing the profile restarts an existing interview. Keep interim edits
    // in this form until the owner has also reviewed the notes.
    if (step === 2 && (invalidNotes || requiredNotes)) return
    if (step < 2 && hasDiscoveries) {
      setEditing(step + 1)
      return
    }
    if (resetsDiscovery && (saved.tree.length || saved.history.length) &&
      !window.confirm(needsNotes ? 'Start from these notes and clear the skipped questions?' :
        'Start a fresh interview and clear the current answers and draft tree? Published versions will stay in Playbook.')) return
    const reviewedNotes = step === 2 ? notes : saved?.notes ?? ''
    const assessmentSources = step === 2 && imported ? initialSources : undefined
    if (await save({ action: 'interviewSetup', studyId: study.id, profile, notes: reviewedNotes, assessmentSources }, 'Interview progress saved.')) {
      if (step === 2) setImported(false)
      if (resetsDiscovery) setAnswer('')
      setEditing(step === 2 ? null : step + 1)
      if (step === 2 && !notes.trim() && (!hasDiscoveries || resetsDiscovery)) await generate(false)
    }
  }
  async function generate(finish: boolean, focus?: string) {
    if (stale) return
    setWorking(true)
    try {
      if (await save({ action: 'interviewGenerate', studyId: study.id, finish, topic: focus }, 'Interview updated.') && focus) setTopic('')
    } finally {
      setWorking(false)
    }
  }
  async function returnToDraft() {
    if (answer.trim() && !window.confirm('Discard this unsaved answer and return to the saved draft?')) return
    if (await save({ action: 'interviewCancelQuestion', studyId: study.id }, 'Your saved draft is unchanged.')) setAnswer('')
  }
  async function submitAnswer(value: string) {
    if (stale) return
    if (revisiting) {
      if (!value || !window.confirm('Generate a new draft from your answers and notes? You can restore the current draft, including your manual edits. This replaces any older backup. Published versions stay available.')) return
      setWorking(true)
      try {
        if (await save({ action: 'interviewGenerate', studyId: study.id, finish: true, redraftAnswer: value }, 'Updated draft ready for review.')) setAnswer('')
      } finally {
        setWorking(false)
      }
      return
    }
    const savedAnswer = await save({ action: 'interviewAnswer', studyId: study.id, answer: value }, value ? 'Answer saved.' : 'Question skipped.')
    if (savedAnswer) {
      setAnswer('')
      // With no evidence the server cannot draft a tree after the final skip.
      if (value || hasEvidence || !lastQuestion) await generate(false)
    }
  }
  return <div className={step === 4 ? "interview-layout is-review" : "interview-layout"}>
    <div className="interview-panel" ref={heading} tabIndex={-1} aria-label={chapters[step]}>
      {step < 4 && <div className="interview-section">
        {step === 3 && saved?.question ? 'Question ' + (saved.history.length + 1) : chapters[step]}
        {step === 3 && !!saved?.history.length && <> · {answered} answered · {skipped.length} skipped</>}
        {step === 3 && saved?.notes.trim() && <> · Notes saved</>}
      </div>}
      <div className="interview-page" key={screen}>
        {step <= 2 && <form className="pilot-form" onSubmit={savePage}>
          <h2>{['Where does your team work?', 'Who handles this work?',
            needsNotes ? 'Add a recent example' : imported ? 'Review your walkthrough notes' : hasDiscoveries ? 'Check your interview notes' : 'Start your interview'][step]}</h2>
          <p>{['These details apply to this workflow.', 'Use job titles for the people involved in this workflow.',
            needsNotes ? 'Describe one job from start to finish. Saving these notes replaces the skipped questions.' :
            imported || saved?.notes ? 'Could a teammate follow these steps? Check who takes over, what changes if something goes wrong and how the job ends.' :
            hasDiscoveries ? 'Describe one recent job. Who took the first step and who finished the work?' :
              'No transcript needed. Think of one recent job. Leave the notes blank to answer one question at a time.'][step]}</p>
          {step === 0 || step === 1 ? <ProfileFields step={step} profile={profile} original={saved?.profile ?? companyProfile} onChange={setProfile} />
            : <><label>Interview notes{!needsNotes && !imported && ' (optional)'}<DraftText limit={16000} original={saved?.notes} rows={imported || saved?.notes ? 7 : 4} required={needsNotes || imported}
                value={notes} onChange={e => setNotes(e.target.value)}
                placeholder="What started the job? Who did what next? How did it finish?" /></label>
              {requiredNotes && !!notes.trim() && <p className="pilot-note" role="status">Add the actual steps below the source headings.{!needsNotes && !imported && ' Or clear the notes to start with a question.'}</p>}
              <AiNotice /></>}
          {resetsDiscovery && !needsNotes && <p className="pilot-note" role="status">{step < 2 ? 'You can review the notes before saving. ' : ''}Saving these changes starts a fresh interview and clears the current answers and draft tree. Published versions stay in Playbook.</p>}
          <div className="pilot-actions">{step > 0 && <button type="button" onClick={() => setEditing(step - 1)}><ArrowLeft size={16} />Back</button>}
            <button className="primary" disabled={step === 2 && (invalidNotes || requiredNotes)}>{step === 2
              ? (needsNotes ? 'Save interview notes' : hasDiscoveries && !resetsDiscovery ? 'Resume interview' : notes.trim() ? 'Save interview notes' : 'Start guided interview')
              : hasDiscoveries ? 'Continue' : 'Save and continue'}<ArrowRight size={16} /></button>
            {hasDiscoveries && <button type="button" onClick={() => {
              if (dirty && !window.confirm('Discard these profile and note edits? The saved interview will stay as it was.')) return
              setProfile(baseline)
              setNotes(saved.notes)
              setAnswer('')
              setImported(false)
              onDirtyChange?.(!!topic.trim())
              setEditing(null)
            }}>Cancel edits</button>}
          </div>
        </form>}
        {step === 3 && saved && <>
          {stale ? revisiting && <button type="button" onClick={returnToDraft}>Keep current draft</button> : saved.question ? <form className="pilot-form" onSubmit={e => { e.preventDefault(); if (!invalidAnswer) void submitAnswer(answer.trim()) }}>
            <h2>{saved.question}</h2>
            {revisiting ? <p>Explore this question or return to the saved draft. A new draft uses your notes and answers. You can restore the current draft with your edits afterward. Published versions stay unchanged.</p> : lastQuestion ? <p>{hasEvidence
              ? 'This is the last question. Trace will draft the steps after you answer or skip.'
              : 'This is the last question. Answer it now or add notes to give Trace an example for the draft.'}</p>
              : !hasEvidence && <p>{skipped.length ? 'Trace needs an answer or notes before it can draft instructions. ' : ''}
                Use one real example. A sentence about who did what and what happened next is enough.</p>}
            <label>Your answer<DraftText rows={4} limit={2000} required value={answer} onChange={e => setAnswer(e.target.value)}
              placeholder="Describe what happened in your own words." /></label>
            <p className="interview-disclosure">{revisiting ? 'Updating sends the new answer and interview context to OpenAI.' :
              'After you save or skip, OpenAI can suggest the next question or draft.'} Leave private details out of your answer.</p>
            <div className="pilot-actions"><button className="primary" disabled={invalidAnswer}>{revisiting ? 'Use answer and redraft' : 'Save answer'}<Check size={16} /></button>
              {revisiting ? <button type="button" onClick={returnToDraft}>Keep current draft</button> :
                <button type="button" disabled={!!answer.trim()} onClick={() => submitAnswer('')}>Skip this question</button>}</div>
          </form> : !working && <>
            <h2>{needsNotes ? 'Add notes to continue' : hasEvidence ? 'Ready to draft the steps?' : 'Continue your interview'}</h2>
            <p>{needsNotes ? 'You skipped every question. Trace needs a real example before it can draft instructions.' :
              atLimit ? 'You’ve reached the question limit. Draft a tree from the details you’ve saved.' :
              hasEvidence ? 'If a handoff or exception is missing, ask for a follow-up. Otherwise, draft the tree and check it before sharing.' :
              'Answer a question or add a few notes about a recent job to start your draft.'}</p>
            {!needsNotes && <AiNotice />}
            <div className="pilot-actions">
              {!atLimit && <button className={hasEvidence ? '' : 'primary'} onClick={() => generate(false)}><MessageSquare size={16} />
                {hasEvidence ? 'Suggest a follow-up' : saved.history.length ? 'Ask another question' : 'Ask the first question'}</button>}
              {hasEvidence && <button className="primary" onClick={() => generate(true)}><GitBranch size={16} />Draft decision tree</button>}
            </div>
          </>}
          {!working && !hasEvidence && !answer.trim() && <button className={needsNotes ? 'primary' : 'pilot-text'}
            onClick={() => setEditing(2)}>{needsNotes ? 'Add interview notes' : 'Add notes instead'}</button>}
          {!stale && saved.question && !revisiting && hasEvidence && !answer.trim() && <button className="pilot-text" onClick={() => generate(true)}>Finish with the answers so far</button>}
          {!stale && !atLimit && !answer.trim() && <ExploreTopic topic={topic} setTopic={setTopic} mode={saved.question ? 'change' : 'followup'} onAsk={topic => generate(false, topic)} />}
          {working && <p className="interview-thinking" role="status">Reading your interview…</p>}
          {saved.notes && <details className="interview-history pilot-no-print">
            <summary>Review saved notes</summary><p>{saved.notes}</p>
          </details>}
          {saved.history.length > 0 && <details className="interview-history pilot-no-print"><summary>Previous questions ({saved.history.length})</summary>
            {saved.history.map((turn, i) => <div key={i}><strong>{turn.question}</strong><p>{turn.answer || 'Skipped'}</p></div>)}</details>}
        </>}
        {step === 4 && saved && <Review topic={topic} setTopic={setTopic} saved={saved} study={study} save={save} onRead={onRead} ask={topic => generate(false, topic)} onDirtyChange={onDirtyChange} editNotes={() => setEditing(0)} />}
        {step === 3 && !revisiting && <button type="button" className="pilot-text" onClick={() => {
          if (answer.trim() && !window.confirm('Discard the unsaved answer and edit your notes?')) return
          setAnswer('')
          setEditing(0)
        }}>{hasEvidence ? 'Edit business profile and notes' : 'Edit business profile'}</button>}
      </div>
    </div>
  </div>
}
