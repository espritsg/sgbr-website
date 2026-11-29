import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { importExportPlugin } from '@payloadcms/plugin-import-export'
import { type MCPPluginConfig, mcpPlugin } from '@payloadcms/plugin-mcp'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { searchPlugin } from '@payloadcms/plugin-search'
import { seoPlugin } from '@payloadcms/plugin-seo'
import type { Plugin } from 'payload'

import {
  exportAccess,
  formAccess,
  formSubmissionAccess,
  isAdmin,
  nobody,
  redirectAccess,
  searchAccess,
} from '@/access/permissions'
import { formsGroup, settingsGroup } from '@/collections/shared'
import { formEmailTemplate } from '@/lib/forms/formEmail'
import { mcpOverrideAuth, withOAuthChallenge } from '@/lib/mcp/access'
import { guardSubmission } from '@/lib/forms/submissionGuard'
import { storagePlugins } from '@/lib/storage'

import { searchBeforeSync } from './searchSync'

// On unless explicitly switched off (docs/mcp.md).
const isMcpEnabled = process.env.MCP_ENABLED !== 'false'

const all = { find: true, create: true, update: true, delete: true }
const findAndUpdate = { find: true, update: true }

/**
 * What the MCP endpoint offers: every collection and global of the admin except users
 * and internal tables. Whether a user really gets a tool depends on their role
 * (src/lib/mcp/access.ts).
 */
const mcpEntities = {
  collections: {
    posts: {
      enabled: all,
      description: 'Articles: interviews, essays, news. Bilingual (locale en/de).',
    },
    people: { enabled: all, description: 'People: interview partners, speakers, authors.' },
    issues: { enabled: all, description: 'Print issues of the magazine.' },
    events: { enabled: all, description: 'Events with speakers, registration form and recap.' },
    topics: { enabled: all, description: 'Topics (categories) for articles.' },
    'team-members': { enabled: all, description: 'Team page: members of the SGBR team.' },
    pages: { enabled: all, description: 'Static pages built from blocks (about, contact, …).' },
    media: { enabled: all, description: 'Images and files with alt text.' },
    newsletters: {
      enabled: all,
      description: 'Newsletter texts. Sending happens in the admin, never via MCP.',
    },
    forms: { enabled: all, description: 'Forms (e.g. event registration).' },
    'form-submissions': {
      enabled: all,
      description: 'Submissions of forms. Contains personal data.',
    },
    redirects: { enabled: all, description: 'URL redirects.' },
  },
  globals: {
    homepage: { enabled: findAndUpdate, description: 'Homepage layout and featured content.' },
    header: { enabled: findAndUpdate, description: 'Site header navigation.' },
    footer: { enabled: findAndUpdate, description: 'Site footer.' },
    'site-settings': { enabled: findAndUpdate, description: 'Site settings.' },
  },
} satisfies Pick<MCPPluginConfig, 'collections' | 'globals'>

const mcpInstructions = [
  'This is the CMS of the St. Gallen Business Review (SGBR) website, with the permissions of the logged-in user.',
  'Content is bilingual: pass locale "en" or "de". Each document has an original language; the other language falls back to it.',
  'Save new or changed content as draft (draft: true) unless the user explicitly asks to publish.',
  'Never delete anything or schedule a newsletter unless the user explicitly asks for it, and confirm first.',
  'Rich text fields use the Lexical JSON format; read an existing document first to copy its structure.',
].join(' ')

export function plugins(): Plugin[] {
  return [
    ...storagePlugins(),

    seoPlugin({
      // Fields are placed by hand in a separate SEO tab (src/fields/seoTab.ts).
      collections: [],
      uploadsCollection: 'media',
      tabbedUI: false,
      generateTitle: ({ doc }) => {
        const title =
          (doc as { title?: string; slug?: string })?.title ?? (doc as { slug?: string })?.slug
        return title ? `${title} | St. Gallen Business Review` : 'St. Gallen Business Review'
      },
      generateDescription: ({ doc }) =>
        (doc as { summary?: string; tagline?: string })?.summary ??
        (doc as { tagline?: string })?.tagline ??
        '',
    }),

    redirectsPlugin({
      collections: ['posts', 'pages', 'issues', 'events', 'people', 'topics'],
      redirectTypes: ['301', '302', '307', '308'],
      overrides: {
        access: redirectAccess,
        admin: { group: settingsGroup },
        labels: {
          singular: { de: 'Weiterleitung', en: 'Redirect' },
          plural: { de: 'Weiterleitungen', en: 'Redirects' },
        },
      },
    }),

    searchPlugin({
      collections: ['posts', 'issues', 'events', 'people'],
      localize: true,
      defaultPriorities: { posts: 10, issues: 20, events: 30, people: 40 },
      beforeSync: searchBeforeSync,
      searchOverrides: {
        access: searchAccess,
        admin: {
          group: settingsGroup,
          hidden: ({ user }) => (user as { role?: string })?.role !== 'admin',
        },
        labels: {
          singular: { de: 'Suchindex', en: 'Search index' },
          plural: { de: 'Suchindex', en: 'Search index' },
        },
        fields: ({ defaultFields }) => [
          ...defaultFields,
          { name: 'slug', type: 'text', index: true, admin: { readOnly: true } },
          { name: 'excerpt', type: 'textarea', localized: true, admin: { readOnly: true } },
        ],
      },
    }),

    formBuilderPlugin({
      fields: {
        text: true,
        email: true,
        textarea: true,
        select: true,
        checkbox: true,
        number: true,
        country: true,
        message: true,
        upload: true,
        date: false,
        state: false,
        radio: false,
        payment: false,
      },
      uploadCollections: ['application-files'],
      // Form mails get the SGBR email template (src/emails/layout.ts).
      beforeEmail: formEmailTemplate,
      redirectRelationships: ['pages', 'posts', 'events'],
      formOverrides: {
        access: formAccess,
        admin: { group: formsGroup },
        labels: {
          singular: { de: 'Formular', en: 'Form' },
          plural: { de: 'Formulare', en: 'Forms' },
        },
        fields: ({ defaultFields }) => [
          ...defaultFields,
          {
            name: 'retentionMonths',
            type: 'number',
            defaultValue: 6,
            min: 1,
            required: true,
            label: { de: 'Aufbewahrung (Monate)', en: 'Retention (months)' },
            admin: {
              position: 'sidebar',
              description: {
                de: 'Einsendungen und Dateien werden so viele Monate nach dem Event gelöscht (ohne Event: nach dem Einsendedatum).',
                en: 'Submissions and files are deleted this many months after the event (without event: after submission).',
              },
            },
          },
        ],
      },
      formSubmissionOverrides: {
        access: formSubmissionAccess,
        admin: {
          group: formsGroup,
          defaultColumns: ['form', 'event', 'createdAt'],
        },
        labels: {
          singular: { de: 'Einsendung', en: 'Submission' },
          plural: { de: 'Einsendungen', en: 'Submissions' },
        },
        // Honeypot, rate limit and event checks before anything is stored (docs/formulare.md).
        hooks: { beforeOperation: [guardSubmission] },
        fields: ({ defaultFields }) => [
          ...defaultFields,
          {
            name: 'event',
            type: 'relationship',
            relationTo: 'events',
            index: true,
            label: { de: 'Event', en: 'Event' },
            admin: { readOnly: true, position: 'sidebar' },
          },
        ],
      },
    }),

    importExportPlugin({
      collections: [
        { slug: 'posts', import: false },
        { slug: 'people', import: false },
        { slug: 'issues', import: false },
        { slug: 'events', import: false },
        { slug: 'topics', import: false },
        { slug: 'team-members', import: false },
        { slug: 'form-submissions', import: false },
      ],
      overrideExportCollection: ({ collection }) => ({
        ...collection,
        access: exportAccess,
        admin: { ...collection.admin, group: settingsGroup },
      }),
      overrideImportCollection: ({ collection }) => ({
        ...collection,
        access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
        admin: { ...collection.admin, group: settingsGroup, hidden: true },
      }),
    }),

    // AI apps (Claude, ChatGPT) via /api/mcp, login with the normal admin account over
    // OAuth (docs/mcp.md). Each user gets the tools for exactly what their role may do.
    mcpPlugin({
      disabled: !isMcpEnabled,
      ...mcpEntities,
      overrideAuth: mcpOverrideAuth(mcpEntities),
      mcp: {
        serverOptions: {
          serverInfo: { name: 'SGBR', version: '1.0.0' },
          instructions: mcpInstructions,
        },
      },
      // The plugin's own API keys are not used (login is OAuth); the collection stays in
      // the schema because the plugin always adds it, but is hidden and cannot be filled.
      overrideApiKeyCollection: (collection) => ({
        ...collection,
        access: { read: isAdmin, create: nobody, update: nobody, delete: isAdmin },
        admin: { ...collection.admin, group: settingsGroup, hidden: true },
      }),
    }),
    withOAuthChallenge,
  ]
}
