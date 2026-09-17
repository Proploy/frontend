'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Loader2,
  LogIn,
  Mail,
  MapPin,
  Send,
  X,
} from 'lucide-react'
import { useAuth } from '@/components/providers/auth-provider'
import { ProjectDocumentViewer } from '@/components/experts/ProjectDocumentViewer'
import FavoriteToggle from '@/components/personalization/FavoriteToggle'
import { InlineVideo } from '@/components/media/InlineVideo'
import { useExpertProfile } from '@/features/experts/use-expert-profile'
import {
  buildProductEntries,
  certificationLinks,
  certificationName,
  parseProjectSummary,
  type ProductEntry,
} from '@/features/experts/profile-products'
import type { ExpertLinkResponse, ExpertProjectResponse, ExpertPublic } from '@/features/experts/types'
import { useRecentlyViewed } from '@/features/users'
import { useStandaloneCurrentUserRole, useWorkspace } from '@/features/workspace'
import { resolveExpertPublicResourceUrl } from '@/features/experts/public-resource'
import type { NormalizedError } from '@/lib/service-apis/error-utils'

/** Shared v2 surface — the same glass panel the homepage and match engine use. */
const PANEL = 'glass-card rounded-2xl'

function unique(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.filter(
    (value): value is string => typeof value === 'string' && value.length > 0 && value.length <= 64,
  )))
}

/**
 * Context tags only. Platforms and tooling now have their own Products section,
 * so repeating them here would just be a second, flatter copy of it.
 */
function getExpertise(profile: ExpertPublic) {
  return unique([
    ...profile.industryExpertise,
    ...profile.preferredProjectTypes,
    ...profile.tags
      .filter((tag) => ['industry', 'project_type'].includes(tag.tagType))
      .map((tag) => tag.tagValue),
  ])
}

function isSocialLink(link: ExpertLinkResponse) {
  return ['linkedin', 'github', 'x', 'twitter'].includes(link.linkType.toLowerCase())
}

function isCertificationLink(link: ExpertLinkResponse) {
  return link.linkType.toLowerCase() === 'certification'
}

function labelForLinkType(linkType: string) {
  return linkType.replace(/_/g, ' ')
}

function firstPortfolioLink(links: ExpertLinkResponse[]) {
  return links.find((link) => ['portfolio', 'case_study'].includes(link.linkType))
}

export default function ExpertProfilePage() {
  const params = useParams()
  const id = params.id as string
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()
  const currentUser = useStandaloneCurrentUserRole()
  const workspace = useWorkspace()
  const { getExpertProfile } = useExpertProfile()
  const { track: trackRecentlyViewed } = useRecentlyViewed()
  const [profile, setProfile] = useState<ExpertPublic | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [requestOpen, setRequestOpen] = useState(false)
  const [requestScope, setRequestScope] = useState('')
  const [preferredTimes, setPreferredTimes] = useState('')
  const [requestBusy, setRequestBusy] = useState(false)
  const [requestError, setRequestError] = useState<NormalizedError | null>(null)
  const [requestSent, setRequestSent] = useState(false)

  useEffect(() => {
    if (id) void trackRecentlyViewed(id, 'expert')
  }, [id, trackRecentlyViewed])

  useEffect(() => {
    let cancelled = false

    async function fetchExpert() {
      setLoading(true)
      setError(null)
      try {
        const result = await getExpertProfile(id)
        if (cancelled) return
        if (result.ok) {
          setProfile(result.data)
        } else {
          setProfile(null)
          setError(result.error.message)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    if (id) void fetchExpert()

    return () => {
      cancelled = true
    }
  }, [getExpertProfile, id])

  const derived = useMemo(() => {
    if (!profile) return null
    const expertise = getExpertise(profile)
    const visibleLinks = profile.links.filter((link) => Boolean(resolveExpertPublicResourceUrl(link.url)))
    const socialLinks = visibleLinks.filter(isSocialLink)
    const professionalLinks = visibleLinks.filter(
      (link) => !isSocialLink(link) && !isCertificationLink(link),
    )
    const portfolioLink = firstPortfolioLink(profile.links)
    const products = buildProductEntries(profile)
    const certifications = certificationLinks(profile)
    return {
      expertise,
      socialLinks,
      professionalLinks,
      portfolioLink,
      products,
      certifications,
    }
  }, [profile])

  const isOwnProfile = Boolean(profile && currentUser.expert?.id === profile.id)

  function openConnectionRequest() {
    if (!user) {
      router.push(`/sign-in?redirect=${encodeURIComponent(`/experts/${id}`)}`)
      return
    }
    setRequestError(null)
    setRequestSent(false)
    setRequestOpen(true)
  }

  async function submitConnectionRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const scope = requestScope.trim()
    if (!scope || requestBusy || !profile) return
    setRequestBusy(true)
    setRequestError(null)
    try {
      const result = await workspace.createMeetingIntent(profile.id, {
        projectScope: scope,
        preferredTimes: preferredTimes.trim() || undefined,
      })
      if (result.ok) {
        setRequestSent(true)
        setRequestScope('')
        setPreferredTimes('')
      } else {
        setRequestError(result)
      }
    } finally {
      setRequestBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-paper pt-[120px] flex items-center justify-center font-[family-name:var(--font-dm-sans)]">
        <Loader2 className="size-[32px] animate-spin text-cobalt" />
      </div>
    )
  }

  if (!profile || !derived) {
    return (
      <div className="min-h-screen bg-paper pt-[120px] flex flex-col font-[family-name:var(--font-dm-sans)]">
        <main className="max-w-[720px] mx-auto w-full px-[32px] py-[80px] flex flex-col gap-[12px]">
          <h1 className="display text-[2rem] text-ink">Expert not found</h1>
          <p className="text-[1rem] leading-relaxed text-ink-soft">
            {error ?? 'This expert profile is unavailable.'}
          </p>
          <Link href="/experts" className="font-semibold text-[0.875rem] text-cobalt-deep hover:underline">
            Back to experts
          </Link>
        </main>
      </div>
    )
  }

  const currentProfile = profile
  const profilePictureUrl = resolveExpertPublicResourceUrl(currentProfile.profilePictureUrl)
  const introVideoUrl = resolveExpertPublicResourceUrl(currentProfile.introVideoLink)
  const schedulingUrl = resolveExpertPublicResourceUrl(currentProfile.schedulingLink)

  return (
    <div className="relative min-h-screen bg-paper pt-[120px] flex flex-col font-[family-name:var(--font-dm-sans)]">
      <div
        aria-hidden
        className="blueprint pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]"
      />

      <main className="relative max-w-[1180px] mx-auto w-full px-[24px] md:px-[48px] py-[40px] flex flex-col gap-[32px]">
        {/* ── Identity ──────────────────────────────────────────────────── */}
        <header className={`${PANEL} flex flex-col gap-[24px] p-[24px] md:p-[32px] md:flex-row md:items-center`}>
          <div className="size-[128px] rounded-2xl bg-paper-deep overflow-hidden relative shrink-0">
            {profilePictureUrl ? (
              <Image src={profilePictureUrl} alt={profile.displayName} fill sizes="128px" className="object-cover" />
            ) : (
              <div className="size-full bg-[linear-gradient(135deg,var(--cobalt),var(--cobalt-deep))] flex items-center justify-center text-white font-display font-semibold text-[44px]">
                {profile.displayName.charAt(0)}
              </div>
            )}
            <span className="absolute bottom-[6px] right-[6px] size-[28px] rounded-full bg-white flex items-center justify-center shadow-[0_2px_8px_rgba(10,13,18,0.12)]">
              <BadgeCheck size={20} className="text-cobalt" />
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <span className="label">Vetted implementation expert</span>
            <h1 className="display mt-2 text-[clamp(1.75rem,3.4vw,2.5rem)] text-ink">{profile.displayName}</h1>
            {profile.headline ? (
              <p className="mt-[8px] text-[1.0625rem] leading-relaxed text-ink-soft">{profile.headline}</p>
            ) : null}
            <div className="mt-[16px] flex flex-wrap gap-[8px]">
              <MetaChip icon={<MapPin size={14} />}>
                {[profile.regionCity, profile.regionCountry].filter(Boolean).join(', ') || 'Location not set'}
              </MetaChip>
              {profile.timezone ? (
                <MetaChip icon={<Clock size={14} />}>{profile.timezone}</MetaChip>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-[10px] md:flex-col md:items-stretch">
            {!isOwnProfile ? (
              <button
                type="button"
                onClick={openConnectionRequest}
                disabled={authLoading || currentUser.isPending}
                className="inline-flex items-center justify-center gap-[8px] rounded-xl bg-cobalt px-[18px] py-[11px] font-semibold text-[0.875rem] text-white transition-colors duration-300 hover:bg-cobalt-deep disabled:cursor-not-allowed disabled:opacity-60"
              >
                {user ? <Send size={16} /> : <LogIn size={16} />}
                Request a connection
              </button>
            ) : null}
            {profile.email ? (
              <a
                href={`mailto:${profile.email}`}
                className="inline-flex items-center justify-center gap-[8px] rounded-xl border border-border bg-white px-[18px] py-[11px] font-semibold text-[0.875rem] text-ink transition-colors duration-300 hover:border-[color-mix(in_oklab,var(--cobalt)_45%,var(--line))] hover:text-cobalt-deep"
              >
                <Mail size={16} />
                Contact
              </a>
            ) : null}
            <div className="flex items-center gap-[10px]">
              <FavoriteToggle targetId={profile.id} targetType="expert" label={profile.displayName} />
              {derived.portfolioLink && resolveExpertPublicResourceUrl(derived.portfolioLink.url) ? (
                <a
                  href={resolveExpertPublicResourceUrl(derived.portfolioLink.url) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-[6px] rounded-xl border border-border bg-white px-[14px] py-[10px] font-semibold text-[0.8125rem] text-ink-soft transition-colors duration-300 hover:text-ink"
                >
                  Portfolio
                  <ArrowUpRight size={15} />
                </a>
              ) : null}
            </div>
          </div>
        </header>

        {/* ── Signal at a glance ────────────────────────────────────────── */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-[16px]">
          <StatCard label="Years experience" value={profile.yearsExperience ?? 0} />
          <StatCard label="Projects completed" value={profile.projectsCompletedTotal ?? 0} />
          <StatCard label="Products covered" value={derived.products.length} />
          <StatCard label="Certifications" value={derived.certifications.length} />
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-[28px] items-start">
          <div className="flex flex-col gap-[28px]">
            {introVideoUrl ? (
              <ProfileSection title="Intro video" eyebrow="Meet the expert">
                <div className="aspect-video overflow-hidden rounded-xl bg-ink">
                  <InlineVideo
                    url={introVideoUrl}
                    title={`${profile.displayName} intro video`}
                  />
                </div>
              </ProfileSection>
            ) : null}

            {/* ── Products: the centrepiece of the revamp ───────────────── */}
            <ProfileSection
              title="Products & platforms"
              eyebrow="What they deploy"
              description="Each product carries the projects delivered on it and the certifications that back it."
            >
              {derived.products.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                  {derived.products.map((entry) => (
                    <ProductCard key={entry.name} entry={entry} />
                  ))}
                </div>
              ) : (
                <EmptyText>No products returned by service-apis.</EmptyText>
              )}
            </ProfileSection>

            <ProfileSection
              title="Certifications"
              eyebrow="Verified credentials"
            >
              {derived.certifications.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                  {derived.certifications.map((link) => (
                    <CertificationCard key={link.id} link={link} />
                  ))}
                </div>
              ) : (
                <EmptyText>No certifications returned by service-apis.</EmptyText>
              )}
            </ProfileSection>

            <ProfileSection title="Projects" eyebrow="Delivered work">
              {profile.projects.length > 0 ? (
                <div className="grid grid-cols-1 gap-[14px]">
                  {profile.projects.map((project) => (
                    <ProjectCard key={project.id} expertId={profile.id} project={project} />
                  ))}
                </div>
              ) : (
                <EmptyText>No projects returned by service-apis.</EmptyText>
              )}
            </ProfileSection>

            <ProfileSection title="About" eyebrow="In their words">
              <AboutGrid profile={profile} />
            </ProfileSection>

            <ProfileSection title="Industries & project types" eyebrow="Where they work">
              {derived.expertise.length > 0 ? (
                <div className="flex flex-wrap gap-[8px]">
                  {derived.expertise.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-[6px] bg-cobalt-soft border border-[color-mix(in_oklab,var(--cobalt)_28%,var(--line))] rounded-full px-[12px] py-[4px] font-medium text-[0.8125rem] text-cobalt-deep"
                    >
                      <span className="size-[5px] rounded-full bg-cobalt" />
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <EmptyText>No expertise tags returned by service-apis.</EmptyText>
              )}
            </ProfileSection>
          </div>

          <aside className="flex flex-col gap-[20px] lg:sticky lg:top-[120px]">
            <ProfileSection title="Contact" eyebrow="Get in touch">
              <div className="flex flex-col gap-[12px]">
                {profile.email ? (
                  <a href={`mailto:${profile.email}`} className="inline-flex items-center gap-[8px] text-[0.875rem] font-semibold text-cobalt-deep hover:underline">
                    <Mail size={16} />
                    {profile.email}
                  </a>
                ) : null}
                {schedulingUrl && profile.schedulingLinkEnabled ? (
                  <a href={schedulingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-[8px] text-[0.875rem] font-semibold text-cobalt-deep hover:underline">
                    <ArrowUpRight size={16} />
                    Scheduling link
                  </a>
                ) : null}
                {profile.availabilityNotes ? (
                  <p className="text-[0.8125rem] leading-relaxed text-ink-soft">{profile.availabilityNotes}</p>
                ) : null}
              </div>
            </ProfileSection>

            <ProfileSection title="Links" eyebrow="Elsewhere">
              {derived.socialLinks.length + derived.professionalLinks.length > 0 ? (
                <div className="flex flex-col gap-[8px]">
                  {[...derived.socialLinks, ...derived.professionalLinks].map((link) => (
                    <a
                      key={link.id}
                      href={resolveExpertPublicResourceUrl(link.url) ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-[12px] rounded-xl border border-border bg-white px-[14px] py-[11px] transition-colors duration-300 hover:border-[color-mix(in_oklab,var(--cobalt)_45%,var(--line))]"
                    >
                      <span className="truncate text-[0.875rem] font-medium text-ink capitalize">
                        {labelForLinkType(link.linkType)}
                      </span>
                      <ExternalLink size={15} className="shrink-0 text-ink-soft" />
                    </a>
                  ))}
                </div>
              ) : (
                <EmptyText>No links returned by service-apis.</EmptyText>
              )}
            </ProfileSection>
          </aside>
        </section>
      </main>

      {requestOpen && profile ? (
        <ConnectionRequestDialog
          expert={profile}
          requestScope={requestScope}
          preferredTimes={preferredTimes}
          requestBusy={requestBusy}
          requestError={requestError}
          requestSent={requestSent}
          onScopeChange={setRequestScope}
          onPreferredTimesChange={setPreferredTimes}
          onSubmit={submitConnectionRequest}
          onClose={() => setRequestOpen(false)}
          onOpenRequests={() => router.push('/workspace/requests')}
        />
      ) : null}
    </div>
  )
}

function ConnectionRequestDialog({
  expert,
  requestScope,
  preferredTimes,
  requestBusy,
  requestError,
  requestSent,
  onScopeChange,
  onPreferredTimesChange,
  onSubmit,
  onClose,
  onOpenRequests,
}: {
  expert: ExpertPublic
  requestScope: string
  preferredTimes: string
  requestBusy: boolean
  requestError: NormalizedError | null
  requestSent: boolean
  onScopeChange: (value: string) => void
  onPreferredTimesChange: (value: string) => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onClose: () => void
  onOpenRequests: () => void
}) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-ink/45 px-[16px] backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="connection-request-title">
      <div className="w-full max-w-[520px] rounded-2xl border border-border bg-white p-[24px] shadow-[0_34px_80px_-40px_color-mix(in_oklab,var(--cobalt)_60%,transparent)]">
        <div className="flex items-start justify-between gap-[16px]">
          <div>
            <span className="label">Connect with an expert</span>
            <h2 id="connection-request-title" className="display mt-[8px] text-[1.5rem] text-ink">
              Request a connection with {expert.displayName}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="flex size-[34px] shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink" aria-label="Close connection request">
            <X size={18} />
          </button>
        </div>

        {requestSent ? (
          <div className="mt-[24px] rounded-xl border border-success-200 bg-success-50 p-[16px]">
            <div className="flex items-start gap-[10px]">
              <CheckCircle2 size={20} className="mt-[1px] shrink-0 text-success-700" />
              <div>
                <p className="font-semibold text-[0.9375rem] text-success-700">Request sent</p>
                <p className="mt-[4px] text-[0.875rem] leading-relaxed text-success-800">
                  {expert.displayName} will review your request. You can track its status in your workspace.
                </p>
              </div>
            </div>
            <div className="mt-[16px] flex flex-wrap justify-end gap-[10px]">
              <button type="button" onClick={onClose} className="rounded-xl border border-border bg-white px-[16px] py-[10px] text-[0.875rem] font-semibold text-ink">
                Close
              </button>
              <button type="button" onClick={onOpenRequests} className="rounded-xl bg-cobalt px-[16px] py-[10px] text-[0.875rem] font-semibold text-white transition-colors hover:bg-cobalt-deep">
                View my requests
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-[24px] flex flex-col gap-[16px]">
            <label className="flex flex-col gap-[6px]">
              <span className="text-[0.875rem] font-semibold text-ink">What would you like help with?</span>
              <textarea
                required
                value={requestScope}
                onChange={(event) => onScopeChange(event.target.value)}
                rows={5}
                maxLength={4000}
                placeholder="Describe your project, the outcome you need, and where you are in the process."
                className="w-full resize-y rounded-xl border border-border bg-white px-[12px] py-[10px] text-[0.875rem] leading-relaxed text-ink placeholder:text-ink-soft/70 focus:outline-none focus:border-[color-mix(in_oklab,var(--cobalt)_45%,var(--line))]"
              />
            </label>
            <label className="flex flex-col gap-[6px]">
              <span className="text-[0.875rem] font-semibold text-ink">Preferred times <span className="font-normal text-ink-soft">(optional)</span></span>
              <input
                value={preferredTimes}
                onChange={(event) => onPreferredTimesChange(event.target.value)}
                placeholder="For example, Tuesday or Wednesday afternoon"
                className="w-full rounded-xl border border-border bg-white px-[12px] py-[10px] text-[0.875rem] text-ink placeholder:text-ink-soft/70 focus:outline-none focus:border-[color-mix(in_oklab,var(--cobalt)_45%,var(--line))]"
              />
            </label>
            {requestError ? <p className="text-[0.8125rem] text-error-700">{requestError.error.message || 'Unable to send this request.'}</p> : null}
            <div className="flex flex-wrap justify-end gap-[10px]">
              <button type="button" onClick={onClose} className="rounded-xl border border-border bg-white px-[16px] py-[10px] text-[0.875rem] font-semibold text-ink">
                Cancel
              </button>
              <button type="submit" disabled={requestBusy || !requestScope.trim()} className="inline-flex items-center gap-[8px] rounded-xl bg-cobalt px-[16px] py-[10px] text-[0.875rem] font-semibold text-white transition-colors hover:bg-cobalt-deep disabled:cursor-not-allowed disabled:opacity-50">
                <Send size={16} />
                {requestBusy ? 'Sending…' : 'Send request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

function MetaChip({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-[6px] rounded-full border border-border bg-white/70 px-[12px] py-[5px] text-[0.8125rem] text-ink-soft">
      <span className="text-ink-soft">{icon}</span>
      {children}
    </span>
  )
}

function ProfileSection({
  title,
  eyebrow,
  description,
  children,
}: {
  title: string
  eyebrow?: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className={`${PANEL} p-[24px]`}>
      {eyebrow ? <span className="label">{eyebrow}</span> : null}
      <h2 className={`display text-[1.5rem] text-ink ${eyebrow ? 'mt-[6px]' : ''}`}>{title}</h2>
      {description ? (
        <p className="mt-[8px] max-w-[62ch] text-[0.875rem] leading-relaxed text-ink-soft">{description}</p>
      ) : null}
      <div className="mt-[20px]">{children}</div>
    </section>
  )
}

/**
 * A product the expert works in, with its evidence attached — this is the
 * "products and certifications come up intuitively" ask from the design review.
 */
function ProductCard({ entry }: { entry: ProductEntry }) {
  return (
    <article className="lift flex h-full flex-col rounded-xl border border-border bg-white p-[18px]">
      <div className="flex items-start gap-[12px]">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-lg bg-cobalt-soft font-display text-[0.9375rem] font-semibold text-cobalt-deep">
          {entry.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.9375rem] font-semibold text-ink">{entry.name}</p>
          <span className="label mt-[3px] block !text-[0.625rem]">{entry.tier}</span>
        </div>
      </div>

      <div className="mt-[14px] flex flex-wrap gap-[8px]">
        <Metric icon={<Briefcase size={13} />} value={entry.projects.length} noun="project" />
        <Metric icon={<Award size={13} />} value={entry.certifications.length} noun="certification" />
      </div>

      {entry.projects.length > 0 ? (
        <ul className="mt-[14px] flex flex-col gap-[6px] border-t border-border pt-[12px]">
          {entry.projects.map((project) => (
            <li key={project.id} className="flex items-start gap-[8px] text-[0.8125rem] leading-snug text-ink-soft">
              <Layers size={14} className="mt-[2px] shrink-0 text-cobalt" />
              <span className="min-w-0">{project.title}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {entry.certifications.length > 0 ? (
        <div className="mt-[12px] flex flex-wrap gap-[6px]">
          {entry.certifications.map((link) => (
            <span
              key={link.id}
              className="inline-flex items-center gap-[5px] rounded-full bg-paper-deep px-[9px] py-[3px] text-[0.75rem] font-medium text-ink-soft"
            >
              <Award size={12} className="text-cobalt" />
              {certificationName(link)}
            </span>
          ))}
        </div>
      ) : null}
    </article>
  )
}

function Metric({ icon, value, noun }: { icon: React.ReactNode; value: number; noun: string }) {
  return (
    <span className="inline-flex items-center gap-[6px] rounded-lg bg-paper-deep px-[10px] py-[5px] text-[0.75rem] font-medium text-ink-soft">
      <span className="text-cobalt">{icon}</span>
      <span className="font-display font-semibold tabular-nums text-ink">{value}</span>
      {value === 1 ? noun : `${noun}s`}
    </span>
  )
}

function CertificationCard({ link }: { link: ExpertLinkResponse }) {
  const href = resolveExpertPublicResourceUrl(link.url)

  const body = (
    <>
      <span className="grid size-[36px] shrink-0 place-items-center rounded-lg bg-cobalt-soft">
        <Award size={18} className="text-cobalt-deep" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.875rem] font-semibold text-ink">
          {certificationName(link)}
        </span>
        <span className="label mt-[3px] block !text-[0.625rem]">
          {link.fileSizeBytes ? `${Math.max(1, Math.round(link.fileSizeBytes / 1024))} KB` : 'Verified'}
        </span>
      </span>
      {href ? <ExternalLink size={15} className="shrink-0 text-ink-soft" /> : null}
    </>
  )

  const className =
    'lift flex items-center gap-[12px] rounded-xl border border-border bg-white px-[14px] py-[12px]'

  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {body}
    </a>
  ) : (
    <div className={className}>{body}</div>
  )
}

function AboutGrid({ profile }: { profile: ExpertPublic }) {
  const rows = [
    { label: 'Why Proploy', value: profile.whyPlatform },
    { label: 'Unique strength', value: profile.uniqueStrength },
    { label: 'Ideal clients', value: profile.idealClients },
    { label: 'Biggest win', value: profile.biggestWin },
    { label: 'Availability notes', value: profile.availabilityNotes },
  ].filter((row) => row.value)

  if (rows.length === 0) return <EmptyText>No about fields returned by service-apis.</EmptyText>

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-[14px]">
      {rows.map((row) => (
        <div key={row.label} className="rounded-xl border border-border bg-paper-deep/60 p-[16px]">
          <span className="label">{row.label}</span>
          <p className="mt-[8px] whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink">{row.value}</p>
        </div>
      ))}
    </div>
  )
}

function ProjectCard({ expertId, project }: { expertId: string; project: ExpertProjectResponse }) {
  const { getProjectFileDownloadUrl } = useExpertProfile()
  const { platform, industry, detail } = parseProjectSummary(project.summary)

  return (
    <article className="lift rounded-xl border border-border bg-white p-[18px]">
      <div className="flex items-start justify-between gap-[12px]">
        <div className="min-w-0">
          <p className="text-[1rem] font-semibold text-ink">{project.title}</p>
          {platform || industry ? (
            <div className="mt-[8px] flex flex-wrap gap-[6px]">
              {platform ? (
                <span className="inline-flex items-center gap-[5px] rounded-full bg-cobalt-soft px-[10px] py-[3px] text-[0.75rem] font-medium text-cobalt-deep">
                  <Layers size={12} />
                  {platform}
                </span>
              ) : null}
              {industry ? (
                <span className="inline-flex items-center rounded-full bg-paper-deep px-[10px] py-[3px] text-[0.75rem] font-medium text-ink-soft">
                  {industry}
                </span>
              ) : null}
            </div>
          ) : null}
          {detail ? (
            <p className="mt-[10px] whitespace-pre-line text-[0.875rem] leading-relaxed text-ink-soft">{detail}</p>
          ) : null}
        </div>
        <Briefcase size={18} className="shrink-0 text-ink-soft" />
      </div>
      {project.outcomes ? (
        <div className="mt-[12px] rounded-lg border-l-2 border-cobalt bg-paper-deep/60 px-[12px] py-[10px]">
          <span className="label">Outcome</span>
          <p className="mt-[4px] text-[0.875rem] leading-relaxed text-ink">{project.outcomes}</p>
        </div>
      ) : null}
      {resolveExpertPublicResourceUrl(project.link) ? (
        <a href={resolveExpertPublicResourceUrl(project.link) ?? undefined} target="_blank" rel="noopener noreferrer" className="mt-[12px] inline-flex items-center gap-[6px] text-[0.875rem] font-semibold text-cobalt-deep hover:underline">
          Project link
          <ArrowUpRight size={16} />
        </a>
      ) : null}
      <ProjectDocumentViewer
        project={project}
        getDownloadUrl={(projectId) => getProjectFileDownloadUrl(expertId, projectId)}
        compact
      />
    </article>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className={`${PANEL} p-[20px]`}>
      <span className="label">{label}</span>
      <p className="display mt-[10px] text-[2rem] tabular-nums text-ink">{value}</p>
    </div>
  )
}

function EmptyText({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[0.875rem] leading-relaxed text-ink-soft">{children}</p>
  )
}
