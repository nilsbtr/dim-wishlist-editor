# Perks

How the columns and perks in `data/rolls.json` are filled. Code: `pipeline/extract/columns.ts`, `enhanced.ts`, `exotics.ts` and `plugs.ts`.

## Columns

Every socket in the category "weapon perks" becomes a column, except trackers and catalysts. The intrinsic socket only becomes one if there is a choice, as on Ergo Sum.

A socket names its perks in up to five places, and all of them are read:

| Place                         | Meaning                                    |
| ----------------------------- | ------------------------------------------ |
| `randomizedPlugSetHash`       | Pool for random drops                      |
| `reusablePlugSetHash`         | Fixed options                              |
| `reusablePlugItems`           | Fixed options, listed on the weapon itself |
| `singleInitialItemHash`       | What is in the socket at first             |
| The same socket of the recipe | What can be chosen when shaping            |

- Empty sockets, dummies and placeholders are dropped.
- Enhanced perks are folded into their base perk.
- The frames in the recipe of a Legendary are skipped. They are upgrade levels of one frame, not a choice.
- The label is the type of the perks ("Barrel"), or their kind if the types are mixed or a sight calls itself a trait. Two trait columns become "Trait 1" and "Trait 2".
- A kind of perk that the pipeline does not know stops the build.

## Status

Bungie marks every perk in these pools as "can roll", even a shotgun barrel on a hand cannon. So each perk gets a status. The first rule that fits wins:

| #   | Rule                                                                                                         | Status                                                     |
| --- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| 1   | Origin trait                                                                                                 | `always`                                                   |
| 2   | Only in the recipe                                                                                           | `craftable`                                                |
| 3   | Not in a random pool, and nothing in this column is random                                                   | `always`                                                   |
| 4   | Not in a random pool, but others in this column are: a fixed roll from the first months                      | `older`, or `unlikely` if never seen on 500 copies or more |
| 5   | Exotic that can be shaped                                                                                    | `craftable`                                                |
| 6   | Never seen on 500 copies or more, although others in this column were. Not for traits or perks in the recipe | `unlikely`                                                 |
| 7   | Neither retired nor foreign                                                                                  | `random`                                                   |
| 8   | Seen on a real copy, or a trait                                                                              | `older`                                                    |
| 9   | Retired, not behind the enhanced perks, and the weapon came out before that                                  | `older`                                                    |
| 10  | Everything else                                                                                              | `unlikely`                                                 |

- **Foreign:** weapon types share their pools of barrels and magazines. Parts for other types are listed _behind_ the enhanced perks. A part from there is foreign, unless the recipe has it. A perk is also foreign if the weapon has a recipe without it.
- **Retired:** Bungie took Drop Mag (since release 530) and Concussion Grenades (since 620) out of all new drops. The flag `currentlyCanRoll: false` counts too, but no weapon uses it at the moment.

| Status      | Entries | In the app                                                   |
| ----------- | ------- | ------------------------------------------------------------ |
| `random`    | 45,596  | Normal                                                       |
| `always`    | 4,917   | "Always"                                                     |
| `craftable` | 355     | "Crafted only"                                               |
| `older`     | 125     | "Older copies"                                               |
| `unlikely`  | 6,096   | Hidden until asked for. Nearly all are barrels and magazines |

Example: 977 weapons that are not shotguns list Full Choke. It is `unlikely` on 971 of them and `random` on the other six, such as IRONWOOD 03, which fires pellets.

**How sure is this?** The rules were built once without the observed perks and then compared with them. Of the `random` barrels and magazines 8,103 of 8,121 exist on real copies, of the `unlikely` ones 7 of 2,584. The build repeats this check. Weapons that few people use stay less certain.

## Enhanced perks

DIM treats a perk and its enhanced version as the same perk. So rolls only store the base hash, and the data only keeps what the enhanced version changes: text and stats.

**Pairs** (425): same name, or the name plus " Enhanced", same category, together in some pool, one of basic and one of common rarity. Four pairs are ambiguous and entered by hand. The build stops if a pair differs from DIM's table.

**Who can have them:** pools list enhanced perks even for weapons that never get them. The sockets tell the truth:

| `upgrade` | Sign                                    | Perks that can be enhanced                            | Weapons |
| --------- | --------------------------------------- | ----------------------------------------------------- | ------- |
| `tier`    | Socket for the upgrades of gear tiers   | All that the pool lists as enhanced                   | 546     |
| `enhance` | Socket for enhancing a copy             | Traits from the pool, everything else from the recipe | 380     |
| `shape`   | Has a recipe, but none of these sockets | All that the recipe lists as enhanced                 | 170     |

`upgrade` is left out if none of the weapon's perks can be enhanced. On tiered weapons traits are enhanced from gear tier 2, parts from tier 4 and origin traits from tier 5.

## Catalysts

`pipeline/extract/exotics.ts` looks for the masterwork or catalyst socket of an Exotic:

- 30 older Exotics only name the finished catalyst in the socket type. The others list it in the socket.
- Empty and unfinished stages are dropped, because they do nothing.
- One catalyst is stored as `catalyst` (135 Exotics). If there is a choice, it becomes the column "Catalyst / Refit" (10 Exotics, such as Revision Zero).

## Fields of a perk

| Field          | Comes from                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `name`, `icon` | `displayProperties`                                                                                                       |
| `description`  | `displayProperties.description`. If that is empty, as on many catalysts, the text of the effect it grants (`SandboxPerk`) |
| `stats`        | `investmentStats` in points, without zeros and without stats that no weapon shows. A third value marks conditional ones   |
| `champion`     | The same effects as for weapons                                                                                           |
| `enhanced`     | Hash of the enhanced version, with `description` and `stats` only where they differ                                       |

Texts contain placeholders such as `[Arc]` for the symbol of an element. They become the word, or disappear if the name follows anyway.

A few columns have twins, two hashes with the same name and effect. The app shows one perk and always picks both hashes, because either can drop.
