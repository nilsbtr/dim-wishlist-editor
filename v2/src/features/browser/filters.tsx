import { Popover } from '@base-ui/react/popover'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { SlidersHorizontal } from 'lucide-react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon, WeaponTag } from '../../domain/dataset.ts'
import { plural, releaseName, TAG_LABELS } from '../../domain/labels.ts'
import { type FilterKey, filterValues, type WeaponFilters } from '../../domain/search.ts'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { popupClass } from '../../ui/popup.ts'

type Value = string | number

/** The game's own order. Values that are missing here follow in alphabetical order. */
const ORDER: Value[] =
  'Kinetic Arc Solar Void Stasis Strand Primary Special Heavy Energy Power Exotic Legendary Rare Uncommon Common craftable reshapeable adept holofoil'.split(
    ' ',
  )

const GROUPS: [key: FilterKey, label: string][] = [
  ['type', 'Type'],
  ['element', 'Element'],
  ['ammo', 'Ammo'],
  ['slot', 'Slot'],
  ['champions', 'Champion'],
  ['tags', 'Kind'],
  ['rarity', 'Rarity'],
  ['event', 'Event'],
]

function valuesOf(weapons: CatalogWeapon[], key: FilterKey): Value[] {
  const rank = (value: Value) => {
    const index = ORDER.indexOf(value)
    return index === -1 ? ORDER.length : index
  }
  return [...new Set(weapons.flatMap((weapon) => filterValues(weapon, key)))].toSorted((a, b) =>
    typeof a === 'number' && typeof b === 'number'
      ? b - a
      : rank(a) - rank(b) || String(a).localeCompare(String(b), 'en'),
  )
}

const countOf = (filters: WeaponFilters) =>
  Object.values(filters).reduce((sum, values) => sum + values.length, 0)

interface FiltersProps {
  armory: Armory
  filters: WeaponFilters
  onChange: (filters: WeaponFilters) => void
}

/** All filters, as a column beside the results. */
export function FilterFields({ armory, filters, onChange }: FiltersProps) {
  const { weapons } = armory.catalog
  const ofType = weapons.filter(({ type }) => !filters.type?.length || filters.type.includes(type))
  return (
    <div className="flex flex-col gap-5">
      {countOf(filters) > 0 && (
        <Button look="outline" size="small" className="self-start" onClick={() => onChange({})}>
          Clear {plural(countOf(filters), 'filter')}
        </Button>
      )}
      {GROUPS.map(([key, label]) => (
        <div key={key}>
          <p className="pb-1.5 text-small font-semibold">{label}</p>
          <ToggleGroup
            multiple
            aria-label={label}
            value={(filters[key] ?? []).map(String)}
            onValueChange={(values) => onChange({ ...filters, [key]: values })}
            className="flex flex-wrap gap-1"
          >
            {valuesOf(weapons, key).map((value) => (
              <Toggle
                key={value}
                value={String(value)}
                {...(key === 'element' && { 'data-element': value })}
                className={cx(
                  'h-8 rounded-md px-2.5 text-small font-stretch-90% transition-colors',
                  key === 'element'
                    ? 'bg-light/18 text-light'
                    : 'bg-ink/7 text-quiet hover:text-ink',
                  'data-pressed:bg-light data-pressed:font-semibold data-pressed:text-on-light',
                )}
              >
                {key === 'tags' ? TAG_LABELS[value as WeaponTag] : value}
              </Toggle>
            ))}
          </ToggleGroup>
        </div>
      ))}
      <Choice
        label="Frame"
        values={valuesOf(ofType, 'frame')}
        value={filters.frame?.[0]}
        onChange={(frame) => onChange({ ...filters, frame })}
      />
      <Choice
        label="Release"
        values={valuesOf(weapons, 'release')}
        value={filters.release?.[0]}
        nameOf={(value) => releaseName(Number(value))}
        onChange={([value]) =>
          onChange({ ...filters, release: value === undefined ? [] : [Number(value)] })
        }
      />
    </div>
  )
}

/** The same filters behind a button, where there is no room for a column. */
export function FilterPopover(props: FiltersProps) {
  const count = countOf(props.filters)
  return (
    <Popover.Root>
      <Popover.Trigger className={buttonClass({ look: 'outline', size: 'small' })}>
        <SlidersHorizontal size={15} />
        {count > 0 ? `Filters (${count})` : 'Filters'}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="start" sideOffset={6} className="z-40">
          <Popover.Popup
            className={cx(
              popupClass,
              'max-h-(--available-height) w-104 max-w-[calc(100vw-1.5rem)] overflow-y-auto p-4',
            )}
          >
            <FilterFields {...props} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

interface ChoiceProps {
  label: string
  values: Value[]
  value: Value | undefined
  nameOf?: (value: Value) => string
  onChange: (values: Value[]) => void
}

/** Lists that are too long for buttons. */
function Choice({ label, values, value, nameOf = String, onChange }: ChoiceProps) {
  return (
    <label className="block min-w-0 text-small font-semibold">
      {label}
      <select
        value={value ?? ''}
        onChange={({ target }) => onChange(target.value ? [target.value] : [])}
        className="mt-1.5 h-9 w-full rounded-md bg-raised px-2 font-normal"
      >
        <option value="">Any</option>
        {values.map((entry) => (
          <option key={entry} value={entry}>
            {nameOf(entry)}
          </option>
        ))}
      </select>
    </label>
  )
}
