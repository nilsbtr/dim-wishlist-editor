# Weapon data

How the app gets its weapons, perks and stats. The numbers in these files are from manifest `245114.26.10.13.2000-1` (December 2026).

```
Bungie's manifest ─┐                                   overrides.ts
                   │                                        │
Observed perks ────┼─ fetch.ts ─── .cache, evidence ─── build.ts ─── validate.ts ─── data/*.json ─── app
                   │                                                      │
DIM's perk table ──┘                                             only compared here
```

1. `pipeline/fetch.ts` downloads the sources. Nothing is interpreted yet.
2. `pipeline/build.ts` turns them into two files. If any check fails, it writes nothing.
3. The files are committed and ship with the app, so the app never asks Bungie for data. Only pictures come from bungie.net.
4. The app calculates stats itself, in `src/domain/stats.ts`.

| File                                         | Answers                                                                |
| -------------------------------------------- | ---------------------------------------------------------------------- |
| [data-sources.md](data-sources.md)           | Where does the data come from, and how is it downloaded?               |
| [weapons.md](weapons.md)                     | How is each field of a weapon filled?                                  |
| [perks.md](perks.md)                         | Which perks can a weapon have, and how do we know?                     |
| [stats.md](stats.md)                         | How are stats and masterworks calculated?                              |
| [stat-differences.md](stat-differences.md)   | Where and why do our stats differ from destiny.report, DIM, the game?  |
| [workarounds.md](workarounds.md)             | What is missing or wrong in Bungie's data, and what do we do about it? |
| [build-and-updates.md](build-and-updates.md) | What is in the files, what is checked, and how do updates work?        |
| [research/](research/README.md)              | The first extraction and two audits, kept as a record                  |

Not about data: [sharing.md](sharing.md) explains how several people work on one wishlist, [repository.md](repository.md) lists the settings of the repository on GitHub, and [brand.md](brand.md) explains the logo and the icon files.

## Words

| Word     | Meaning                                                                                |
| -------- | -------------------------------------------------------------------------------------- |
| Hash     | Bungie's number for a thing. Two releases of a weapon have two hashes                  |
| Plug     | Anything that fits into a socket: perk, barrel, frame, masterwork, catalyst            |
| Socket   | A slot on a weapon. Its index is what a roll stores its perks under                    |
| Plug set | A list of plugs that several sockets can share                                         |
| Recipe   | A hidden item that lists what can be chosen when a weapon is shaped                    |
| Points   | The hidden value of a stat ("investment stat"). A table turns it into the number shown |
