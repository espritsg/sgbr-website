/**
 * MCP via OAuth (docs/mcp.md): who sees which AI connections, the token flow, and
 * which tools each role gets. If you change src/access/permissions.ts or
 * src/lib/mcp/, update docs/mcp.md and this test together.
 */
import crypto from 'crypto'
import { createLocalReq, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import type { Role } from '@/access/roles'
import { mcpOverrideAuth, oauthChallenge } from '@/lib/mcp/access'
import {
  parseClientId,
  registerClient,
  validateAuthorizeParams,
  type AuthorizeParams,
} from '@/lib/mcp/oauth'
import {
  createAuthorizationCode,
  exchangeAuthorizationCode,
  purgeMcpConnections,
  refreshAccessToken,
  userForAccessToken,
  type TokenResponse,
} from '@/lib/mcp/tokens'
import type { User } from '@/payload-types'

import { getTestPayload } from '../helpers/payload'
import { ensureRoleUsers, type TestUsers } from '../helpers/users'

let payload: Payload
let users: TestUsers

const CALLBACK = 'https://claude.ai/api/mcp/auth_callback'

function pkcePair() {
  const verifier = crypto.randomBytes(32).toString('base64url')
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

function authorizeParams(challenge: string): AuthorizeParams {
  const registered = registerClient({
    client_name: 'Claude',
    redirect_uris: [CALLBACK],
    token_endpoint_auth_method: 'none',
  })
  if (!registered.ok) throw new Error(registered.description)
  const validation = validateAuthorizeParams(
    new URLSearchParams({
      response_type: 'code',
      client_id: registered.body.client_id as string,
      redirect_uri: CALLBACK,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }),
  )
  if (!validation.ok) throw new Error('invalid authorize params')
  return validation.params
}

/** Runs the whole flow for a user and returns the tokens. */
async function connect(user: User): Promise<{ tokens: TokenResponse; params: AuthorizeParams }> {
  const { verifier, challenge } = pkcePair()
  const params = authorizeParams(challenge)
  const code = await createAuthorizationCode(payload, user, params)
  const tokens = await exchangeAuthorizationCode(payload, params.client, {
    code,
    redirectUri: CALLBACK,
    codeVerifier: verifier,
  })
  if ('error' in tokens) throw new Error(tokens.description)
  return { tokens, params }
}

async function settingsFor(accessToken: string | null) {
  const req = await createLocalReq({}, payload)
  req.headers = new Headers(accessToken ? { authorization: `Bearer ${accessToken}` } : {})
  const override = mcpOverrideAuth({
    collections: {
      posts: { enabled: true },
      'form-submissions': { enabled: true },
      users: { enabled: true },
    },
    globals: { header: { enabled: true }, 'site-settings': { enabled: true } },
  })
  return override(req, async () => {
    throw new Error('API keys must not be used')
  })
}

beforeAll(async () => {
  payload = await getTestPayload()
  users = await ensureRoleUsers(payload)
})

describe('token flow', () => {
  it('exchanges a code once, with the right PKCE verifier only', async () => {
    const { verifier, challenge } = pkcePair()
    const params = authorizeParams(challenge)
    const code = await createAuthorizationCode(payload, users.board, params)

    const wrongVerifier = await exchangeAuthorizationCode(payload, params.client, {
      code,
      redirectUri: CALLBACK,
      codeVerifier: pkcePair().verifier,
    })
    expect(wrongVerifier).toMatchObject({ error: 'invalid_grant' })

    const otherClient = parseClientId(authorizeParams(challenge).client.clientId)!
    const otherClientResult = await exchangeAuthorizationCode(
      payload,
      { ...otherClient, clientId: `${otherClient.clientId}x` },
      { code, redirectUri: CALLBACK, codeVerifier: verifier },
    )
    expect(otherClientResult).toMatchObject({ error: 'invalid_grant' })

    const tokens = await exchangeAuthorizationCode(payload, params.client, {
      code,
      redirectUri: CALLBACK,
      codeVerifier: verifier,
    })
    expect(tokens).toMatchObject({ token_type: 'Bearer', scope: 'mcp' })

    const reused = await exchangeAuthorizationCode(payload, params.client, {
      code,
      redirectUri: CALLBACK,
      codeVerifier: verifier,
    })
    expect(reused).toMatchObject({ error: 'invalid_grant' })
  })

  it('maps the access token to the user and rotates the refresh token', async () => {
    const { tokens, params } = await connect(users.editor)
    expect((await userForAccessToken(payload, tokens.access_token))?.id).toBe(users.editor.id)
    expect(await userForAccessToken(payload, 'sgbr_at_invalid')).toBeNull()
    expect(await userForAccessToken(payload, null)).toBeNull()

    const refreshed = await refreshAccessToken(payload, params.client, tokens.refresh_token)
    if ('error' in refreshed) throw new Error(refreshed.description)
    expect(await userForAccessToken(payload, tokens.access_token)).toBeNull()
    expect((await userForAccessToken(payload, refreshed.access_token))?.id).toBe(users.editor.id)
    expect(await refreshAccessToken(payload, params.client, tokens.refresh_token)).toMatchObject({
      error: 'invalid_grant',
    })
  })

  it('stops working when the connection is deleted', async () => {
    const { tokens } = await connect(users.advisory)
    await payload.delete({
      collection: 'mcp-connections',
      where: { user: { equals: users.advisory.id } },
      overrideAccess: true,
    })
    expect(await userForAccessToken(payload, tokens.access_token)).toBeNull()
  })

  it('purges codes that were never exchanged', async () => {
    const params = authorizeParams(pkcePair().challenge)
    await createAuthorizationCode(payload, users.admin, params)
    await payload.update({
      collection: 'mcp-connections',
      where: { refreshTokenHash: { exists: false } },
      data: { codeExpiresAt: new Date(Date.now() - 1000).toISOString() },
      overrideAccess: true,
    })
    expect(await purgeMcpConnections(payload)).toBeGreaterThanOrEqual(1)
    const left = await payload.find({
      collection: 'mcp-connections',
      where: { refreshTokenHash: { exists: false } },
      overrideAccess: true,
    })
    expect(left.totalDocs).toBe(0)
  })
})

describe('tools per role (same permissions as in the admin)', () => {
  it('answers without or with an invalid token with 401 and a login hint', async () => {
    await expect(settingsFor(null)).rejects.toMatchObject({ status: 401 })
    await expect(settingsFor('sgbr_at_invalid')).rejects.toMatchObject({ status: 401 })
    const challenge = oauthChallenge()
    expect(challenge.status).toBe(401)
    expect(challenge.headers.get('www-authenticate')).toContain(
      'resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/api/mcp"',
    )
  })

  const expected: Record<
    Role,
    {
      postsDelete: boolean
      header: boolean
      submissions: boolean
      siteSettings: boolean
      usersCreate: boolean
    }
  > = {
    admin: {
      postsDelete: true,
      header: true,
      submissions: true,
      siteSettings: true,
      usersCreate: true,
    },
    board: {
      postsDelete: true,
      header: true,
      submissions: true,
      siteSettings: false,
      usersCreate: false,
    },
    editor: {
      postsDelete: false,
      header: false,
      submissions: false,
      siteSettings: false,
      usersCreate: false,
    },
    advisory: {
      postsDelete: false,
      header: false,
      submissions: false,
      siteSettings: false,
      usersCreate: false,
    },
  }

  it.each(Object.keys(expected) as Role[])('%s gets the tools of their role', async (role) => {
    const { tokens } = await connect(users[role])
    const settings = await settingsFor(tokens.access_token)
    const rule = expected[role]
    expect(settings.user.id).toBe(users[role].id)
    expect(settings.posts).toMatchObject({ find: true, delete: rule.postsDelete })
    expect((settings.posts as { create: boolean }).create).toBe(role !== 'advisory')
    expect(settings.header).toEqual({ find: true, update: rule.header })
    expect((settings.formSubmissions as { find: boolean }).find).toBe(rule.submissions)
    expect((settings.siteSettings as { update: boolean }).update).toBe(rule.siteSettings)
    expect((settings.users as { create: boolean }).create).toBe(rule.usersCreate)
  })
})

describe('AI connections in the admin', () => {
  it('everyone sees only their own connections, the admin sees all', async () => {
    await connect(users.editor)
    await connect(users.board)
    const asEditor = await payload.find({
      collection: 'mcp-connections',
      user: users.editor,
      overrideAccess: false,
      limit: 100,
    })
    expect(asEditor.totalDocs).toBeGreaterThan(0)
    expect(
      asEditor.docs.every(
        (doc) => (typeof doc.user === 'object' ? doc.user?.id : doc.user) === users.editor.id,
      ),
    ).toBe(true)
    const asAdmin = await payload.find({
      collection: 'mcp-connections',
      user: users.admin,
      overrideAccess: false,
      limit: 100,
      depth: 0,
    })
    expect(asAdmin.docs.some((doc) => doc.user === users.board.id)).toBe(true)
  })

  it('never exposes token hashes and cannot be created through the API', async () => {
    const result = await payload.find({
      collection: 'mcp-connections',
      user: users.admin,
      overrideAccess: false,
      limit: 1,
    })
    const doc = result.docs[0] as unknown as Record<string, unknown>
    expect(doc.clientName).toBeTruthy()
    for (const field of ['accessTokenHash', 'refreshTokenHash', 'codeHash', 'clientId']) {
      expect(doc[field]).toBeUndefined()
    }
    await expect(
      payload.create({
        collection: 'mcp-connections',
        user: users.admin,
        overrideAccess: false,
        data: { clientName: 'x', user: users.admin.id },
      }),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('a user can disconnect their own app but not someone else’s', async () => {
    const { tokens } = await connect(users.editor)
    const boardConnection = await payload.find({
      collection: 'mcp-connections',
      where: { user: { equals: users.board.id } },
      overrideAccess: true,
      limit: 1,
    })
    const denied = await payload
      .delete({
        collection: 'mcp-connections',
        id: boardConnection.docs[0].id,
        user: users.editor,
        overrideAccess: false,
      })
      .then(
        () => true,
        () => false,
      )
    expect(denied).toBe(false)
    await payload.delete({
      collection: 'mcp-connections',
      where: { user: { equals: users.editor.id } },
      user: users.editor,
      overrideAccess: false,
    })
    const left = await payload.find({
      collection: 'mcp-connections',
      where: { user: { equals: users.editor.id } },
      overrideAccess: true,
    })
    expect(left.totalDocs).toBe(0)
    expect(await userForAccessToken(payload, tokens.access_token)).toBeNull()
  })
})
