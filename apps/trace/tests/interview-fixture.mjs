// Each suggested node has an excerpt the owner can find in the interview.
export const profile = {
  business: 'Fictional painting team',
  type: 'Painting contractor',
  location: 'Athens, Georgia',
  services: 'Residential estimates',
  employees: '8',
  roles: 'Dispatcher and estimator',
}
export const notes = 'Our dispatcher checks the address. Athens jobs go to the estimator. The assigned estimator confirms the visit. Other jobs are referred out.'
export const question = 'Who checks whether the customer is inside the service area?'
export const answer = 'The dispatcher verifies the address before assigning an estimate.'
export const tree = [
  {
    path: '', text: 'Is the job in Athens?', quote: 'checks the address', handling: 'agent',
    agentWork: 'Check the address against the service area.', humanWork: '',
    rationale: 'The service area is a defined geographic boundary.',
  },
  {
    path: 'Y', text: 'Assign an estimator.', quote: 'Athens jobs go to the estimator.', handling: 'agent',
    agentWork: 'Route the job to the available estimator.', humanWork: '',
    rationale: 'The team can match an address to its estimator queue.',
  },
  {
    path: 'YS', text: 'Confirm the visit with the homeowner.', quote: 'The assigned estimator confirms the visit.', handling: 'human',
    agentWork: '', humanWork: 'The assigned estimator calls the homeowner to confirm a time.',
    rationale: 'The estimator and homeowner agree on a time together.',
  },
  {
    path: 'N', text: 'Refer the job to another contractor.', quote: 'Other jobs are referred out.', handling: 'human',
    agentWork: '', humanWork: 'The dispatcher contacts the referral partner.',
    rationale: 'The dispatcher chooses a partner for each request.',
  },
]
export async function generateInterview({ history, finish }) {
  return history.length || finish ? { question: '', tree } : { question, tree: [] }
}
