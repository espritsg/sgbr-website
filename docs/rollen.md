---
description: Spec Benutzerrollen und Zugriffsrechte im Payload-Admin der SGBR-Website (Admin, Editorial Board, Editors, Advisory Board)
aktualisiert: 2026-11-29
---

# Rollen und Rechte

Entschieden 2026-11-22. Feld `role` in `users`, genau eine Rolle pro Person.

| Rolle | Wer | Kurz |
| --- | --- | --- |
| `admin` | technische Betreuung | darf alles |
| `board` | Editorial Board (Editor-in-Chief, Co-Editors) | Inhalte veröffentlichen, Newsletter senden |
| `editor` | neue Redaktionsmitglieder | Entwürfe schreiben, nicht veröffentlichen |
| `advisory` | Advisory Board, ehemalige | nur lesen |

## Rechte

| Bereich | admin | board | editor | advisory |
| --- | --- | --- | --- | --- |
| Inhalte (Artikel, Personen, Topics, Ausgaben, Events, Team, Seiten, Medien, Newsletter-Texte) | alles | alles inkl. veröffentlichen und löschen | anlegen, ändern, nur als Entwurf | lesen |
| Globals (Header, Footer, Startseite) | alles | ändern | lesen | lesen |
| Newsletter senden | ja | ja | nur Testversand | nein |
| Abonnenten (in Resend, nicht im Admin) | Resend-Login | Resend-Login | kein Zugriff | kein Zugriff |
| Formulare bauen | ja | ja | nein | nein |
| Einsendungen und Bewerbungs-Dateien | alles | lesen, exportieren | kein Zugriff | kein Zugriff |
| Weiterleitungen | ja | ja | nein | nein |
| `site-settings` | ja | lesen | nein | nein |
| Benutzer | anlegen, ändern, löschen | nur sich selbst | nur sich selbst | nur sich selbst |
| KI-Verbindungen (MCP) | alle sehen, trennen | eigene | eigene | eigene |

- Benutzer legt nur der Admin an (entschieden 2026-11-22). Niemand ausser dem Admin kann seine eigene Rolle ändern.
- Editors: Der Button „Veröffentlichen“ darf gar nicht erscheinen, nicht nur beim Speichern scheitern. Geplantes Veröffentlichen ebenfalls gesperrt.
- Öffentlich (ohne Login): nur veröffentlichte Inhalte lesen; Einsendungen nur anlegen (über die Formulare), Newsletter-Anmeldung über den Bestätigungslink.
- Semesterwechsel: Admin setzt Ausscheidende von `board` oder `editor` auf `advisory`.
- KI-Apps (Claude, ChatGPT) über MCP arbeiten mit genau diesen Rechten der angemeldeten Person ([mcp.md](mcp.md)).
- Zugriffsregeln zentral in einer Datei definieren und mit Tests abdecken, damit spätere Änderungen nichts aufreissen.

## Umsetzung

- Alle Regeln stehen in `src/access/permissions.ts` (CRUD) und `src/access/actions.ts` (Newsletter senden, Testversand, Mail-Vorschau). Rollen in `src/access/roles.ts`.
- Tests: `tests/int/access.test.ts` und `tests/int/access-mcp.test.ts` (KI-Verbindungen, Werkzeuge pro Rolle) prüfen die Tabelle oben für jede Rolle und für Besucher ohne Login.
- **Kein Veröffentlichen für Editors:** Die Update-Regel lehnt `_status: 'published'` für Editors ab. Payload fragt genau diese Regel ab, um den Button „Veröffentlichen“ und „Veröffentlichung planen“ anzuzeigen. Beide erscheinen für Editors daher gar nicht. Der geplante Job läuft mit den Rechten der Person, die geplant hat.
- **Medien** haben keine Entwürfe: Editors laden Dateien hoch und ändern sie, löschen dürfen nur Admin und Board.
- **Newsletter:** Status, Versandzeit und Broadcast-IDs setzt nur das System. `scheduledFor` (geplanter Versand) dürfen nur Admin und Board setzen.
- **Abonnenten** entstehen nur über den Bestätigungslink und liegen in Resend ([ADR 0021](entscheidungen/0021-resend-als-quelle.md)). Zugriff regelt das Team in Resend.
- **Site-Settings:** Die Website liest sie serverseitig über die Local API. Über die API lesen sie nur Admin und Board.
- **Benutzer:** Der allererste Benutzer (`/admin/create-first-user`) wird automatisch Admin. Neue Benutzer starten als `advisory`, bis der Admin eine Rolle setzt.
- **Hintergrund-Jobs** starten dürfen der Admin und der Vercel Cron (Header `Authorization: Bearer $CRON_SECRET`).
