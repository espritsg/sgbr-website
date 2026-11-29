/**
 * The page where a logged-in user allows an AI app to work with their account
 * (/oauth/authorize, docs/mcp.md). Plain HTML, no React: it is a single form.
 */
import { roleLabels, type Role } from '@/access/roles'

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** No framing (clickjacking), no caching, no referrer with the code in it. */
const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
}

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} – SGBR</title>
<style>
  :root { color-scheme: light dark; --bg: #f5f4f0; --card: #fff; --text: #1a1a1a; --muted: #5c5c5c; --line: #dedbd2; --accent: #8a1c1c; }
  @media (prefers-color-scheme: dark) { :root { --bg: #151515; --card: #1f1f1f; --text: #eee; --muted: #a8a8a8; --line: #333; --accent: #e0726f; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 16px; background: var(--bg); color: var(--text); font: 16px/1.5 system-ui, -apple-system, sans-serif; }
  main { width: 100%; max-width: 440px; background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 28px; }
  img { height: 40px; width: 40px; }
  h1 { font-size: 1.3rem; margin: 16px 0 8px; }
  p { margin: 0 0 12px; color: var(--muted); }
  strong { color: var(--text); }
  ul { margin: 0 0 20px; padding-left: 20px; color: var(--muted); }
  .actions { display: flex; gap: 12px; flex-wrap: wrap; }
  button { flex: 1; font: inherit; font-weight: 600; padding: 11px 16px; border-radius: 8px; cursor: pointer; border: 1px solid var(--line); background: transparent; color: var(--text); }
  button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .small { font-size: 0.85rem; margin-top: 16px; }
</style>
</head>
<body><main><img src="/icon.png" alt="">${body}</main></body>
</html>`
}

export function consentPage(input: {
  appName: string
  appHost: string
  userName: string
  role: Role
  formFields: Record<string, string>
}): Response {
  const hidden = Object.entries(input.formFields)
    .map(
      ([name, value]) =>
        `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`,
    )
    .join('')
  const role = roleLabels[input.role].de
  const body = `
<h1>${escapeHtml(input.appName)} möchte auf die SGBR-Website zugreifen</h1>
<p>Angemeldet als <strong>${escapeHtml(input.userName)}</strong> (${escapeHtml(role)}).</p>
<p>Die App kann dann mit deinem Konto:</p>
<ul>
  <li>alles lesen, was du im Admin siehst,</li>
  <li>alles anlegen und ändern, was deine Rolle erlaubt, auch Header, Footer und Seiten.</li>
</ul>
<form method="post" action="/oauth/authorize">
  ${hidden}
  <div class="actions">
    <button type="submit" name="decision" value="deny">Abbrechen</button>
    <button type="submit" name="decision" value="allow" class="primary">Erlauben</button>
  </div>
</form>
<p class="small">Die App kehrt danach zu <strong>${escapeHtml(input.appHost)}</strong> zurück. Trennen kannst du sie jederzeit im Admin unter Einstellungen → KI-Verbindungen.</p>`
  return new Response(layout('Zugriff erlauben', body), { status: 200, headers: PAGE_HEADERS })
}

export function errorPage(message: string, status = 400): Response {
  const body = `<h1>Verbindung nicht möglich</h1><p>${escapeHtml(message)}</p><p>Bitte in der App die Verbindung neu starten.</p>`
  return new Response(layout('Fehler', body), { status, headers: PAGE_HEADERS })
}
