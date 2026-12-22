import { cx } from '../../ui/classes.ts'

/** A choice beside the stats that changes what they count. Gold like the thing it stands for. */
export const statSwitchClass = (isOn: boolean) =>
  cx(
    'flex h-7 items-center justify-center gap-1 rounded-md border px-1.5 lg:max-xl:px-0.5 text-note font-medium whitespace-nowrap transition-colors max-lg:h-11',
    isOn
      ? 'border-tone/45 bg-tone/12 text-tone'
      : 'text-quiet hover:border-ink/30 hover:bg-ink/5 hover:text-ink data-popup-open:border-ink/30 data-popup-open:bg-ink/5 data-popup-open:text-ink',
  )
