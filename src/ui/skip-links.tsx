import { cx } from './classes.ts'

interface SkipLinksProps {
  /** Ids of parts of the page that can take the focus, with their names. */
  targets: [id: string, name: string, className?: string][]
}

/** The first stops of the Tab key. They lead past the bars at the top and show up only then. */
export const SkipLinks = ({ targets }: SkipLinksProps) =>
  targets.map(([id, name, className]) => (
    <button
      key={id}
      type="button"
      onClick={() => {
        const target = document.getElementById(id)
        // From there the arrow keys go on.
        const entrance = target?.querySelector<HTMLElement>('[data-entrance]')
        ;(entrance ?? target)?.focus()
      }}
      className={cx(
        'fixed top-2 left-2 z-70 h-10 rounded-md border bg-float px-4 text-small font-semibold shadow-float not-focus-visible:sr-only',
        className,
      )}
    >
      Skip to {name}
    </button>
  ))
