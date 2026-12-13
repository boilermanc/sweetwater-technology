import type { Profile } from '../interview-model.ts'

type Examples = Readonly<{
  label?: 'Plumbing' | 'Painting' | 'Salon'
  workflow: string
  walkthrough: string
  exception: string
}>

const openQuestions: Examples = {
  workflow: 'Which task do people often ask you about? What would help them handle it on their own?',
  walkthrough: 'Think of the last time you did this job. Who did what first, and what happened next?',
  exception: 'When did the usual steps change? What was different that time?',
}

const examples = [
  {
    terms: ['plumber', 'plumbers', 'plumbing', 'plumbing services', 'plumbing contractor', 'residential plumbing',
      'commercial plumbing', 'plumbing repairs', 'pipe repair', 'drain cleaning'],
    prompts: {
      label: 'Plumbing',
      workflow: 'How do you handle a report of a leak?',
      walkthrough: 'When someone reported a leak, who took the request? What happened next?',
      exception: 'What might change if the leak came back after a repair?',
    },
  },
  {
    terms: ['painter', 'painters', 'painting', 'painting contractor', 'painting services', 'house painter',
      'house painting', 'residential painting', 'commercial painting', 'interior painting', 'exterior painting'],
    prompts: {
      label: 'Painting',
      workflow: 'How do you handle a request to change a paint color?',
      walkthrough: 'When a customer asked for a different color, who heard about it first? What happened next?',
      exception: 'What might change if the original paint had already been mixed?',
    },
  },
  {
    terms: ['salon', 'hair salon', 'beauty salon', 'nail salon', 'hairdresser', 'hair stylist', 'hairstylist',
      'haircuts', 'hair coloring', 'manicures', 'pedicures'],
    prompts: {
      label: 'Salon',
      workflow: 'How do you handle a request to move an appointment?',
      walkthrough: 'When a client wanted a new time, who handled the request? How did it turn out?',
      exception: 'What might change if the client’s preferred time were unavailable?',
    },
  },
] satisfies { terms: string[]; prompts: Examples }[]

const profileOptions = {
  Plumbing: {
    services: ['Drain cleaning', 'Pipe repair', 'Fixture installation', 'Water heaters'],
    roles: ['Owner', 'Dispatcher', 'Plumber', 'Apprentice'],
  },
  Painting: {
    services: ['Interior painting', 'Exterior painting', 'Cabinet painting', 'Surface preparation'],
    roles: ['Owner', 'Estimator', 'Crew lead', 'Painter'],
  },
  Salon: {
    services: ['Haircuts', 'Hair coloring', 'Manicures', 'Pedicures'],
    roles: ['Owner', 'Receptionist', 'Stylist', 'Nail technician'],
  },
}

// Use only the declared type here so typing a service never changes the available buttons.
export function profileSuggestions(type: string) {
  const label = businessExamples({ type }).label
  if (!label) return
  const options = profileOptions[label]
  if (label !== 'Salon') return options
  const normalized = type.trim().toLowerCase().replace(/\s+/g, ' ')
  if (['nail salon', 'manicures', 'pedicures'].includes(normalized))
    return { services: ['Manicures', 'Pedicures', 'Nail art'], roles: ['Owner', 'Receptionist', 'Nail technician'] }
  if (normalized.startsWith('hair'))
    return { services: ['Haircuts', 'Hair coloring', 'Styling'], roles: ['Owner', 'Receptionist', 'Stylist', 'Colorist'] }
  return options
}

// Only whole declared terms select an example. Never guess from a name, role or part of a word.
export function businessExamples(profile?: Partial<Pick<Profile, 'type' | 'services'>>): Examples {
  const terms = [profile?.type ?? '', ...(profile?.services ?? '').split(/[,;\n]/)]
    .map(value => value.trim().toLowerCase().replace(/\s+/g, ' '))
  const matches = examples.filter(group => terms.some(term => group.terms.includes(term)))
  return matches.length === 1 ? matches[0].prompts : openQuestions
}
