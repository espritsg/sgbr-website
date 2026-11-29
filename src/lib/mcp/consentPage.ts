/**
 * The page where a logged-in user allows an AI app to work with their account
 * (/oauth/authorize, docs/mcp.md). Plain HTML, no React: it is a single form. It looks
 * like the Payload admin login (same colours, font, buttons, SGBR logo), so users see
 * they are still in the admin.
 */
import { roleLabels, type Role } from '@/access/roles'

/** Admin theme from Payload's cookie; without it the system setting applies. */
export type AdminTheme = 'light' | 'dark' | null

export function adminThemeFromRequest(request: Request): AdminTheme {
  const match = /(?:^|;\s*)payload-theme=(light|dark)(?:;|$)/.exec(
    request.headers.get('cookie') ?? '',
  )
  return (match?.[1] as AdminTheme) ?? null
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/**
 * No framing (clickjacking), no caching. Referrer only within the site: with
 * `no-referrer` browsers send `Origin: null` on the form post, and Payload then ignores
 * the login cookie (CSRF check), so "Allow" failed. `same-origin` keeps the code out of
 * the Referer sent to the app.
 */
export const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'",
  'Referrer-Policy': 'same-origin',
}

// Payload admin tokens (@payloadcms/ui scss/colors.scss, app.scss), light and dark.
const STYLES = `
  :root {
    --bg: rgb(255, 255, 255); --text: rgb(47, 47, 47); --muted: rgb(101, 101, 101);
    --box: rgb(245, 245, 245); --border: rgb(221, 221, 221);
    --primary-bg: rgb(47, 47, 47); --primary-text: rgb(255, 255, 255); --primary-hover: rgb(101, 101, 101);
    --secondary-hover: rgb(154, 154, 154);
    --error-bg: rgb(247, 208, 204); --error-text: rgb(123, 41, 39);
    --base: calc(20 / 13 * 1rem);
  }
  :root[data-theme='dark'] {
    --bg: rgb(20, 20, 20); --text: rgb(255, 255, 255); --muted: rgb(181, 181, 181);
    --box: rgb(34, 34, 34); --border: rgb(60, 60, 60);
    --primary-bg: rgb(235, 235, 235); --primary-text: rgb(20, 20, 20); --primary-hover: rgb(181, 181, 181);
    --secondary-hover: rgb(128, 128, 128);
    --error-bg: rgb(123, 41, 39); --error-text: rgb(247, 208, 204);
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme='light']) {
      --bg: rgb(20, 20, 20); --text: rgb(255, 255, 255); --muted: rgb(181, 181, 181);
      --box: rgb(34, 34, 34); --border: rgb(60, 60, 60);
      --primary-bg: rgb(235, 235, 235); --primary-text: rgb(20, 20, 20); --primary-hover: rgb(181, 181, 181);
      --secondary-hover: rgb(128, 128, 128);
      --error-bg: rgb(123, 41, 39); --error-text: rgb(247, 208, 204);
    }
  }
  * { box-sizing: border-box; }
  html { font-size: 13px; line-height: 20px; background: var(--bg); color: var(--text); -webkit-font-smoothing: antialiased; }
  body {
    margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
    padding: calc(var(--base) * 2) 16px; background: var(--bg);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  }
  main { width: 100%; max-width: calc(var(--base) * 22); }
  .brand { display: flex; justify-content: center; margin-bottom: calc(var(--base) * 2); }
  .brand img { width: min(280px, 100%); height: auto; }
  .logo-dark { display: none; }
  :root[data-theme='dark'] .logo-light { display: none; }
  :root[data-theme='dark'] .logo-dark { display: block; }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme='light']) .logo-light { display: none; }
    :root:not([data-theme='light']) .logo-dark { display: block; }
  }
  h1 { font-size: 26px; line-height: 32px; font-weight: 500; letter-spacing: -0.02em; margin: 0 0 calc(var(--base) * 0.8); }
  p { margin: 0 0 calc(var(--base) * 0.6); }
  .muted { color: var(--muted); }
  .box {
    background: var(--box); border: 1px solid var(--border); border-radius: 4px;
    padding: calc(var(--base) * 0.8); margin: calc(var(--base) * 1.2) 0;
  }
  .box p:last-child, .box ul:last-child { margin-bottom: 0; }
  ul { margin: 0; padding-left: 18px; }
  li + li { margin-top: 4px; }
  .error { background: var(--error-bg); color: var(--error-text); border: 0; }
  .actions { display: flex; gap: calc(var(--base) * 0.6); margin-top: calc(var(--base) * 1.2); }
  .btn {
    flex: 1; font: inherit; line-height: calc(var(--base) * 1.1); cursor: pointer;
    padding: calc(var(--base) * 0.4) calc(var(--base) * 0.8); border-radius: 3px;
    transition: border 0.1s, color 0.1s, background 0.1s;
  }
  .btn-primary { background: var(--primary-bg); color: var(--primary-text); border: 1px solid transparent; }
  .btn-primary:hover { background: var(--primary-hover); }
  .btn-secondary { background: transparent; color: var(--text); border: 1px solid var(--text); }
  .btn-secondary:hover { border-color: var(--secondary-hover); color: var(--muted); }
  .btn:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
  .small { font-size: 12px; color: var(--muted); margin-top: calc(var(--base) * 1.2); }
`

function layout(title: string, body: string, theme: AdminTheme): string {
  const themeAttr = theme ? ` data-theme="${theme}"` : ''
  return `<!doctype html>
<html lang="de"${themeAttr}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} – SGBR Admin</title>
<link rel="icon" href="/icon.png">
<style>${STYLES}</style>
</head>
<body><main>
<div class="brand">
  <img class="logo-light" src="/logo-sgbr.svg" alt="St. Gallen Business Review">
  <img class="logo-dark" src="/logo-sgbr-white.svg" alt="">
</div>
${body}
</main></body>
</html>`
}

export function consentPage(input: {
  appName: string
  appHost: string
  userName: string
  role: Role
  formFields: Record<string, string>
  theme?: AdminTheme
}): Response {
  const hidden = Object.entries(input.formFields)
    .map(
      ([name, value]) =>
        `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`,
    )
    .join('')
  const role = roleLabels[input.role].de
  const body = `
<h1>${escapeHtml(input.appName)} verbinden</h1>
<p class="muted">Angemeldet als <strong>${escapeHtml(input.userName)}</strong> (${escapeHtml(role)}).</p>
<div class="box">
  <p>${escapeHtml(input.appName)} kann dann mit deinem Konto:</p>
  <ul>
    <li>alles lesen, was du im Admin siehst,</li>
    <li>alles anlegen und ändern, was deine Rolle erlaubt, auch Header, Footer und Seiten.</li>
  </ul>
</div>
<form method="post" action="/oauth/authorize">
  ${hidden}
  <div class="actions">
    <button type="submit" name="decision" value="deny" class="btn btn-secondary">Abbrechen</button>
    <button type="submit" name="decision" value="allow" class="btn btn-primary">Erlauben</button>
  </div>
</form>
<p class="small">Danach geht es zurück zu ${escapeHtml(input.appHost)}. Trennen jederzeit im Admin unter Einstellungen → KI-Verbindungen.</p>`
  return new Response(layout('Zugriff erlauben', body, input.theme ?? null), {
    status: 200,
    headers: PAGE_HEADERS,
  })
}

export function errorPage(message: string, status = 400, theme: AdminTheme = null): Response {
  const body = `<h1>Verbindung nicht möglich</h1>
<div class="box error"><p>${escapeHtml(message)}</p></div>
<p class="muted">Bitte in der App die Verbindung neu starten.</p>`
  return new Response(layout('Fehler', body, theme), { status, headers: PAGE_HEADERS })
}
