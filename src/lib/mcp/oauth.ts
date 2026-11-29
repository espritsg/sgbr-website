/**
 * OAuth 2.1 for the MCP endpoint (docs/mcp.md, ADR 0023).
 *
 * The website is its own authorization server: AI apps (Claude, ChatGPT) register
 * themselves, send the user to /oauth/authorize, where the user logs in with their
 * normal admin account and allows access, and then get a short-lived access token
 * for /api/mcp. This file holds everything that needs no database.
 */
import crypto from 'crypto'

/** Lifetimes. Refresh tokens are renewed on every use, so active connections stay. */
export const AUTHORIZATION_CODE_SECONDS = 5 * 60
export const ACCESS_TOKEN_SECONDS = 60 * 60
export const REFRESH_TOKEN_SECONDS = 90 * 24 * 60 * 60

export const MCP_SCOPE = 'mcp'

export type TokenEndpointAuthMethod = 'none' | 'client_secret_post' | 'client_secret_basic'
const AUTH_METHODS: TokenEndpointAuthMethod[] = [
  'none',
  'client_secret_post',
  'client_secret_basic',
]

/** What a client registered with. Stored inside its signed client_id, not in the database. */
export type OAuthClient = {
  clientId: string
  name: string
  redirectUris: string[]
  authMethod: TokenEndpointAuthMethod
  issuedAt: number
}

function secret(): string {
  const value = process.env.PAYLOAD_SECRET
  if (!value) throw new Error('PAYLOAD_SECRET is missing')
  return value
}

/** HMAC with a key per purpose, so a value signed for one purpose is useless for another. */
function sign(purpose: string, value: string): string {
  return crypto
    .createHmac('sha256', `${secret()}:mcp-oauth:${purpose}`)
    .update(value)
    .digest('base64url')
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}

/** Public address of the site without trailing slash, e.g. https://stgallenbusinessreview.com */
export function issuerUrl(): string {
  return (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/+$/, '')
}

/** The protected resource: the MCP endpoint of the Payload MCP plugin. */
export function mcpResourceUrl(): string {
  return `${issuerUrl()}/api/mcp`
}

export function protectedResourceMetadataUrl(): string {
  return `${issuerUrl()}/.well-known/oauth-protected-resource/api/mcp`
}

/** RFC 9728: tells MCP clients which authorization server protects /api/mcp. */
export function protectedResourceMetadata() {
  return {
    resource: mcpResourceUrl(),
    authorization_servers: [issuerUrl()],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'St. Gallen Business Review',
  }
}

/** RFC 8414: where to register, log in and get tokens. */
export function authorizationServerMetadata() {
  const issuer = issuerUrl()
  return {
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    registration_endpoint: `${issuer}/oauth/register`,
    scopes_supported: [MCP_SCOPE],
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    token_endpoint_auth_methods_supported: AUTH_METHODS,
    code_challenge_methods_supported: ['S256'],
    authorization_response_iss_parameter_supported: true,
  }
}

/** A random token with a readable prefix (sgbr_at_…, sgbr_rt_…, sgbr_ac_…). */
export function randomToken(prefix: 'at' | 'rt' | 'ac'): string {
  return `sgbr_${prefix}_${crypto.randomBytes(32).toString('base64url')}`
}

/** Tokens are stored only as hash, like passwords. */
export function hashToken(token: string): string {
  return crypto.createHmac('sha256', secret()).update(`mcp-oauth-token:${token}`).digest('hex')
}

/** PKCE (RFC 7636), only S256. */
export function verifyPkce(codeVerifier: string, codeChallenge: string): boolean {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(codeVerifier)) return false
  const computed = crypto.createHash('sha256').update(codeVerifier).digest('base64url')
  return safeEqual(computed, codeChallenge)
}

const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]']
const FORBIDDEN_SCHEMES = ['javascript:', 'data:', 'file:', 'vbscript:', 'blob:']

/**
 * Allowed redirect URIs: https, http only on this machine (desktop apps, MCP Inspector),
 * and app schemes like cursor:// . Never with a fragment.
 */
export function isAllowedRedirectUri(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2000) return false
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.hash) return false
  if (FORBIDDEN_SCHEMES.includes(url.protocol)) return false
  if (url.protocol === 'https:') return true
  if (url.protocol === 'http:') return LOOPBACK_HOSTS.includes(url.hostname)
  return /^[a-z][a-z0-9+.-]*:$/.test(url.protocol)
}

type ClientPayload = { n: string; r: string[]; m: TokenEndpointAuthMethod; t: number }

export type RegistrationResult =
  { ok: true; body: Record<string, unknown> } | { ok: false; error: string; description: string }

/**
 * Dynamic client registration (RFC 7591). Stateless: the client_id carries the
 * registration data and a signature, so registering writes nothing to the database.
 */
export function registerClient(input: unknown): RegistrationResult {
  const body = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const redirectUris = body.redirect_uris
  if (
    !Array.isArray(redirectUris) ||
    redirectUris.length === 0 ||
    redirectUris.length > 10 ||
    !redirectUris.every(isAllowedRedirectUri)
  ) {
    return {
      ok: false,
      error: 'invalid_redirect_uri',
      description: 'redirect_uris must contain 1 to 10 https (or loopback http) URLs',
    }
  }
  const requestedMethod = body.token_endpoint_auth_method ?? 'client_secret_basic'
  if (!AUTH_METHODS.includes(requestedMethod as TokenEndpointAuthMethod)) {
    return {
      ok: false,
      error: 'invalid_client_metadata',
      description: `token_endpoint_auth_method must be one of ${AUTH_METHODS.join(', ')}`,
    }
  }
  const grantTypes = body.grant_types
  if (
    grantTypes !== undefined &&
    (!Array.isArray(grantTypes) || !grantTypes.includes('authorization_code'))
  ) {
    return {
      ok: false,
      error: 'invalid_client_metadata',
      description: 'grant_types must include authorization_code',
    }
  }
  const method = requestedMethod as TokenEndpointAuthMethod
  const name =
    typeof body.client_name === 'string' && body.client_name.trim()
      ? body.client_name.trim().slice(0, 100)
      : 'KI-App'
  const issuedAt = Math.floor(Date.now() / 1000)
  const data: ClientPayload = { n: name, r: redirectUris as string[], m: method, t: issuedAt }
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64url')
  const clientId = `sgbr_client_${encoded}.${sign('client', encoded)}`

  const response: Record<string, unknown> = {
    client_id: clientId,
    client_id_issued_at: issuedAt,
    client_name: name,
    redirect_uris: data.r,
    token_endpoint_auth_method: method,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    scope: MCP_SCOPE,
  }
  if (method !== 'none') {
    response.client_secret = clientSecretFor(clientId)
    response.client_secret_expires_at = 0
  }
  return { ok: true, body: response }
}

/** Reads and checks a client_id issued by registerClient. Returns null if forged or broken. */
export function parseClientId(clientId: unknown): OAuthClient | null {
  if (typeof clientId !== 'string' || clientId.length > 8000) return null
  const match = /^sgbr_client_([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(clientId)
  if (!match) return null
  const [, encoded, signature] = match
  if (!safeEqual(sign('client', encoded), signature)) return null
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ClientPayload
    if (!Array.isArray(data.r) || !AUTH_METHODS.includes(data.m)) return null
    return { clientId, name: data.n, redirectUris: data.r, authMethod: data.m, issuedAt: data.t }
  } catch {
    return null
  }
}

/** The client secret is derived from the client_id, so it needs no storage either. */
export function clientSecretFor(clientId: string): string {
  return sign('client-secret', clientId)
}

/** Checks the client credentials of a token request. */
export function authenticateClient(client: OAuthClient, providedSecret: string | null): boolean {
  if (client.authMethod === 'none') return true
  if (!providedSecret) return false
  return safeEqual(clientSecretFor(client.clientId), providedSecret)
}

/** The resource parameter (RFC 8707) must name this MCP endpoint, if given. */
export function isOwnResource(resource: string | null | undefined): boolean {
  if (!resource) return true
  return resource.replace(/\/+$/, '') === mcpResourceUrl()
}

export type AuthorizeParams = {
  client: OAuthClient
  redirectUri: string
  state: string | null
  codeChallenge: string
  resource: string | null
}

export type AuthorizeValidation =
  | { ok: true; params: AuthorizeParams }
  /** The client or redirect URI is invalid: show an error page, never redirect. */
  | { ok: false; redirect: false; description: string }
  /** Other errors go back to the client's redirect URI (RFC 6749, 4.1.2.1). */
  | {
      ok: false
      redirect: true
      redirectUri: string
      state: string | null
      error: string
      description: string
    }

/** Checks the query (GET) or form (POST) parameters of /oauth/authorize. */
export function validateAuthorizeParams(params: URLSearchParams): AuthorizeValidation {
  const client = parseClientId(params.get('client_id'))
  if (!client) {
    return { ok: false, redirect: false, description: 'Unbekannte App (client_id ungültig).' }
  }
  const requestedRedirect = params.get('redirect_uri')
  let redirectUri: string | undefined
  if (requestedRedirect) {
    redirectUri = client.redirectUris.find((uri) => uri === requestedRedirect)
  } else if (client.redirectUris.length === 1) {
    redirectUri = client.redirectUris[0]
  }
  if (!redirectUri) {
    return {
      ok: false,
      redirect: false,
      description: 'Die Rücksprung-Adresse der App ist nicht registriert.',
    }
  }
  const state = params.get('state')
  const fail = (error: string, description: string): AuthorizeValidation => ({
    ok: false,
    redirect: true,
    redirectUri: redirectUri as string,
    state,
    error,
    description,
  })
  if (params.get('response_type') !== 'code') {
    return fail('unsupported_response_type', 'response_type must be code')
  }
  const codeChallenge = params.get('code_challenge')
  if (!codeChallenge || !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge)) {
    return fail('invalid_request', 'code_challenge (PKCE S256) is required')
  }
  if (params.get('code_challenge_method') !== 'S256') {
    return fail('invalid_request', 'code_challenge_method must be S256')
  }
  const resource = params.get('resource')
  if (!isOwnResource(resource)) {
    return fail('invalid_target', 'resource must be this MCP endpoint')
  }
  return { ok: true, params: { client, redirectUri, state, codeChallenge, resource } }
}

/** The parameters that are carried through the consent form. */
export function authorizeParamsToForm(params: AuthorizeParams): Record<string, string> {
  const form: Record<string, string> = {
    response_type: 'code',
    client_id: params.client.clientId,
    redirect_uri: params.redirectUri,
    code_challenge: params.codeChallenge,
    code_challenge_method: 'S256',
  }
  if (params.state !== null) form.state = params.state
  if (params.resource) form.resource = params.resource
  return form
}

/**
 * Protects the consent form against cross-site requests: the form carries a signature
 * of the logged-in user and the exact request, valid for 30 minutes.
 */
export function consentToken(
  userId: number | string,
  params: AuthorizeParams,
  issuedAt = Date.now(),
): string {
  const value = [
    String(userId),
    params.client.clientId,
    params.redirectUri,
    params.codeChallenge,
    params.state ?? '',
    params.resource ?? '',
    String(issuedAt),
  ].join('\n')
  return `${issuedAt}.${sign('consent', value)}`
}

export function verifyConsentToken(
  token: string | null,
  userId: number | string,
  params: AuthorizeParams,
): boolean {
  if (!token) return false
  const issuedAt = Number(token.split('.')[0])
  if (!Number.isFinite(issuedAt) || Date.now() - issuedAt > 30 * 60 * 1000) return false
  return safeEqual(consentToken(userId, params, issuedAt), token)
}

/** Adds code or error to the client's redirect URI. */
export function buildRedirect(redirectUri: string, values: Record<string, string | null>): string {
  const url = new URL(redirectUri)
  for (const [key, value] of Object.entries(values)) {
    if (value !== null) url.searchParams.set(key, value)
  }
  url.searchParams.set('iss', issuerUrl())
  return url.toString()
}
