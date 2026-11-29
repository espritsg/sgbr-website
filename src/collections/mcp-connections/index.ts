import type { CollectionConfig, Field } from 'payload'

import { mcpConnectionAccess, secretFieldAccess } from '@/access/permissions'

import { settingsGroup } from '../shared'

/** Internal fields of the OAuth flow: hidden in the admin, never readable via API. */
const secretField = (name: string, type: 'text' | 'date', index = false): Field =>
  ({
    name,
    type,
    index,
    access: secretFieldAccess,
    admin: { hidden: true },
  }) as Field

/**
 * AI connections: one entry per app (Claude, ChatGPT, …) a user has allowed to use
 * the MCP endpoint with their account (docs/mcp.md). Written only by the OAuth endpoints
 * (src/lib/mcp/tokens.ts). Deleting an entry disconnects the app immediately.
 */
export const McpConnections: CollectionConfig = {
  slug: 'mcp-connections',
  labels: {
    singular: { de: 'KI-Verbindung', en: 'AI connection' },
    plural: { de: 'KI-Verbindungen', en: 'AI connections' },
  },
  access: mcpConnectionAccess,
  admin: {
    group: settingsGroup,
    useAsTitle: 'clientName',
    defaultColumns: ['clientName', 'user', 'lastUsedAt', 'createdAt'],
    description: {
      de: 'Apps wie Claude oder ChatGPT, die mit einem Benutzerkonto auf die Inhalte zugreifen dürfen. Löschen trennt die App sofort.',
      en: 'Apps like Claude or ChatGPT that may access the content with a user account. Deleting disconnects the app immediately.',
    },
  },
  fields: [
    {
      name: 'clientName',
      type: 'text',
      required: true,
      label: { de: 'App', en: 'App' },
      admin: { readOnly: true },
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      // Not required: when the user is deleted, the reference is cleared and the daily
      // job removes the connection (src/lib/mcp/tokens.ts).
      index: true,
      label: { de: 'Benutzer', en: 'User' },
      admin: { readOnly: true },
    },
    {
      name: 'redirectHost',
      type: 'text',
      label: { de: 'Adresse der App', en: 'App address' },
      admin: { readOnly: true },
    },
    {
      name: 'lastUsedAt',
      type: 'date',
      label: { de: 'Zuletzt benutzt', en: 'Last used' },
      admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    secretField('clientId', 'text'),
    secretField('redirectUri', 'text'),
    secretField('codeHash', 'text', true),
    secretField('codeChallenge', 'text'),
    secretField('codeExpiresAt', 'date'),
    secretField('accessTokenHash', 'text', true),
    secretField('accessTokenExpiresAt', 'date'),
    secretField('refreshTokenHash', 'text', true),
    secretField('refreshTokenExpiresAt', 'date', true),
  ],
}
