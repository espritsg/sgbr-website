/**
 * Connects the OAuth tokens to the Payload MCP plugin (docs/mcp.md).
 *
 * The plugin normally checks its own API keys. Here it checks our OAuth access token
 * instead and offers each user exactly the tools for what their role may do in the
 * admin. The plugin runs every tool with overrideAccess: false as this user, so the
 * rules in src/access/ apply to every request as well.
 */
import type { MCPAccessSettings, MCPPluginConfig } from '@payloadcms/plugin-mcp'
import {
  getAccessResults,
  type Endpoint,
  type Plugin,
  type PayloadRequest,
  UnauthorizedError,
} from 'payload'

import { protectedResourceMetadataUrl } from './oauth'
import { userForAccessToken } from './tokens'

type Capabilities = { find?: boolean; create?: boolean; update?: boolean; delete?: boolean }

/** Same conversion as the plugin uses for its settings keys (team-members → teamMembers). */
export function toCamelCase(value: string): string {
  return value
    .replace(/[-_\s]+(.)?/g, (_, chr: string | undefined) => (chr ? chr.toUpperCase() : ''))
    .replace(/^(.)/, (_, chr: string) => chr.toLowerCase())
}

function bearerToken(req: PayloadRequest): string | null {
  const header = req.headers.get('authorization')
  if (!header?.startsWith('Bearer ')) return null
  return header.slice('Bearer '.length).trim() || null
}

/**
 * The plugin's overrideAuth: OAuth token → user → tools for their permissions.
 * Throws 401 for a missing or invalid token; see withOAuthChallenge.
 */
export function mcpOverrideAuth(
  options: Pick<MCPPluginConfig, 'collections' | 'globals'>,
): NonNullable<MCPPluginConfig['overrideAuth']> {
  return async (req) => {
    const user = await userForAccessToken(req.payload, bearerToken(req))
    if (!user) throw new UnauthorizedError()

    const previousUser = req.user
    req.user = { ...user, collection: 'users', _strategy: 'mcp-oauth' } as PayloadRequest['user']
    const permissions = await getAccessResults({ req })
    req.user = previousUser

    const settings: MCPAccessSettings = {
      user: { ...user, collection: 'users', _strategy: 'mcp-oauth' } as MCPAccessSettings['user'],
    }
    for (const slug of Object.keys(options.collections ?? {})) {
      const allowed = permissions.collections?.[slug]
      const capabilities: Capabilities = {
        find: Boolean(allowed?.read),
        create: Boolean(allowed?.create),
        update: Boolean(allowed?.update),
        delete: Boolean(allowed?.delete),
      }
      settings[toCamelCase(slug)] = capabilities
    }
    for (const slug of Object.keys(options.globals ?? {})) {
      const allowed = permissions.globals?.[slug]
      const capabilities: Capabilities = {
        find: Boolean(allowed?.read),
        update: Boolean(allowed?.update),
      }
      settings[toCamelCase(slug)] = capabilities
    }
    return settings
  }
}

/** The 401 answer that tells MCP clients where to log in (RFC 9728, MCP authorization spec). */
export function oauthChallenge(): Response {
  return Response.json(
    { error: 'invalid_token', error_description: 'Login required' },
    {
      status: 401,
      headers: {
        'WWW-Authenticate': `Bearer realm="mcp", resource_metadata="${protectedResourceMetadataUrl()}"`,
        'Cache-Control': 'no-store',
      },
    },
  )
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof UnauthorizedError || (error as { status?: number })?.status === 401
}

/**
 * Wraps the plugin's /mcp endpoint so a missing or expired token is answered with the
 * WWW-Authenticate header. Runs after the MCP plugin (order 10), which adds the endpoint.
 */
export const withOAuthChallenge: Plugin = Object.assign(
  (config: Parameters<Plugin>[0]) => ({
    ...config,
    endpoints: (config.endpoints ?? []).map((endpoint): Endpoint => {
      if (endpoint.path !== '/mcp') return endpoint
      const handler = endpoint.handler
      return {
        ...endpoint,
        handler: async (req) => {
          try {
            return await handler(req)
          } catch (error) {
            if (isUnauthorized(error)) return oauthChallenge()
            throw error
          }
        },
      }
    }),
  }),
  { order: 20 },
)
