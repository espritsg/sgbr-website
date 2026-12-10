# Changelog

Alle wichtigen Änderungen an diesem Projekt. Format nach [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionen nach [Semantic Versioning](https://semver.org/lang/de/).

## [Unveröffentlicht]

### Behoben (2026-12-10, Kalender abonnieren)

- Footer-Link «Kalender abonnieren»: Er öffnete den Dialog nicht und hängte bei jedem Klick ein weiteres `#subscribe-calendar` an die Adresse. Jetzt ein normaler Link, der den Dialog öffnet.

### Geändert (2026-12-10, Kalender abonnieren)

- Der Knopf «Kalender abonnieren» steht rechts neben der Überschrift «Speaker Events» statt darunter (auf dem Handy weiterhin darunter).
- Footer: In der Spalte «Folgen» steht unter den Social Links neu «Kalender abonnieren». Der Link öffnet den Dialog auf der Events-Seite.

### Hinzugefügt (2026-12-10, Kalender abonnieren)

- Speaker Events lassen sich im eigenen Kalender abonnieren: Knopf «Kalender abonnieren» auf `/{l}/events` mit Links für Apple Kalender, Google Kalender und Outlook, Adresse zum Kopieren und Datei zum Herunterladen. Feed unter `/{l}/events/calendar.ics` ([docs/kalender.md](docs/kalender.md)). Events haben keine Endzeit, der Feed setzt 90 Minuten.

### Geändert (2026-12-06, Seitentitel)

- Seiten aus `pages`: Der Titel steht nur noch in der schmalen Textspalte, wenn die Seite mit Text beginnt. Beginnt sie mit einem breiten Block (z. B. Team-Raster auf «About»), steht er linksbündig auf voller Inhaltsbreite wie die Rubrik-Überschriften.

### Behoben (2026-12-01, Bilder)

- Bilder fehlten, weil das monatliche Kontingent der Bildoptimierung von Vercel (Hobby) aufgebraucht war. `next/image` optimiert nicht mehr (`images.unoptimized`), ausgeliefert werden direkt die von Payload erzeugten Grössen (`thumbnail`, `card`, `hero`, `og`) aus R2 ([ADR 0024](docs/entscheidungen/0024-ohne-bildoptimierung.md)).

### Behoben (2026-11-29, KI-Apps verbinden)

- „Erlauben“ beim Verbinden einer KI-App meldete immer „Die Anfrage ist abgelaufen“: Die Seite schickte wegen `Referrer-Policy: no-referrer` beim Absenden `Origin: null`, und Payload ignorierte deshalb das Login-Cookie. Jetzt `same-origin`. Fehlender Login und abgelaufene Anfrage haben getrennte Meldungen.
- Die Seite „Erlauben“ sieht jetzt aus wie der Admin-Login (Farben, Schrift, Knöpfe, SGBR-Logo, hell/dunkel nach Admin-Einstellung).

### Hinzugefügt (2026-11-29, KI-Apps mit Admin-Login)

- MCP: Claude, ChatGPT und andere KI-Apps lassen sich als eigener Connector mit `<Website>/api/mcp` verbinden. Angemeldet wird mit dem normalen Admin-Konto (OAuth 2.1 mit PKCE, Seite „Erlauben“), ohne API-Key ([docs/mcp.md](docs/mcp.md), [ADR 0023](docs/entscheidungen/0023-mcp-oauth.md)).
- Die App arbeitet mit den Rechten der angemeldeten Person, für alle Collections und Globals des Admins (auch Seiten, Header, Footer, Startseite), ausser Benutzern und internen Tabellen.
- Neue Collection `mcp-connections` (Einstellungen → KI-Verbindungen): jeder sieht und trennt seine Verbindungen, der Admin alle. Der tägliche Job räumt abgelaufene auf.
- MCP ist jetzt standardmässig an (`MCP_ENABLED=false` schaltet ab). Die MCP-API-Keys sind versteckt und werden nicht mehr benutzt.

### Geändert (2026-11-29, Header auf dem Handy)

- Header: Auf dem Handy steht links oben jetzt das Datum (mit kurzem Monatsnamen), damit die Zeile neben Suche, Sprache, Darstellung und Menü nicht leer wirkt.

### Geändert (2026-11-28, vergangene Events)

- Speaker Events: Auf den Eventkarten (Startseite, Eventseite) ist das Firmenlogo bei vergangenen Events ausgegraut (schwarz-weiss und blasser), damit sie sich klar von kommenden abheben.

### Geändert (2026-11-28, Event-Rückblick)

- Speaker Events: Der Rückblick steht jetzt in der Inhaltsspalte neben der Speaker-Karte statt über die ganze Breite. Statt Slideshow mit Pfeilen erscheinen die Kapitel untereinander beim Scrollen wie auf der alten Seite: der Text blendet ein (das Foto steht fest und zoomt nur beim Darüberfahren); links füllt sich eine Fortschrittslinie. Ohne JavaScript oder bei „Bewegung reduzieren“ ist alles sofort sichtbar. Fotos öffnen sich per Klick in voller Grösse.

### Geändert (2026-11-28, Newsletter auf dem Handy)

- Newsletter: Block „Abschnitt mit Bild“ mit Bild links ist jetzt ein flexibles Zweispalten-Layout. Am Computer bleibt das Bild links neben dem Text, auf dem Handy steht es in voller Breite über dem Text (wie bei MailPoet). Die Spalten brechen auch ohne Media Queries um; Outlook für Windows bekommt per bedingtem Kommentar eine Tabelle.

### Geändert (2026-11-27, Rückmeldung des Boards)

- Speaker Events: Rückblick mit Titel, Einleitung und Kapiteln (Foto, Überschrift, Text) als Slideshow auf der Eventseite, bei vergangenen Events direkt unter dem Kopf. Neue Felder `recapTitle`, `recapIntro`, `recapChapters`; `gallery` heisst im Admin „Weitere Fotos“.
- About-Seite: E-Mail und LinkedIn pro Teammitglied (neue Felder `email`, `linkedin`), als Icons unter dem Namen; Silhouette statt Initialen, wenn ein Foto fehlt.
- Footer: kein RSS-Link mehr (der Feed `/{l}/feed.xml` bleibt).
- Artikel: Fotos in der Personenbox unscharf, weil das quer zugeschnittene 400×300-Vorschaubild verwendet wurde; jetzt Grösse `card`. Speaker-Foto auf der Eventseite in doppelter Auflösung.
- Newsletter: Einleitung mit Absätzen und Zeilenumbrüchen; Blöcke „Abschnitt mit Bild“ und „Artikel“ im Text (Mail und Archivseite); weitere Artikel am Ende nur noch mit einem Link statt zusätzlich einem Button; Social Links im Fuss der Mail. Rich-Text-Formatierung der Mail überschreibt keine vorhandenen Stile mehr.
- Personen: Feld `bioNeedsReview` für übersetzte englische Kurzbiografien; `npm run bios -- export|apply`.
- Neu: `npm run sync:old-site` holt neue Artikel, Event-Beschreibungen und -Rückblicke sowie Team-Kontakte von der alten Seite, ohne Bestehendes zu überschreiben ([migration.md](docs/migration.md#abgleich-mit-der-alten-seite-solange-sie-live-ist)).
- Migration `board_rueckmeldung` (nur neue Spalten und Tabellen).

### Geändert (2026-11-25, Dateispeicher Cloudflare R2)

- Ausgaben-Feed für espritsg.ch: `description` ist wieder die Beschreibung wie im alten Feed, die Unterzeile nur noch als Ersatz.
- `check:redirects` prüft mit `CHECK_BYPASS` auch eine Vorschau hinter dem Vercel-Login.
- Schema-Push nur noch bei lokaler Datenbank: Skripte gegen die Produktions-Datenbank markierten sie sonst als „Dev-Modus“, und der Vercel-Build brach bei `payload migrate` ab.
- Bilder, Ausgaben-PDFs und Lebensläufe liegen in Cloudflare R2 statt Vercel Blob ([ADR 0022](docs/entscheidungen/0022-cloudflare-r2.md)): Vercel Blob Hobby sperrt bei Überschreitung (1 GB, 2000 Uploads/Monat) den ganzen Speicher. Paket `@payloadcms/storage-s3`, öffentlicher Bucket `sgbr-media`, privater Bucket `sgbr-privat`; eigener Blob-Adapter und `BLOB_*` entfallen, neu `R2_*`.

### Geändert (2026-11-25, finale Migration)

- Migration mit den echten Exporten geprobt und angepasst ([migration.md](docs/migration.md)): Originalnamen der Exporte, deutscher MailPoet-Export (globaler Status, Anmeldezeiten), leere und doppelte Entwürfe ausgelassen, doppelte WordPress-Konten einer Person zusammengeführt (mit Weiterleitung der alten Autoren-Adresse), technische Konten nicht als Person, Funktion aus dem Anzeigenamen ins Feld Rolle.
- Personenseiten prüfen bei unbekanntem Slug die Weiterleitungen aus dem Admin.
- Ausgaben überall gleich sortiert (Jahr, dann zuletzt angelegt); Reihenfolge innerhalb eines Jahres wie auf der alten Seite.
- Neu: `npm run summaries -- export|apply` für Zusammenfassungen ohne API-Key.
- Migration übernimmt nur verwendete Dateien; Ausgaben-PDFs im Original, optional komprimiert (`MIGRATION_COMPRESS_PDFS=1`). Neu: `npm run pdf:compress` zum Verkleinern neuer Ausgaben-PDFs.

### Geändert (2026-11-25, Dateispeicher)

- Vercel-Funktionen laufen in Frankfurt (`regions: ["fra1"]` in `vercel.json`), neben Datenbank und Dateien.
- Zwei Blob-Stores, weil Vercel öffentlich/privat pro Store festlegt: Bilder im öffentlichen (`BLOB_READ_WRITE_TOKEN`), Lebensläufe im privaten (`BLOB_PRIVATE_READ_WRITE_TOKEN`, neu). Fehlt der private Token auf Vercel, bricht der Build mit Hinweis ab ([ADR 0012](docs/entscheidungen/0012-bewerbungsdateien.md)).

### Geändert (2026-11-25, Newsletter mit Resend als Quelle)

- Abonnenten liegen nur noch in Resend ([ADR 0021](docs/entscheidungen/0021-resend-als-quelle.md)): Kontakte mit Sprache, Quelle und Einwilligungszeit, ein Segment pro Sprache, ein Topic pro Interesse. Collections `subscribers` und `newsletter-deliveries` entfernt (Migrationen `newsletter_ohne_abonnenten`, `resend_broadcasts`).
- Double-Opt-in ohne gespeicherte Anmeldungen: verschlüsselter Bestätigungslink, 7 Tage gültig; erst der Klick legt den Kontakt in Resend an.
- Newsletter gehen als Resend-Broadcasts raus (einer pro Sprache, erst Entwurf, dann senden, nie doppelt); „Erneut senden“ nach Fehlern. Statt Versandfortschritt zeigt der Newsletter die Broadcast-IDs.
- Abmelden und Einstellungen über die Seite von Resend; eigene Einstellungsseite, Abmelde-Endpunkte, Bounce-Webhook, Selbstaufruf und Löschjob für Unbestätigte entfallen, ebenso `RESEND_WEBHOOK_SECRET`.
- Neu: `npm run resend:setup` und die Variablen `RESEND_SEGMENT_EN`, `RESEND_SEGMENT_DE`, `RESEND_TOPIC_NEWSLETTER`, `RESEND_TOPIC_EVENTS`. MailPoet-Import der finalen Migration schreibt nach Resend.
- Lokal ohne `RESEND_API_KEY` ersetzt `.mail-preview/audience.json` Resend.
- Code liegt jetzt im GitHub-Repo `espritsg/sgbr-website`.

### Geändert (2026-11-24)

- Artikel: Lesefortschritt als Linie an der Unterkante der Kopfleiste beim Scrollen.
- Personenseite: Beschreibung nutzt die ganze Breite neben dem Foto.
- Startseite: Gibt es weniger als drei kommende Speaker Events, füllen die letzten vergangenen die Reihe auf (markiert als „Vergangenes Event“ mit Jahr).

### Geändert (2026-11-23, Admin und Mails)

- Admin: SGBR-Logo auf der Anmeldeseite, SGBR-Zeichen im Menü und als Favicon; Mail-Vorschau zusätzlich als Karte im Dashboard.
- Eine Mail-Vorlage im SGBR-Stil (Logo als PNG, eckig, Navy, dunkler Fuss) für Newsletter, Anmeldebestätigung und jetzt auch Formular-Mails.
- Börsenkurse: auf grossen Bildschirmen über die ganze Breite verteilt, bei wenig Platz langsame Laufschrift, immer weich ausgeblendet an beiden Rändern; Datum mit kurzem Wochentag.
- Admin-Zeichen im Menü ist das Favicon und wird nicht mehr abgeschnitten.

### Geändert (2026-11-23, dritte Runde)

- Börsenkurse im Kopf zwischen Datum und Werkzeugen wie auf der alten Seite (S&P 500, DAX, Nikkei 225, Hang Seng, EUR/USD), neuer Endpunkt `/api/market` ([ADR 0020](docs/entscheidungen/0020-boersenkurse.md)).
- Eventseite: kein Bewerben-Button mehr im Kopf, nur noch unter dem Text.
- Themen: „Nach Unterthema filtern“ in eigener Zeile über den Unterthemen.
- Footer-Newsletter: Einwilligung so breit wie Feld und Button zusammen.
- Themen-Menü vereinfacht: kleines Dropdown mit den vier Haupt-Themen in der Schrift der Navigation.
- Eigene Auswahlfelder statt der Browser-Selects (Themenfilter, Formulare), Zahlenfelder ohne Pfeile.
- Börsenkurse: kräftigeres Grün, bleiben einzeilig und blenden rechts aus, wenn der Platz nicht reicht.
- Eventseite: Bewerbungsfrist unter dem Button.

### Geändert (2026-11-23, zweite Runde)

- Bewerbungen als Pop-up, Button im Kopf und unter dem Text der Eventseite; Link auf `#apply-form` öffnet das Formular direkt.
- Kommende Events als Karten nebeneinander, vergangene als Liste; Karten und Zeilen ganz klickbar.
- Themen und Unterthemen als gleiche Chips; Seitenzahlen ohne „Seite x von y“.
- Linien vereinheitlicht (schwarz nur im Masthead, 2 px nur über Rubriken, sonst grau), Newsletter-Block auf der Startseite entfernt (steht im Footer), Footer-Newsletter zentriert mit Abstand zwischen Feld und Button.
- Suche ohne das Browser-X, stattdessen „Leeren“; Menü-Drawer in derselben Schrift wie die Navigation.

### Geändert (2026-11-23, Feinschliff)

- Alle Icons aus Phosphor, Social Links mit Icons (LinkedIn, Instagram …), Hand-Cursor und Hover-Fläche auf allen Buttons, kein Hover-Effekt mehr am Logo.
- Suche: Schliessen nur als Icon, Treffer mit Icon der Art in Overlay und Suchseite gleich.
- Startseite: kleinere Titel, Event-Zeilen vertikal mittig mit Icons und Firmenlogo, gleich grosse Bilder bei den Themen, Newsletter-Band zentriert, Footer mit eigener Newsletter-Zeile.
- Übersichtsseiten ohne Beschreibungstext und ohne doppelte Linien.
- Themen: Übersicht und Themenseiten im selben Aufbau mit Suche, Filter nach Art und Themen-Chips mit Anzahl.
- Seitenzahlen: höchstens fünf, mit Pfeilen.
- Eventseite: Logo im Kopf, Infozeile mit Icons, Bewerben-Button; neues Feld „Bewerbung für“ (Dinner oder Talk, Migration).
- Newsletter-Seite einspaltig und kürzer.
- Artikel: kleinerer Titel, Personenbox mittig ausgerichtet, alle Trennlinien gleich breit.

### Geändert (2026-11-23)

- Design überarbeitet: eckiges Zeitungsdesign, Source Serif 4 für Überschriften, SGBR-Logo, ein Komponentensystem (Artikel-Teaser, Event-Zeilen, Ausgaben), Startseite im Raster mit Spaltenlinien, Sticky-Header, Sprache als Dropdown, sanfte Animationen, Dark Mode ohne weisse Flächen.
- Suche mit Live-Vorschlägen im Overlay und Filtern auf der Suchseite.
- Formulare: einheitliche Felder, Semester als Auswahl, PDF-Upload mit Drag & Drop, Newsletter-Anmeldung mit Interessen-Kacheln.
- About- und Kontaktseite neu aufgebaut, Bildblock mit Option „volle Breite“ (Migration).
- Admin: SEO als eigener Reiter bei Artikeln, Seiten, Ausgaben, Events; Mail-Vorschau als „nur lokal“ benannt und erklärt.

### Hinzugefügt

- Grundgerüst mit Next.js 16, Payload 3.94, Postgres (Docker), Tailwind CSS 4 und next-intl (`/en`, `/de`).
- Admin-Oberfläche standardmässig auf Deutsch, Inhalte in Englisch und Deutsch mit gegenseitigem Fallback.
- Datenmodell: Artikel, Personen, Themen, Ausgaben, Events, Team, Seiten, Medien, Newsletter, Abonnenten, Bewerbungsdateien, Globals (Startseite, Kopf, Fuss, Einstellungen).
- Plugins: SEO, Weiterleitungen, Suche, Form Builder (mit Datei-Upload und Aufbewahrungsfrist), Import/Export, MCP (standardmässig aus), Vercel Blob (öffentlich und privat).
- Vier Rollen mit zentralen Zugriffsregeln und Tests; Editors sehen keinen Veröffentlichen-Button.
- Dev-Import von der öffentlichen Website (`npm run import:dev`) mit Testdaten und je einem Benutzer pro Rolle.
- Gemeinsame Zuordnungslogik für Dev-Import und finale Migration, Kategorien-Zuordnung als Vorschlag.
- Frontend: Startseite nach HBR-Vorbild, Artikel, Themen, Ausgaben, Events, Personen, Seiten, Suche, 404; Hell/Dunkel; EN/DE-Umschalter.
- Live Preview, Admin-Leiste, Vorschau für Entwürfe; Datei-Route `/files/…` und Weiterleitung alter Upload-Links.
- Newsletter: Double-Opt-in, Einstellungen und Abmeldung ohne Login, One-Click-Abmeldung, Resend-Webhook, Versand in Paketen mit Idempotency-Keys und Fortsetzen, Testversand, geplanter Versand, verzögertes Archiv.
- Lokale Mail-Vorschau unter `/admin/mail-preview`.
- Formulare und Event-Bewerbungen: PDF-Upload in privaten Speicher, Honeypot, Rate-Limit, Zeitfenster am Event, automatische Löschung nach Frist.
- Weiterleitungen aller alten WordPress-URLs (308), Prüfskript `npm run check:redirects`.
- JSON-Feeds für espritsg.ch im alten Format mit Vertragstest.
- Sitemap, robots.txt, RSS pro Sprache, hreflang und canonical; Vercel Web Analytics; MCP (standardmässig aus).
- Hintergrund-Jobs: tägliche Wartung und geplantes Veröffentlichen über einen Vercel Cron, Protokoll im Admin, `npm run jobs`.
- Basis-Migration der Datenbank, Build für Vercel mit `payload migrate`, `vercel.json`.
- Finale Migration aus WordPress-Exporten (`npm run migrate:wp`): WXR, MailPoet, Redirection, Uploads; getestet mit synthetischer Beispieldatei.
- Weiterleitungen aus dem Admin (Plugin redirects) greifen für unbekannte Pfade.
- Dev-Import: Links werden bereinigt, fehlerhafte Artikel landen im Bericht statt den Lauf abzubrechen; alle 198 Artikel importierbar, alle 210 alten URLs der Sitemap enden bei 200.
- Doku in `docs/`, Regeln für Agents in `AGENTS.md`, CI mit Lint, Typecheck, Tests und Build.
