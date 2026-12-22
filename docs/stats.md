# Stats

How a shown number is calculated. Code: `src/domain/stats.ts`, `src/domain/masterwork.ts` and `pipeline/extract/masterworks.ts`.

## Formula

Everything has hidden points per stat ("investment stats"). They are added first and converted once at the end, because the conversion is not linear:

```
points = weapon + frame + masterwork + one perk per column
shown  = table of the stat, at min(points, maximum)
```

1. **Weapon and frame** are the base value. 51 weapons get points from their frame, for example Luna's Howl +25 airborne effectiveness.
2. **Masterwork or catalyst**, if one is chosen. See below.
3. **Perks.** With "Enhanced perks" on, the enhanced version replaces the points of the perk, but only where this weapon can have it. If a perk names a stat twice, both count (enhanced Lasting Impression: 50 + 5 blast radius).
4. **Table:** each weapon belongs to a `StatGroup` with a table per stat, such as `0 → 360, 10 → 400, 20 → 450, 80 → 600, 100 → 720` for rate of fire. Between two entries the value is linear. Points above the maximum (nearly always 100) are cut off. Beyond the first or last entry the number stays what it is there.
5. **Rounding:** exact halves go to the even number, as in the game. Only magazine size rounds them up.

A weapon shows the stats of its group that have a name. If the table falls, as for charge time, a lower number counts as better.

### Example

Fatebringer (Timelost) of gear tier 5 with a range masterwork, enhanced Arrowhead Brake and Accurized Rounds:

| Stat             | Weapon | Masterwork | Barrel | Magazine | Points | Shown |
| ---------------- | ------ | ---------- | ------ | -------- | ------ | ----- |
| Range            | 46     | 15         |        | 12       | 73     | 73    |
| Handling         | 55     | 7          | 12     |          | 74     | 74    |
| Stability        | 57     | 7          |        |          | 64     | 64    |
| Recoil direction | 98     |            | 30     |          | 128    | 100   |
| Impact           | 40     |            |        |          | 40     | 84    |

These are the numbers of a real copy, see [stat-differences.md](stat-differences.md#checked-against-real-copies).

## Several perks in one column

They are alternatives, so the app shows a range. For each stat it adds up the lowest and the highest value of every column. The two ends need not come from the same copy. For the change that a perk under the pointer would make, only the first choice of each column counts.

## What is not counted

- **Conditional points.** Elemental Capacitor depends on the equipped Super, so its stats get a `*` instead. Bungie also flags the points of 22 catalysts and one enhanced perk as conditional, although they always apply. Those count.
- **Effects that only the text describes,** such as "increases range while …". They have no points.
- **Mods**, and masterworks or weapon levels that are not complete.

## Masterworks

A masterwork always counts in full, and on tiered weapons as on a copy of gear tier 5. DIM ignores masterworks when it compares rolls, so they only change the shown stats.

| Copy                              | Main stat | Other stats | Where it comes from                                                                                                        |
| --------------------------------- | --------- | ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| Drop of gear tier 5               | +15       | +5          | The tiered masterwork says 10 for the main stat and 0 for the others. The game adds the gear tier to all of them.          |
| Shaped, raised to gear tier 5     | +15       | +5          | Shaped weapons have no masterwork. The enhanced version of their frame takes its place and has its own list.               |
| Raid Adept, raised to gear tier 5 | +15       | +7          | The same, plus the 2 that the frame says.                                                                                  |
| Adept without gear tiers          | +10       | +3          | Listed as conditional in the masterwork.                                                                                   |
| Any other                         | +10       |             |                                                                                                                            |
| Enhanced copy without gear tiers  | +10       | +2          | The enhanced frame again, from weapon level 20.                                                                            |
| Enhanced Adept without gear tiers | +10       | +4          | The same, plus 2 for Adepts.                                                                                               |
| First year (before Forsaken)      | +5 or +10 |             | Small masterworks of their own, such as +5 range or +10 magazine and +15 ammo generation. Only the socket type names them. |
| Exotic                            |           |             | The finished catalyst, if it changes stats. 45 do.                                                                         |

The two bonuses that no definition mentions, gear tier and enhanced Adept, are constants in `masterworks.ts`. They come from real copies and from [DIM's code](https://github.com/DestinyItemManager/DIM/blob/master/src/app/inventory/store/stats.ts).

- **Choices:** only stats that the weapon shows, impact only on swords, and on shaped weapons only what their recipe has. Rarities below Legendary have no masterwork.
- **Enhanced frames** are only listed in recipes. They are the same for every weapon of a type, so they are learned from all recipes and used for weapons without one.
- **Charge time on shaped or enhanced fusion rifles**, linear ones included, costs 10 impact. The enhanced frame says so.
