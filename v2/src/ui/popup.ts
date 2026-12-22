/** Shared look of everything that floats above the page. */
export const popupClass =
  'rounded-lg border bg-card text-ink shadow-float outline-none transition duration-100 ' +
  'origin-(--transform-origin) data-starting-style:scale-97 data-starting-style:opacity-0 ' +
  'data-ending-style:scale-97 data-ending-style:opacity-0'

export const menuItemClass =
  'mx-1 flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-small outline-none select-none ' +
  'data-highlighted:bg-ink/8 data-disabled:opacity-40'

/** Text fields and select boxes. */
export const fieldClass =
  'w-full rounded-md border bg-ink/4 px-3 text-small transition-colors hover:border-ink/30 ' +
  'focus-visible:border-ink/60 focus-visible:outline-2 focus-visible:outline-offset-0 ' +
  'focus-visible:outline-ink/25'

/** A link inside a sentence. */
export const textLinkClass =
  'font-medium text-ink underline decoration-accent-ink/60 underline-offset-3 hover:decoration-accent-ink'
