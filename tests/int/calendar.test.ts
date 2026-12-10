/** Calendar feed of the speaker events (docs/kalender.md): only published events. */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { buildEventsCalendar } from '@/lib/feeds/calendar'

import { getTestPayload } from '../helpers/payload'

let payload: Payload

beforeAll(async () => {
  payload = await getTestPayload()
  const speaker = await payload.create({
    collection: 'people',
    data: {
      name: 'Dr. Calendar Speaker',
      slug: 'calendar-speaker',
      role: 'CFO',
      organization: 'Calendar AG',
      _status: 'published',
    },
  })
  const event = (slug: string, startsAt: string, status: 'published' | 'draft') =>
    payload.create({
      collection: 'events',
      draft: status === 'draft',
      data: {
        slug,
        speaker: speaker.id,
        startsAt,
        language: 'de',
        location: 'HSG',
        _status: status,
      },
    })
  await event('calendar-upcoming', '2099-10-15T17:00:00.000Z', 'published')
  await event('calendar-past', '2020-03-01T18:00:00.000Z', 'published')
  await event('calendar-draft', '2099-11-01T17:00:00.000Z', 'draft')
})

describe('buildEventsCalendar', () => {
  it('lists published events, past and upcoming, with the speaker', async () => {
    const ics = (await buildEventsCalendar(payload, 'de')).replace(/\r\n /g, '')
    expect(ics).toContain('UID:calendar-upcoming@')
    expect(ics).toContain('UID:calendar-past@')
    expect(ics).toContain('SUMMARY:SGBR Speaker Event: Dr. Calendar Speaker')
    expect(ics).toContain('DTSTART:20991015T170000Z')
    expect(ics).toContain('DESCRIPTION:Dr. Calendar Speaker\\, CFO\\, Calendar AG\\n\\n')
    expect(ics).toContain('/de/events/calendar-upcoming')
  })

  it('never lists drafts', async () => {
    expect(await buildEventsCalendar(payload, 'en')).not.toContain('calendar-draft')
  })
})
