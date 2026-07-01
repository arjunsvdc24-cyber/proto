// apps/web/src/components/ChatCenter/CalendarPage.tsx
//
// W5.1D: chat-as-center — calendar page (week view).
//
// API:
//   GET /companies/:slug/calendar?from=&to=

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Calendar as CalIcon } from 'lucide-react';
import { apiUrl } from '../../lib/api-base';

interface CalendarEvent {
  id: string;
  kind: string;
  title: string;
  description?: string | null;
  startsAt: string;
  endsAt: string;
  attendeeUserIds: string[];
  createdByUser?: { id: string; name: string } | null;
  createdByPersona?: { id: string; name: string; kind: string } | null;
}

interface Props {
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
  companySlug: string;
}

const KIND_COLOR: Record<string, string> = {
  standup: 'bg-blue-100 border-blue-400 text-blue-900',
  one_on_one: 'bg-purple-100 border-purple-400 text-purple-900',
  sprint_review: 'bg-green-100 border-green-400 text-green-900',
  promotion_interview: 'bg-yellow-100 border-yellow-500 text-yellow-900',
  ceremony: 'bg-pink-100 border-pink-400 text-pink-900',
  crisis: 'bg-red-100 border-red-500 text-red-900',
  training: 'bg-indigo-100 border-indigo-400 text-indigo-900',
  social: 'bg-orange-100 border-orange-400 text-orange-900',
};

function startOfWeek(d: Date): Date {
  const out = new Date(d);
  const dow = out.getDay();
  out.setDate(out.getDate() - dow);
  out.setHours(0, 0, 0, 0);
  return out;
}

function fmtDay(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function CalendarPage({ apiFetch, companySlug }: Props) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState<Date>(startOfWeek(new Date()));

  async function load() {
    setLoading(true);
    try {
      const from = weekStart.toISOString();
      const to = new Date(weekStart.getTime() + 7 * 86400_000).toISOString();
      const r = await apiFetch(apiUrl(`/companies/${companySlug}/calendar?from=${from}&to=${to}`));
      if (r.ok) {
        const data = (await r.json()) as { events: CalendarEvent[] };
        setEvents(data.events);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (companySlug) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companySlug, weekStart]);

  const days = useMemo(() => {
    const out: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      out.push(d);
    }
    return out;
  }, [weekStart]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) {
      const key = new Date(e.startsAt).toDateString();
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    }
    return map;
  }, [events]);

  function shiftWeek(delta: number) {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + delta * 7);
    setWeekStart(d);
  }

  return (
    <div className="flex flex-col h-full font-mono text-sm">
      <div className="px-4 py-2 border-b border-ink-300 bg-white flex items-center gap-2">
        <CalIcon className="w-4 h-4" />
        <span className="font-semibold">{companySlug}</span>
        <span className="text-ink-500">·</span>
        <span className="text-ink-700">week of {fmtDay(weekStart)}</span>
        <span className="flex-1" />
        <button onClick={() => shiftWeek(-1)} className="px-2 py-1 border border-ink-300 rounded hover:bg-ink-100">
          <ChevronLeft className="w-3 h-3" />
        </button>
        <button
          onClick={() => setWeekStart(startOfWeek(new Date()))}
          className="px-2 py-1 border border-ink-300 rounded hover:bg-ink-100"
        >
          today
        </button>
        <button onClick={() => shiftWeek(1)} className="px-2 py-1 border border-ink-300 rounded hover:bg-ink-100">
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      {loading ? (
        <div className="p-6 text-ink-500 flex items-center gap-1">
          <Loader2 className="w-3 h-3 animate-spin" /> loading…
        </div>
      ) : (
        <div className="grid grid-cols-7 flex-1 overflow-y-auto">
          {days.map((d) => {
            const list = eventsByDay.get(d.toDateString()) ?? [];
            const isToday = d.toDateString() === new Date().toDateString();
            return (
              <div
                key={d.toISOString()}
                className={
                  'border-r border-ink-300 p-2 min-h-[200px] ' +
                  (isToday ? 'bg-yellow-50' : '')
                }
              >
                <div className="text-[10px] uppercase tracking-wider text-ink-500 mb-1">
                  {d.toLocaleDateString(undefined, { weekday: 'short' })} {fmtDay(d)}
                </div>
                <div className="space-y-1">
                  {list.map((e) => {
                    const start = new Date(e.startsAt);
                    const cls = KIND_COLOR[e.kind] ?? 'bg-ink-100 border-ink-300 text-ink-800';
                    return (
                      <div key={e.id} className={'border-l-2 px-1.5 py-1 rounded text-xs ' + cls}>
                        <div className="font-semibold">
                          {start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div className="truncate">{e.title}</div>
                        <div className="text-[10px] opacity-70">{e.kind}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}