import {
  type Catalog,
  type CatalogWeapon,
  PERK_STATUSES,
  type PerkStatus,
  type Plug,
  type RollData,
} from './dataset.ts'

/** One perk a player can choose in a column. */
export interface PerkOption {
  /**
   * Usually one hash. A few weapons have twins: two hashes with the same name and effect. Either
   * can drop, so choosing the perk always chooses all of them.
   */
  hashes: number[]
  name: string
  status: PerkStatus
  /** This weapon can have the enhanced version. DIM treats it as the same perk. */
  enhanceable: boolean
  plug: Plug
}

export interface PerkColumn {
  socket: number
  label: string
  options: PerkOption[]
}

const ADEPT_SUFFIX = / \((Adept|Timelost|Harrowed)\)$/

/** Read-only view of the dataset with the lookups the app needs. */
export class Armory {
  readonly catalog: Catalog
  readonly data: RollData
  readonly #weapons: Map<number, CatalogWeapon>
  readonly #families: Map<string, CatalogWeapon[]>
  readonly #bases: Map<number, number>
  readonly #columns = new Map<number, PerkColumn[]>()

  constructor(catalog: Catalog, data: RollData) {
    this.catalog = catalog
    this.data = data
    this.#weapons = new Map(catalog.weapons.map((weapon) => [weapon.hash, weapon]))
    this.#families = Map.groupBy(catalog.weapons, (weapon) => familyOf(weapon))
    this.#bases = new Map(
      Object.entries(data.plugs).flatMap(([hash, plug]) =>
        plug.enhanced === undefined ? [] : [[plug.enhanced.hash, Number(hash)]],
      ),
    )
  }

  weapon(hash: number) {
    return this.#weapons.get(hash)
  }

  plug(hash: number): Plug | undefined {
    return this.data.plugs[hash]
  }

  /** Enhanced perks become their base perk, everything else stays. */
  baseOf(hash: number) {
    return this.#bases.get(hash) ?? hash
  }

  columns(weapon: number): PerkColumn[] {
    const cached = this.#columns.get(weapon)
    if (cached) return cached

    const columns = (this.data.weapons[weapon]?.columns ?? []).map(([socket, label, pool]) => {
      const options = new Map<string, PerkOption>()
      for (const [hash, status, enhanceable] of this.data.pools[pool]!) {
        const plug = this.data.plugs[hash]!
        const twin = options.get(plug.name)
        if (twin) twin.hashes.push(hash)
        else
          options.set(plug.name, {
            hashes: [hash],
            name: plug.name,
            status: PERK_STATUSES[status]!,
            enhanceable: enhanceable === 1,
            plug,
          })
      }
      return { socket, label, options: [...options.values()] }
    })
    this.#columns.set(weapon, columns)
    return columns
  }

  /** Other releases of the same weapon, newest first. DIM matches each of them separately. */
  versionsOf(hash: number): CatalogWeapon[] {
    const weapon = this.weapon(hash)
    if (!weapon) return []
    return this.#families
      .get(familyOf(weapon))!
      .filter((other) => other.hash !== hash)
      .toSorted((a, b) => b.release - a.release || a.name.localeCompare(b.name))
  }

  /**
   * Some releases contain the same weapon more than once: with another origin trait, or as
   * a holofoil in several colors. Players see one weapon, DIM sees several.
   */
  duplicatesOf(hash: number): CatalogWeapon[] {
    const { name, release } = this.weapon(hash) ?? {}
    return this.versionsOf(hash).filter((other) => other.name === name && other.release === release)
  }

  /**
   * Names a perk that tells a weapon apart from duplicates with the same looks, usually its origin
   * trait.
   */
  distinction(hash: number): string | undefined {
    const isHolofoil = ({ tags }: CatalogWeapon) => tags?.includes('holofoil') ?? false
    const duplicates = this.duplicatesOf(hash).filter(
      (other) => isHolofoil(other) === isHolofoil(this.weapon(hash)!),
    )
    if (duplicates.length === 0) return undefined
    const mine = this.#perkNames(hash)
    const others = duplicates.map((duplicate) => this.#perkNames(duplicate.hash))
    const only = [...mine].find((perk) => others.every((names) => !names.has(perk)))
    if (only) return `with ${only}`
    const missing = [...others[0]!].find((perk) => !mine.has(perk))
    return missing && `without ${missing}`
  }

  #perkNames(hash: number) {
    const options = this.columns(hash).flatMap((column) => column.options)
    return new Set(options.filter(({ status }) => status !== 'unlikely').map(({ name }) => name))
  }
}

const familyOf = (weapon: CatalogWeapon) =>
  [
    weapon.name.replace(ADEPT_SUFFIX, ''),
    weapon.type,
    weapon.rarity,
    weapon.element,
    weapon.slot,
  ].join('|')
