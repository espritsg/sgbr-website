---
description: Bilder ohne Vercel-Bildoptimierung ausliefern, weil das Hobby-Kontingent aufgebraucht war und Payload die Grössen schon erzeugt
---

# 0024: Ohne Bildoptimierung von Vercel

- Datum: 2026-12-01
- Status: angenommen

## Kontext

`next/image` liess jedes Bild von Vercel umrechnen (Format, Breite). Vercel Hobby erlaubt dafür nur ein kleines Kontingent pro Monat; ist es aufgebraucht, liefert Vercel bis zum Monatswechsel keine neuen Bilder mehr aus, die Website zeigte leere Stellen. Vercel Pro (20 $/Monat) ist nicht gewünscht ([ADR 0022](0022-cloudflare-r2.md)).

## Entscheidung

- `images.unoptimized: true` in `next.config.ts`. `<MediaImage>` gibt weiter eine von Payload beim Upload erzeugte Grösse an (`thumbnail` 400, `card` 800, `hero` 1600, `og` 1200 px), der Browser lädt diese direkt aus R2.

## Folgen

- Bilder hängen nicht mehr an einem Monatslimit von Vercel.
- Kein automatisches WebP/AVIF und keine Zwischengrössen pro Bildschirmbreite: Bilder sind etwas grösser, ein Handy lädt z. B. das 1600er-`hero`. Möglich später: WebP über `formatOptions` in der Media-Collection (gilt für neue Uploads, alte Grössen müssten neu erzeugt werden).
- Jeder Besucher holt die Bilder direkt von `R2_PUBLIC_URL`. Die `r2.dev`-Adresse wird von Cloudflare gedrosselt; eine eigene Adresse mit Cloudflare-Cache (z. B. `files.stgallenbusinessreview.com`) sollte bald eingerichtet werden, Umstellen ist nur `R2_PUBLIC_URL`.
