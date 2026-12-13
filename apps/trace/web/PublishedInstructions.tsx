import { useState } from 'react'
import { Printer } from 'lucide-react'
import type { Publication } from '../pilot-model.ts'
import { writtenSteps } from './written-review.ts'
import { PublishedTree } from './Interview.tsx'
import { GuidedReading } from './ReadingGuide.tsx'

export function WrittenInstructions({ standard, condition, instruction }: Pick<Publication, 'standard' | 'condition' | 'instruction'>) {
  return <>
    <h3>Usual steps</h3>
    <ol className="pilot-instructions">{writtenSteps(standard).map((line, i) => <li key={i}>{line}</li>)}</ol>
    {condition && <div className="pilot-callout"><strong>{condition}</strong><p>{instruction}</p></div>}
  </>
}

export function PublishedInstructions({ publication, finish }: { publication: Publication; finish: string }) {
  const [following, setFollowing] = useState(false)
  return <>
    <div className="pilot-actions pilot-no-print">
      <button className={following ? '' : 'primary'} aria-expanded={following} onClick={() => setFollowing(!following)}>
        {following ? 'Show full playbook' : 'Follow step by step'}
      </button>
      <button onClick={() => window.print()}><Printer size={16} />Print playbook</button>
    </div>
    {following && <GuidedReading publication={publication} finish={finish} />}
    <div className={following ? 'reading-print' : 'reading-full'}>
      {publication.tree ? <PublishedTree tree={publication.tree} /> : <WrittenInstructions {...publication} />}
    </div>
  </>
}
