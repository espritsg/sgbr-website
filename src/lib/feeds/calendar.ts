import type { Payload } from 'payload'

import type { AppLocale } from '@/i18n/routing'
import { serverUrl } from '@/lib/media'
import type { Event } from '@/payload-types'

/** Events have no end time in the CMS; calendars show this length. */
export const EVENT_DURATION_MINUTES = 90

export const CALENDAR_NAME = 'SGBR Speaker Events'

/** Path of the calendar feed, e.g. /en/events/calendar.ics (docs/kalender.md). */
export function calendarPath(locale: AppLocale): string {
  return `/${locale}/events/calendar.ics`
}

/**
 * Links for the "subscribe" dialog. Calendar apps need the absolute address; `webcal://`
 * makes Apple Calendar and Outlook offer a subscription instead of a one-time import.
 */
export function calendarLinks(locale: AppLocale, base = serverUrl()) {
  const https = `${base}${calendarPath(locale)}`
  const webcal = https.replace(/^https?:\/\//, 'webcal://')
  return {
    https,
    webcal,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent(CALENDAR_NAME)}`,
  }
}

/** Escapes a text value (RFC 5545, 3.3.11). */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

/** Folds a line at 75 bytes; continuation lines start with a space (RFC 5545, 3.1). */
function foldLine(line: string): string {
  const encoder = new TextEncoder()
  const parts: string[] = []
  let current = ''
  let bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    // Continuation lines carry one extra byte for the leading space.
    const limit = parts.length === 0 ? 75 : 74
    if (bytes + size > limit) {
      parts.push(current)
      current = ''
      bytes = 0
    }
    current += char
    bytes += size
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/** 2026-10-15T17:00:00.000Z → 20261015T170000Z */
function utcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
}

/** Builds the iCalendar file from events. Pure, so it can be tested without a database. */
export function buildCalendar(
  events: Event[],
  locale: AppLocale,
  { base = serverUrl(), now = new Date() }: { base?: string; now?: Date } = {},
): string {
  const host = new URL(base).hostname
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//St. Gallen Business Review//Speaker Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(CALENDAR_NAME)}`,
    'X-WR-TIMEZONE:Europe/Zurich',
    // How often calendar apps should fetch the feed again (they may ignore it).
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ]
  for (const event of events) {
    const speaker = typeof event.speaker === 'object' ? event.speaker : null
    const start = new Date(event.startsAt)
    const end = new Date(start.getTime() + EVENT_DURATION_MINUTES * 60000)
    const url = `${base}/${locale}/events/${event.slug}`
    const about = [speaker?.name, speaker?.role, speaker?.organization].filter(Boolean).join(', ')
    const summary = event.title || speaker?.name || event.slug
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.slug}@${host}`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${utcStamp(start)}`,
      `DTEND:${utcStamp(end)}`,
      `SUMMARY:${escapeText(`SGBR Speaker Event: ${summary}`)}`,
      ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
      `DESCRIPTION:${escapeText([about, url].filter(Boolean).join('\n\n'))}`,
      `URL:${url}`,
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** All published events, past and upcoming, in the given language. */
export async function buildEventsCalendar(payload: Payload, locale: AppLocale): Promise<string> {
  const events = await payload.find({
    collection: 'events',
    locale,
    overrideAccess: false,
    sort: 'startsAt',
    limit: 500,
    depth: 1,
  })
  return buildCalendar(events.docs as Event[], locale)
}
