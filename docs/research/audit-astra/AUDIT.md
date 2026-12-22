# Verdict — keep the catalog, fix the selection and preview data before launch

The snapshot is a strong inventory of **2,208 weapon definitions**. I would use it for browsing by hash. I would block a release promising exhaustive perk search, valid random rolls or accurate configured stats until the major findings below are addressed. No critical instance of broad weapon loss or corruption surfaced. The clearest failures are reproducible omissions of completed catalysts and stat masterworks, omitted recipe gates, and a search index that cannot find certain real choices. The raw manifest alone cannot certify the universe of possible drops.

Audited on 22 December 2026 against [Bungie’s English manifest](https://www.bungie.net/Platform/Destiny2/Manifest/) `245114.26.10.13.2000-1-bnet.66137`. The independent extraction and [initial decisions](own/DECISIONS.md) preceded inspection of the subject. Counts are distinct weapon hashes unless stated otherwise. Findings overlap. A count of exposed records measures risk where the evidence does not establish individual errors. Major findings break a requested workflow or refresh. Minor findings are narrower errors, disputed claims or presentation hazards.

## Findings in priority order

Paths such as `evidence.legacy` mean the key `legacy` in [own/evidence.json](own/evidence.json). The same convention applies to [community.json](own/community.json). Code line numbers refer to the unchanged subject.

### A01 · Major · Completed legacy catalysts are missing

**30 weapons** · `19024058`, `1331482397`, `1345867570` · high confidence

At extract.ts 218–229 only the upgrade steps survive. For Prometheus Lens, socket 7 → SocketType.plugWhitelist[].reinitializationPossiblePlugHashes points to 1684153732. The dataset includes 3867277431 and Upgrade Masterwork 2397436643 but omits Incandescent and conditional +20 each to Stability and Handling on the completed plug. All 30 missing hashes have named effects, 23 have stat entries. DIM’s dummy mapping independently resolves all 30 to the same IDs. Bungie’s socket types settle this. See evidence.catalyst and community.dummy.

**Fix** — Collect unique reinitialization hashes from the actual socket whitelist, resolve the plugs and SandboxPerks, and link each upgrade state to the completed effect. Keep objectives separate. Apply its conditional stats only in the completed state.

### A02 · Major · Legacy stat masterworks disappear

**272 weapons** · `4425887`, `717150101`, `4288031461` · high confidence

The category test at extract.ts 220 misses the older ordering of the words in v300.plugs.masterworks.generic.weapons.kills and kills_pvp. The whitelist supplies 2,000 weapon/socket/plug entries, 36 distinct IDs, each with a nonzero investment. All 272 weapons have empty masterworks. The Time-Worn Spire socket 7 offers 3692618911 (+5 Range). Its reusable set mostly describes actions. See evidence.legacy.

**Fix** — Recognize both legacy categories, read the reinitialization lists per socket, preserve the two modes and stat values, and exclude upgrade actions from perk options. Show these as legacy masterworks, with present acquisition unknown.

### A03 · Major · Selectable catalyst choices bypass the searchable columns

**10 weapons** · `1473821207`, `3118061005`, `3049715579`, `2200470033` · high confidence

Ten weapons have 38 distinct-name masterwork choices in multi-option catalyst sockets. None of these 38 IDs is in reverse or flat columns. Revision Zero socket 10 includes 1266037484 and 1266037486, both used by curators. Details.extra preserves the hashes, so a client traversing extra can recover them. Across all 16 pattern exotics, all 39 catalyst rows including single choices are outside the index. Osteo Striga has two same-name states and is excluded from the ten. See evidence.multiOptions, refits and wish.json.

**Fix** — Create a typed selectable-catalyst column and reverse entries for real alternatives. Keep single unlocks as searchable effects and upgrade placeholders out. Include Praxic forms, cores and stat upgrades as separate optional selectors. Export the exact selected plug for DIM and omit unconstrained sockets.

### A04 · Major · The recipe requirements file omits frames and catalysts

**195 weapons** · `45643573`, `501329015`, `1473821207`, `14194600` · high confidence

Only main columns populate materials at extract.ts 209–212. Missing from craft.json are 1,358 requirement rows in 65 frame sets for 167 shapeable legendaries and 12 reshape-only adepts, plus 38 rows in 16 catalyst sets for 16 exotics. These include 49 and 23 explicit level gates respectively. Raconteur recipe socket 0 set 1682221686 has a material reference for 715195141. Revision Zero socket 10 set 130276003 gates 1266037485. See evidence keys cost.recipeIntrinsic and cost.catalyst.

**Fix** — Persist recipe socket and set references on extras. Traverse all relevant recipe sets for costs and unlocks before column filtering, keyed by the original plug ID. Resolve material hashes through the corresponding definition table if displaying quantities. Never infer free or unlocked from a missing entry.

### A05 · Major · Randomized membership alone cannot certify a random choice

**70 weapons** · `108221785`, `40394833` · medium confidence

All 97,443 raw randomized weapon socket rows have currentlyCanRoll=true and both weights zero, including empty selectors. The subject promotes 121 origin options on 70 weapons to true. For 23 of those weapons the only option is the initial origin. For the other 47 the data cannot distinguish a set of selectable origins from RNG. The subject itself excludes origins when deciding rollType. These are unsupported claims of random selection, not evidence that the traits cannot be present. See evidence.randomOrigin.

**Fix** — Separate presence, selectable alternatives and random variation. Mark guaranteed singleton origins fixed when initialization is established and otherwise unknown. Use null for multi-origin RNG without independent evidence. Keep origin options searchable regardless. Expose a confidence reason on other pool-derived positives and test the disputed list below before promising availability.

### A06 · Major · Ergo Sum changes breaker with its intrinsic

**1 weapon** · `1681583613` · high confidence

At extract.ts 140 only Gathering Light is examined. Four of eight intrinsic options contradict the resulting Overload label. Wolfpack Rounds 1959135343, The Perfect Fifth 1522566605 and Stormbringer 461437088 carry Barrier. Sacred Flame 3034060702 carries Unstoppable. SandboxPerk names and hashes are on the chosen plug. The subject and a default-only DIM comparison lose this distinction. See evidence.breaker.

**Fix** — Store the breaker on each intrinsic. For an unconfigured roll show all three possibilities or null. Recompute on selection, as DIM can do for equipped plugs. Keep the separate element choice at socket 3.

### A07 · Major · Repeated fetches never discover a new manifest

**2,208 weapons** · `877384`, `45643573` · high confidence

fetch.mjs returns for every existing file, including manifest.json. With a populated raw directory all 2,208 rows are exposed to staleness on refresh. Zero version mismatches were found today. Deleting just the descriptor would allow mixed components under a new version. DIM uses content paths for cache invalidation.

**Fix** — Always revalidate the descriptor in refresh mode. Cache each component by locale and exact content path. Stage and validate a complete snapshot before publishing it atomically, retaining a separate pinned offline mode.

### A08 · Minor · Published restrictions are mixed into unknowns

**835 weapons** · `877384`, `40394833`, `268260373` · medium confidence

There are 806 unknown Drop Mag entries and 29 unknown special-ammo breech Concussion Grenades entries. Bungie announced restrictions on new drops in 2021 and 2022. The manifest’s generic flags and old recommendations do not demonstrate reinstatement. The heavy Concussion case is excluded here. See evidence.retired and the dated references below.

**Fix** — Version the retirement rules and default these rows to unavailable for new RNG under the last documented rule. Preserve historical, fixed and curated matching, allow evidenced exceptions and record the cutoff. Do not equate this with proof about every current server drop.

### A09 · Minor · Thirty-eight positive component rows need corroboration

**35 weapons** · `253196586`, `308332265`, `568611923`, `2152350211` · medium confidence

Among legendary options marked true, destiny.report lacks 28 Sticky Grenades, three Quickdraw IS, three Impact Casing and four magazine rows on Survivor’s Epitaph. Its different snapshot is a disagreement signal only. None is proved impossible by this comparison. The ordering test at extract.ts 188–191 would also change on a cosmetic reorder. See evidence.disputed.

**Fix** — Record the exact weapon, socket, set and raw hashes. Mark these as disputed for a strict current-drop view pending observed rolls or a reliable scoped exclusion. Do not blacklist a perk globally. Test shared sets against versioned per-weapon evidence.

### A10 · Minor · The exotic exception hides fixed or reusable evidence

**5 weapons** · `14194600`, `46524085`, `1473821207` · high confidence

Six entries on five craftable exotics have no random provenance at all. The blanket branch at extract.ts 195 makes all six unknown, including Toxic Overload and both Häkke fire modes. For the other 355 entries the randomized set is also a selector and is insufficient proof of a drop.

**Fix** — Apply the exotic exception to randomized candidates only. Preserve fixed and reusable-only choices with canRoll=false under the same definition used elsewhere. Keep shaping access separate from drop eligibility.

### A11 · Minor · Inline alternatives are labeled curated without distinguishing defaults

**139 weapons** · `66875353`, `20025671`, `4276696962` · high confidence

295 noninitial options are promoted at extract.ts 181. Avalanche 66875353 marks eight sights curated in one column, with just 965619221 initialized. Python 4276696962 even marks Feeding Frenzy curated without an initial plug. Some inline choices may be available together on a fixed copy. The flag cannot establish that. See evidence.inline.

**Fix** — Split initial, inline alternative and independently verified curated-roll membership. Keep the exact initial hash. A complete curated preset needs evidence for the combination, including any alternatives.

### A12 · Minor · Watermark-only lookup misses five event associations

**5 weapons** · `66875353`, `1030895163`, `1506719573`, `2084878005`, `4203034886` · high confidence

Four Dawning collectibles and Heir Apparent from Guardian Games have explicit event sources and matching DIM event evidence despite generic marks. The sixth source candidate is the Unsworn conflict below. See evidence.event.

**Fix** — Use versioned source hashes and reviewed item overrides as fallbacks. Preserve event provenance and distinguish historical event association from present availability.

### A13 · Minor · Two collectible strings contradict their collection sets

**2 weapons** · `2721249463`, `3462679024` · high confidence

Of 58 weapons under raid or dungeon grandparents, Tyranny of Heaven collectible 301231525 says Garden of Salvation but all three class paths lead to Last Wish 1086048586. Unsworn collectible 1119355172 says Guardian Games 2025 but all paths lead to Sundered Doctrine 2142982716 alongside Unloved, Unworthy and Unvoiced. Its origin is Subjugation. DIM’s event fallback also misclassifies Unsworn. See evidence.source.

**Fix** — Retain the raw text and flag the conflict. Display Last Wish and Sundered Doctrine as collection associations for these hashes. Suppress the inferred Games event for Unsworn. Keep current acquisition separate.

### A14 · Minor · Neutral stats omit mandatory intrinsic contributions

**51 weapons** · `59060498`, `74733286`, `3973202132` · high confidence

The baked values are accurate neutral inputs. On 51 weapons a mandatory frame has a nonzero unconditional investment. Service Revolver has 10 airborne effectiveness before frame 1322370662 adds 25. Nox Sidereal IV goes from 70 to 95 Impact after interpolation. Fifty of the 51 explanations agree exactly with destiny.report. All necessary frame data exists in details and plugs. See evidence.intrinsicStats and baselines.json.

**Fix** — Label the neutral baseline. Seed a preview with the selected intrinsic once, add other active plugs in investment space, and transform through the stat group. Never add deltas to the rounded flat number.

### A15 · Minor · Shared modern masterwork sets include irrelevant stats

**1,612 weapons** · `877384` · high confidence

For 1,612 weapons the packed masterwork pool contains options with nonzero investments entirely outside the weapon’s scaled stat group. There are 127,444 such weapon/socket/plug rows, including Tier 1 Blast Radius 3928770367 on The Martlet. These are raw possibilities, not a weapon-specific picker. See evidence.irrelevant.

**Fix** — Preserve raw sets but hide options whose affected stats cannot be displayed for this weapon. Check compatibility and tier rules separately. A displayed stat alone does not establish eligibility.

### A16 · Minor · Exact English names leave catalyst records unlinked

**18 weapons** · `19024058`, `1111334348`, `3118061005` · medium confidence

DIM supplemental data offers 18 additional candidates, including Prometheus Catalyst 1182982189. There are 123 identical links and three subject-only links. Names may omit words or refer to individual refits. This counts candidate gaps, not 18 proven one-to-one records. See community.records.

**Fix** — Match via catalyst plug, objective, icon and record evidence, using a reviewed alias table as needed. Permit multiple records for refits and keep confidence on individual links.

### A17 · Info · Global enhanced identity differs from local availability

**1,435 weapons** · `2290416`, `4276696962` · high confidence

9,693 rows have a global enhancedHash with zero enhanced provenance in that socket. This includes 6,666 true base entries. The global mapping agrees with all 425 DIM pairs, so the link is correct for normalization. See evidence.global.

**Fix** — Keep the global link for DIM. Expose the local enhanced mask in flat or require details for the picker. Distinguish pairing, presence and actual access to enhancement.

### A18 · Info · Two Liminal Vigil foil pairs use different magazine sets

**2 weapons** · `1460079227`, `2575844666`, `3421639790`, `1905934655` · high confidence

The two foil hashes use 811071122 while their standard counterparts use 1942462581. The main and appended magazine groups swap. All 123 linked pairs share the same random trait set IDs. The subject is right to keep the pools separate. Count is foil children. See evidence.variant.

**Fix** — Keep hash-local pools and intersect validated choices for shared exports. Never propagate a foil pool or event solely through related.

### Evidence behind the disputed calls

- Bungie [removed Drop Mag from new drops](https://www.bungie.net/7/en/News/article/50450/) and [restricted breech Concussion Grenades](https://www.bungie.net/7/en/News/article/51645), followed by [Update 6.2.0](https://www.bungie.net/7/en/News/article/51707). These are dated rules. No subsequent official reversal was verified. A newer definition or a popular recommendation is weaker evidence for current RNG. Preserve old inventory matches.
- Bungie [describes the champion overhaul](https://www.bungie.net/7/en/News/Article/destiny_update_9_7_0). The individual [Sacred Flame listing](https://www.light.gg/db/items/3034060702/sacred-flame/?_=896) also shows Stagger. The per-plug record is more specific than the generic archetype.
- Bungie [lists Tyranny of Heaven with Last Wish](https://www.bungie.net/7/en/News/Article/this-week-in-destiny-01-25-24). The [Unsworn listing](https://www.light.gg/db/items/3462679024/unsworn/?_=719) repeats the conflicting information. Three class branches, sibling association and origin favor the dungeon. [Avalanche’s collectible](https://www.light.gg/db/legend/collectibles/889740011/avalanche/) and [BrayTech Werewolf’s dated collectible](https://www.light.gg/db/legend/collectibles/1715819504/braytech-werewolf/) support the event and historical season calls. These pages also consume manifest data.
- Bungie describes [the Deep Stone Crypt perk refresh](https://www.bungie.net/7/en/News/article/51865) and [a later correction to Commemoration crafting](https://www.bungie.net/7/en/News/article/hotfix_6_3_0_5). A single hash can span several perk eras.
- The [9.7.0 release guide](https://help.bungie.net/hc/en-us/articles/49848696022548-Destiny-2-Monument-of-Triumph-and-Update-9-7-0-Support-Guide) and [June update](https://www.bungie.net/7/en/News/article/twid_06_04_2026) distinguish Monument from prior drops. Preserve both season number and release cohort.

## How the sources compare

The checkout metadata and full commit IDs are under `own/sources/<short-name>.json`. Repositories are in separate subdirectories. DIM file references below are relative to its [pinned source](https://github.com/DestinyItemManager/DIM/tree/6d19cdf86972abba25f12e870bad1aea3c973c03/src/app). No third-party install, build or binary was run.

| Source | Fetching and interpretation | What to use |
|---|---|---|
| Subject | English component JSON cached by filename. Unions randomized, reusable, inline, initial and recipe evidence. Normalizes by global pair, retaining two masks. | Stronger than a simple roll flag for browsing. Fix refresh and special cases above. |
| Independent | Separate fetch of components. Follows inventory recipe pointer, socket indexes, per-socket enhanced display types, item breaker and release traits. | Good cross-check. Too conservative on shared sets and too literal about direct breaker and source strings. |
| [DIM](https://github.com/DestinyItemManager/DIM) 6d19cdf | Versioned component paths and trimmed cached definitions. Builds definition sockets differently from live profile sockets, preferring recipe data and known equipped options. Reads baked and investment data for different purposes. | Prefer for export semantics, live selectors and stat rules. Its definition picker omits alternatives and still accepts contaminated sets. |
| [d2-additional-info](https://github.com/DestinyItemManager/d2-additional-info/tree/5ca95a1368f916675c4d5b898dc5b62edd404671) | Uses manifest-node and generated tables plus historical and manual exceptions. See generate-trait-enhanced-trait-lookup, generate-catalyst-data, generate-extended-breaker and generate-craftable-hashes in src. | Better legacy catalyst resolution. Description regexes and recipe-output membership are weaker than structured champion perks and pattern checks. |
| [d2ai-module](https://github.com/DestinyItemManager/d2ai-module/tree/01b7c5a1164e886597435a5da3194c88670d472c) | Published data, shared lineage with DIM. Nine checked tables equal both generator output and DIM’s copies, including pair, event, season and catalyst maps. | Reuse with pinned version. No independent vote. Its adept list agrees on every weapon. |
| [Little Light](https://github.com/LittleLightForDestiny/littlelight/tree/654cff10107c8248d00f9bee234fcf1ac46c0530) | Checks localized mobile manifest paths. The definition socket controller prioritizes random then reusable sets with currentlyCanRoll, then inline membership. Profile helpers also use account and character sets. | Replaying that membership predicate gives 56,815 positives, including all 6,545 unknowns and 4,539 subject negatives. Useful for inclusion, weak for RNG. |
| [destiny.report](https://destiny.report/) | [Precomputed JSON](https://destiny.report/assets/public/data/weapons.a30a92656007c191.json) from 244213.26.06.29.2000-1-bnet.65864. Raw enhanced IDs, socket kinds and curated indexes. Backend logic unavailable. | Excellent comparison of filtered groups and stats. Older snapshot and different defaults prevent treating omissions as exclusions. |
| [D2Foundry](https://d2foundry.gg/w/877384) and [Oracle Engine](https://github.com/d2foundry/oracle_engine/tree/dcd0c7d302b056ffbb532edcb711d724a17ca8c1) | Indexed Martlet page identified the pulse rifle. Direct DNS failed, the approval system rejected the retry, and the page could not be reliably inspected further. The separate Rust calculation repository contains weapon formulas and perk models. | 2,006 exact type plus weapon-or-frame key hits against build_resources/weapon_formulas.json. Useful for derived behavior. No pool or live-site parity claim. |
| [light.gg](https://www.light.gg/db/items/877384/the-martlet/) | Indexed individual pages separate roll descriptions, collectible history and popularity. Direct HTTP returned 403. The Martlet shows 37 Range, 54 Stability and 33 Magazine. | Good spot checks. Popular or historical ownership cannot establish current random drops. |
| [Braytech](https://bray.tech/inspect/item/877384) | The route returned a client shell with no usable weapon record. | No independent comparison of its parser was possible. |
| [Clarity](https://github.com/Database-Clarity/Live-Clarity-Database/tree/61ebd6997078dc6c2ab8dfb5636cd4eb35a2a880) | Per-client description files. DIM JSON has 1,719 keys and overlaps 551 of 756 distinct flat base IDs. | Helpful for conditional perk text. Missing descriptions say nothing about membership. |
| [Voltron](https://github.com/48klocs/dim-wish-list-sources/tree/517a2050d7c385ad41e99bcd285ea09059bbba13) | Compiled contributor text, voltron.txt. | Broad historical coverage, stale IDs and aliases. Use as an interoperability corpus. |
| [Just Another Team](https://github.com/dsf000z/JAT-wishlists-bundler/tree/aa53b6d0fcb07baebd3e1ca27b5e89a591660e0d) | Bundles modular Little Light recommendations. Used the exact DIM preset bundles/DIM/just-another-team-mnk.txt. | More compact weapon coverage and fewer unmatched IDs. Shared curation cannot prove legality. |

## Full comparison and positive checks

### Inventory and fields

[diff.json](own/diff.json) records subject values before independent values, keyed by field with weapon, socket and base hash where applicable. [compare.cjs](own/compare.cjs) uses identity keys, ignoring serialization order. The run made 403,568 equality tests plus set checks. The output preserves every discrepant ID. A difference from the independent extractor is not automatically a finding.

| Area | Result and resolution |
|---|---|
| Universe | 2,208 unique hashes on each side, zero set differences. All weapon definitions are named, equippable, instanced and neither redacted nor blacklisted. 1,913 Legendary, 146 Exotic, 94 Rare, 37 Uncommon, 18 Common. 762 Kinetic, 1,005 Energy, 441 Power. 1,120 primary, 647 special and 441 heavy. 17 types. Keep old and low-rarity targets. Khvostov 1619016919 and Acrius 1744115122 have an intrinsic only. 16 review flags are triage, not proof of invalidity. |
| Identity | Exact names, types, tiers, slots, ammo, initial frame hashes and names. All 168 adept flags, 123 holofoils, 12 overlapping and zero featured flags agree. Featured means isFeaturedItem only. The only element disagreement is Ergo Sum. Its three energy mods make null preferable to my nominal Kinetic. |
| Families | 3,326 directed symmetric relationships passed. Name, type, rarity, slot and damage are useful grouping hints. Subject correctly recognizes 12 Timelost and six Harrowed suffixes missed by my grouping. All foils have a unique nonfoil parent matching name, build number, adept status and random trait sets. Hushed Whisper 3574168117 and 1175295126 differ in release suffix. Ten Call to Arms foils have a different event from the parent. Do not equate families with DIM targets. |
| Season | 356 differences settled in favor of the subject. 341 v970 records fit the manifest’s highest numbered season 28, one missing release tag 717150101 has the v320 mark, and 14 Festival dates improve on the common legacy tag. All 2,208 agree with DIM’s overlay → source → hash → default calculation. The shared historical source makes this partly circular. destiny.report numbers 370 v960/v970 definitions as 29. Bungie has no season 29 here. Separate the build from the 369 Monument watermarks, retaining the exceptional v960 record. |
| Event | 138 differences. 11 spelling variants, 121 additional marks including 48 Rite of the Nine, 24 Into the Light and 14 Call to Arms, and six source-only cases. Subject marks 164 total. DIM differs on those 86 additional associations and six source cases. Keep the broader labels as named content groupings. Resolve the six individually per A12–13. |
| Source | 1,860 exact collectible backlinks and 348 without one. 219 differences were collection reacquisition boilerplate. The subject correctly suppresses it. Including displaySource fallbacks, 527 such messages plus 49 blanks give 576 flat nulls. Avoid showing the raw details source verbatim. No foil has its own useful flat source. |
| Breaker | 17 direct enums. Intrinsic SandboxPerks supply 2,207 signals. The 2,191 differences from my direct-only check comprise 2,190 added signals and one withheld conflict. Subject has 954 Barrier, 597 Overload, 655 Unstoppable, two null. DIM’s initial-plug projection agrees on 2,207. Salvation’s Grip 370712896 has direct Overload but Cryocannon says Unstoppable. DIM prioritizes direct here. Retain the subject warning and null. Acrius 1744115122 has neither. See A06 for selection. |
| Crafting | 219 recipe links agree in both directions. All 183 patterns match the record toast-style 8 set, including 167 legendaries and 16 exotics. All 36 other outputs are adept modification recipes with three required sockets. My selector heuristic agrees. DIM’s generated craftable list includes all 219, but inventory/store/patterns.ts also checks pattern names and profile records. The subject is right for shaping. |
| Stats | All 25,421 present scaled base values agree. Details retain the full display and investment maps. The 79 referenced groups match. See the preview section. |

### Sockets, search and rollability

- All 9,649 flat columns and 57,053 base entries were checked. Of 185 independent-only columns, 16 are catalyst selectors and 169 are recipe intrinsic alternatives on 157 shapeable and 12 adept weapons. The subject sensibly separates upgrade frames in extras. There are 195 recipe-intrinsic pools by weapon including singleton and exotic rows. The separate intrinsicSockets array contains only 2,059 dummy infusion records.
- The 1,064 apparent missing entries are all second IDs in DIM pairs. These include 832 basic-tier magazine copies, 61 trait and 72 origin copies without an enhanced display label, and 99 enhanced trait entries my local name join failed to collapse. All 74 origin-array disagreements disappear after normalization. The 10,757 enhanced-link differences equal these 1,064 plus 9,693 global-only links. No unexplained standard base omissions, names or pair mismatches remain. There are 2,032 origin rows across 1,280 columns.
- Five mixed magazine columns, including Tinasha’s Mastery 480368036 and The Call 3947966653, disagree on first category due to insertion order. Retain each plug’s category. The 3,872 label differences comprise 3,838 numbered traits, 31 sight labels, two intrinsic fallbacks and one Sword Frame. The subject’s labels help the UI. Use socket index as identity. Preserve rails, bolts, bowstrings, arrows, hafts, blades, guards, grips, stocks, Praxic tangs and grips, and noncontiguous trait indexes.
- The 296 curated differences comprise A11 and one enhanced initial collapsed onto a base. The 6,257 craftedOnly differences all reflect subject unknowns. One is Revision Zero’s reusable heavy fire mode, which my recipe heuristic overcalled. The subject is safer here. It sets 288 true, 50,508 false and 6,257 null. Recipe membership establishes shaping support. Exclusivity still needs independent evidence.
- Of 19,161 canRoll differences, the subject promotes 18,474 rows I had conservatively left unknown in shared groups. It demotes 326 I had accepted, and leaves 361 recipe-exotic entries unknown where I had excluded RNG. The subject is generally more useful on leading groups, flagged tails and historical traits. Neither method proves that an item drops now.
- Overall **45,731 true, 4,777 false and 6,545 unknown on 1,314 weapons**. Unknowns split into 6,178 legendary, 361 shapeable exotic and six other exotic rows. The legendary group has 2,016 barrels, 3,964 magazines, 172 launcher magazines and 26 Deep Stone Crypt traits across six hashes. The other six are four barrel options and two Transformative placeholders on Hawkmoon and original Dead Man’s Tale. Keep placeholders out of a recommended RNG picker.
- The null rule tests a post-enhanced tail in three categories, missing recipe membership in a socket with recipe evidence, two named retirements, Transformative, exotic crafting and missing live flags. All raw flags here are present. A first-enhanced boundary is sensitive to reordering, interleaving, duplicates and never seeing an enhanced ID. Neither weights nor currentlyCanRoll distinguishes these cases. There is no rule for nonempty but uniformly misleading true flags.
- For example set 2044988252 appends Full Choke and Rifled Barrel. The subject leaves both unknown on 1,010 weapons, including 971 non-shotguns. Five of those are Spread Shot hand cannons. Six more Spread Shot hashes have a different set and both entries true. A blanket type ban would be unsafe. On The Martlet 877384, hide the appended barrels by default and preserve raw evidence. The 26 historical traits lack recipe support. Keep them available for old rolls, with current status unresolved. See A05, A08–10.
- One more test for risk is **ordering invariance**. Permuting the random set of 877384 so that the two appended base barrels precede the first enhanced hash removes the only suspect condition for both, without changing any membership. Freeze a regression fixture. Use raw evidence, explicit versioned exclusions, recipe access, historical or observed inventory and an uncertainty reason. Do not advertise all tuples in a Cartesian product as obtainable.
- All 146 exotics retain an initial intrinsic. 12 recipe weapons have intrinsic alternatives, four have just one, and Ergo Sum has eight random intrinsics. Outside the 16 patterns, six exotics have multi-option columns. The Queenbreaker and SUROS Regime are fixed selectors. Hawkmoon, original Dead Man’s Tale, Ergo Sum and Praxic Blade have random sets. A random set by itself cannot distinguish a reward from a selectable upgrade. Praxic Blade’s forms, stat upgrades and cores survive in extra. 145 exotics have a catalyst section with 234 total raw IDs, including upgrade steps. The intrinsic-only Acrius is the exception.
- The catalyst record comparison finds subject-only Dead Messenger 46125926, craftable Dead Man’s Tale 2188764214 and craftable Outbreak Perfected 3824673936. They have same-name record candidates. A single record on an older version does not prove unlock status on a reissue. A16 covers the opposite direction.

### DIM and cross-client tests

DIM’s `manifest/manifest-service-json.ts`, `destiny2/d2-definitions.ts`, `inventory/store/d2-item-factory.ts`, `sockets.ts`, `patterns.ts`, `catalyst.ts`, `season.ts`, `stats.ts`, `stats-conditional.ts`, `armory/crafting-utils.ts`, `AllWishlistRolls.tsx`, `utils/socket-utils.ts`, `perk-utils.ts`, `search/d2-known-values.ts` and `wishlists/{wishlist-file,wishlists,utils}.ts` were the main code paths. The scripts use actual data files and focused reproductions of these branches. They do not execute the full app.

DIM removes inline entries backed by reusable sets on cache trim. Its definition path tries reusable first, otherwise recipe plus randomized with live duplicate preference, otherwise inline. It appends missing initial plugs, flags unreliable alternatives and filters enhanced entries without crafting costs or unlocks. Initial-only intrinsic handling and set precedence account for all 78 base options absent from the projection on 43 weapons. There are 44 nondefault intrinsics, 27 inline-only alternatives and seven inline plus recipe origins. No extra normalized base options surfaced within compared columns. Only 7,355 paired enhanced options survive that projection. The subject preserves more evidence. For example, compare the nondefault intrinsic IDs in socket 0 of Dead Messenger 46125926 and the initial-only DIM projection. Live DIM uses actual sockets and profile reusable plugs. Its armory also consults template and raw set ordering. Definition options are not the matching universe.

The older destiny.report bundle covers 2,207 hashes, omitting 1744115122. Common names, types, frame hashes, craft, adept and foil flags agree. Breakers differ for Salvation’s Grip and Praxic Blade, whose intrinsic explicitly says Barrier. It lacks 6,302 normalized subject options. Of these 6,218 are unknowns, 34 are the same fixed alternatives missing from DIM, and 50 are positives. The positives are A09 plus eight Ergo Sum and four Praxic options. Six extra origin IDs appear in [community.json](own/community.json), including 1607056502 on 149110926. They lack current socket support. Prefer current manifest membership, while retaining older evidence separately.

### Wish-list interoperability

The [DIM parser](https://github.com/DestinyItemManager/DIM/blob/6d19cdf86972abba25f12e870bad1aea3c973c03/src/app/wishlists/wishlist-file.ts) accepts expert lines such as `dimwishlist:item=877384&perks=839105230,460017080#notes:example`. Output the weapon hash, never its crafting template. Positive comma-separated IDs form a set. DIM deduplicates sorted sets per target and mode. It also recognizes category targets, wildcard -69420, negative undesirable targets and legacy links with different semantics. Avoid pipe-delimited alternatives. An empty set can match everything under a target.

The [matcher](https://github.com/DestinyItemManager/DIM/blob/6d19cdf86972abba25f12e870bad1aea3c973c03/src/app/wishlists/wishlists.ts) requires **every** recommended ID somewhere in the available socket options, with either pair direction accepted. It does not require the option to be currently selected or enforce a column. It tests weapon, wildcard and categories and uses the first match. Emit one line per desired combination, omitting unconstrained columns. Listing two alternatives together requires both on that copy. Resolve enhanced IDs to base before reverse lookup. [dim-test.cjs](own/dim-test.cjs) passed 57,053 synthetic base and 45,704 local enhanced matches, 38 catalyst-choice matches and negative checks. These are isolated predicate tests.

| Positive expert-line corpus | Lines | Distinct known-target rolls | Weapons | Unique pairs | True | Unknown | Fixed | Outside flat but found | Unmatched |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Voltron | 294,584 | 221,599 | 1,271 | 23,659 | 23,195 | 142 | 222 | 5 | 95 |
| JAT MnK | 247,089 | 234,805 | 1,021 | 14,010 | 13,648 | 106 | 242 | 10 | 4 |
| Union by weapon and normalized base ID | | | 1,283 | 25,932 | 25,269 | 204 | 347 | 14 | 98 |

Voltron includes 160 lines targeting IDs outside the weapon set. There were no negative or wildcard targets in these expert-line samples. Among distinct known-target rolls, 2,686 Voltron and two JAT rolls contain at least one unmatched ID. These are input compatibility warnings. No additions are justified solely by popularity.

- The 204 unknown pairs span 61 weapons. 142 are recipe exotic pairs, including 111 labeled craftedOnly. The 62 legendary pairs include 14 historical raid traits, nine Drop Mag and one Concussion Grenades. Both nonfoil Liminal Vigil hashes get Ricochet, High-Caliber and Armor-Piercing recommendations on the uncertain side of their sets. That is a reason to retain them.
- Outside flat, 12 pairs on seven weapons resolve in extra, one in masterworks and one as a singleton frame. The 98 absent pairs span 80 weapons. 62 have the same name under another ID, seven belong to a sibling of 3444632029, four IDs are unresolved and 25 remain unexplained. Outlaw 3124871000 on Tigerspite 2465372924 does not match local 1168162263. A silent name substitution would change DIM’s result. JAT’s four misses are on Compass Rose 233896077 and Blasphemer 2782847179.
- [wish.json](own/wish.json) lists all pairs and every unused socket row. On covered weapons, 10,369 true, 4,916 unknown and 1,269 fixed rows never occur. On uncovered hashes an additional 10,042 true, 1,424 unknown and 3,161 fixed rows go unused. The comparison is by weapon plus normalized ID, counting socket rows on the unused side. Preferences are neither telemetry nor disproof.

### Stat and artifact integrity

[stats.cjs](own/stats.cjs) starts in investment units. Add enabled effects from each selected plug once, including the frame, with conditional effects gated by actual state. Clamp to the stat maximum, locate the surrounding interpolation points, and linearly interpolate their weights. DIM uses nearest-even ties except Magazine, which uses Math.round. This reproduced **all 25,421** supplied scaled values from the neutral weapon investments. My initial nearest-integer rule differed on 47. For The Martlet, Appended Mag 1087426260 adds 20 investment and moves Magazine from 33 to 39. Adding 20 to 33 would show 53.

The sweep evaluated 254,800 changed stat inputs across stored options, including extras and shared masterwork candidates. Direct addition fails 36,906 times on 1,864 weapons. My initial interpolation versus DIM differs on 1,235 inputs across 554 weapons. Four absent raw stats interpolate to nonzero defaults, including 533 Charge Time on Cryosthesia 603721696. Distinguish derived defaults from explicit stats.

The older report has 445 differing stat keys. 353 are absent in the subject’s raw display map, of which 347 are zero, four are those nonzero defaults and two are sword guard entries. Of 92 differing present values, adding the frame explains 50 and selecting the final recipe intrinsic alone explains 30 more. Six are outside scaled groups and six scaled values remain unexplained across Modified B-7 Pistol, Praxic Blade and Conspiracy Honed. See [baselines.json](own/baselines.json). Prefer the raw snapshot for neutral stats and expose the assumed loadout for previews.

[verify.cjs](own/verify.cjs) found zero structural mismatches. Rechecked 11 component byte counts, SHA-256 and gzip sizes against meta, all catalog identities, slot partitions, art, flag and detail fields, version arrays, default plug IDs, recipe links, source masks, packed rows and reverse reconstruction. All 4,805 interned pools are referenced. All 13,829 stored pool uses agree with raw evidence under the declared inclusion rules. This does not detect entirely omitted sockets, which were tested separately. The 958 reverse keys contain 59,248 rows, including 2,195 singleton intrinsics beyond flat. All 2,002 saved plug definitions, 1,079 displayable SandboxPerks, 433 included craft sets, 2,121 icon layers, constants, stat dictionary and 79 groups agree. The catalog has 1,600 random-pool, 592 fixed-options and 16 recipe items. The 546 tier and 380 legacy enhancement sockets are presence checks.

### Update safeguards

In addition to A07, replace English display-string joins for dummy categories, patterns, breakers and empty sockets with verified enums, record toast styles, hashes and source evidence. Check uniqueness before inverting recipe outputs. A missing pattern or an unknown recipe shape currently aborts extraction, while new categories can be dropped by the label table or skipped silently by whitelist filters. Save raw unclassified sockets and fail publication on unexplained coverage changes. Flag missing referenced definitions, empty or changed sets, conflicting live rows, enhanced collisions, ambiguous siblings, new release tags, changed icon prefixes and stale overrides. The current warning list only reports the Salvation’s Grip conflict.

Validate each of the four hand-paired IDs and 16 Festival overrides against each new snapshot and DIM data. Compare release codes with overlay and version history. Preserve unknowns for unseen codes. Verify the 112 multi-version weapons without assuming their current version describes an old copy. Use explicit identifiers for exceptional layouts instead of broad string matching. Keep a versioned test for the 877384 ordering case, 1681583613 intrinsic changes, catalyst and legacy reinitialization, and both Liminal Vigil pools.

### Reading the evidence files

- [evidence.cjs](own/evidence.cjs) writes keyed exception lists. For legacy, catalyst, cost, disputed, multiOptions and inline evidence the leading fields are weapon, socket and plug. Cost entries then include set and requirements. For source they are weapon, collectible, presentation node, set name and original text. For breaker they are weapon, intrinsic and selected result.
- [community.cjs](own/community.cjs) stores identity differences as weapon, subject and comparison value. Pool differences start with weapon, socket and normalized ID. [wish.cjs](own/wish.cjs) stores weapon, base, classification, name, category and original recommendation. Its unused rows are weapon, socket, base, roll state and corpus coverage.
- [statChecks.json](own/statChecks.json) lists neutral, missing and selection discrepancies. Baseline rows contain weapon, stat, raw displayed value, report value, mandatory intrinsic only, all defaults, defaults with final recipe intrinsic, then that final intrinsic alone. All numeric keys are unsigned.
- [verification.json](own/verification.json) gives exact per-field validation counts and errors. The saved per-weapon data remains independent. For a corrected application view, apply the findings against the raw hashes rather than merging two snapshots by name.

## Limits and replay

No authenticated inventory, server-side drop table, game client or exhaustive historical snapshot was used. Exact co-occurrence, live availability, vendor-specific exceptions, retirement reversals, appearance of upgrade states in a real profile, and conditional or tiered bonuses remain unverified. DIM contains explicit level, masterwork, adept and tier adjustments that cannot be derived from a conditional bit alone. A fully configured preview needs those rules and a stated tier and level. The sample of closed sites was deliberately small. The automatic permission system rejected the escalated D2Foundry page fetch after DNS failure without further reason. Its open calculation sources remained available.

Run `sh own/replay.sh` from the audit directory with Node 24. It first rebuilds [weapons.json](own/weapons.json) using only [raw](own/raw/) and [extract.cjs](own/extract.cjs), then runs the comparisons with one shared item table. [replay.log](own/replay.log) contains the captured run. No dependencies are required. The initial output intentionally retains the provisional choices documented in [DECISIONS.md](own/DECISIONS.md). The adjudications above supersede those judgments.

For missing cached inputs, use Python 3.12+ and curl with `python3 own/download.py`, `python3 own/sources.py` and `python3 own/sites.py`. Keep the included manifest descriptor, full commit metadata and versioned report payload for exact replay. Historical URLs may expire. Downloads use separate repository directories. The scripts never build them. Run `python3 own/report.py` to render the two deliverables from reviewed snapshot-specific text and computed counts. Reassess the prose and exceptions for a different version.
