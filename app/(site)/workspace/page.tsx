'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CalendarClock,
  Clock,
  FileText,
  Handshake,
  Inbox,
  MessageSquare,
  TrendingUp,
  Users,
} from 'lucide-react'
import {
  WorkspaceLoading,
  WorkspaceShell,
  WorkspaceSignInState,
} from '@/components/workspace/WorkspaceShell'
import {
  EmptyRows,
  KpiCard,
  Note,
  PageHeader,
  RowSkeleton,
  SectionCard,
} from '@/components/portal/ui'
import {
  initials,
  engagementTitle,
  longDate,
  projectStatusClass,
  relativeDate,
  statusLabel,
  timeDate,
} from '@/components/workspace/workspace-format'
import { useCurrentUserRole } from '@/features/workspace'
import { useWorkspaceExperience } from '@/features/workspace/workspace-experience'
import { useWorkspaceHome } from '@/features/workspace/use-workspace-home'
import type { WorkspaceHomeActivity, WorkspaceHomeSnapshot } from '@/features/workspace/home-types'
import type {
  WorkspaceConversation,
  WorkspaceEngagement,
  WorkspaceMeeting,
  WorkspaceProject,
} from '@/features/workspace/types'
import { nativeSchedulingAccessForRole } from '@/features/native-scheduling/access'
import { NativeMeetingEntryCard } from '@/features/native-scheduling/components/NativeMeetingEntryCard'

export default function WorkspaceHomePage() {
  const state = useCurrentUserRole()
  const home = useWorkspaceHome()
  const workspaceExperience = useWorkspaceExperience()

  const firstName = useMemo(() => {
    const source = state.user?.name ?? state.user?.email ?? 'there'
    return source.split(/[ @]/)[0] || 'there'
  }, [state.user?.name, state.user?.email])

  if (state.isPending) return <WorkspaceLoading role={state.role} />
  if (!state.user) return <WorkspaceSignInState redirect="/workspace" />

  const isExpert = state.role === 'expert' || state.role === 'admin'
  const roleLabel = isExpert ? 'Expert workspace' : `${statusLabel(state.role ?? 'buyer')} workspace`

  return (
    <WorkspaceShell role={state.role}>
      <div className="pf-main">
        <PageHeader
          eyebrow={roleLabel}
          title={`Welcome back, ${firstName}`}
          lede="Everything waiting on you, in one view."
          actions={
            <QuickActions
              isExpert={isExpert}
              unreadNotifications={workspaceExperience.unreadCount}
              onOpenNotifications={workspaceExperience.openNotifications}
            />
          }
        />

        {/* Per-endpoint error banner (collapses when empty) */}
        {home.errors.length > 0 && !home.serviceUnavailable && (
          <div className="mt-[20px]">
            <Note tone="warn" icon={<AlertTriangle size={15} />}>
              Some workspace sections could not refresh:{' '}
              {home.errors.slice(0, 2).map((err) => `${err.endpoint} (${err.message})`).join('; ')}
            </Note>
          </div>
        )}

        {home.serviceUnavailable && (
          <div className="mt-[20px]">
            <Note tone="danger" icon={<AlertTriangle size={15} />}>
              The workspace API is currently unreachable. Counts and activity below are stale or empty
              until it recovers.
            </Note>
          </div>
        )}

        {nativeSchedulingAccessForRole(state.role) === 'test_only' && (
          <div className="mt-[24px]">
            <NativeMeetingEntryCard
              role={state.role}
              engagement={null}
              counterpartyLabel="your expert calendar"
              isCalendarOpen={false}
              onToggleCalendar={() => {}}
              onOpenChange={() => {}}
            />
          </div>
        )}

        {/* KPI row — loading skeletons per card */}
        <div className="mt-[24px] grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={Users}
            label="Open engagements"
            value={home.kpis.openEngagements}
            foot="live count"
            isLoading={home.isLoading}
            error={findEndpointError(home, '/me/engagements')}
            href="/workspace/engagements"
          />
          <KpiCard
            icon={Briefcase}
            label="Active projects"
            value={home.kpis.activeProjects}
            foot="live count"
            isLoading={home.isLoading}
            error={findEndpointError(home, '/me/projects')}
            href="/workspace/projects"
          />
          <KpiCard
            icon={Inbox}
            label="Unread messages"
            value={home.kpis.unreadMessages}
            foot="live count"
            isLoading={home.isLoading}
            error={findEndpointError(home, '/me/conversations')}
            href="/workspace/messages"
          />
          <KpiCard
            icon={Clock}
            label="Pending decisions"
            value={home.kpis.pendingDecisions}
            foot="proposals, contracts & invoices"
            isLoading={home.isLoading}
            error={
              findEndpointError(home, '/me/proposals') ||
              findEndpointError(home, '/me/contracts') ||
              findEndpointError(home, '/me/invoices')
            }
            href="/workspace/proposals"
          />
        </div>

        {/* Main two-column area: activity + side cards */}
        <div className="mt-[24px] grid grid-cols-1 gap-[24px] lg:grid-cols-[1.6fr_1fr]">
          <div className="flex min-w-0 flex-col gap-[24px]">
            <RecentActivity
              items={home.recentActivity}
              isLoading={home.isLoading}
              onOpenNotifications={workspaceExperience.openNotifications}
            />
            <ActiveProjects projects={home.projects} engagements={home.engagements} viewerRole={state.role} />
          </div>
          <div className="flex min-w-0 flex-col gap-[24px]">
            <MessagesCard conversations={home.conversations} engagements={home.engagements} viewerRole={state.role} />
            <UpcomingMeetingsCard meetings={upcomingMeetings(home.meetings)} />
          </div>
        </div>
      </div>
    </WorkspaceShell>
  )
}

// ─── Quick actions ─────────────────────────────────────────────────────────

function QuickActions({
  isExpert,
  unreadNotifications,
  onOpenNotifications,
}: {
  isExpert: boolean
  unreadNotifications: number
  onOpenNotifications: () => void
}) {
  return (
    <>
      <Link href="/workspace/messages" className="pf-btn pf-btn--secondary">
        <MessageSquare size={15} />
        Messages
      </Link>
      {isExpert && (
        <Link href="/workspace/proposals" className="pf-btn pf-btn--secondary">
          <FileText size={15} />
          New proposal
        </Link>
      )}
      {isExpert && (
        <Link href="/workspace/sales" className="pf-btn pf-btn--secondary">
          <TrendingUp size={15} />
          Sales
        </Link>
      )}
      <button type="button" onClick={onOpenNotifications} className="pf-btn pf-btn--primary">
        <Bell size={15} />
        Notifications
        {unreadNotifications > 0 && (
          <span className="ml-[2px] inline-flex min-w-[18px] items-center justify-center rounded-full bg-white/20 px-[5px] font-[family-name:var(--font-ibm-plex-mono)] text-[11px] leading-[16px]">
            {unreadNotifications}
          </span>
        )}
      </button>
    </>
  )
}

// ─── Recent activity ───────────────────────────────────────────────────────

export function RecentActivity({
  items,
  isLoading,
  onOpenNotifications,
}: {
  items: WorkspaceHomeActivity[]
  isLoading: boolean
  onOpenNotifications?: () => void
}) {
  return (
    <SectionCard
      title="Recent activity"
      action={
        onOpenNotifications
          ? { label: 'All events', onClick: onOpenNotifications }
          : undefined
      }
    >
      {isLoading ? (
        <RowSkeleton />
      ) : items.length === 0 ? (
        <EmptyRows message="No recent activity yet." />
      ) : (
        <ul className="divide-y divide-line-soft">
          {items.map((item) => {
            const content = (
              <>
                <span className="mt-[2px] flex size-[30px] shrink-0 items-center justify-center rounded-[8px] bg-cobalt-soft text-cobalt">
                  {activityIcon(item.kind)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-[8px]">
                    <p className="truncate font-semibold text-[14px] leading-[20px] text-ink">{item.title}</p>
                    <span className="shrink-0 text-[12px] leading-[18px] text-ink-muted">{relativeDate(item.createdAt)}</span>
                  </div>
                  {item.detail && <p className="mt-[2px] truncate text-[13px] leading-[18px] text-ink-muted">{item.detail}</p>}
                </div>
              </>
            )
            return (
              <li key={item.id}>
                {item.href ? (
                  <Link
                    href={item.href}
                    className="flex items-start gap-[12px] px-[20px] py-[14px] hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cobalt"
                  >
                    {content}
                  </Link>
                ) : (
                  <div className="flex items-start gap-[12px] px-[20px] py-[14px]">{content}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}

function activityIcon(kind: WorkspaceHomeActivity['kind']): ReactNode {
  switch (kind) {
    case 'engagement':
      return <Users size={15} />
    case 'proposal':
      return <Handshake size={15} />
    case 'contract':
      return <FileText size={15} />
    case 'invoice':
      return <TrendingUp size={15} />
    default:
      return <Bell size={15} />
  }
}

// ─── Active projects (existing card preserved) ─────────────────────────────

function ActiveProjects({
  projects,
  engagements,
  viewerRole,
}: {
  projects: WorkspaceProject[]
  engagements: WorkspaceEngagement[]
  viewerRole: 'buyer' | 'expert' | 'admin' | null
}) {
  const engagementMap = new Map(engagements.map((engagement) => [engagement.id, engagement]))
  return (
    <SectionCard title="Active projects" action={{ label: 'All projects', href: '/workspace/projects' }}>
      {projects.length === 0 ? (
        <EmptyRows message="No active projects yet." />
      ) : (
        <ul className="divide-y divide-line-soft">
          {projects.slice(0, 5).map((project) => {
            const engagement = engagementMap.get(project.engagementId)
            return (
              <li key={project.id} className="flex flex-col gap-[12px] px-[20px] py-[16px]">
                <div className="flex flex-wrap items-start justify-between gap-[8px]">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[15px] leading-[22px] text-ink">{project.title}</p>
                    <p className="text-[13px] leading-[18px] text-ink-muted">
                      {engagement ? engagementTitle(engagement, viewerRole) : 'Workspace engagement'}
                    </p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-[6px] rounded-full px-[10px] py-[3px] text-[12px] font-semibold leading-[18px] ${projectStatusClass(project.status)}`}>
                    <span className="size-[6px] rounded-full bg-current" />
                    {statusLabel(project.status)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-[12px] text-[12px] leading-[18px] text-ink-muted">
                  <span className="truncate">{project.summary || project.scope}</span>
                  <span className="shrink-0">{longDate(project.createdAt)}</span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}

// ─── Messages card (renamed to avoid clash with old `Messages`) ────────────

function MessagesCard({
  conversations,
  engagements,
  viewerRole,
}: {
  conversations: WorkspaceConversation[]
  engagements: WorkspaceEngagement[]
  viewerRole: 'buyer' | 'expert' | 'admin' | null
}) {
  const engagementMap = new Map(engagements.map((engagement) => [engagement.id, engagement]))
  return (
    <SectionCard title="Messages" action={{ label: 'Open inbox', href: '/workspace/messages' }}>
      {conversations.length === 0 ? (
        <EmptyRows message="No messages yet." />
      ) : (
        <ul className="divide-y divide-line-soft">
          {conversations.slice(0, 5).map((conversation) => {
            const engagement = engagementMap.get(conversation.engagementId)
            const engagementLabel = engagement ? engagementTitle(engagement, viewerRole) : 'Engagement'
            const title = conversation.subject ?? engagementLabel
            return (
            <li key={conversation.id} className="flex items-start gap-[12px] px-[20px] py-[14px]">
              <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-cobalt text-[13px] font-semibold text-white">
                {initials(title)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-[8px]">
                  <p className="truncate font-semibold text-[14px] leading-[20px] text-ink">
                    {title}
                  </p>
                  <span className="shrink-0 text-[12px] leading-[18px] text-ink-muted">
                    {relativeDate(conversation.lastMessageAt ?? conversation.createdAt)}
                  </span>
                </div>
                <p className="truncate text-[13px] leading-[18px] text-ink-muted">
                  {engagementLabel}
                </p>
              </div>
            </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}

// ─── Upcoming meetings derived from /me/meetings ───────────────────────────

type UpcomingItem = { id: string; title: string; subtitle: string }

function upcomingMeetings(meetings: WorkspaceMeeting[] | undefined): UpcomingItem[] {
  const now = Date.now()
  return (meetings ?? [])
    .filter((m) => {
      if (m.status !== 'scheduled') return false
      const start = new Date(m.startsAt).getTime()
      return Number.isFinite(start) && start >= now
    })
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 5)
    .map((m) => ({
      id: m.id,
      title: m.title,
      subtitle: `${timeDate(m.startsAt)} · ${m.timezone}`,
    }))
}

function UpcomingMeetingsCard({ meetings }: { meetings: UpcomingItem[] }) {
  return (
    <SectionCard title="Upcoming" action={{ label: 'Calendar', href: '/workspace/meetings' }}>
      {meetings.length === 0 ? (
        <EmptyRows message="No upcoming meetings." />
      ) : (
        <ul className="divide-y divide-line-soft">
          {meetings.map((item) => (
            <li key={item.id} className="flex items-start gap-[12px] px-[20px] py-[14px]">
              <span className="mt-[2px] flex size-[30px] shrink-0 items-center justify-center rounded-[8px] bg-cobalt-soft text-cobalt">
                <CalendarClock size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-[14px] leading-[20px] text-ink">{item.title}</p>
                <p className="text-[13px] leading-[18px] text-ink-muted">{item.subtitle}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function findEndpointError(
  home: WorkspaceHomeSnapshot,
  endpoint: string,
): { message: string } | null {
  const match = home.errors.find((err) => err.endpoint === endpoint)
  return match ? { message: match.message } : null
}
