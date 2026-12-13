const duration = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })

// Keep blanks separate from measured zeros. The trial input already includes all staff review time.
export function estimateTimeSaved(cases: string, usual: string, trial: string) {
  const count = Number(cases)
  if (!Number.isSafeInteger(count) || count < 0)
    return { field: 'cases', error: 'Enter a whole number of cases, zero or more.' }
  for (const [field, value] of [['usual', usual], ['trial', trial]]) {
    if (!Number.isFinite(Number(value)) || Number(value) < 0)
      return { field, error: 'Enter zero or more minutes per case.' }
  }
  if (![cases, usual, trial].every(value => value.trim())) return
  const minutes = count * (Number(usual) - Number(trial))
  if (!Number.isFinite(minutes)) return { error: 'Check the volume and times. This total is too large.' }

  const absolute = Math.abs(minutes)
  const hours = absolute >= 60
  const amount = absolute > 0 && absolute < 0.01 ? 'Less than 0.01' : duration.format(hours ? absolute / 60 : absolute)
  const unit = (hours ? 'hour' : 'minute') + (amount === '1' ? '' : 's')
  const summary = minutes < 0 ? amount + ' extra ' + unit + ' per month' : amount + ' ' + unit + ' saved per month'
  return { minutes, summary }
}
