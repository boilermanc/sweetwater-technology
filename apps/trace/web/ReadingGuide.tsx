import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { Publication } from '../pilot-model.ts'
import type { PublishedTreeNode } from '../interview-model.ts'
import { writtenSteps } from './written-review.ts'

type ReadingProps = {
  publication: Pick<Publication, 'tree' | 'standard' | 'condition' | 'instruction'>
  finish: string
  onEditTask?: (path: string) => void
}

export function DraftPreview({ publication, finish, onEditTask }: ReadingProps) {
  const [preview, show] = useState(false)
  return <div className="pilot-preview-guide pilot-no-print">
    <button type="button" aria-expanded={preview} onClick={() => show(!preview)}>
      {preview ? 'Close preview' : 'Try as a reader'}
    </button>
    {preview && <>
      <p>Try a recent case. Could a teammate finish it without asking for help? This preview stays private.</p>
      <GuidedReading publication={publication} finish={finish} onEditTask={onEditTask && (path => {
        show(false)
        onEditTask(path)
      })} />
    </>}
  </div>
}

// Use the same path and instructions in the draft preview and in a published guide.
export function GuidedReading({ publication, finish, onEditTask }: ReadingProps) {
  const [path, setPath] = useState('')
  const [complete, setComplete] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [path, complete])
  const { tree, condition, instruction } = publication
  const lines = writtenSteps(publication.standard)
  const index = path.length
  const task: PublishedTreeNode | undefined = tree
    ? tree.find(node => node.path === path)
    : { path, text: lines[index] }
  const choose = tree?.some(node => node.path === path + 'Y')
  const more = tree ? tree.some(node => node.path === path + 'S') : index + 1 < lines.length
  const previous = path.endsWith('Y') ? 'Yes' : path.endsWith('N') ? 'No' : undefined

  return <section className="reading" aria-label="Step-by-step guide">
    <p className="pilot-context">{complete ? 'End of this path' : 'Step ' + (index + 1) + (tree ? '' : ' of ' + lines.length)}
      {!complete && previous && ' · You chose ' + previous}</p>
    <h3 ref={heading} tabIndex={-1}>{complete ? 'Check the result' : task?.text}</h3>
    {complete ? <>
      <p><strong>Last instruction</strong> · {task?.text}</p>
      <p><strong>Usual finish</strong> · {finish}</p>
      {(tree || condition) && <p>If this path ends differently, check the exception or ask the workflow owner before continuing.</p>}
    </> : <>
      {task?.humanWork && <p><strong>Person</strong> · {task.humanWork}</p>}
      {task?.agentWork && <p><strong>Proposed agent work</strong> · {task.agentWork}</p>}
      {task?.rationale && <details><summary>Why this assignment?</summary><p>{task.rationale}</p></details>}
      {!tree && condition && <aside className="pilot-callout"><strong>{condition}</strong><p>{instruction}</p></aside>}
    </>}
    <div className="pilot-actions">
      {(index > 0 || complete) && <button onClick={() => complete ? setComplete(false) : setPath(path.slice(0, -1))}><ArrowLeft size={15} />Back one step</button>}
      {complete ? <button onClick={() => { setPath(''); setComplete(false) }}>Start again</button>
        : choose ? <>
          <button onClick={() => setPath(path + 'Y')}>Yes</button>
          <button onClick={() => setPath(path + 'N')}>No</button>
        </> : <button className="primary" onClick={() => more ? setPath(path + 'S') : setComplete(true)}>
          {more ? 'Next step' : 'Finish reading'}<ArrowRight size={15} /></button>}
      {onEditTask && <button type="button" onClick={() => onEditTask(path)}>Edit this task</button>}
    </div>
    <p className="pilot-hint">Your place lasts while this guide is open. Trace doesn’t carry out tasks or record your choices.</p>
  </section>
}
