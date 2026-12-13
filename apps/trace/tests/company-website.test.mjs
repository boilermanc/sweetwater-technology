import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeCompanyWebsite } from '../company-website-model.ts'
import { researchCompanyWebsite } from '../server/company-website.ts'

const origin = 'https://orchard.example.com'
const about = origin + '/about'
const services = origin + '/services'
const suggestion = (field, value, source) => ({ field, value, source })

function searched(suggestions, { consulted = [about], citations = [] } = {}) {
  return { status: 'completed', output: [
    { type: 'web_search_call', status: 'completed', action: { type: 'search', sources: consulted.map(url => ({ url })) } },
    { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ suggestions }),
      annotations: citations.map(url => ({ type: 'url_citation', url })) }] },
  ] }
}

test('website research normalizes a public hostname and drops private URL components', async () => {
  assert.equal(normalizeCompanyWebsite('  OrChArD.example.com/sign-in?id=private#secret  '), origin)
  assert.equal(normalizeCompanyWebsite('http://orchard.example.com.:80/private'), origin)
  for (const invalid of ['', null, 'localhost', 'corp.internal', '127.0.0.1', '0x7f000001', '[::1]',
    'https://u:pass@orchard.example.com', 'https://orchard.example.com:8443', '//orchard.example.com',
    'file:///private', 'https://one..example.com', 'https://orchard.example.com\\@other.site']) {
    assert.throws(() => normalizeCompanyWebsite(invalid))
    await assert.rejects(researchCompanyWebsite(invalid, () => assert.fail('Unexpected external request'), 'fixture'),
      { status: 400 })
  }
})

test('lookup sends the domain only and returns only allowed fields with provider-backed official sources', async () => {
  const expected = [suggestion('business', 'Orchard Service', about), suggestion('services', 'Orchard care', services)]
  const other = 'https://orchard.example.com.other.test/about'
  const response = searched([
    suggestion('location', 'Unknown', origin + '/invented'),
    suggestion('roles', 'Managers', about),
    suggestion('type', 'Holding company', other),
    suggestion('type', 'Unsupported', 'javascript:alert(1)'),
    suggestion('business', 'Orchard Service', about + '?utm_source=openai'),
    suggestion('business', 'Duplicate field', about),
    suggestion('services', 'Orchard care', 'The service listing ([official website](' + services + ')).'),
  ], { consulted: [about, other], citations: [services] })
  let calls = 0
  const transport = async (url, init) => {
    calls++
    assert.equal(url, 'https://api.openai.com/v1/responses')
    assert.equal(init.redirect, 'error')
    const request = JSON.parse(init.body)
    assert.ok(request.input.includes(origin))
    assert.ok(!init.body.includes('private'))
    assert.deepEqual(request.tools, [{ type: 'web_search', filters: { allowed_domains: ['orchard.example.com'] } }])
    assert.deepEqual(request.include, ['web_search_call.action.sources'])
    assert.equal(request.store, false)
    return Response.json(response)
  }
  assert.deepEqual(await researchCompanyWebsite(origin + '/private?key=private', transport, 'fixture'),
    { website: origin, suggestions: expected })
  assert.equal(calls, 1)
})

test('website research omits emoji suggestions while keeping supported business text', async () => {
  const valid = suggestion('business', 'Orchard #1®', about)
  const response = searched([suggestion('business', 'Orchard 🍎', about), valid, suggestion('services', 'Pruning 🌳', about)])
  const result = await researchCompanyWebsite(origin, async () => Response.json(response), 'fixture')
  assert.deepEqual(result.suggestions, [valid])
})

test('accepts exact hosts and their subdomains while rejecting unrelated provider-backed URLs', async () => {
  const domain = new URL(origin).hostname
  const valid = [
    suggestion('business', 'Orchard', about),
    suggestion('services', 'Tree care', 'https://about.' + domain + '/services'),
    suggestion('location', 'Midwest', 'https://www.regions.' + domain + '/midwest'),
  ]
  const unrelated = [domain + '.other.test', 'not' + domain, 'other.example.com']
    .map(host => suggestion('type', 'Unrelated business', 'https://' + host + '/about'))
  const all = [...valid, ...unrelated]
  const response = searched(all, { consulted: all.map(fact => fact.source) })
  const result = await researchCompanyWebsite('www.' + domain, async () => Response.json(response), 'fixture')
  assert.deepEqual(result.suggestions, valid)
})

test('a two-label hostname starting with www keeps its full search scope', async () => {
  const fact = suggestion('business', 'Other company', 'https://other.com/')
  const response = searched([fact], { consulted: [fact.source] })
  const result = await researchCompanyWebsite('www.com', async (_url, init) => {
    assert.deepEqual(JSON.parse(init.body).tools[0].filters.allowed_domains, ['www.com'])
    return Response.json(response)
  }, 'fixture')
  assert.deepEqual(result.suggestions, [])
})

test('uses an official page opened by the provider when a company is absent from search results', async () => {
  const site = origin + '/'
  const fact = suggestion('business', 'Orchard Services', site)
  const response = searched([fact], { consulted: [] })
  response.output[0].action = { type: 'open_page', url: site }
  assert.deepEqual((await researchCompanyWebsite(origin, async () => Response.json(response), 'fixture')).suggestions, [fact])
})

test('no supported results allow manual entry; provider failures are recoverable', async () => {
  const call = result => researchCompanyWebsite(origin, async () => Response.json(result), 'fixture')
  assert.deepEqual((await call(searched([]))).suggestions, [])
  await assert.rejects(call({ status: 'incomplete', output: [] }), { status: 503 })
  const unsearched = searched([suggestion('business', 'Orchard Services', about)])
  unsearched.output.shift()
  await assert.rejects(call(unsearched), { status: 503 })
  await assert.rejects(researchCompanyWebsite(origin, () => assert.fail('Unexpected external request'), ''), { status: 503 })
  await assert.rejects(researchCompanyWebsite(origin, async () => { throw new Error('Timeout') }, 'fixture'), { status: 503 })
})
