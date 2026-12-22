# Audit B (Opus 5.6, xhigh), saved from its final message

The auditor's session was in plan mode, so it wrote no files. This is a condensed record of its report.

Verdict: data is sound to build on, no critical errors. `canRoll` must not be used as a show/hide filter as it stands. All 2,208 weapons present, no missing perk columns, none of 102,700 perk entries missing. Re-running extract.ts reproduced every output file except meta.json (not compared).

## Major
1. `canRoll: false` also covers always-available perks: 4,777 rows on 1,816 weapons, incl. 1,909 origin rows on 1,209 weapons (877384 The Martlet, 2461640837 Salvager's Salvo). 260 of 260 such origins on well-sampled weapons appear on real copies. Fix: status `random | fixed | crafted | legacy | unlikely`.
2. `canRoll: null` mixes near-impossible with real perks: 6,545 rows, 1,314 weapons.
   - 6,007 Legendary barrel/magazine rows in the late part of shared pools. Real copies: 0 of 750 barrels, 4 of 1,400 magazines. Hide by default, keep reachable (4077196130 Trust has Light Mag on 28% of a small sample).
   - 26 trait rows on Commemoration, Succession, Posterity, Trustee, Heritage, Bequest: all 24 testable were seen. Show as legacy/unconfirmed.
   - Drop Mag in the early part of the pool seen on 9 of 31 weapons, late part 0 of 246 (115 early rows, 691 late).
   - Craftable exotics (Dead Messenger, Choir of One) are null though in common use.
3. `fetch.mjs` never refreshes: skips any existing file, including manifest.json.

## Minor
- Release codes stop at 970, new release silently gets season null. Festival weapons and event icons hand-listed. Fail or warn on unknown.
- 51 weapons omit the frame's stat bonus DIM adds (Luna's Howl 153979396 Airborne Effectiveness 10 vs 35). 313 stat values absent.
- `enhancedHash` on 9,693 rows (1,435 weapons) is not in that weapon's pool. Add per-weapon flag.
- 18 exotics lack a catalyst record (exact-name join; Ice Breaker, Whisper of the Worm). DIM's table has them.
- Ergo Sum breaker depends on rolled intrinsic. Salvation's Grip null because of conflicting data.
- 576 null sources, DIM's data may cover up to 290.
- Refits (Revision Zero, Vexcalibur, ...) only in details, not flat.json.
- Possible false positive: Sticky Grenades unseen on 11 well-sampled grenade launchers.

## Comparison
DIM pools, Little Light, d2-rolls trust currentlyCanRoll: dataset better. DIM breaker, events (86 weapons), craftable (36 reshape-only): dataset better. DIM stats (frame bonus) and catalyst records: DIM better. Seasons and 425 enhanced pairs: equal. d2-perk-popularity: best extra evidence. Clarity: 551 of 756 perks.
Voltron/JAT use 48 of 4,766 doubtful vs 9,811 of 14,364 rollable barrel/magazine perks. 62 weapon/perk pairs use an old hash of a same-named perk: match by name on import.

## Uncertain
Current drops, in-game stats, closed sites (light.gg 403, Shard or Keep 503), D2Foundry only skimmed. The 425-pair match is not independent of DIM.
