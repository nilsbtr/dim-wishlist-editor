# Build and updates

| Command             | What it does                                                     |
| ------------------- | ---------------------------------------------------------------- |
| `pnpm data:fetch`   | Downloads what is new. With `--evidence` also the observed perks |
| `pnpm data:build`   | Builds and checks both files, about 2 seconds                    |
| `pnpm data:changes` | Lists in Markdown what changed since the last commit             |

## Files

Types and comments: `src/domain/dataset.ts`.

- **`data/catalog.json`** (122 KB compressed): everything to list, search and filter weapons, see [weapons.md](weapons.md).
- **`data/rolls.json`** (242 KB compressed): perks and numbers.

| Part of `rolls.json` | Content                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `stats`              | Hash → name of the 26 stats                                                                                |
| `statGroups`         | The tables from points to shown numbers                                                                    |
| `plugs`              | Hash → perk, frame or catalyst. Only the 1,131 that a weapon uses                                          |
| `pools`              | Lists of `[hash, status, 1 if it can be enhanced]`                                                         |
| `masterworks`        | Lists of masterworks                                                                                       |
| `weapons`            | Hash → frame, catalyst, stat group, points, `upgrade`, and columns as `[socket, label, index of the pool]` |

Equal pools, masterworks and watermarks are stored once and named by their index. Each entry has its own line, so changes are easy to read in Git.

The app loads both files at once (`src/features/armory/armory-query.ts`). `Armory` adds the lookups, and `previewStats` calculates when it is needed.

## Checks

The build collects all problems, prints the first 40 and then writes nothing. Besides the unknown things that [weapons.md](weapons.md) and [perks.md](perks.md) mention, `pipeline/validate.ts` checks:

- No more than 10 weapons disappeared.
- Every base stat equals the number that Bungie calculated.
- Every enhanced pair equals DIM's. Pairs that DIM does not know yet only give a warning.
- At least 99 % of the `random` barrels and magazines were seen on real copies and at most 1 % of the `unlikely` ones. This only looks at Legendaries with 100 copies or more.
- No column is empty, lists a perk twice or has two different perks with one name.
- Every Legendary has a masterwork, and each masterwork improves its own stat.
- Every hand-made entry for a weapon still matches one.
- The artwork of every weapon has the usual address. The app does not show it at the moment.

`pipeline/dataset.test.ts` adds weapons whose facts were checked by hand.

## Daily update

`.github/workflows/weapon-data.yml` runs every day at 18:30 UTC, after the reset:

1. It compares the live version with the committed one and stops if they are equal. On Mondays it goes on anyway, for newly observed perks.
2. It downloads, builds and checks.
3. If players would notice a difference, it runs the tests and opens a pull request with the list of changes, or updates the open one.

If something fails, there is no pull request, and GitHub sends a mail about the failed run. GitHub only runs it on a schedule once it is on the default branch, and the repository has to allow Actions to create pull requests.

## If the build stops

| Message                                           | What to do                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------ |
| `comes from an unknown release`                   | Add the build number to `src/domain/releases.ts`                         |
| `is a Festival of the Lost weapon without a year` | Add it to `FESTIVAL_RELEASE`                                             |
| `has an unknown watermark`                        | Add the event to `EVENT_MARKS` in `release.ts`                           |
| `of the unknown kind`                             | Add the kind and its label to `KINDS` in `columns.ts`, or to `NOT_PERKS` |
| `has several enhanced versions`                   | Look up the right one in DIM's table and add it to `ENHANCED`            |
| `"unlikely" barrels and magazines do exist`       | Bungie changed the order of the pools. Check `statusOf` in `columns.ts`  |
| `is … but computes to …`                          | Bungie changed how stats work. Compare with DIM's `stats.ts`             |
| `has a recipe but no pattern`                     | Check in the game if it can be shaped. Its pattern may still be hidden   |
