import { getLocale, getTranslations } from 'next-intl/server'

import type { AppLocale } from '@/i18n/routing'
import { calendarLinks } from '@/lib/feeds/calendar'

import { FormDialog, FormDialogButton } from '../forms/FormDialog'
import { buttonClass } from '../ui/Button'
import { CalendarPlus, DownloadSimple } from '../ui/icons'
import { CopyButton } from './CopyButton'

const DIALOG_ID = 'subscribe-calendar'

/**
 * Button and dialog to subscribe to the calendar feed of all speaker events
 * (docs/kalender.md). A link to /events#subscribe-calendar opens the dialog directly.
 */
export async function CalendarSubscribe({ className = '' }: { className?: string }) {
  const t = await getTranslations('events.calendar')
  const links = calendarLinks((await getLocale()) as AppLocale)
  const apps = [
    { label: t('apple'), href: links.webcal, external: false },
    { label: t('google'), href: links.google, external: true },
    { label: t('outlook'), href: links.outlook, external: true },
  ]
  return (
    <>
      <FormDialogButton dialogId={DIALOG_ID} variant="secondary" className={className}>
        <CalendarPlus aria-hidden className="size-4" />
        {t('button')}
      </FormDialogButton>
      <FormDialog id={DIALOG_ID} title={t('title')} intro={t('intro')}>
        <ul className="flex flex-col gap-3">
          {apps.map((app) => (
            <li key={app.href}>
              <a
                href={app.href}
                {...(app.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className={buttonClass('secondary', 'w-full')}
              >
                {app.label}
              </a>
            </li>
          ))}
        </ul>
        <h3 className="kicker mt-8 text-muted!">{t('otherTitle')}</h3>
        <p className="mt-2 text-[0.875rem] leading-relaxed text-muted">{t('otherText')}</p>
        <div className="mt-3 flex items-stretch border border-line">
          <code className="min-w-0 flex-1 self-center truncate px-3 text-[0.8125rem]">
            {links.https}
          </code>
          <CopyButton value={links.https} label={t('copy')} copiedLabel={t('copied')} />
        </div>
        <a
          href={links.https}
          download
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold underline decoration-transparent underline-offset-4 transition-colors duration-200 hover:decoration-current"
        >
          <DownloadSimple aria-hidden className="size-4" />
          {t('download')}
        </a>
        <p className="meta mt-1">{t('downloadHint')}</p>
      </FormDialog>
    </>
  )
}
