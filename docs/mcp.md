---
description: KI-Apps (Claude, ChatGPT) über MCP mit dem normalen Admin-Login verbinden, OAuth-Ablauf, Rechte, Technik
aktualisiert: 2026-11-29
---

# MCP: KI-Apps mit dem Admin verbinden

Über `/api/mcp` können KI-Apps wie Claude oder ChatGPT die Inhalte der Website lesen und bearbeiten. Angemeldet wird mit dem **normalen Admin-Konto**, ohne API-Key ([ADR 0023](entscheidungen/0023-mcp-oauth.md)).

## Für Benutzer

1. In der App einen eigenen Connector hinzufügen. In Claude: Einstellungen → Connectors → „Custom Connector hinzufügen“. Adresse: `<NEXT_PUBLIC_SERVER_URL>/api/mcp`, zum Beispiel `https://stgallenbusinessreview.com/api/mcp`.
2. Die App öffnet die Website. Wer nicht eingeloggt ist, sieht zuerst den Admin-Login.
3. Seite „… möchte auf die SGBR-Website zugreifen“ → **Erlauben**.

Trennen: im Admin unter Einstellungen → **KI-Verbindungen** den Eintrag löschen. Jeder sieht und trennt seine eigenen Verbindungen, der Admin alle.

## Rechte

- Die App arbeitet **als der angemeldete Benutzer**, mit genau den Rechten seiner Rolle ([rollen.md](rollen.md)). Jede Anfrage läuft durch die Regeln in `src/access/` (`overrideAccess: false`).
- Angeboten werden alle Collections und Globals des Admins: Artikel, Personen, Ausgaben, Events, Themen, Team, Seiten, Medien, Newsletter, Formulare, Einsendungen, Weiterleitungen, Startseite, Header, Footer, Website-Einstellungen. Pro Benutzer erscheinen nur die Werkzeuge, die seine Rolle darf (z. B. Editor: kein Löschen, kein Header).
- **Nicht** über MCP: Benutzer, Bewerbungsdateien, Newsletter-Versand, Suchindex, Exporte, interne Tabellen.
- Die App bekommt die Anweisung, Inhalte als Entwurf zu speichern und vor dem Löschen nachzufragen. Das ist eine Bitte an die KI, keine technische Sperre: Wer veröffentlichen und löschen darf, kann das auch über die App.
- Einsendungen enthalten Personendaten. Wer sie über eine KI-App liest, gibt sie an den Anbieter der App weiter.

## Ablauf (OAuth 2.1)

| Schritt | Adresse | Datei |
| --- | --- | --- |
| Anfrage ohne Token → `401` mit `WWW-Authenticate: Bearer resource_metadata=…` | `/api/mcp` | `src/lib/mcp/access.ts` |
| Welcher Login gilt (RFC 9728) | `/.well-known/oauth-protected-resource[/api/mcp]` | `src/app/(oauth)/.well-known/` |
| Endpunkte des Logins (RFC 8414) | `/.well-known/oauth-authorization-server` | `src/app/(oauth)/.well-known/` |
| App registriert sich (RFC 7591) | `POST /oauth/register` | `src/app/(oauth)/oauth/register` |
| Login und Erlauben | `/oauth/authorize` | `src/app/(oauth)/oauth/authorize` |
| Code → Tokens, Token erneuern | `POST /oauth/token` | `src/app/(oauth)/oauth/token` |

- **Registrierung ohne Datenbank:** Die `client_id` enthält Name und Rücksprung-Adressen der App und eine Signatur mit `PAYLOAD_SECRET`; das Client-Secret wird daraus abgeleitet. Registrieren schreibt nichts.
- **PKCE (S256) ist Pflicht.** Rücksprung-Adressen nur `https`, `http` auf localhost oder App-Schemata (`cursor://`).
- **Tokens:** Access-Token 1 Stunde, Refresh-Token 90 Tage, wird bei jeder Erneuerung ersetzt. Code 5 Minuten, nur einmal gültig. Gespeichert werden nur Hashes in `mcp-connections`.
- **Login:** `/oauth/authorize` prüft das Payload-Cookie. Ohne Login geht es zu `/admin/login?redirect=…` und danach zurück. Das Formular „Erlauben“ ist an Benutzer und Anfrage gebunden (Signatur, 30 Minuten), prüft `Origin` und darf nicht in einem Frame laufen. Die Seite sieht aus wie der Admin-Login (hell/dunkel aus dem Cookie `payload-theme`). `Referrer-Policy` muss `same-origin` bleiben: bei `no-referrer` sendet der Browser `Origin: null`, und Payload ignoriert dann das Login-Cookie.
- **MCP-Plugin:** `@payloadcms/plugin-mcp` mit `overrideAuth` (`src/lib/mcp/access.ts`): Token → Benutzer → Werkzeuge aus `getAccessResults`, also dieselben Rechte wie im Admin. Die API-Keys des Plugins werden nicht benutzt; ihre Collection bleibt im Schema (das Plugin legt sie immer an), ist aber versteckt und kann nicht befüllt werden.
- Der tägliche Job löscht abgelaufene Verbindungen, nie eingelöste Codes und Verbindungen gelöschter Benutzer.

## Betrieb

- `MCP_ENABLED=false` schaltet `/api/mcp` ab, Standard ist an ([deployment.md](deployment.md)).
- Die Adressen kommen aus `NEXT_PUBLIC_SERVER_URL`. **Ändert sie sich (Livegang auf die eigene Domain), müssen alle die App neu verbinden**, mit der neuen Adresse.
- Preview-Deployments: Login funktioniert nur, wenn `NEXT_PUBLIC_SERVER_URL` auf die Preview-Adresse zeigt.
- Tests: `tests/unit/mcp-oauth.test.ts`, `tests/int/access-mcp.test.ts`.
