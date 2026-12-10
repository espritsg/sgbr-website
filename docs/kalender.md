---
description: Kalender-Feed (iCalendar) der Speaker Events zum Abonnieren in Apple, Google und Outlook
aktualisiert: 2026-12-10
---

# Kalender abonnieren

Besucher können alle Speaker Events in ihrem eigenen Kalender abonnieren. Neue und geänderte Events erscheinen dort von selbst. Vorbild: aim-club.ch.

## Feed

- Adresse: `/{l}/events/calendar.ics` (`/en/…` und `/de/…`), Format iCalendar (`text/calendar`).
- Inhalt: alle veröffentlichten Events, vergangene und kommende. Entwürfe nie.
- Pro Event: Titel «SGBR Speaker Event: {Titel oder Name des Speakers}», Beginn, Ort, Speaker mit Funktion, Link zur Eventseite.
- **Ende:** Events haben im CMS keine Endzeit. Der Feed setzt 90 Minuten (`EVENT_DURATION_MINUTES`).
- Die `UID` ist `{slug}@{domain}`. Ändert die Redaktion Datum oder Ort, aktualisiert der Kalender den Eintrag. Ändert sie den Slug, entsteht ein neuer Eintrag.
- Cache am CDN: 10 Minuten. Wie oft ein Kalender neu lädt, bestimmt die App selbst (Apple je nach Einstellung, Google oft erst nach 12 bis 24 Stunden).

## Auf der Website

Knopf «Kalender abonnieren» oben auf `/{l}/events`, rechts neben der Überschrift (auf dem Handy darunter). Er öffnet einen Dialog mit:

| Auswahl                         | Link                                                     |
| ------------------------------- | -------------------------------------------------------- |
| Apple Kalender oder Outlook-App | `webcal://…/calendar.ics`                                |
| Google Kalender                 | `https://calendar.google.com/calendar/r?cid=webcal://…`  |
| Outlook im Web (Microsoft 365)  | `https://outlook.office.com/calendar/0/addfromweb?url=…` |
| Anderer Kalender                | Adresse zum Kopieren                                     |
| Kalenderdatei herunterladen     | einmaliger Stand, ohne Aktualisierung                    |

`/{l}/events#subscribe-calendar` öffnet den Dialog direkt (zum Teilen in Newsletter oder Instagram). Der Footer verlinkt so in der Spalte «Folgen» unter den Social Links auf «Kalender abonnieren» (fest im Code, nicht im CMS).

Google und Outlook im Web holen den Feed von ihren Servern. Das geht nur mit der öffentlichen Adresse (`NEXT_PUBLIC_SERVER_URL`), nicht lokal und nicht mit einer Vercel-Vorschau hinter Login.

## Code

- `src/lib/feeds/calendar.ts`: baut die Datei und die Links. Tests: `tests/unit/calendar.test.ts`, `tests/int/calendar.test.ts` (Entwürfe erscheinen nie).
- `src/app/(frontend)/[locale]/events/calendar.ics/route.ts`: Route.
- `src/components/events/CalendarSubscribe.tsx`: Knopf und Dialog. Texte unter `events.calendar` in `src/i18n/messages/`.
