import { headers as nextHeaders } from 'next/headers'

import { getRole } from '@/access/roles'
import { adminThemeFromRequest, consentPage, errorPage } from '@/lib/mcp/consentPage'
import { readParams } from '@/lib/mcp/http'
import {
  authorizeParamsToForm,
  buildRedirect,
  consentToken,
  issuerUrl,
  validateAuthorizeParams,
  verifyConsentToken,
} from '@/lib/mcp/oauth'
import { createAuthorizationCode } from '@/lib/mcp/tokens'
import { getPayloadClient } from '@/lib/payload'
import type { User } from '@/payload-types'

export const dynamic = 'force-dynamic'

/** The user logged in to the admin (Payload cookie), if they have a role. */
async function currentUser(): Promise<User | null> {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: await nextHeaders() })
  if (!user || user.collection !== 'users') return null
  return getRole(user) ? (user as User) : null
}

function redirectTo(location: string, status: 302 | 303 = 302): Response {
  return new Response(null, {
    status,
    headers: { Location: location, 'Cache-Control': 'no-store' },
  })
}

/**
 * Step 1 of the login (docs/mcp.md): not logged in → admin login, which comes back
 * here; logged in → page to allow access.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const theme = adminThemeFromRequest(request)
  const validation = validateAuthorizeParams(url.searchParams)
  if (!validation.ok) {
    if (!validation.redirect) return errorPage(validation.description, 400, theme)
    return redirectTo(
      buildRedirect(validation.redirectUri, {
        error: validation.error,
        error_description: validation.description,
        state: validation.state,
      }),
    )
  }

  const user = await currentUser()
  if (!user) {
    const back = `/oauth/authorize?${url.searchParams.toString()}`
    return redirectTo(`/admin/login?redirect=${encodeURIComponent(back)}`)
  }

  const { params } = validation
  return consentPage({
    appName: params.client.name,
    appHost: new URL(params.redirectUri).host || params.redirectUri.split(':')[0],
    userName: user.name || user.email,
    role: getRole(user)!,
    formFields: { ...authorizeParamsToForm(params), consent: consentToken(user.id, params) },
    theme,
  })
}

/** Step 2: the user clicked Allow or Cancel on the consent page. */
export async function POST(request: Request) {
  const theme = adminThemeFromRequest(request)
  const origin = request.headers.get('origin')
  if (origin && origin !== 'null' && origin !== new URL(issuerUrl()).origin) {
    return errorPage('Ungültige Anfrage.', 403, theme)
  }
  const form = await readParams(request)
  const validation = validateAuthorizeParams(form)
  if (!validation.ok) {
    if (!validation.redirect) return errorPage(validation.description, 400, theme)
    return redirectTo(
      buildRedirect(validation.redirectUri, {
        error: validation.error,
        error_description: validation.description,
        state: validation.state,
      }),
      303,
    )
  }
  const { params } = validation
  const user = await currentUser()
  if (!user) {
    return errorPage('Du bist im Admin nicht mehr angemeldet.', 403, theme)
  }
  if (!verifyConsentToken(form.get('consent'), user.id, params)) {
    return errorPage('Die Anfrage ist abgelaufen.', 403, theme)
  }

  if (form.get('decision') !== 'allow') {
    return redirectTo(
      buildRedirect(params.redirectUri, { error: 'access_denied', state: params.state }),
      303,
    )
  }
  const code = await createAuthorizationCode(await getPayloadClient(), user, params)
  return redirectTo(buildRedirect(params.redirectUri, { code, state: params.state }), 303)
}
