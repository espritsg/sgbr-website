import crypto from 'crypto'
import { beforeAll, describe, expect, it } from 'vitest'

import {
  authenticateClient,
  authorizationServerMetadata,
  buildRedirect,
  consentToken,
  isAllowedRedirectUri,
  parseClientId,
  protectedResourceMetadata,
  registerClient,
  validateAuthorizeParams,
  verifyConsentToken,
  verifyPkce,
} from '@/lib/mcp/oauth'
import { adminThemeFromRequest, consentPage, PAGE_HEADERS } from '@/lib/mcp/consentPage'

beforeAll(() => {
  process.env.PAYLOAD_SECRET ||= 'unit-test-secret'
  process.env.NEXT_PUBLIC_SERVER_URL = 'https://sgbr.example'
})

const CLAUDE_CALLBACK = 'https://claude.ai/api/mcp/auth_callback'

function register(overrides: Record<string, unknown> = {}) {
  const result = registerClient({
    client_name: 'Claude',
    redirect_uris: [CLAUDE_CALLBACK],
    token_endpoint_auth_method: 'none',
    ...overrides,
  })
  if (!result.ok) throw new Error(result.description)
  return result.body as { client_id: string; client_secret?: string }
}

function pkcePair() {
  const verifier = crypto.randomBytes(32).toString('base64url')
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

function authorizeQuery(clientId: string, challenge: string, extra: Record<string, string> = {}) {
  return new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: CLAUDE_CALLBACK,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state: 'abc',
    ...extra,
  })
}

describe('metadata', () => {
  it('points MCP clients from the resource to the authorization server', () => {
    expect(protectedResourceMetadata()).toMatchObject({
      resource: 'https://sgbr.example/api/mcp',
      authorization_servers: ['https://sgbr.example'],
    })
    expect(authorizationServerMetadata()).toMatchObject({
      issuer: 'https://sgbr.example',
      authorization_endpoint: 'https://sgbr.example/oauth/authorize',
      token_endpoint: 'https://sgbr.example/oauth/token',
      registration_endpoint: 'https://sgbr.example/oauth/register',
      code_challenge_methods_supported: ['S256'],
    })
  })
})

describe('client registration', () => {
  it('issues a signed client_id that can be read back', () => {
    const { client_id, client_secret } = register()
    expect(client_secret).toBeUndefined()
    expect(parseClientId(client_id)).toMatchObject({
      name: 'Claude',
      redirectUris: [CLAUDE_CALLBACK],
      authMethod: 'none',
    })
  })

  it('rejects a tampered client_id', () => {
    const { client_id } = register()
    const [body, signature] = client_id.split('.')
    const forged = JSON.stringify({ n: 'Evil', r: ['https://evil.example/cb'], m: 'none', t: 0 })
    expect(
      parseClientId(`sgbr_client_${Buffer.from(forged).toString('base64url')}.${signature}`),
    ).toBeNull()
    expect(parseClientId(`${body}.x${signature.slice(1)}`)).toBeNull()
    expect(parseClientId('anything')).toBeNull()
  })

  it('gives confidential clients a secret that is checked', () => {
    const { client_id, client_secret } = register({
      token_endpoint_auth_method: 'client_secret_post',
    })
    const client = parseClientId(client_id)!
    expect(client_secret).toBeTruthy()
    expect(authenticateClient(client, client_secret!)).toBe(true)
    expect(authenticateClient(client, 'wrong')).toBe(false)
    expect(authenticateClient(client, null)).toBe(false)
  })

  it('accepts only safe redirect URIs', () => {
    expect(isAllowedRedirectUri(CLAUDE_CALLBACK)).toBe(true)
    expect(isAllowedRedirectUri('http://localhost:6274/callback')).toBe(true)
    expect(isAllowedRedirectUri('http://127.0.0.1:33418/')).toBe(true)
    expect(isAllowedRedirectUri('cursor://anysphere.cursor-mcp/oauth/callback')).toBe(true)
    expect(isAllowedRedirectUri('http://evil.example/cb')).toBe(false)
    expect(isAllowedRedirectUri('javascript:alert(1)')).toBe(false)
    expect(isAllowedRedirectUri('https://claude.ai/cb#fragment')).toBe(false)
    expect(registerClient({ redirect_uris: [] }).ok).toBe(false)
    expect(registerClient({ redirect_uris: ['http://evil.example/cb'] }).ok).toBe(false)
  })
})

describe('authorize parameters', () => {
  it('accepts a correct request', () => {
    const { client_id } = register()
    const { challenge } = pkcePair()
    const result = validateAuthorizeParams(authorizeQuery(client_id, challenge))
    expect(result.ok).toBe(true)
  })

  it('never redirects to an unregistered redirect URI', () => {
    const { client_id } = register()
    const { challenge } = pkcePair()
    const result = validateAuthorizeParams(
      authorizeQuery(client_id, challenge, { redirect_uri: 'https://evil.example/cb' }),
    )
    expect(result).toMatchObject({ ok: false, redirect: false })
  })

  it('requires PKCE with S256', () => {
    const { client_id } = register()
    const { challenge } = pkcePair()
    expect(
      validateAuthorizeParams(
        authorizeQuery(client_id, challenge, { code_challenge_method: 'plain' }),
      ),
    ).toMatchObject({ ok: false, redirect: true, error: 'invalid_request' })
    const query = authorizeQuery(client_id, challenge)
    query.delete('code_challenge')
    expect(validateAuthorizeParams(query)).toMatchObject({ ok: false, redirect: true })
  })

  it('rejects a foreign resource', () => {
    const { client_id } = register()
    const { challenge } = pkcePair()
    expect(
      validateAuthorizeParams(
        authorizeQuery(client_id, challenge, { resource: 'https://other.example/mcp' }),
      ),
    ).toMatchObject({ ok: false, error: 'invalid_target' })
    expect(
      validateAuthorizeParams(
        authorizeQuery(client_id, challenge, { resource: 'https://sgbr.example/api/mcp' }),
      ).ok,
    ).toBe(true)
  })
})

describe('PKCE and consent', () => {
  it('verifies the code verifier against the challenge', () => {
    const { verifier, challenge } = pkcePair()
    expect(verifyPkce(verifier, challenge)).toBe(true)
    expect(verifyPkce(pkcePair().verifier, challenge)).toBe(false)
  })

  it('binds the consent form to user and request', () => {
    const { client_id } = register()
    const { challenge } = pkcePair()
    const validation = validateAuthorizeParams(authorizeQuery(client_id, challenge))
    if (!validation.ok) throw new Error('invalid')
    const token = consentToken(7, validation.params)
    expect(verifyConsentToken(token, 7, validation.params)).toBe(true)
    expect(verifyConsentToken(token, 8, validation.params)).toBe(false)
    expect(
      verifyConsentToken(token, 7, { ...validation.params, codeChallenge: pkcePair().challenge }),
    ).toBe(false)
    const old = consentToken(7, validation.params, Date.now() - 31 * 60 * 1000)
    expect(verifyConsentToken(old, 7, validation.params)).toBe(false)
  })

  it('adds code, state and issuer to the redirect', () => {
    const url = new URL(buildRedirect(CLAUDE_CALLBACK, { code: 'c', state: 's', error: null }))
    expect(url.searchParams.get('code')).toBe('c')
    expect(url.searchParams.get('state')).toBe('s')
    expect(url.searchParams.get('iss')).toBe('https://sgbr.example')
    expect(url.searchParams.has('error')).toBe(false)
  })
})

describe('consent page', () => {
  it('sends the Origin on the form post (no-referrer makes it null and Payload drops the cookie)', () => {
    expect(PAGE_HEADERS['Referrer-Policy']).toBe('same-origin')
  })

  it('follows the admin theme from the Payload cookie', async () => {
    const req = (cookie?: string) =>
      new Request('https://sgbr.example/oauth/authorize', cookie ? { headers: { cookie } } : {})
    expect(adminThemeFromRequest(req('a=1; payload-theme=dark'))).toBe('dark')
    expect(adminThemeFromRequest(req('payload-theme=light'))).toBe('light')
    expect(adminThemeFromRequest(req())).toBeNull()
    const page = consentPage({
      appName: 'Claude',
      appHost: 'claude.ai',
      userName: 'Ada',
      role: 'admin',
      formFields: { state: '"><x>' },
      theme: 'dark',
    })
    const html = await page.text()
    expect(html).toContain('<html lang="de" data-theme="dark">')
    expect(html).toContain('value="&quot;&gt;&lt;x&gt;"')
  })
})
