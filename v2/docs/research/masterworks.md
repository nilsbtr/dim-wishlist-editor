# Masterworks

What a full masterwork does to the stats of a weapon, and how `pipeline/extract/masterworks.ts` knows. Checked in December 2026 with manifest `245114.26.10.13.2000-1`.

## Rules

| Copy | Main stat | Other stats | Where it comes from |
|---|---|---|---|
| Drop of gear tier 5 | +15 | +5 | The tiered masterwork lists the other stats with 0. The game adds the gear tier to all of them, the main stat included. |
| Shaped, raised to gear tier 5 | +15 | +5 | Shaped weapons have no masterwork. The enhanced version of their frame takes its place and has its own list. |
| Raid Adept, raised to gear tier 5 | +15 | +7 | The same, plus 2 for Adepts. |
| Adept without gear tiers | +10 | +3 | Listed as conditional in the masterwork. |
| Any other | +10 | | |
| Enhanced copy without gear tiers | +10 | +2 | The enhanced frame again, from weapon level 20. |
| Enhanced Adept without gear tiers | +10 | +4 | The same, plus 2 for Adepts. |
| First year (before Forsaken) | +5 or +10 | | They have small masterworks of their own, such as +5 range or +10 magazine and +15 ammo generation. |
| Exotic | | | The finished catalyst, if it changes stats. 45 do. |

Only gear tier 5 is covered. On lower tiers the added number is the tier.

The sources are the manifest, the code of [Destiny Item Manager](https://github.com/DestinyItemManager/DIM/blob/master/src/app/inventory/store/stats-conditional.ts) and copies from the game.

## Checked against real copies

- **Fatebringer (Timelost), raid Adept of gear tier 5, range masterwork.** The screenshots in [DIM issue 11866](https://github.com/DestinyItemManager/DIM/issues/11866) show range 73, stability 64, handling 74 and reload speed 58, of which 5 come from a mod. Of all its barrels and magazines, only Arrowhead Brake with Accurized Rounds gives these numbers here, and those are the two in the picture. A test keeps it that way.
- **Cusp Sempiternal, drop of gear tier 5, range masterwork.** 45 + 15 + 11 from the enhanced Extended Barrel is the 71 of the game.

## Compared with destiny.report

Its stat formula was run on its own data for every weapon that both sides know and every masterwork: 8,086 combinations, of which 7,358 give the same number for every stat. Drops of gear tier 5 agree in 2,243 of 2,251 cases, and all 45 catalysts agree.

| Differences | Here | There | Why |
|---|---|---|---|
| 331 | Enhanced Adepts get +4 | +7 | The enhanced frame replaces the masterwork, so its 3 does not count on top. DIM does the same. |
| 251 | All other stats of enhanced copies get +2 | One is left out | It takes the list of one enhanced frame for all masterworks, and that frame does not name its own main stat. |
| 117 | Shaped swords and fusion rifles use the list of their frame | List of the masterwork | See the rules. For fusion rifles this is also why charge time costs impact. |
| 16 | Raid glaives get all other stats | Only the main stat | Their masterworks have no tiered version in its data. |
| 8 | Charge time stops at the end of its table | It runs on | The manifest caps the value at 100. |
| 5 | Marsilion-C cannot be enhanced | It can | See `Upgrade` in `src/domain/dataset.ts`. |

It has no masterworks for the 271 weapons of the first year.

## Perks and base stats

Checked against the same data, whose manifest is from June 2026.

- **Base stats with the frame:** 2,204 of 2,207 weapons agree in every stat. The other three are heat weapons whose frame gives less impact in the current manifest: Modified B-7 Pistol (two versions) and Conspiracy Honed. Legend of Acrius from the first year is missing there.
- **What a perk adds:** all 793 perks that weapons here can have agree, and 421 of 423 enhanced ones. Two magazines have no enhanced version there, Drop Mag and Concussion Grenades.
- **Every perk on every weapon:** of 86,721 shown results, 86,341 are the same. 267 differ because of those two magazines. In the other 113 a stat runs past the end of its table there, for example a rate of fire of 780 for Arctic Haze with Assault Mag instead of 720. The manifest caps the value at 100, and DIM does so too.
- **Whole rolls:** four random ones for each weapon and masterwork, half with enhanced perks. Of 30,580 rolls 30,036 agree, and the rest have the causes above.

## Not proven

- **Adept swords:** the manifest has two full masterworks for impact that name different other stats. The one with swing speed, charge rate and guard resistance is used, as on the enhanced frame and on destiny.report.
- **Charge time on shaped fusion rifles:** the enhanced frame takes 10 impact away. Whether gear tier 5 gives 5 of that back is unknown.
