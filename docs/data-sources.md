# Data sources

| Source                                                                                                                     | Used for                                                 | When it is read                          |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------- |
| [Bungie's manifest](https://www.bungie.net/Platform/Destiny2/Manifest/)                                                    | All weapons, perks and stats                             | `pnpm data:fetch`, daily by the workflow |
| [d2-perk-popularity](https://github.com/devinamar/d2-perk-popularity) (MIT)                                                | Which perks were seen on real weapons                    | With `--evidence`, by the workflow       |
| [DIM's d2-additional-info](https://github.com/DestinyItemManager/d2-additional-info) (MIT), `trait-to-enhanced-trait.json` | Only to check our pairs of base and enhanced perks       | `pnpm data:fetch`                        |
| `pipeline/overrides.ts`, `src/domain/releases.ts`                                                                          | Facts entered by hand, see [workarounds](workarounds.md) | Committed                                |
| bungie.net                                                                                                                 | Pictures of weapons, perks and elements                  | By the browser, while the app runs       |

light.gg and destiny.report are only linked and were used to compare results. No data is taken from them. The manifest needs no API key, and only its English version is used.

## Tables of the manifest

| Table                                 | What we take from it                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------- |
| `InventoryItem`                       | Weapons, plugs, recipes, and the points each of them gives                      |
| `PlugSet`                             | Perk pools                                                                      |
| `SocketType`                          | What fits into a socket. Shows upgrades, gear tiers and some finished catalysts |
| `StatGroup`                           | The tables from points to shown numbers, and which stats a weapon shows         |
| `Stat`, `DamageType`, `EquipmentSlot` | Names                                                                           |
| `Icon`                                | The mark of a season or event behind the weapon icon                            |
| `BreakerType`, `SandboxPerk`          | Champion types. `SandboxPerk` also has the text of catalysts                    |
| `Collectible`                         | Source text                                                                     |
| `Record`                              | Which weapon patterns can be unlocked                                           |
| `ItemCategory`                        | Marks dummy items                                                               |

## Download

`pipeline/fetch.ts` keeps everything in `.cache/manifest` (228 MB, not committed).

- It always asks for the current version. A table is only downloaded if its path changed, because every path contains an id of its content.
- A failed request is tried four times, with 4, 8 and 16 seconds in between. Bungie answers with an error now and then.
- Files are written under a temporary name first. `index.json`, which names the version, comes last. So an interrupted download never looks complete.
- Tables of older versions are deleted at the end.
- `--version` only prints the live version, `--evidence` also updates the observed perks.

## Observed perks

Bungie's data does not say which perks really drop. The only independent sign is what players have, so `pipeline/evidence.ts` keeps a snapshot in `pipeline/evidence/observed.json`: for each weapon the number of known copies and the names of all perks seen on them. It covers 1,231 weapons, 555 of them with 500 copies or more.

- It only grows. A perk that was seen once stays seen.
- Entries that merge several versions of a weapon are skipped, because their pools can differ.
- Perks listed with a share of zero do not count.
- The snapshot is committed, so the pipeline keeps working if that project disappears.
