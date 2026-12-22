/** Below `lg` the rolls of a weapon are in a drawer, and the page scrolls as a whole. */
export const isSmallScreen = () => !matchMedia('(width >= 64rem)').matches

/** Below `md` the stats are in there too. */
export const isPhone = () => !matchMedia('(width >= 48rem)').matches
