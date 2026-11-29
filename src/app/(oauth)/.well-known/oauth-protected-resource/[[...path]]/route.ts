import { corsPreflight, jsonResponse } from '@/lib/mcp/http'
import { protectedResourceMetadata } from '@/lib/mcp/oauth'

export const dynamic = 'force-dynamic'

/**
 * Protected resource metadata (RFC 9728) for /api/mcp, at the root and with the
 * path suffix /api/mcp (docs/mcp.md).
 */
export function GET() {
  return jsonResponse(protectedResourceMetadata())
}

export const OPTIONS = corsPreflight
