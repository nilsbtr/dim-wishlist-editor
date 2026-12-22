/** Shared look of everything that floats above the page. */
export const popupClass =
  'rounded-lg border bg-float text-ink shadow-float outline-none transition duration-100 ' +
  'origin-(--transform-origin) data-starting-style:scale-97 data-starting-style:opacity-0 ' +
  'data-ending-style:scale-97 data-ending-style:opacity-0'

/** Text fields and select boxes. */
export const fieldClass =
  'w-full rounded-md border bg-ink/4 px-3 text-small transition-colors hover:border-ink/30 ' +
  'focus-visible:border-ink/60 focus-visible:outline-2 focus-visible:outline-offset-0 ' +
  'focus-visible:outline-ink/25 aria-invalid:border-trash aria-invalid:hover:border-trash'

/** Lets a finger hit what is only as high as its text. */
export const reachClass =
  'relative pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-3'

/** A link inside a sentence. */
export const textLinkClass =
  `${reachClass} ` +
  'font-medium text-ink underline decoration-accent-ink/60 underline-offset-3 hover:decoration-accent-ink'
