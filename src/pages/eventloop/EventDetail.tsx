import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ChevronLeft, Calendar, MapPin, Target, QrCode, MessageSquare,
  Info, CheckCircle2, Search,
} from 'lucide-react'
import { allEvents } from '../../data/eventloop'
import { useEventLoopStore } from '../../store/eventloopStore'
import { CheckInFlow } from '../../components/eventloop/CheckInFlow'
import { InteractionLogger } from '../../components/eventloop/InteractionLogger'
import { CandidateDrawer } from '../../components/eventloop/CandidateDrawer'

type Tab = 'summary' | 'attendees' | 'pipeline'

const priorityColor = {
  A: 'bg-danger/10 text-danger border-danger/30',
  B: 'bg-warning/10 text-warning border-warning/30',
  C: 'bg-surface-elevated text-text-secondary border-border',
}
const signalColor: Record<string, string> = {
  'Strong Potential': 'text-success',
  'Worth Nurturing': 'text-accent',
  'Not Enough Info': 'text-text-muted',
  'Not Relevant': 'text-text-muted',
}
const interestColor: Record<string, string> = {
  'Interested': 'text-success font-medium',
  'Open': 'text-accent',
  'Not Looking': 'text-text-muted',
  'Unknown': 'text-text-muted',
}

// ─── Summary Tab ───────────────────────────────────────────────────────────────
function SummaryTab({ event }: { event: typeof allEvents[0] }) {
  const ev = event
  const costPerQualified = ev.actualQualified > 0 ? Math.round(ev.cost / ev.actualQualified) : 0

  const funnelSteps = [
    { label: 'Invited', actual: ev.actualInvited, forecast: ev.forecastInvited },
    { label: "RSVP'd", actual: ev.actualRsvp, forecast: ev.forecastRsvp },
    { label: 'Attended', actual: ev.actualAttended, forecast: ev.forecastAttended },
    { label: 'Qualified', actual: ev.actualQualified, forecast: ev.forecastQualified, accent: true },
    { label: 'In Process', actual: ev.actualProcessEntries, forecast: ev.forecastProcessEntries, accent: true },
  ]
  const max = funnelSteps[0].actual

  return (
    <div className="space-y-5">
      {/* 4 key numbers */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Attended', value: ev.actualAttended, sub: `of ${ev.actualRsvp} RSVP'd`, color: 'text-text-primary' },
          {
            label: 'Qualified',
            value: ev.actualQualified,
            sub: `${ev.actualQualified >= ev.forecastQualified ? '+' : ''}${ev.actualQualified - ev.forecastQualified} vs forecast`,
            color: ev.actualQualified >= ev.forecastQualified ? 'text-success' : 'text-warning',
          },
          { label: 'In Process', value: ev.actualProcessEntries, sub: `${ev.actualHires} hired`, color: 'text-accent' },
          { label: 'Cost / Qualified', value: `$${costPerQualified.toLocaleString()}`, sub: `$${ev.cost.toLocaleString()} total`, color: 'text-text-primary' },
        ].map(({ label, value, sub, color }) => (
          <div key={label} className="rounded-card border border-border bg-surface p-5">
            <div className="text-caption text-text-muted mb-2">{label}</div>
            <div className={`text-heading font-semibold ${color}`}>{value}</div>
            <div className="text-caption text-text-muted mt-1">{sub}</div>
          </div>
        ))}
      </div>

      {/* Funnel */}
      <div className="rounded-card border border-border bg-surface p-5">
        <h3 className="text-body font-semibold text-text-primary mb-5">Event Funnel</h3>
        <div className="space-y-4">
          {funnelSteps.map(({ label, actual, forecast, accent }) => {
            const pct = max > 0 ? Math.round((actual / max) * 100) : 0
            const diff = actual - forecast
            return (
              <div key={label}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-meta ${accent ? 'font-medium text-text-primary' : 'text-text-secondary'}`}>{label}</span>
                  <div className="flex items-center gap-4">
                    <span className="text-caption text-text-muted">{forecast} est.</span>
                    <span className={`text-body font-semibold w-8 text-right ${accent ? (actual >= forecast ? 'text-success' : 'text-warning') : 'text-text-primary'}`}>{actual}</span>
                    <span className={`text-caption w-10 text-right ${diff > 0 ? 'text-success' : diff < 0 ? 'text-warning' : 'text-text-muted'}`}>
                      {diff > 0 ? `+${diff}` : diff < 0 ? diff : ''}
                    </span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-surface-elevated overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${accent ? 'bg-accent/70' : 'bg-text-secondary/25'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex items-center gap-1.5 text-caption text-text-muted">
          <Info className="h-3 w-3" />
          Illustrative forecast — demo data
        </div>
      </div>
    </div>
  )
}

// ─── Attendees Tab ─────────────────────────────────────────────────────────────
function AttendeesTab({ onCheckIn, onLogInteraction, onSelectAttendee }: {
  onCheckIn: () => void
  onLogInteraction: (id?: string) => void
  onSelectAttendee: (id: string) => void
}) {
  const allAttendees = useEventLoopStore((s) => s.attendees)
  const interactions = useEventLoopStore((s) => s.interactions)
  const [query, setQuery] = useState('')

  const checkedIn = allAttendees.filter((a) => a.attendanceStatus === 'Checked In').length
  const rsvpd = allAttendees.filter((a) => a.rsvpStatus === 'Yes').length
  const priorityATotal = allAttendees.filter((a) => a.priority === 'A').length
  const priorityAIn = allAttendees.filter((a) => a.priority === 'A' && a.attendanceStatus === 'Checked In').length
  const interactionsLogged = new Set(interactions.map((i) => i.attendeeId)).size

  const filtered = allAttendees.filter((a) => {
    if (!query) return true
    const q = query.toLowerCase()
    return a.name.toLowerCase().includes(q) || a.company.toLowerCase().includes(q)
  })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Checked In', value: checkedIn, sub: `of ${rsvpd} RSVP'd`, color: 'text-success' },
          { label: 'Priority A Present', value: priorityAIn, sub: `of ${priorityATotal} invited`, color: 'text-accent' },
          { label: 'Interactions Logged', value: interactionsLogged, sub: `of ${checkedIn} checked in`, color: 'text-text-primary' },
        ].map(({ label, value, sub, color }) => (
          <div key={label} className="rounded-card border border-border bg-surface p-4">
            <div className={`text-subhead font-semibold ${color}`}>{value}</div>
            <div className="text-caption text-text-primary mt-0.5">{label}</div>
            <div className="text-caption text-text-muted">{sub}</div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or company…"
            className="input pl-9 py-1.5 text-meta w-full"
          />
        </div>
        <button onClick={onCheckIn} className="flex items-center gap-1.5 rounded-button border border-border px-3 py-1.5 text-meta text-text-secondary hover:bg-surface-elevated transition-colors">
          <QrCode className="h-3.5 w-3.5" />Check In
        </button>
        <button onClick={() => onLogInteraction()} className="flex items-center gap-1.5 rounded-button bg-accent px-3 py-1.5 text-meta text-white hover:bg-accent-hover transition-colors">
          <MessageSquare className="h-3.5 w-3.5" />Log
        </button>
      </div>

      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full min-w-[580px]">
          <thead>
            <tr className="border-b border-border bg-surface-elevated">
              {['Name', 'Priority', 'Status', 'Signal', 'Interest', 'Pipeline'].map((h) => (
                <th key={h} className="px-4 py-2.5 text-left text-caption font-medium text-text-muted first:pl-5 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((a) => {
              const hasInteraction = interactions.some((i) => i.attendeeId === a.id)
              return (
                <tr
                  key={a.id}
                  onClick={() => onSelectAttendee(a.id)}
                  className="border-b border-border last:border-0 hover:bg-surface-elevated cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3 pl-5">
                    <div className="text-body font-medium text-text-primary whitespace-nowrap">{a.name}</div>
                    <div className="text-caption text-text-muted whitespace-nowrap">{a.company}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-tag border px-2 py-0.5 text-caption font-semibold ${priorityColor[a.priority]}`}>{a.priority}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`text-caption font-medium ${a.attendanceStatus === 'Checked In' ? 'text-success' : a.attendanceStatus === 'No Show' ? 'text-danger' : 'text-text-muted'}`}>
                      {a.attendanceStatus === 'Checked In' ? `✓ ${a.checkInTime ?? ''}` : a.attendanceStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-caption whitespace-nowrap ${signalColor[a.talentSignal]}`}>{a.talentSignal}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-caption whitespace-nowrap ${interestColor[a.recruitingInterest]}`}>{a.recruitingInterest}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-caption text-text-muted whitespace-nowrap">{a.pipelineStage ?? '—'}</span>
                      {hasInteraction && <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="text-center py-8 text-text-muted text-meta">No attendees match your search</div>
        )}
      </div>
    </div>
  )
}

// ─── Pipeline Tab ──────────────────────────────────────────────────────────────
function PipelineTab() {
  const allAttendees = useEventLoopStore((s) => s.attendees)
  const interactions = useEventLoopStore((s) => s.interactions)
  const [followUpStatuses, setFollowUpStatuses] = useState<Record<string, string>>({})

  const sourced = allAttendees.filter((a) => a.eventSource === 'Sourced' && a.atsStage)
  const influenced = allAttendees.filter((a) => a.eventSource === 'Influenced' && a.atsStage)
  const followUpQueue = allAttendees.filter((a) => interactions.some((i) => i.attendeeId === a.id && i.followUp))

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-card border border-success/20 bg-success/5 p-5">
          <h3 className="text-body font-semibold text-success">Event Sourced</h3>
          <p className="text-caption text-text-muted mt-0.5 mb-4">New candidates this event introduced</p>
          {sourced.length > 0 ? (
            <div className="space-y-2">
              {sourced.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-1.5 border-b border-success/10 last:border-0">
                  <div>
                    <div className="text-body font-medium text-text-primary">{a.name}</div>
                    <div className="text-caption text-text-muted">{a.company}</div>
                  </div>
                  <span className="rounded-tag bg-success/10 border border-success/20 px-2 py-0.5 text-caption text-success whitespace-nowrap">{a.atsStage}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-meta text-text-muted">None yet — log interactions and move to ATS</p>
          )}
        </div>

        <div className="rounded-card border border-accent/20 bg-accent/5 p-5">
          <h3 className="text-body font-semibold text-accent">Event Influenced</h3>
          <p className="text-caption text-text-muted mt-0.5 mb-4">Known candidates who progressed after this event</p>
          {influenced.length > 0 ? (
            <div className="space-y-2">
              {influenced.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-1.5 border-b border-accent/10 last:border-0">
                  <div>
                    <div className="text-body font-medium text-text-primary">{a.name}</div>
                    <div className="text-caption text-text-muted">{a.company}</div>
                  </div>
                  <span className="rounded-tag bg-accent/10 border border-accent/20 px-2 py-0.5 text-caption text-accent whitespace-nowrap">{a.atsStage}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-meta text-text-muted">None yet</p>
          )}
        </div>
      </div>

      {followUpQueue.length > 0 && (
        <div className="rounded-card border border-border bg-surface p-5">
          <h3 className="text-body font-semibold text-text-primary mb-1">Follow-Up Queue</h3>
          <p className="text-meta text-text-muted mb-4">Post-event outreach needed</p>
          <div className="space-y-0">
            {followUpQueue.map((a) => {
              const myInts = interactions.filter((i) => i.attendeeId === a.id && i.followUp)
              const owner = myInts[0]?.followUpOwner ?? '—'
              const status = followUpStatuses[a.id] ?? 'Not Started'
              return (
                <div key={a.id} className="flex items-center justify-between gap-3 py-3 border-b border-border last:border-0">
                  <div>
                    <div className="text-body font-medium text-text-primary">{a.name}</div>
                    <div className="text-caption text-text-muted">{a.company} · owner: {owner}</div>
                  </div>
                  <select
                    value={status}
                    onChange={(e) => setFollowUpStatuses({ ...followUpStatuses, [a.id]: e.target.value })}
                    className={`shrink-0 rounded-button border px-2 py-1 text-caption outline-none ${
                      status === 'Complete' ? 'border-success/30 bg-success/10 text-success'
                      : status === 'In Progress' ? 'border-accent/30 bg-accent/10 text-accent'
                      : 'border-border bg-surface-elevated text-text-secondary'
                    }`}
                  >
                    <option>Not Started</option>
                    <option>In Progress</option>
                    <option>Complete</option>
                  </select>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main EventDetail ──────────────────────────────────────────────────────────
export function EventDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const event = allEvents.find((e) => e.id === id)
  const [tab, setTab] = useState<Tab>('summary')
  const [checkInOpen, setCheckInOpen] = useState(false)
  const [interactionOpen, setInteractionOpen] = useState(false)
  const [interactionDefault, setInteractionDefault] = useState<string | undefined>()
  const [selectedAttendeeId, setSelectedAttendeeId] = useState<string | null>(null)
  const allAttendees = useEventLoopStore((s) => s.attendees)

  if (!event) return <div className="p-6 text-text-muted">Event not found</div>

  const TABS: { key: Tab; label: string }[] = [
    { key: 'summary', label: 'Summary' },
    { key: 'attendees', label: 'Attendees' },
    { key: 'pipeline', label: 'Pipeline' },
  ]

  const handleLogInteraction = (attendeeId?: string) => {
    setInteractionDefault(attendeeId)
    setInteractionOpen(true)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-border px-6 pt-4 pb-0 shrink-0">
        <div className="flex items-center gap-4 mb-3">
          <button onClick={() => navigate('/events')} className="rounded-button p-1.5 text-text-secondary hover:bg-surface-elevated">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3">
              <h1 className="text-label font-semibold text-text-primary">{event.name}</h1>
              {event.status === 'live' && (
                <span className="flex items-center gap-1.5 rounded-tag border border-success/30 bg-success/10 px-2 py-0.5 text-caption text-success">
                  <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse-live" />
                  Live
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-meta text-text-secondary mt-0.5">
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-text-muted" />{event.date}</span>
              <span className="text-text-muted">·</span>
              <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-text-muted" />{event.location}</span>
              <span className="text-text-muted">·</span>
              <span className="flex items-center gap-1"><Target className="h-3.5 w-3.5 text-text-muted" />{event.targetRole}</span>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => setCheckInOpen(true)} className="flex items-center gap-1.5 rounded-button border border-border px-3 py-1.5 text-meta text-text-secondary hover:bg-surface-elevated transition-colors">
              <QrCode className="h-3.5 w-3.5" />Check In
            </button>
            <button onClick={() => handleLogInteraction()} className="flex items-center gap-1.5 rounded-button bg-accent px-3 py-1.5 text-meta text-white hover:bg-accent-hover transition-colors">
              <MessageSquare className="h-3.5 w-3.5" />Log Interaction
            </button>
          </div>
        </div>

        <div className="flex items-center gap-0 border-b border-transparent -mb-px">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`border-b-2 px-4 py-2.5 text-body transition-colors ${
                tab === key ? 'border-accent text-accent' : 'border-transparent text-text-secondary hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl">
          {tab === 'summary' && <SummaryTab event={event} />}
          {tab === 'attendees' && (
            <AttendeesTab
              onCheckIn={() => setCheckInOpen(true)}
              onLogInteraction={handleLogInteraction}
              onSelectAttendee={setSelectedAttendeeId}
            />
          )}
          {tab === 'pipeline' && <PipelineTab />}
        </div>
      </div>

      {checkInOpen && (
        <CheckInFlow attendees={allAttendees} onClose={() => setCheckInOpen(false)} />
      )}
      {interactionOpen && (
        <InteractionLogger
          attendees={allAttendees}
          onClose={() => { setInteractionOpen(false); setInteractionDefault(undefined) }}
          defaultAttendeeId={interactionDefault}
        />
      )}
      {selectedAttendeeId && (
        <CandidateDrawer
          attendeeId={selectedAttendeeId}
          onClose={() => setSelectedAttendeeId(null)}
          onLogInteraction={(attendeeId) => { setSelectedAttendeeId(null); handleLogInteraction(attendeeId) }}
        />
      )}
    </div>
  )
}
