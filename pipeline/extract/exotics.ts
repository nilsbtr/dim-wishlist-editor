import { PERK_STATUSES } from '../../src/domain/dataset.ts'
import { type Item, type Manifest, nameOf } from '../manifest.ts'
import { allowedKinds, type Column, isRealPlug, plugSet } from './columns.ts'
import { isExotic } from './weapons.ts'

export const CATALYST_LABEL = 'Catalyst / Refit'

/** A finished catalyst does something. The empty and "Upgrade Masterwork" stages do not. */
const hasEffect = (plug: Item) =>
  nameOf(plug) !== 'Upgrade Masterwork' &&
  Boolean(plug.perks?.length || plug.investmentStats?.length)

/**
 * Reads an exotic's catalyst. Most have a single one, some newer exotics let you choose between
 * several "refits", and those behave like any other perk column.
 */
export function readCatalyst(m: Manifest, weapon: Item): { column?: Column; catalyst?: number[] } {
  if (!isExotic(weapon)) return {}
  for (const [socketIndex, socket] of weapon.sockets!.socketEntries.entries()) {
    const kinds = allowedKinds(m, socket)
    if (!kinds.some((kind) => kind.endsWith('masterwork') || kind === 'catalysts')) continue

    // Exotics from the first years only name the finished catalyst in the socket type.
    const finished = m.SocketType[socket.socketTypeHash]!.plugWhitelist.flatMap(
      (row) => row.reinitializationPossiblePlugHashes ?? [],
    )
    const listed = [
      ...plugSet(m, socket.reusablePlugSetHash),
      ...plugSet(m, socket.randomizedPlugSetHash),
      ...socket.reusablePlugItems,
    ].map((row) => row.plugItemHash)
    const hashes = [...new Set(finished.length > 0 ? finished : listed)].filter((hash) => {
      const plug = m.InventoryItem[hash]
      return isRealPlug(plug) && hasEffect(plug)
    })
    if (hashes.length === 0) continue

    const names = new Set(hashes.map((hash) => nameOf(m.InventoryItem[hash])))
    if (names.size === 1) return { catalyst: hashes }
    const always = PERK_STATUSES.indexOf('always')
    return {
      column: { socketIndex, label: CATALYST_LABEL, pool: hashes.map((hash) => [hash, always]) },
    }
  }
  return {}
}

/** Some exotics let the player pick the element instead of having one. */
export const choosesElement = (m: Manifest, weapon: Item) =>
  isExotic(weapon) &&
  weapon.sockets!.socketEntries.some(
    (socket) =>
      socket.randomizedPlugSetHash !== undefined &&
      allowedKinds(m, socket).includes('v300.weapon.damage_type.energy'),
  )
