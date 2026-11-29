import {
  basicCredentials,
  corsPreflight,
  jsonResponse,
  oauthError,
  readParams,
} from '@/lib/mcp/http'
import { authenticateClient, isOwnResource, parseClientId } from '@/lib/mcp/oauth'
import { exchangeAuthorizationCode, refreshAccessToken } from '@/lib/mcp/tokens'
import { getPayloadClient } from '@/lib/payload'

export const dynamic = 'force-dynamic'

/** Token endpoint: code → tokens, refresh token → new tokens (docs/mcp.md). */
export async function POST(request: Request) {
  const params = await readParams(request)
  const basic = basicCredentials(request)
  const clientId = basic?.id ?? params.get('client_id')
  const client = parseClientId(clientId)
  if (!client || (basic && params.get('client_id') && params.get('client_id') !== basic.id)) {
    return oauthError('invalid_client', 'unknown client', 401)
  }
  if (!authenticateClient(client, basic?.secret ?? params.get('client_secret'))) {
    return oauthError('invalid_client', 'client authentication failed', 401)
  }
  if (!isOwnResource(params.get('resource'))) {
    return oauthError('invalid_target', 'resource must be this MCP endpoint')
  }

  const payload = await getPayloadClient()
  const grantType = params.get('grant_type')
  const result =
    grantType === 'authorization_code'
      ? await exchangeAuthorizationCode(payload, client, {
          code: params.get('code'),
          redirectUri: params.get('redirect_uri'),
          codeVerifier: params.get('code_verifier'),
        })
      : grantType === 'refresh_token'
        ? await refreshAccessToken(payload, client, params.get('refresh_token'))
        : null

  if (!result)
    return oauthError('unsupported_grant_type', 'use authorization_code or refresh_token')
  if ('error' in result) return oauthError(result.error, result.description)
  return jsonResponse(result)
}

export const OPTIONS = corsPreflight
