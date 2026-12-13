import { useRef, useState, type MouseEventHandler } from 'react'
import { ArrowUpRight, GitBranch, Layers3 } from 'lucide-react'
import { chooseMapTask, decisionPath, trialHeading, trialInstructions, trialMeasure, type MapTask, type MappedWorkflow } from './workflow-map.ts'
import { TrialSheet } from './TrialSheet.tsx'
import './automation-map.css'

const categories = ['agent', 'shared', 'human', 'unassessed'] as const
type Handling = typeof categories[number]
const labels: Record<Handling, string> = {
  agent: 'Agent', shared: 'Agent + human', human: 'Human', unassessed: 'Unassessed',
}
export function TaskMethod({ task }: { task: MapTask }) {
  return <div className="am-method"><span className="am-key"><i data-kind={task.handling ?? 'unassessed'}/>{labels[task.handling ?? 'unassessed']}</span>
    <dl>{task.rationale && <><dt>Why this assignment</dt><dd>{task.rationale}</dd></>}
    {task.agentWork && <><dt>Agent work</dt><dd>{task.agentWork}</dd></>}
    {task.humanWork && <><dt>Human work</dt><dd>{task.humanWork}</dd></>}</dl>
    {task.quote && <details className="am-evidence"><summary>Interview evidence</summary><blockquote>{task.quote}</blockquote></details>}
    {!task.handling && <p>This task is awaiting an assignment.</p>}
  </div>
}

export function AutomationMap({ workflows, onWorkflowClick }: {
  workflows: MappedWorkflow[]
  onWorkflowClick?: MouseEventHandler<HTMLAnchorElement>
}) {
  const [filter, setFilter] = useState<Handling | null>(null)
  const [selection, select] = useState<{ id: string; path: string } | null>(null)
  const inspector = useRef<HTMLElement>(null)
  const selectedButton = useRef<HTMLButtonElement>(null)
  const all = workflows.flatMap(flow => flow.tasks)
  const counts = { agent: 0, shared: 0, human: 0, unassessed: 0 }
  for (const task of all) counts[task.handling ?? 'unassessed']++
  const mapped = workflows.filter(flow => flow.tasks.length).length
  const { groups, task, active, suggested } = chooseMapTask(workflows, filter, selection)
  const href = active && task ? new URL(active.href, location.origin) : null
  if (href && active?.tree && task) href.searchParams.set('task', task.path)
  const branch = active?.tree && task ? decisionPath(active.tasks, task.path) : []
  const measure = task && trialMeasure(task)
  return <section className="automation-map" aria-label="Workflow task coverage">
    <p className="am-intro">Explore where AI might help. Check the evidence and try a past case before changing how your team works. Trace doesn’t run tasks or connect to your systems.</p>
    <div className="am-summary">
      <div className="am-total"><Layers3 size={20} aria-hidden="true"/><strong>{all.length}</strong>
        <span>{all.length === 1 ? 'Task' : 'Tasks'} mapped in {mapped === workflows.length ? mapped : mapped + ' of ' + workflows.length} {workflows.length === 1 ? 'workflow' : 'workflows'}</span>
      </div>
      <div className="am-filters" aria-label="Filter tasks by assignment">{categories.map(key =>
        <button key={key} type="button" aria-label={labels[key]} aria-pressed={filter === key}
          onClick={() => setFilter(filter === key ? null : key)}>
          <span className="am-key"><i data-kind={key} aria-hidden="true"/>{labels[key]}</span><b>{counts[key]}</b>
        </button>)}</div>
    </div>
    <div className="am-layout">
      <div className="am-index">
        <header><h2>Tasks by workflow</h2>{filter && <button className="am-clear" onClick={()=>setFilter(null)}>Clear filter</button>}</header>
        {filter && <p className="am-filter-count" role="status">Showing {counts[filter]} of {all.length} tasks · {labels[filter]}</p>}
        {groups.filter(g => !filter || g.tasks.length).map(({ flow, tasks }) => <section key={flow.id} className="am-group">
          <header><a href={flow.href} onClick={onWorkflowClick}>{flow.name}<ArrowUpRight size={15}/></a><span>{flow.status}</span></header>
          {tasks.length ? <div className="am-cells">{tasks.map(t => <button key={t.path} aria-label={t.text}
              aria-pressed={active?.id === flow.id && task?.path === t.path}
              ref={active?.id === flow.id && task?.path === t.path ? selectedButton : undefined}
              onClick={()=>{
                select({ id:flow.id, path:t.path })
                if (window.matchMedia('(max-width:760px)').matches) requestAnimationFrame(() => inspector.current?.focus())
              }}>
              <span className="am-task-name">{t.text}</span>
              <span className="am-key"><i data-kind={t.handling ?? 'unassessed'} aria-hidden="true"/>{labels[t.handling ?? 'unassessed']}</span>
            </button>)}</div> : flow.reviewIssue ? <p>{flow.reviewIssue} <a href={flow.href}>Review instructions<ArrowUpRight size={15}/></a></p>
              : flow.assessmentHref
              ? <p><a href={flow.assessmentHref}>Assess your walkthroughs<ArrowUpRight size={15}/></a></p>
              : <p>Tasks appear here when this workflow has a decision tree or written steps.</p>}
        </section>)}
        {(!groups.length || (filter && !counts[filter])) && <p>{filter ? 'No tasks have this assignment.' : 'Start a workflow to map your first tasks.'}</p>}
      </div>
      <aside className="am-inspector" aria-label="Selected task" ref={inspector} tabIndex={-1}>
        {task && active ? <><div className="am-meta"><GitBranch size={15}/>{active.name} · {active.status}</div>
          <h2>{task.text}</h2>
          {branch.length > 0 && <ol className="am-branch" aria-label="Decisions leading to this task">
            {branch.map(({question, answer}, i) => <li key={i}>{question} <strong>{answer}</strong></li>)}
          </ol>}
          <TaskMethod task={task}/>
          <div className="am-trial">
            <h3>{trialHeading(task, suggested)}</h3>
            <p>{trialInstructions(task)}</p>
            {measure && <><p>{measure}</p>
              <TrialSheet key={active.id} workflow={active.name} status={active.status} task={task} branch={branch} />
            </>}
          </div>
          <div className="am-links">
            {!task.handling && active.assessmentHref && <a href={active.assessmentHref}>Assess these steps<ArrowUpRight size={15}/></a>}
            {href && <a href={href.href} onClick={onWorkflowClick}>Open workflow<ArrowUpRight size={15}/></a>}
          </div>
          <button className="am-return" onClick={()=>selectedButton.current?.focus()}>Return to coverage</button>
        </> : <p>Select a mapped task to inspect its assignment.</p>}
      </aside>
    </div>
  </section>
}
