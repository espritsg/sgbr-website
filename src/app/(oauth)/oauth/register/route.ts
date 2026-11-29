import { corsPreflight, jsonResponse, oauthError } from '@/lib/mcp/http'
import { registerClient } from '@/lib/mcp/oauth'

export const dynamic = 'force-dynamic'

/** Dynamic client registration (RFC 7591). Stateless, writes nothing (docs/mcp.md). */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const result = registerClient(body)
  if (!result.ok) return oauthError(result.error, result.description)
  return jsonResponse(result.body, 201)
}

export const OPTIONS = corsPreflight
