import { useEffect, useState, type MouseEvent } from 'react'
import { ArrowDown, ArrowRight, BookOpen, Check, ChevronRight, GitBranch, MessageSquare, PencilLine, Printer, RotateCcw } from 'lucide-react'
import { SweetwaterLogo } from '../../../src/components/SweetwaterLogo'
import { AutomationMap, TaskMethod } from './AutomationMap.tsx'
import type { MapTask } from './workflow-map.ts'
import { containsEmoji, emojiMessage } from '../text-policy.ts'
import './demo.css'

const screens = [
  { id: 'walkthrough', label: 'Walkthrough', icon: MessageSquare },
  { id: 'compare', label: 'Compare accounts', icon: GitBranch },
  { id: 'decision', label: 'Resolve exception', icon: PencilLine },
  { id: 'playbook', label: 'Team playbook', icon: BookOpen },
  { id: 'map', label: 'Automation map', icon: GitBranch },
] as const
const scope = 'sweetwater.trace.painting-demo.v1'
const base = location.pathname.startsWith('/trace/demo') ? '/trace/demo' : '/demo'
const accounts = [
  { name: 'Mara', role: 'Owner', quote: 'I ask for site photos before offering a visit time.' },
  { name: 'Jamie', role: 'Estimator', quote: 'When a returning customer calls, I book the visit first and ask for photos afterward.' },
]
type Snapshot = { instruction: string; version: number; date: string }
type Example = { quotes: string[]; condition: string; rule: 'exception' | 'standard'; decided: boolean; published: Snapshot | null }
function invalidText(example: Example) {
  const index = example.quotes.findIndex(containsEmoji)
  if (index >= 0) return accounts[index].name + '’s walkthrough'
  if (example.rule === 'exception' && containsEmoji(example.condition)) return 'Booking exception'
  return ''
}
function initial(): Example {
  return { quotes: accounts.map(a => a.quote), condition: 'a returning customer', rule: 'exception', decided: false, published: null }
}
function restore(): Example {
  try {
    const saved = JSON.parse(sessionStorage.getItem(scope) || 'null') as Example | null
    if (saved && Array.isArray(saved.quotes) && saved.quotes.length === 2 && saved.quotes.every(q => typeof q === 'string') &&
        typeof saved.condition === 'string' && ['exception','standard'].includes(saved.rule) && typeof saved.decided === 'boolean' &&
        (!saved.published || (typeof saved.published.instruction === 'string' && Number.isInteger(saved.published.version)))) return saved
  } catch { /* The example also works with browser storage disabled. */ }
  return initial()
}
const stepNames = ['Receive quote request', 'Check address and photos', 'Book the site visit']
const stepDetails = [
  'The owner reads the incoming request and records the customer’s address.',
  'The owner and estimator described different rules for a request without photos.',
  'The estimator agrees on a time with the customer and adds the visit to the calendar.',
]
type Screen = typeof screens[number]['id']
function readRoute() {
  const requested = location.pathname.slice(base.length).split('/')[1]
  const screen = screens.find(s => s.id === requested)?.id ?? 'walkthrough'
  const task = new URLSearchParams(location.search).get('task')
  return { screen, selected: task && ['0', '1', '2'].includes(task) ? Number(task) : 1 }
}
export default function Demo() {
  const [{ screen, selected }, setRoute] = useState(readRoute)
  const [model, setModel] = useState(restore)
  const [person, setPerson] = useState(0)
  const [notice, notify] = useState('')
  const [reader, setReader] = useState(false)
  const invalid = invalidText(model)
  function update(next: Example) {
    setModel(next)
    if (invalidText(next)) return
    try { sessionStorage.setItem(scope, JSON.stringify(next)) } catch { /* Keep changes in the current view. */ }
  }
  function showRoute() {
    setRoute(readRoute())
    setReader(false)
    notify('')
  }
  useEffect(() => {
    window.addEventListener('popstate', showRoute)
    return () => window.removeEventListener('popstate', showRoute)
  }, [])
  function openScreen(url: URL) {
    if (url.href !== location.href) history.pushState(null, '', url)
    showRoute()
    window.scrollTo(0, 0)
  }
  function navigate(id: Screen) {
    openScreen(new URL(base + '/' + id + '/', location.origin))
  }
  function followLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    openScreen(new URL(event.currentTarget.href))
  }
  function select(index: number) {
    const url = new URL(location.href)
    url.searchParams.set('task', String(index))
    history.replaceState(null, '', url)
    setRoute(readRoute())
  }
  const instruction = model.rule === 'standard' ? 'Collect site photos before booking any site visit.' :
    'Collect site photos before booking. If the caller is ' + model.condition.trim() + ', you may book first and request photos afterward.'
  const currentSnapshot = model.decided && model.published?.instruction === instruction
  const tasks: MapTask[] = [
    { path:'0', text:stepNames[0], handling:'agent',
      rationale:'The request gives a street address and a description of the job. Both can be recorded from the message.',
      agentWork:'Extract the address and scope into a draft estimate record. Flag a missing address before scheduling.' },
    { path:'1', text:stepNames[1], handling:'shared',
      rationale:model.decided ? 'The team has selected a photo rule. The estimator handles cases the rule does not settle.' : 'The owner and estimator give different instructions for the same missing attachment.',
      agentWork:model.decided ? 'Check the attachment list and customer record against the selected rule. Prepare the next request or booking step.' : 'Check for photo attachments and look up the customer’s previous jobs. Show the estimator the missing evidence.',
      humanWork:model.decided ? 'Resolve ambiguous customer matches or an exception outside the approved rule.' : 'Decide whether a returning customer can book before sending photos.' },
    { path:'2', text:stepNames[2], handling:'human',
      rationale:'The team assigns the final appointment agreement to the estimator. The walkthrough gives no rule for choosing a time on the customer’s behalf.',
      humanWork:'Agree on a time with the customer, confirm the visit, and enter it on the shared calendar.' },
  ]
  const active = screens.find(s => s.id === screen)!
  return <div className="trace-demo">
    <header className="td-top"><SweetwaterLogo className="td-logo" markClassName="td-logo-mark" /><span className="td-brand">Trace</span><span className="td-sample">Fictional demo</span></header>
    <div className="td-layout">
      <aside className="td-side"><p className="td-client">Alder &amp; Pine Painting</p><nav aria-label="Demo screens">{screens.map(({ id, label, icon: Icon }) =>
        <a href={base + '/' + id + '/'} key={id} aria-current={screen === id ? 'page' : undefined} onClick={followLink}><Icon size={17}/>{label}</a>)}</nav>
        <button className="td-reset" onClick={() => { update(initial()); navigate('walkthrough'); setPerson(0) }}><RotateCcw size={15}/>Restart demo</button>
      </aside>
      <main className="td-main"><div className="td-crumb">Quote request to site visit <ChevronRight size={14}/> {active.label}</div>
        <h1>{({walkthrough:'Walk through the last request',compare:'Where the accounts differ',decision:'Decide when photos are required',playbook:'Quote request to site visit',map:'Automation map'})[screen]}</h1>
        {invalid && <p id="td-text-error" role="alert"><strong>{invalid}</strong> · {emojiMessage}</p>}
        {screen === 'map' && <AutomationMap onWorkflowClick={followLink} workflows={[{id:'painting',name:'Quote request to site visit',status:'Illustrative proposal',tree:true,tasks,href:base + '/compare/'}]}/>}
        {screen === 'walkthrough' && <div className="td-split"><section className="td-artboard">
          <div className="td-job"><span className="td-kicker">Incoming quote request</span><h2>Exterior painting estimate</h2><p>“Could you stop by next week to quote the trim at our house? You painted our porch last summer.”</p><dl><dt>Site address</dt><dd>24 Maple Lane</dd><dt>Photos attached</dt><dd>None</dd></dl></div>
          </section><section className="td-inspector"><h2>Walkthrough accounts</h2><div className="td-switch">{accounts.map((a,i)=><button key={a.name} aria-pressed={i===person} onClick={()=>{setPerson(i);notify('')}}>{a.name} · {a.role}</button>)}</div>
          <label htmlFor="td-answer">{person === 0 ? 'What would you check before booking this visit?' : 'What changes when you recognize the customer?'}</label>
          <textarea id="td-answer" aria-invalid={containsEmoji(model.quotes[person])} aria-describedby={invalid ? "td-text-error" : undefined} rows={5} maxLength={1200} value={model.quotes[person]} onChange={e=>{update({...model,decided:false,quotes:model.quotes.map((q,i)=>i===person?e.target.value:q)}); notify('')}}/>
          <button className="primary" disabled={!model.quotes[person].trim() || model.quotes.some(containsEmoji)} onClick={()=>{if(person===0){setPerson(1);notify('Owner account saved. Review the estimator’s walkthrough.')}else navigate('compare')}}>{person===0?'Continue as estimator':'Compare accounts'}<ArrowRight size={16}/></button>
          </section></div>}
        {screen === 'compare' && <div className="td-split"><section className="td-artboard td-graph" aria-label="Current process map">{stepNames.map((name,i)=><div className="td-node-group" key={name}>
          {i>0&&<ArrowDown size={22} aria-hidden="true"/>}<button className="td-node" aria-pressed={selected===i} onClick={()=>select(i)}><span>{name}</span>{i===1&&<GitBranch size={17}/>}</button>
          {i===1&&<button className="td-branch" onClick={()=>select(1)}>Photos missing · {model.decided?'Rule confirmed':'Needs your decision'}</button>}</div>)}</section>
          <section className="td-inspector"><span className="td-kicker">Selected step</span><h2>{stepNames[selected]}</h2><p>{stepDetails[selected]}</p><div className="automation-map"><TaskMethod task={tasks[selected]}/></div>{selected===1&&<>{accounts.map((a,i)=><blockquote key={a.name}><b>{a.name} · {a.role}</b><p>{model.quotes[i]||'No account entered.'}</p></blockquote>)}<button className="primary" onClick={()=>navigate('decision')}>Review the rule <ArrowRight size={16}/></button></>}</section></div>}
        {screen === 'decision' && <div className="td-split"><section className="td-sheet"><h2>Owner decision</h2><p>Which booking rule should the team follow?</p>
          <fieldset className="td-choices"><legend>Booking rule</legend>{(['exception','standard'] as const).map(rule=><label key={rule}><input type="radio" name="rule" checked={model.rule===rule} onChange={()=>update({...model,rule,decided:false})}/>{rule==='exception'?'Keep a conditional exception':'Require photos for every visit'}</label>)}</fieldset>
          {model.rule==='exception'&&<label>The caller can book before sending photos if they are…<input aria-invalid={containsEmoji(model.condition)} aria-describedby={invalid ? "td-text-error" : undefined} value={model.condition} maxLength={140} onChange={e=>update({...model,condition:e.target.value,decided:false})}/></label>}
          <button className="primary" disabled={!!invalid || (model.rule==='exception'&&!model.condition.trim())} onClick={()=>{update({...model,decided:true});navigate('playbook')}}><Check size={16}/>Confirm rule</button></section>
          <section className="td-inspector"><span className="td-kicker">Playbook preview</span><h2>When photos are missing</h2><p className="td-instruction">{instruction}</p><h3>Based on these accounts</h3>{accounts.map((a,i)=><blockquote key={a.name}><b>{a.name} · {a.role}</b><p>{model.quotes[i]||'No account entered.'}</p></blockquote>)}</section></div>}
        {screen === 'playbook' && <article className="td-playbook"><div className="td-playhead"><BookOpen size={22}/><span>{reader && model.published ? 'Employee view · Version '+model.published.version : 'Owner review'}</span></div>
          <p>Use this guide when someone asks for a painting estimate. Finish when the customer and estimator have a confirmed visit time.</p>
          <ol><li><b>Record the request</b><p>Owner · Confirm the site address and the work the customer wants quoted.</p></li>
          <li><b>Check the photos</b><p>{reader&&model.published?model.published.instruction:model.decided?instruction:'The owner still needs to decide when a visit can be booked without photos.'}</p></li>
          <li><b>Confirm the visit</b><p>Estimator · Agree on a time, add it to the shared calendar, and confirm it with the customer.</p></li></ol>
          {reader&&model.published?<><p>Published {new Date(model.published.date).toLocaleDateString()}</p><button onClick={()=>window.print()}><Printer size={16}/>Print guide</button> <button onClick={()=>setReader(false)}>Back to owner review</button></>:<div className="td-actions">
          <button onClick={()=>navigate('decision')}>{model.decided?'Edit booking rule':'Resolve booking rule'}</button>
          {!currentSnapshot&&<button className="primary" disabled={!model.decided || !!invalid} onClick={()=>{update({...model,published:{instruction,date:new Date().toISOString(),version:(model.published?.version??0)+1}});setReader(true)}}>Publish demo playbook</button>}
          {model.published&&<button onClick={()=>setReader(true)}>Open employee view <ArrowRight size={16}/></button>}</div>}</article>}
        <p aria-live="polite" className="td-status">{notice}</p>
      </main></div></div>
}
