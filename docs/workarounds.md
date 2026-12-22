# Workarounds

What Bungie's data lacks or gets wrong, and what we do about it. This is the list to check after a large update of the game.

## Entered by hand

Most of it is in `pipeline/overrides.ts`. The build stops if an entry for a weapon no longer matches one.

| What                                     | Entries    | Why                                                                                                                                            |
| ---------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `RELEASES` (`src/domain/releases.ts`)    | 31         | The manifest only has build numbers. **Each new release needs a line here**, otherwise the build stops.                                        |
| `FESTIVAL_RELEASE`                       | 16 weapons | Festival of the Lost weapons share one release tag for all years. **Needed again for new ones.**                                               |
| `EVENT`                                  | 5 weapons  | Their icon has the mark of the season, not of the event.                                                                                       |
| `SOURCE`                                 | 2 weapons  | Bungie's text names the wrong activity.                                                                                                        |
| `CONFLICTING_CHAMPION`                   | 1 weapon   | Salvation's Grip has two contradicting champion types.                                                                                         |
| `ENHANCED`                               | 4 perks    | Pairs that name and rarity do not settle: two perks called Pulse Monitor, and Drop Mag and Concussion Grenades, whose versions are both basic. |
| `SEEN`                                   | 1 weapon   | Bungie swapped the magazines of Survivor's Epitaph. Copies from before exist, but the observed perks cannot tell the versions apart.           |
| `PLACEHOLDER_PERKS`                      | 1 perk     | "Transformative" stands for a random roll in Collections. No copy has it.                                                                      |
| `RETIRED_PERKS` (`columns.ts`)           | 2 perks    | Drop Mag and Concussion Grenades no longer drop, but the pools still list them.                                                                |
| `ALWAYS_ACTIVE` (`plugs.ts`)             | 1 perk     | Enhanced Envious Arsenal is flagged as conditional, but its text names no condition.                                                           |
| Element symbols (`src/ui/game-icon.tsx`) | 6          | Addresses of the pictures on bungie.net.                                                                                                       |

## Rules the manifest does not state

| Problem                                                   | What we do                                                                                        | Would break if                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Every perk is flagged as "can roll"                       | Status from the order of the pool, the recipe and observed perks, see [perks.md](perks.md#status) | Bungie orders the pools differently. The build compares with real copies and stops. |
| Pools list enhanced perks for weapons that never get them | Look at the sockets instead                                                                       | The sockets get new names                                                           |
| Build 960 is not a release                                | Its weapons count for 970                                                                         |                                                                                     |
| The gear tier is missing in tiered masterworks            | `GEAR_TIER = 5` is added to every stat                                                            | The game changes the bonus                                                          |
| Enhanced Adepts get more than their frame says            | `ENHANCED_ADEPT = 2`                                                                              | The game changes the bonus                                                          |
| Enhanced frames are only in recipes                       | Learned once per weapon type and used for all                                                     | A type gets different frames. A missing one stops the build.                        |
| Swords have two full impact masterworks                   | The one with the shorter list of other stats                                                      | Not proven, see [stat-differences.md](stat-differences.md#not-proven)               |
| Masterwork pools are shared between weapon types          | Only stats that the weapon shows, and impact only on swords                                       |                                                                                     |
| Old catalysts and first-year masterworks are in no socket | Read from the socket type (`reinitializationPossiblePlugHashes`)                                  |                                                                                     |
| The points of 22 catalysts are flagged as conditional     | Counted. The condition is only that the catalyst is complete.                                     |                                                                                     |
| Observed perks have names, not hashes                     | Compared by name, per version of a weapon                                                         | Bungie renames a perk. It then counts as not seen until it was observed again.      |
| Observed perks lack some traits everywhere                | A missing trait of a random pool proves nothing                                                   |                                                                                     |
| Twins: two hashes for the same perk in one column         | Shown as one perk, both are exported                                                              | Their effects differ. The build stops.                                              |
