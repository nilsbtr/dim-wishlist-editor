/** Shown while the weapon data loads. It waits a moment, so a quick start does not flicker. */
export const Loading = () => (
  <div role="status" aria-label="Loading" className="grid h-dvh place-items-center">
    <span
      aria-hidden
      className="size-14 animate-wait bg-quiet [mask:url(/logo.svg)_center/contain_no-repeat]"
    />
  </div>
)
