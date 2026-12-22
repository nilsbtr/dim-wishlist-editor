import type { ReactNode } from 'react'

/** Explains how to use an export. The names are those of DIM's own settings page. */
export const DimSteps = ({ children }: { children: ReactNode }) => (
  <>
    <p className="font-semibold">Load it in DIM</p>
    <ol className="mt-1.5 list-decimal space-y-1 pl-4.5 text-pretty text-quiet marker:text-quiet">
      <li>
        Open DIM’s settings and go to <b className="font-medium text-ink">Wish List</b>.
      </li>
      {children}
    </ol>
  </>
)
