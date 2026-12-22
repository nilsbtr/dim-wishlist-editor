# Where our stats differ

Checked in December 2026. The scripts for it were written once and are not part of the project.

## Bungie's own numbers

The manifest contains finished numbers for every weapon without its frame and perks. The build calculates all 25,421 of them again and stops if one differs.

## destiny.report

Its formula is the same: weapon, frame, perks and masterwork as points, then the table. It was run on its own data, which is from June 2026, and compared with ours.

| Compared                             | Same                   |
| ------------------------------------ | ---------------------- |
| Base stats with the frame            | 2,204 of 2,207 weapons |
| Points of each perk                  | 793 of 793             |
| Points of each enhanced perk         | 421 of 423             |
| Every perk on every weapon, as shown | 86,341 of 86,721       |
| Every masterwork on every weapon     | 7,358 of 8,086         |
| of these, drops of gear tier 5       | 2,243 of 2,251         |
| Catalysts with stats                 | 45 of 45               |

### Base stats and perks

| Cases       | Here                                            | There            | Why                                                                                                                                                                                       |
| ----------- | ----------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 weapons   | 2 or 3 less impact                              | More             | Heat weapons: Modified B-7 Pistol (two versions) and Conspiracy Honed. Their frame gives less in the current manifest than in June.                                                       |
| 267 results | Enhanced Drop Mag and Concussion Grenades count | They add nothing | Its data lacks these two. In the manifest both versions have the same rarity, so a rule cannot tell them apart. We pair them by hand.                                                     |
| 113 results | A stat stops at the end of its table            | It runs on       | The manifest limits the _points_ to 100. destiny.report limits them to the highest _shown_ number instead, such as 720. So Arctic Haze with Assault Mag shows 780 RPM there and 720 here. |

Legend of Acrius from the first year is missing there.

### Masterworks

| Cases | Here                                                        | There                  | Why                                                                                                         |
| ----- | ----------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| 331   | Enhanced Adepts get +4                                      | +7                     | The enhanced frame replaces the masterwork, so its 3 does not count on top. DIM does the same.              |
| 251   | All other stats of enhanced copies get +2                   | One is left out        | It uses the list of one enhanced frame for all masterworks, and that frame does not name its own main stat. |
| 117   | Shaped swords and fusion rifles use the list of their frame | List of the masterwork | Shaped weapons have no masterwork. For fusion rifles this is also why charge time costs impact.             |
| 16    | Raid glaives get all other stats                            | Only the main stat     | Their masterworks have no tiered version in its data.                                                       |
| 8     | Charge time stops at the end of its table                   | It runs on             | The same limit as above.                                                                                    |
| 5     | Marsilion-C cannot be enhanced                              | It can                 | Its pool lists enhanced perks, but it has no socket for them. Bungie confirmed it in update 7.1.0.          |

It has no masterworks for 271 weapons of the first year.

## DIM

DIM shows the stats of a real copy with its mods, its level and its gear tier. We show a finished copy without mods. For the same copy the formulas agree, except here:

| Case                                                                                                    | Here              | DIM              | Why                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------- | ----------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Magazine of Heir Apparent                                                                               | 115               | 129              | Every copy has Appended Mag, which brings it to 120 points. Its table ends at 100, but its maximum is 120. DIM continues the last line of the table, we stop. |
| Brigand's Law with Assault Mag                                                                          | 450 RPM           | 495 RPM          | The same: the table ends at 90 of 100 points. The perk is `unlikely` on this weapon.                                                                          |
| Charge time masterwork on 21 fusion and linear fusion rifles that were shaped and raised to gear tier 5 | −10 impact points | −5 impact points | DIM adds the gear tier to everything the enhanced frame always gives, so also to this loss.                                                                   |

The table lookup was compared for every value that a weapon can reach. The rules for masterworks were compared by reading DIM's code.

## Checked against real copies

- **Fatebringer (Timelost), raid Adept of gear tier 5, range masterwork.** The screenshots in [DIM issue 11866](https://github.com/DestinyItemManager/DIM/issues/11866) show range 73, stability 64, handling 74 and reload speed 58, of which 5 come from a mod. Of all its barrels and magazines, only Arrowhead Brake with Accurized Rounds gives these numbers here, and those are the two in the picture. A test keeps it that way.
- **Cusp Sempiternal, drop of gear tier 5, range masterwork.** 45 + 15 + 11 from the enhanced Extended Barrel is the 71 of the game.
- **Ammit AR2, Funnelweb and Hawkmoon** match numbers published by light.gg and destinytracker.com, see [the first validation](research/dataset/VALIDATION.md).

## Not proven

A look at a copy in the game would settle these:

- **Heir Apparent:** whether the game shows 115 or 129 rounds.
- **Charge time on fusion rifles that were raised to gear tier 5:** whether they lose 10 or 5 points of impact.
- **Adept swords:** the manifest has two full masterworks for impact that name different other stats. We use the one with swing speed, charge rate and guard resistance, as on the enhanced frame and on destiny.report.
