/**
 * Small HTTP helpers for the OAuth routes in src/app/(oauth)/ (docs/mcp.md).
 */

/** Metadata, registration and token endpoints are called from any origin (RFC 8414, 7591). */
export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, MCP-Protocol-Version',
  'Access-Control-Max-Age': '86400',
}

export function corsPreflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS })
}

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store', Pragma: 'no-cache' },
  })
}

export function oauthError(error: string, description: string, status = 400): Response {
  return jsonResponse({ error, error_description: description }, status)
}

/** Reads a form-encoded body (the OAuth standard); JSON is accepted too. */
export async function readParams(request: Request): Promise<URLSearchParams> {
  const type = request.headers.get('content-type') ?? ''
  if (type.includes('application/json')) {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(body)) {
      if (typeof value === 'string') params.set(key, value)
    }
    return params
  }
  return new URLSearchParams(await request.text())
}

/** Client credentials from the Basic header (client_secret_basic), if any. */
export function basicCredentials(request: Request): { id: string; secret: string } | null {
  const header = request.headers.get('authorization')
  if (!header?.startsWith('Basic ')) return null
  try {
    const decoded = Buffer.from(header.slice('Basic '.length), 'base64').toString('utf8')
    const separator = decoded.indexOf(':')
    if (separator < 0) return null
    return {
      id: decodeURIComponent(decoded.slice(0, separator)),
      secret: decodeURIComponent(decoded.slice(separator + 1)),
    }
  } catch {
    return null
  }
}
