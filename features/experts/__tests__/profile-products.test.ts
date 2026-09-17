import {
  buildProductEntries,
  certificationLinks,
  certificationName,
  matchesProduct,
  parseProjectSummary,
} from '../profile-products'
import type { ExpertPublic } from '../types'

function profile(overrides: Partial<ExpertPublic> = {}): ExpertPublic {
  return {
    id: 'expert-1',
    displayName: 'Sam Expert',
    primaryPlatforms: [],
    secondaryPlatforms: [],
    industryExpertise: [],
    preferredProjectTypes: [],
    toolsStack: [],
    tags: [],
    links: [],
    projects: [],
    ...overrides,
  }
}

describe('parseProjectSummary', () => {
  it('lifts the machine-written platform and industry lines out of the summary', () => {
    const parsed = parseProjectSummary(
      'Platform: HubSpot\nIndustry: Logistics\nMigrated 40k contacts.\nNDA-safe description',
    )
    expect(parsed.platform).toBe('HubSpot')
    expect(parsed.industry).toBe('Logistics')
    expect(parsed.detail).toBe('Migrated 40k contacts.\nNDA-safe description')
  })

  it('leaves a hand-written summary untouched', () => {
    const parsed = parseProjectSummary('Rebuilt their billing pipeline.')
    expect(parsed).toEqual({
      platform: null,
      industry: null,
      detail: 'Rebuilt their billing pipeline.',
    })
  })

  it('tolerates a missing summary', () => {
    expect(parseProjectSummary(null).detail).toBe('')
  })
})

describe('matchesProduct', () => {
  it('matches across punctuation and casing', () => {
    expect(matchesProduct('hubspot-admin-cert.pdf', 'HubSpot')).toBe(true)
    expect(matchesProduct('HubSpot CRM', 'hubspot')).toBe(true)
  })

  it('does not match an unrelated product', () => {
    expect(matchesProduct('NetSuite ERP rollout', 'HubSpot')).toBe(false)
  })

  it('refuses to match on very short names, which would match almost anything', () => {
    expect(matchesProduct('Salesforce', 'SF')).toBe(false)
  })

  it('is safe with a missing haystack', () => {
    expect(matchesProduct(null, 'HubSpot')).toBe(false)
  })
})

describe('certificationName', () => {
  it('reads a file name as a title', () => {
    expect(certificationName({ id: '1', linkType: 'certification', url: '', fileName: 'hubspot_admin-2024.pdf' }))
      .toBe('hubspot admin 2024')
  })

  it('falls back when there is no file name', () => {
    expect(certificationName({ id: '1', linkType: 'certification', url: '' })).toBe('Certificate')
  })
})

describe('certificationLinks', () => {
  it('keeps only certification links', () => {
    const links = certificationLinks(profile({
      links: [
        { id: '1', linkType: 'certification', url: '', fileName: 'a.pdf' },
        { id: '2', linkType: 'portfolio', url: 'https://example.com' },
        { id: '3', linkType: 'linkedin', url: 'https://linkedin.com/in/sam' },
      ],
    }))
    expect(links.map((l) => l.id)).toEqual(['1'])
  })
})

describe('buildProductEntries', () => {
  const full = profile({
    primaryPlatforms: ['HubSpot'],
    secondaryPlatforms: ['NetSuite'],
    toolsStack: ['Zapier'],
    links: [
      { id: 'c1', linkType: 'certification', url: '', fileName: 'hubspot-admin.pdf' },
      { id: 'c2', linkType: 'certification', url: '', fileName: 'netsuite-erp-consultant.pdf' },
      { id: 'p1', linkType: 'portfolio', url: 'https://example.com' },
    ],
    projects: [
      { id: 'pr1', title: 'Contact migration', summary: 'Platform: HubSpot\nMoved 40k contacts.', outcomes: 'Cut ops time 30%' },
      { id: 'pr2', title: 'NetSuite rollout', summary: 'Finance rebuild.', outcomes: 'Closed books 5 days faster' },
    ],
  })

  it('ranks primary platforms, then specialisations, then tooling', () => {
    expect(buildProductEntries(full).map((e) => [e.name, e.tier])).toEqual([
      ['HubSpot', 'Primary'],
      ['NetSuite', 'Specialisation'],
      ['Zapier', 'Tool'],
    ])
  })

  it('attaches a project through the platform line onboarding wrote', () => {
    const hubspot = buildProductEntries(full)[0]
    expect(hubspot.projects.map((p) => p.id)).toEqual(['pr1'])
  })

  it('attaches a project through its title when the platform line is missing', () => {
    const netsuite = buildProductEntries(full)[1]
    expect(netsuite.projects.map((p) => p.id)).toEqual(['pr2'])
  })

  it('attaches the certifications that name the product, and only those', () => {
    const [hubspot, netsuite, zapier] = buildProductEntries(full)
    expect(hubspot.certifications.map((c) => c.id)).toEqual(['c1'])
    expect(netsuite.certifications.map((c) => c.id)).toEqual(['c2'])
    expect(zapier.certifications).toEqual([])
  })

  it('lists a product once, keeping its strongest tier', () => {
    const entries = buildProductEntries(profile({
      primaryPlatforms: ['HubSpot'],
      secondaryPlatforms: ['hubspot'],
    }))
    expect(entries).toHaveLength(1)
    expect(entries[0].tier).toBe('Primary')
  })

  it('skips blank product names', () => {
    expect(buildProductEntries(profile({ primaryPlatforms: ['', '   '] }))).toEqual([])
  })
})
