'use client'

import { useState } from 'react'

import { Check, Copy } from '../ui/icons'

/** Copies a text to the clipboard and confirms it for two seconds. */
export function CopyButton({
  value,
  label,
  copiedLabel,
}: {
  value: string
  label: string
  copiedLabel: string
}) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch {
          // Clipboard blocked by the browser: the address stays visible to copy by hand.
        }
      }}
      className="inline-flex shrink-0 items-center gap-2 border-l border-line px-4 py-3 text-sm font-semibold transition-colors duration-200 hover:bg-band"
    >
      {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  )
}
