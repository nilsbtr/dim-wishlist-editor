import { cx } from '../../ui/classes.ts'

/** Buttons below each other: their icons, labels and keys share the same lines. */
export const inColumnClass =
  'justify-center md:justify-start md:gap-1.5 md:px-2 lg:max-xl:gap-1 lg:max-xl:px-1.5'
/** Icons of any size take the same width. The key goes to the end. */
export const inColumn = { icon: 'w-4 shrink-0', key: '-mr-0.5 ml-auto max-xl:hidden' }

/** A choice beside the stats that changes what they count. Gold like the thing it stands for. */
export const statSwitchClass = (isOn: boolean) =>
  cx(
    'flex h-7 items-center gap-1 rounded-md border px-1.5 text-note font-medium whitespace-nowrap transition-colors max-lg:h-11',
    inColumnClass,
    isOn
      ? 'border-tone/45 bg-tone/12 text-tone'
      : 'text-quiet hover:border-ink/30 hover:bg-ink/5 hover:text-ink data-popup-open:border-ink/30 data-popup-open:bg-ink/5 data-popup-open:text-ink',
  )
