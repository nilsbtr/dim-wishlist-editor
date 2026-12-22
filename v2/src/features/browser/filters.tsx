import { Drawer } from '@base-ui/react/drawer'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import {
  Asterisk,
  ListFilter,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  TriangleAlert,
  X,
} from 'lucide-react'
import type { ReactNode } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { Ammo, CatalogWeapon, Element, WeaponTag } from '../../domain/dataset.ts'
import { plural, releaseName, TAG_LABELS } from '../../domain/labels.ts'
import type { RollKind } from '../../domain/roll-filter.ts'
import { type FilterKey, filterValues, type WeaponFilters } from '../../domain/search.ts'
import { Count, TagIcon } from '../../ui/badge.tsx'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { backdropClass, floatClass } from '../../ui/dialog.tsx'
import { AmmoIcon, ElementIcon } from '../../ui/game-icon.tsx'
import { Select } from '../../ui/select.tsx'
import { compareValues } from './order.ts'

type Value = string | number

const valuesOf = (weapons: CatalogWeapon[], key: FilterKey): Value[] =>
  [...new Set(weapons.flatMap((weapon) => filterValues(weapon, key)))].toSorted(compareValues)

const countOf = ({ filters, kinds }: Pick<FiltersProps, 'filters' | 'kinds'>) =>
  Object.values(filters).reduce((sum, values) => sum + values.length, kinds?.length ?? 0)

interface FiltersProps {
  armory: Armory
  /** At the end of the first row. */
  children?: ReactNode
  filters: WeaponFilters
  onChange: (filters: WeaponFilters) => void
  /** Which rolls to look for. Missing while the whole game is on screen. */
  kinds: RollKind[] | undefined
  /** How many weapons of the wishlist have rolls that a player should know about. */
  special: Record<'problem' | 'any', number>
  onKindsChange: (kinds: RollKind[]) => void
  onReset: () => void
}

const pillClass = (tone?: string) =>
  cx(
    'flex h-8.5 items-center gap-1.5 rounded-md border bg-ink/4 px-2.25 pointer-coarse:h-11 pointer-coarse:px-3 text-note font-medium text-ink/85 transition-colors hover:border-ink/30 hover:bg-ink/8 hover:text-ink',
    tone
      ? 'data-pressed:border-tone data-pressed:bg-tone/18 data-pressed:text-tone'
      : 'data-pressed:border-accent-ink data-pressed:bg-accent/14 data-pressed:text-accent-ink',
  )

export function Filters(props: FiltersProps) {
  const { armory, filters, onChange, kinds, special, onKindsChange, onReset, children } = props
  const { weapons } = armory.catalog
  const ofType = weapons.filter(({ type }) => !filters.type?.length || filters.type.includes(type))
  const count = countOf(props)

  const pills = (key: FilterKey, label: string, look: (value: Value) => PillLook = () => ({})) => (
    <Section label={label}>
      <ToggleGroup
        multiple
        aria-label={label}
        value={(filters[key] ?? []).map(String)}
        onValueChange={(values) => onChange({ ...filters, [key]: values })}
        className="flex flex-wrap gap-1.5"
      >
        {valuesOf(weapons, key).map((value) => {
          const { icon, name = value, tone } = look(value)
          return (
            <Toggle key={value} value={String(value)} data-tone={tone} className={pillClass(tone)}>
              {icon}
              {name}
            </Toggle>
          )
        })}
      </ToggleGroup>
    </Section>
  )

  const choice = (
    key: FilterKey,
    label: string,
    from: CatalogWeapon[] = weapons,
    nameOf: (value: Value) => string = String,
  ) => (
    <Section label={label}>
      <Select
        label={label}
        value={String(filters[key]?.[0] ?? '')}
        options={[
          { value: '', label: 'Any' },
          ...valuesOf(from, key).map((value) => ({ value: String(value), label: nameOf(value) })),
        ]}
        onChange={(value) =>
          onChange({ ...filters, [key]: value ? [key === 'release' ? Number(value) : value] : [] })
        }
      />
    </Section>
  )

  return (
    <div className="flex flex-col gap-4.5">
      <div className="flex h-9 items-center gap-2.5">
        {/* Amber means that something is on. */}
        <span
          className={cx(
            'grid size-8 place-items-center rounded-md transition-colors',
            count > 0 ? 'bg-accent/12 text-accent-ink' : 'bg-ink/6 text-quiet',
          )}
        >
          <ListFilter size={16} aria-hidden />
        </span>
        <h2 className="text-small font-semibold">Filters</h2>
        {count > 0 && (
          <>
            <Count solid>{count}</Count>
            <Button size="small" className="-mr-2 ml-auto px-2" onClick={onReset}>
              <RotateCcw size={14} /> Reset
            </Button>
          </>
        )}
        {children}
      </div>
      {kinds && (
        <Section label="Your rolls">
          <ToggleGroup
            multiple
            aria-label="Your rolls"
            value={kinds}
            onValueChange={onKindsChange}
            className="flex flex-wrap gap-1.5"
          >
            {ROLL_PILLS.map(({ kind, icon, tone, name }) => (
              <Toggle key={kind} value={kind} data-tone={tone} className={pillClass(tone)}>
                {icon}
                {name}
              </Toggle>
            ))}
            {SPECIAL_PILLS.map(
              ({ kind, icon, name }) =>
                // Stays while it is on, so that it can be turned off when everything is solved.
                (special[kind] > 0 || kinds.includes(kind)) && (
                  <Toggle key={kind} value={kind} className={pillClass()}>
                    {icon}
                    {name}
                    <span className="text-quiet tabular-nums">{special[kind]}</span>
                  </Toggle>
                ),
            )}
          </ToggleGroup>
        </Section>
      )}
      {choice('type', 'Weapon type')}
      {pills('element', 'Element', (value) => ({
        icon: <ElementIcon element={value as Element} />,
        tone: String(value),
      }))}
      {pills('ammo', 'Ammo', (value) => ({
        icon: <AmmoIcon ammo={value as Ammo} />,
        tone: String(value),
      }))}
      {pills('slot', 'Slot')}
      {pills('rarity', 'Rarity', (value) => ({
        icon: <span aria-hidden className="size-2 rounded-xs bg-tone" />,
        tone: String(value),
      }))}
      {choice('frame', 'Frame', ofType)}
      {choice('release', 'Release', weapons, (value) => releaseName(Number(value)))}
      {pills('champions', 'Strong against')}
      {pills('tags', 'Kind', (value) => ({
        icon: <TagIcon tag={value as WeaponTag} />,
        name: TAG_LABELS[value as WeaponTag],
      }))}
      {choice('event', 'Event')}
    </div>
  )
}

const ROLL_PILLS: { kind: RollKind; name: string; tone: string; icon?: ReactNode }[] = [
  { kind: 'good', name: 'Good', tone: 'good', icon: <ThumbsUp size={14} aria-hidden /> },
  { kind: 'trash', name: 'Trash', tone: 'trash', icon: <ThumbsDown size={14} aria-hidden /> },
  { kind: 'PvE', name: 'PvE', tone: 'PvE' },
  { kind: 'PvP', name: 'PvP', tone: 'PvP' },
]

const SPECIAL_PILLS = [
  {
    kind: 'problem',
    name: 'Never show up',
    icon: <TriangleAlert size={14} aria-hidden className="text-warn" />,
  },
  { kind: 'any', name: 'Mark every copy', icon: <Asterisk size={14} aria-hidden /> },
] as const

interface PillLook {
  icon?: ReactNode
  name?: Value
  tone?: string
}

const Section = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <p className="pb-2 text-note font-medium text-quiet">{label}</p>
    {children}
  </div>
)

/** The same filters behind a button, where there is no room beside the table. */
export function FilterDrawer({ found, ...props }: FiltersProps & { found: number }) {
  const count = countOf(props)
  return (
    <Drawer.Root swipeDirection="left">
      <Drawer.Trigger className={buttonClass({ look: 'outline' }, 'px-3 lg:hidden')}>
        <ListFilter size={16} />
        <span className="max-sm:sr-only">Filters</span>
        {count > 0 && <Count solid>{count}</Count>}
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className={backdropClass} />
        <Drawer.Viewport className="fixed inset-0 z-50">
          <Drawer.Popup
            aria-label="Filters"
            className={cx(
              floatClass,
              'h-full w-80 max-w-[86vw] translate-x-(--drawer-swipe-movement-x) border-y-0 border-l-0 transition-transform duration-250 ease-out data-ending-style:-translate-x-full data-starting-style:-translate-x-full data-swiping:duration-0',
            )}
          >
            <Drawer.Content className="flex h-full flex-col">
              <div className="min-h-0 grow overflow-y-auto fade-below p-5">
                <Filters {...props}>
                  <Drawer.Close
                    aria-label="Close"
                    className={buttonClass(
                      { look: 'icon', size: 'small' },
                      cx('-mr-2', count === 0 && 'ml-auto'),
                    )}
                  >
                    <X size={18} />
                  </Drawer.Close>
                </Filters>
              </div>
              <div className="border-t p-3">
                <Drawer.Close className={buttonClass({ look: 'primary' }, 'w-full justify-center')}>
                  Show {plural(found, 'weapon')}
                </Drawer.Close>
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
