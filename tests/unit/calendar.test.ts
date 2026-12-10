import { describe, expect, it } from 'vitest'

import { buildCalendar, calendarLinks } from '@/lib/feeds/calendar'
import type { Event } from '@/payload-types'

const event = (overrides: Partial<Event>): Event =>
  ({
    id: 1,
    slug: 'weimer',
    startsAt: '2026-10-15T17:00:00.000Z',
    language: 'en',
    speaker: { id: 1, name: 'Wolfram Weimer', role: 'Publisher', organization: 'Weimer Media' },
    ...overrides,
  }) as Event

const options = { base: 'https://example.org', now: new Date('2026-12-10T09:00:00.000Z') }

describe('buildCalendar', () => {
  it('writes one VEVENT per event with UTC times and a link to the event page', () => {
    const ics = buildCalendar([event({ location: 'SQUARE, HSG' })], 'de', options)
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('X-WR-CALNAME:SGBR Speaker Events\r\n')
    expect(ics).toContain('UID:weimer@example.org\r\n')
    expect(ics).toContain('DTSTAMP:20261210T090000Z\r\n')
    expect(ics).toContain('DTSTART:20261015T170000Z\r\n')
    // No end time in the CMS: 90 minutes.
    expect(ics).toContain('DTEND:20261015T183000Z\r\n')
    expect(ics).toContain('SUMMARY:SGBR Speaker Event: Wolfram Weimer\r\n')
    expect(ics).toContain('LOCATION:SQUARE\\, HSG\r\n')
    expect(ics).toContain('URL:https://example.org/de/events/weimer\r\n')
  })

  it('uses the event title if there is one and leaves out an empty location', () => {
    const ics = buildCalendar([event({ title: 'Media; power\nand money' })], 'en', options)
    expect(ics).toContain('SUMMARY:SGBR Speaker Event: Media\\; power\\nand money\r\n')
    expect(ics).not.toContain('LOCATION')
  })

  it('folds long lines at 75 bytes', () => {
    const ics = buildCalendar(
      [event({ location: 'Universität St. Gallen '.repeat(8) })],
      'en',
      options,
    )
    const encoder = new TextEncoder()
    for (const line of ics.split('\r\n'))
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75)
    const unfolded = ics.replace(/\r\n /g, '')
    expect(unfolded).toContain(`LOCATION:${'Universität St. Gallen '.repeat(8)}\r\n`)
  })

  it('is a valid empty calendar without events', () => {
    const ics = buildCalendar([], 'en', options)
    expect(ics).not.toContain('VEVENT')
    expect(ics).toContain('END:VCALENDAR')
  })
})

describe('calendarLinks', () => {
  it('builds absolute subscribe links per app', () => {
    const links = calendarLinks('de', 'https://example.org')
    expect(links.https).toBe('https://example.org/de/events/calendar.ics')
    expect(links.webcal).toBe('webcal://example.org/de/events/calendar.ics')
    expect(links.google).toBe(
      'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fexample.org%2Fde%2Fevents%2Fcalendar.ics',
    )
    expect(links.outlook).toContain(
      'addfromweb?url=https%3A%2F%2Fexample.org%2Fde%2Fevents%2Fcalendar.ics&name=SGBR',
    )
  })
})
