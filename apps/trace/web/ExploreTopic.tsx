import { useState } from 'react'
import { draftError } from '../text-policy.ts'
import { DraftText } from './DraftText.tsx'

const suggestions = ['Time and volume', 'Tools and information', 'Handoffs', 'Delays and rework', 'Human judgment']

// The owner can steer the next question. A topic never enters the answer or notes.
export function ExploreTopic({ mode, topic, setTopic, onAsk }: {
  topic: string
  setTopic: (value: string) => void
  mode: 'change' | 'followup' | 'review'
  onAsk: (topic: string) => void
}) {
  const [expanded, setExpanded] = useState(!!topic)
  return <details className="explore-topic pilot-no-print" open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>
      {mode === 'change' ? 'Ask me a different question' : mode === 'review' ? 'Explore a gap in this draft' : 'Choose a topic to explore'}
    </summary>
    <p>{mode === 'review' ? 'Your draft stays available while you explore. You decide whether to replace it.' :
      mode === 'change' ? 'Replace this unanswered question with one about your topic. Your previous answers stay saved.' :
        'Trace will ask one question about this part of your work.'}</p>
    <div className="interview-choices" role="group" aria-label="Optional interview topics">
      {suggestions.map(item => <button key={item} type="button" aria-pressed={item === topic}
        onClick={() => setTopic(item === topic ? '' : item)}>{item}</button>)}
    </div>
    <label>Choose a topic or write your own
      <DraftText rows={2} limit={180} value={topic} placeholder="What would you like to explore?"
        onChange={e => setTopic(e.target.value)} />
    </label>
    <p className="interview-disclosure">OpenAI uses this topic to guide the question. Only your notes and answers count as evidence. Leave out private details.</p>
    <button type="button" disabled={!topic.trim() || !!draftError(topic, 180)} onClick={() => onAsk(topic.trim())}>Ask about this topic</button>
  </details>
}
