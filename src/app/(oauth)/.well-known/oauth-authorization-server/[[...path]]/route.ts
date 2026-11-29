import { corsPreflight, jsonResponse } from '@/lib/mcp/http'
import { authorizationServerMetadata } from '@/lib/mcp/oauth'

export const dynamic = 'force-dynamic'

/** Authorization server metadata (RFC 8414) for the MCP login (docs/mcp.md). */
export function GET() {
  return jsonResponse(authorizationServerMetadata())
}

export const OPTIONS = corsPreflight
