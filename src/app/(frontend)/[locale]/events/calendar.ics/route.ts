import { hasLocale } from 'next-intl'

import { routing } from '@/i18n/routing'
import { buildEventsCalendar } from '@/lib/feeds/calendar'
import { getPayloadClient } from '@/lib/payload'

export const dynamic = 'force-dynamic'

/** Calendar feed of all speaker events to subscribe to: /en/events/calendar.ics (docs/kalender.md). */
export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return new Response('Not found', { status: 404 })
  const body = await buildEventsCalendar(await getPayloadClient(), locale)
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="sgbr-speaker-events.ics"',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=600',
    },
  })
}
