import { useRef, useState } from 'react'
import { ArrowUpRight, GitBranch, Layers3 } from 'lucide-react'
import type { MapTask, MappedWorkflow } from './workflow-map.ts'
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

export function AutomationMap({ workflows }: { workflows: MappedWorkflow[] }) {
  const [filter, setFilter] = useState<Handling | null>(null)
  const [selection, select] = useState<{ id: string; path: string } | null>(null)
  const inspector = useRef<HTMLElement>(null)
  const selectedButton = useRef<HTMLButtonElement>(null)
  const all = workflows.flatMap(flow => flow.tasks)
  const counts = { agent: 0, shared: 0, human: 0, unassessed: 0 }
  for (const task of all) counts[task.handling ?? 'unassessed']++
  const groups = workflows.map(flow => ({ flow, tasks: flow.tasks.filter(t => !filter || (t.handling ?? 'unassessed') === filter) }))
  const active = groups.find(g => g.flow.id === selection?.id && g.tasks.some(t => t.path === selection?.path)) ?? groups.find(g => g.tasks.length)
  const task = active?.tasks.find(t => active.flow.id === selection?.id && t.path === selection?.path) ?? active?.tasks[0]
  const href = active && task ? new URL(active.flow.href, location.origin) : null
  if (href && active?.flow.tree && task) href.searchParams.set('task', task.path)
  return <section className="automation-map" aria-label="Workflow task coverage">
    <div className="am-summary">
      <div className="am-total"><Layers3 size={20} aria-hidden="true"/><strong>{all.length}</strong><span>Mapped tasks across {workflows.length} {workflows.length === 1 ? 'workflow' : 'workflows'}</span></div>
      <div className="am-filters" aria-label="Filter tasks by assignment">{categories.map(key =>
        <button key={key} type="button" aria-label={labels[key]} aria-pressed={filter === key}
          onClick={() => setFilter(filter === key ? null : key)}>
          <span className="am-key"><i data-kind={key} aria-hidden="true"/>{labels[key]}</span><b>{counts[key]}</b>
        </button>)}</div>
    </div>
    <div className="am-layout">
      <div className="am-index">
        <header><h2>Workflow coverage</h2>{filter && <button className="am-clear" onClick={()=>setFilter(null)}>Clear filter</button>}</header>
        {groups.filter(g => !filter || g.tasks.length).map(({ flow, tasks }) => <section key={flow.id} className="am-group">
          <header><a href={flow.href}>{flow.name}<ArrowUpRight size={15}/></a><span>{flow.status}</span></header>
          {tasks.length ? <div className="am-cells">{tasks.map(t => <button key={t.path} title={t.text} aria-label={t.text}
              aria-pressed={active?.flow.id === flow.id && task?.path === t.path}
              ref={active?.flow.id === flow.id && task?.path === t.path ? selectedButton : undefined}
              onClick={()=>{
                select({ id:flow.id, path:t.path })
                if (window.matchMedia('(max-width:760px)').matches) inspector.current?.focus()
              }}>
              <i data-kind={t.handling ?? 'unassessed'} aria-hidden="true"/><span>{String(flow.tasks.indexOf(t)+1).padStart(2,'0')}</span>
            </button>)}</div> : <p>Tasks appear here when this workflow has a decision tree or written steps.</p>}
        </section>)}
        {(!groups.length || (filter && !counts[filter])) && <p>{filter ? 'No tasks have this assignment.' : 'Start a workflow to map your first tasks.'}</p>}
      </div>
      <aside className="am-inspector" aria-label="Selected task" ref={inspector} tabIndex={-1}>
        {task && active ? <><div className="am-meta"><GitBranch size={15}/>{active.flow.name}</div>
          <h2>{task.text}</h2><TaskMethod task={task}/>
          {href && <a href={href.href}>Open workflow<ArrowUpRight size={15}/></a>}
          {selection && <button className="am-return" onClick={()=>selectedButton.current?.focus()}>Return to coverage</button>}
        </> : <p>Select a mapped task to inspect its assignment.</p>}
      </aside>
    </div>
  </section>
}
