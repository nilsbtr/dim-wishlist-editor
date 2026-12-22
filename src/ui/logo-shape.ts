/**
 * The logo on a 64 x 64 grid: three perk columns, one lit perk in each, and the part that joins them
 * to a check. `logo.tsx` draws it in the app and `brand/build.ts` makes the icon files from it.
 */
export const LOGO = {
  size: 64,
  corner: 15,
  /** From left to right. The even steps put every socket on whole pixels, even at 16 px. */
  sockets: [
    [16, 32],
    [32, 48],
    [48, 16],
  ],
  socketRadius: 4.5,
  column: { width: 12, top: 8, height: 48 },
  /** The line through the sockets, 16 wide, with the corner inside slightly rounded. */
  part: 'M21.66 26.34L27.85 32.53A2 2 0 0 0 31.05 32.01L40.84 12.42A8 8 0 0 1 55.16 19.58L39.16 51.58A8 8 0 0 1 26.34 53.66L10.34 37.66A8 8 0 0 1 21.66 26.34Z',
} as const

/** The same in both themes. Two colors are a gradient from top to bottom. */
export const LOGO_COLORS = {
  tile: ['#ffb53d', '#ee920a'],
  part: ['#3a2d1c', '#120e09'],
  socket: ['#fff3da', '#ffcf85'],
  /** Columns and the shadow of the part. */
  shade: '#7a3f00',
} as const
