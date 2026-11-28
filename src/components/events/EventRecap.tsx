'use client'

import { useEffect, useRef, type ReactNode } from 'react'

import type { Media } from '@/payload-types'

import { MediaImage } from '../ui/MediaImage'

export type RecapChapter = {
  id: string
  image: Media
  heading?: string | null
  text?: string | null
}

type Props = {
  title?: string | null
  eyebrow: string
  intro?: ReactNode
  chapters: RecapChapter[]
  labels: { chapter: string; viewPhoto: string }
}

const pad = (value: number) => String(value).padStart(2, '0')

/**
 * Recap of a past event, told chapter by chapter like on the old site: while scrolling,
 * each photo is uncovered from below and settles, then its text fades in; a line on the
 * left fills with the reading progress. Styles in globals.css (`.recap-*`); without
 * JavaScript or with reduced motion everything is simply visible.
 */
export function EventRecap({ title, eyebrow, intro, chapters, labels }: Props) {
  const listRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const items = Array.from(list.querySelectorAll<HTMLElement>('[data-recap-chapter]'))
    if (!('IntersectionObserver' in window)) {
      for (const item of items) item.dataset.recapChapter = 'visible'
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          ;(entry.target as HTMLElement).dataset.recapChapter = 'visible'
          observer.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -15% 0px' },
    )
    for (const item of items) observer.observe(item)

    // Progress line: how far the middle of the screen has moved through the chapters.
    let frame = 0
    const update = () => {
      frame = 0
      const rect = list.getBoundingClientRect()
      const progress = (window.innerHeight * 0.55 - rect.top) / Math.max(rect.height, 1)
      list.style.setProperty('--recap-progress', String(Math.min(1, Math.max(0, progress))))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <section aria-label={title ?? eyebrow} className="min-w-0">
      <p className="kicker mb-3">{eyebrow}</p>
      {title && <h2 className="headline-lg max-w-3xl">{title}</h2>}
      {intro && <div className="mt-4">{intro}</div>}

      <ol ref={listRef} className="recap-chapters mt-10">
        {chapters.map((chapter, index) => (
          <li key={chapter.id} data-recap-chapter="hidden" className="recap-chapter">
            <a
              href={chapter.image.url ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${labels.viewPhoto} ${index + 1} / ${chapters.length}`}
              className="recap-photo relative block aspect-[3/2] overflow-hidden bg-band"
            >
              <MediaImage
                media={chapter.image}
                size="hero"
                fill
                priority={index === 0}
                sizes="(min-width: 1024px) 720px, 100vw"
                className="object-cover"
              />
            </a>
            <div className="recap-copy mt-6">
              <span aria-hidden className="recap-numeral">
                {pad(index + 1)}
              </span>
              <p className="meta mt-1 uppercase tracking-[0.12em]">
                {labels.chapter} {pad(index + 1)} / {pad(chapters.length)}
              </p>
              {chapter.heading && <h3 className="headline-md mt-2">{chapter.heading}</h3>}
              {chapter.text && (
                <div className="prose mt-4 max-w-none text-text dark:prose-invert prose-p:leading-[1.75]">
                  {chapter.text
                    .split(/\n\s*\n/)
                    .filter((paragraph) => paragraph.trim())
                    .map((paragraph, paragraphIndex) => (
                      <p key={paragraphIndex}>{paragraph.trim()}</p>
                    ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
