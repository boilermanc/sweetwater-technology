export const websiteFields = ['business', 'type', 'location', 'services'] as const
export type WebsiteField = typeof websiteFields[number]
export interface WebsiteSuggestion {
  field: WebsiteField
  value: string
  source: string
}
export interface WebsiteResearch {
  website: string
  suggestions: WebsiteSuggestion[]
}

// Search only the company's public domain, without forwarding a path, query or fragment.
export function normalizeCompanyWebsite(input: unknown): string {
  const invalid = () => new Error('Enter a public company website, such as example.com.')
  if (typeof input !== 'string' || input.length > 2048) throw invalid()
  const value = input.trim()
  if (!value || /[\s\\]/u.test(value) || value.startsWith('//')) throw invalid()
  let url: URL
  try {
    url = new URL(/^[\w+.-]+:/.test(value) ? value : 'https://' + value)
  } catch {
    throw invalid()
  }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, '')
  const labels = hostname.split('.')
  const tld = labels.at(-1) ?? ''
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
      hostname.length > 253 || labels.length < 2 || !/^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(tld) ||
      labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      ['localhost', 'local', 'localdomain', 'internal', 'lan', 'home', 'corp', 'intranet', 'test', 'invalid', 'example', 'onion', 'arpa'].includes(tld)) throw invalid()
  return 'https://' + hostname
}
