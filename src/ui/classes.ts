/** Joins class names and leaves out the ones that are off. */
export const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ')
