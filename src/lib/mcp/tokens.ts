/**
 * Database side of the MCP OAuth flow (docs/mcp.md): authorization codes, access and
 * refresh tokens, stored as hashes in the collection mcp-connections.
 */
import type { Payload } from 'payload'

import { getRole } from '@/access/roles'
import type { McpConnection, User } from '@/payload-types'

import {
  ACCESS_TOKEN_SECONDS,
  AUTHORIZATION_CODE_SECONDS,
  type AuthorizeParams,
  hashToken,
  MCP_SCOPE,
  type OAuthClient,
  randomToken,
  REFRESH_TOKEN_SECONDS,
  verifyPkce,
} from './oauth'

const COLLECTION = 'mcp-connections' as const
/** lastUsedAt is written at most this often, not on every MCP request. */
const LAST_USED_INTERVAL_MS = 10 * 60 * 1000

const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString()
const isExpired = (date: string | null | undefined) =>
  !date || new Date(date).getTime() <= Date.now()

export type TokenResponse = {
  access_token: string
  token_type: 'Bearer'
  expires_in: number
  refresh_token: string
  scope: string
}

export type TokenError = { error: 'invalid_grant' | 'invalid_request'; description: string }

async function findByHash(
  payload: Payload,
  field: 'codeHash' | 'accessTokenHash' | 'refreshTokenHash',
  token: string,
): Promise<McpConnection | undefined> {
  const result = await payload.find({
    collection: COLLECTION,
    where: { [field]: { equals: hashToken(token) } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return result.docs[0]
}

/** After the user allowed access: a new connection with a one-time code (5 minutes). */
export async function createAuthorizationCode(
  payload: Payload,
  user: { id: number },
  params: AuthorizeParams,
): Promise<string> {
  const code = randomToken('ac')
  await payload.create({
    collection: COLLECTION,
    overrideAccess: true,
    data: {
      clientName: params.client.name,
      user: user.id,
      redirectHost: new URL(params.redirectUri).host || params.redirectUri.split(':')[0],
      clientId: params.client.clientId,
      redirectUri: params.redirectUri,
      codeHash: hashToken(code),
      codeChallenge: params.codeChallenge,
      codeExpiresAt: inSeconds(AUTHORIZATION_CODE_SECONDS),
    },
  })
  return code
}

async function issueTokens(payload: Payload, connectionId: number): Promise<TokenResponse> {
  const accessToken = randomToken('at')
  const refreshToken = randomToken('rt')
  await payload.update({
    collection: COLLECTION,
    id: connectionId,
    overrideAccess: true,
    data: {
      codeHash: null,
      codeChallenge: null,
      codeExpiresAt: null,
      accessTokenHash: hashToken(accessToken),
      accessTokenExpiresAt: inSeconds(ACCESS_TOKEN_SECONDS),
      refreshTokenHash: hashToken(refreshToken),
      refreshTokenExpiresAt: inSeconds(REFRESH_TOKEN_SECONDS),
      lastUsedAt: new Date().toISOString(),
    },
  })
  return {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: ACCESS_TOKEN_SECONDS,
    refresh_token: refreshToken,
    scope: MCP_SCOPE,
  }
}

/** grant_type=authorization_code: one-time code plus PKCE verifier against tokens. */
export async function exchangeAuthorizationCode(
  payload: Payload,
  client: OAuthClient,
  input: { code: string | null; redirectUri: string | null; codeVerifier: string | null },
): Promise<TokenResponse | TokenError> {
  if (!input.code || !input.codeVerifier) {
    return { error: 'invalid_request', description: 'code and code_verifier are required' }
  }
  const connection = await findByHash(payload, 'codeHash', input.code)
  const invalid: TokenError = { error: 'invalid_grant', description: 'invalid or expired code' }
  if (!connection || connection.clientId !== client.clientId) return invalid
  if (isExpired(connection.codeExpiresAt)) {
    await payload.delete({ collection: COLLECTION, id: connection.id, overrideAccess: true })
    return invalid
  }
  if (input.redirectUri && input.redirectUri !== connection.redirectUri) return invalid
  if (!connection.codeChallenge || !verifyPkce(input.codeVerifier, connection.codeChallenge)) {
    return invalid
  }
  return issueTokens(payload, connection.id)
}

/** grant_type=refresh_token: new token pair, the old refresh token stops working. */
export async function refreshAccessToken(
  payload: Payload,
  client: OAuthClient,
  refreshToken: string | null,
): Promise<TokenResponse | TokenError> {
  if (!refreshToken) return { error: 'invalid_request', description: 'refresh_token is required' }
  const connection = await findByHash(payload, 'refreshTokenHash', refreshToken)
  const invalid: TokenError = {
    error: 'invalid_grant',
    description: 'invalid or expired refresh token',
  }
  if (!connection || connection.clientId !== client.clientId) return invalid
  if (isExpired(connection.refreshTokenExpiresAt)) return invalid
  if (!(await activeUser(payload, connection.user))) return invalid
  return issueTokens(payload, connection.id)
}

/** The user behind a connection, only if they still exist and have a role. */
async function activeUser(payload: Payload, userRef: McpConnection['user']): Promise<User | null> {
  const id = typeof userRef === 'object' && userRef ? userRef.id : userRef
  if (!id) return null
  const user = await payload
    .findByID({ collection: 'users', id, depth: 0, overrideAccess: true, disableErrors: true })
    .catch(() => null)
  if (!user) return null
  const withCollection = { ...user, collection: 'users' as const }
  return getRole(withCollection) ? withCollection : null
}

/** Checks the Bearer token of an MCP request. Returns the user it acts for, or null. */
export async function userForAccessToken(
  payload: Payload,
  accessToken: string | null,
): Promise<User | null> {
  if (!accessToken || !accessToken.startsWith('sgbr_at_')) return null
  const connection = await findByHash(payload, 'accessTokenHash', accessToken)
  if (!connection || isExpired(connection.accessTokenExpiresAt)) return null
  const user = await activeUser(payload, connection.user)
  if (!user) return null
  const lastUsed = connection.lastUsedAt ? new Date(connection.lastUsedAt).getTime() : 0
  if (Date.now() - lastUsed > LAST_USED_INTERVAL_MS) {
    await payload.update({
      collection: COLLECTION,
      id: connection.id,
      overrideAccess: true,
      data: { lastUsedAt: new Date().toISOString() },
    })
  }
  return user
}

/**
 * Daily cleanup: connections whose refresh token ran out, codes that were never
 * exchanged, and connections of deleted users.
 */
export async function purgeMcpConnections(payload: Payload): Promise<number> {
  const now = new Date().toISOString()
  const result = await payload.delete({
    collection: COLLECTION,
    overrideAccess: true,
    where: {
      or: [
        { refreshTokenExpiresAt: { less_than: now } },
        {
          and: [{ refreshTokenHash: { exists: false } }, { codeExpiresAt: { less_than: now } }],
        },
        { user: { exists: false } },
      ],
    },
  })
  return result.docs.length
}
