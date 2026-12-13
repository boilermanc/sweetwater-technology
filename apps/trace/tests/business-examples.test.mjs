import assert from 'node:assert/strict'
import test from 'node:test'
import { businessExamples, profileSuggestions } from '../web/business-examples.ts'

test('declared business types offer distinct questions without filling in a procedure', () => {
  for (const [type, label, topic] of [
    ['  PlUmBeR  ', 'Plumbing', /leak/],
    ['Painting   contractor', 'Painting', /color/],
    ['Hair salon', 'Salon', /appointment/],
  ]) {
    const profile = Object.freeze({ type, services: 'Other work' })
    const prompts = businessExamples(profile)
    assert.equal(prompts.label, label)
    assert.match(prompts.workflow, topic)
    for (const text of [prompts.workflow, prompts.walkthrough, prompts.exception]) assert.match(text, /\?$/)
  }
})

test('explicit service lines work with a broad business type and repeated matches', () => {
  assert.equal(businessExamples({ type: 'Field service', services: 'Interior painting, Exterior painting' }).label, 'Painting')
  assert.equal(businessExamples({ services: 'Pipe repair; Drain cleaning' }).label, 'Plumbing')
  assert.equal(businessExamples({ services: 'Manicures\nPedicures' }).label, 'Salon')
})

test('suggestions use the chosen trade and leave other businesses free to describe their own services', () => {
  assert.ok(profileSuggestions('Plumber').roles.includes('Dispatcher'))
  assert.ok(profileSuggestions('House painter').roles.includes('Estimator'))
  assert.ok(profileSuggestions(' Hair   Salon ').services.includes('Haircuts'))
  assert.ok(!profileSuggestions('Hair Salon').roles.includes('Nail technician'))
  assert.ok(!profileSuggestions('Nail salon').services.includes('Haircuts'))
  assert.equal(profileSuggestions('Salon software'), undefined)
  assert.equal(profileSuggestions('Museum'), undefined)
})

test('mixed, ambiguous and unfamiliar entries keep open questions with no industry label', () => {
  const generic = businessExamples()
  assert.equal(generic.label, undefined)
  for (const text of [generic.workflow, generic.walkthrough, generic.exception]) assert.match(text, /\?$/)
  for (const profile of [
    { type: 'Painter', services: 'Plumbing' },
    { type: 'Trades', services: 'Painting, pipe repair' },
    { type: 'Plumbing and electrical' },
    { type: 'Salon software', services: 'Support' },
    { type: 'Museum', services: 'Painting restoration' },
    { type: 'Bakery', business: 'Salon', roles: 'Painter' },
    { type: ' ', services: '' },
  ]) assert.deepEqual(businessExamples(profile), generic)
})
