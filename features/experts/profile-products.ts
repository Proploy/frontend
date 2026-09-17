/**
 * Expert profile — product grouping.
 *
 * Onboarding lets an expert pick the products they work in, then attach projects
 * and certifications while a product is selected. Service-apis flattens that back
 * out: the products land in `primaryPlatforms` / `secondaryPlatforms` / `toolsStack`,
 * certifications land in `links` as `linkType: 'certification'`, and a project's
 * product is folded into the first line of its summary as `Platform: <name>`
 * (see `toExpertDraftRequest` in onboarding-mappers).
 *
 * These helpers put that back together so the public profile can show a product
 * with its evidence attached, instead of three disconnected lists.
 */
import type { ExpertLinkResponse, ExpertProjectResponse, ExpertPublic } from './types'

export type ProductTier = 'Primary' | 'Specialisation' | 'Tool'

export interface ProductEntry {
  name: string
  tier: ProductTier
  projects: ExpertProjectResponse[]
  certifications: ExpertLinkResponse[]
}

export interface ParsedProjectSummary {
  platform: string | null
  industry: string | null
  /** The summary with the machine-written `Platform:` / `Industry:` lines removed. */
  detail: string
}

/** Strips the prefix lines onboarding writes into a project summary. */
export function parseProjectSummary(summary: string | null | undefined): ParsedProjectSummary {
  let platform: string | null = null
  let industry: string | null = null
  const rest: string[] = []

  for (const line of (summary ?? '').split('\n')) {
    const asPlatform = line.match(/^\s*Platform:\s*(.+)\s*$/i)
    if (asPlatform) {
      platform = asPlatform[1].trim()
      continue
    }
    const asIndustry = line.match(/^\s*Industry:\s*(.+)\s*$/i)
    if (asIndustry) {
      industry = asIndustry[1].trim()
      continue
    }
    rest.push(line)
  }

  return { platform, industry, detail: rest.join('\n').trim() }
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

/**
 * Loose product match. Names arrive from free text on both sides ("HubSpot" vs
 * "HubSpot CRM", "hubspot-admin-cert.pdf"), so a normalized substring is the
 * honest comparison. Very short product names are skipped rather than matching
 * half the catalogue by accident.
 */
export function matchesProduct(haystack: string | null | undefined, product: string): boolean {
  if (!haystack) return false
  const needle = normalize(product)
  if (needle.length < 3) return false
  return normalize(haystack).includes(needle)
}

/** A readable name for a certification link — the file name, minus the extension. */
export function certificationName(link: ExpertLinkResponse): string {
  const raw = link.fileName?.trim()
  if (!raw) return 'Certificate'
  return raw.replace(/\.[a-z0-9]{1,6}$/i, '').replace(/[_-]+/g, ' ').trim() || 'Certificate'
}

/** Certification links only — portfolio files and social links are shown elsewhere. */
export function certificationLinks(profile: ExpertPublic): ExpertLinkResponse[] {
  return profile.links.filter((link) => link.linkType.toLowerCase() === 'certification')
}

/**
 * The products this expert works in, each with the projects and certifications
 * that name it. Primary platforms lead, then specialisations, then tooling; a
 * product listed in more than one bucket keeps its strongest tier.
 */
export function buildProductEntries(profile: ExpertPublic): ProductEntry[] {
  const certifications = certificationLinks(profile)
  const seen = new Set<string>()
  const entries: ProductEntry[] = []

  const buckets: Array<{ tier: ProductTier; names: string[] }> = [
    { tier: 'Primary', names: profile.primaryPlatforms ?? [] },
    { tier: 'Specialisation', names: profile.secondaryPlatforms ?? [] },
    { tier: 'Tool', names: profile.toolsStack ?? [] },
  ]

  for (const bucket of buckets) {
    for (const name of bucket.names) {
      const clean = name?.trim()
      if (!clean) continue
      const key = normalize(clean)
      if (!key || seen.has(key)) continue
      seen.add(key)

      entries.push({
        name: clean,
        tier: bucket.tier,
        projects: profile.projects.filter((project) => {
          const { platform } = parseProjectSummary(project.summary)
          return matchesProduct(platform, clean) || matchesProduct(project.title, clean)
        }),
        certifications: certifications.filter((link) =>
          matchesProduct(certificationName(link), clean),
        ),
      })
    }
  }

  return entries
}
