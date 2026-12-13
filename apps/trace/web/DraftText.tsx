import { useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { containsEmoji, draftError, emojiMessage } from '../text-policy.ts'

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'maxLength'> & { value: string; limit: number; showMissing?: boolean }

// Native maxLength drops the end of a paste. Keep the full text in the form
// and let the author choose which details to remove before saving.
export function DraftText({ limit, value, showMissing, ...props }: Props) {
  const hint = useId()
  const error = draftError(value, limit)
  const invalid = Boolean(error) || (props.required && (showMissing || value.length > 0) && !value.trim())
  return <>
    <textarea {...props} value={value} aria-invalid={invalid || undefined}
      aria-describedby={error ? hint : undefined} />
    {error && <span className="pilot-length" role="alert" id={hint}>{error}</span>}
  </>
}

// Workflow details use defaultValue. The profile and participant fields are controlled.
export function BusinessInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [typed, setTyped] = useState(props.defaultValue ?? '')
  const hint = useId()
  const invalid = containsEmoji(String(props.value ?? typed))
  return <>
    <input {...props} aria-invalid={invalid || undefined} aria-describedby={invalid ? hint : undefined}
      ref={element => { element?.setCustomValidity(invalid ? emojiMessage : '') }}
      onChange={event => {
        if (props.value === undefined) setTyped(event.target.value)
        props.onChange?.(event)
      }} />
    {invalid && <span className="pilot-length" role="alert" id={hint}>{emojiMessage}</span>}
  </>
}
