---
description: MCP mit OAuth und dem normalen Admin-Login statt API-Keys, Rechte wie im Admin, standardmässig an
---

# 0023: MCP mit OAuth und Admin-Login

- Datum: 2026-11-29
- Status: angenommen

## Kontext

Das Editorial Board soll Claude oder ChatGPT mit der Website verbinden können, ohne Technik. Das MCP-Plugin von Payload kennt nur API-Keys im Header. claude.ai und ChatGPT können als eigene Connectors aber nur OAuth (oder gar keine Anmeldung); ein fester Header geht in Claude nur in einer Beta für Organisationen und dann mit einem Key für alle.

## Entscheidung

- Die Website ist selbst der OAuth-Server (OAuth 2.1 mit PKCE, dynamische Registrierung, Metadaten nach RFC 8414 und 9728), so wie es die MCP-Spezifikation vorsieht. Angemeldet wird mit dem normalen Payload-Login.
- Das Plugin bekommt über `overrideAuth` den Benutzer zum Token. Werkzeuge und Rechte ergeben sich aus der Rolle, genau wie im Admin. Angeboten werden alle Collections und Globals des Admins ausser Benutzern und internen Tabellen.
- API-Keys fallen weg (Collection versteckt, nicht befüllbar). MCP ist standardmässig an; `MCP_ENABLED=false` schaltet es ab. Ersetzt die Entscheidung vom 2026-11-22 (eingebaut, aus, Keys nur für Entwürfe).
- Keine fremde Bibliothek und kein Gateway: der Ablauf ist klein (fünf Routen, eine Collection) und läuft mit denselben Rollen.

## Folgen

- Jede Person verbindet sich selbst, Änderungen laufen unter ihrem Konto, Trennen im Admin.
- Wer veröffentlichen und löschen darf, kann das auch über die KI. Die KI wird angewiesen, Entwürfe zu speichern und vor dem Löschen zu fragen; das ist keine technische Sperre.
- Ändert sich `NEXT_PUBLIC_SERVER_URL` (Livegang), müssen alle neu verbinden.
