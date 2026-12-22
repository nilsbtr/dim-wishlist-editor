# Validation of the English weapon snapshot

Checked 22 December 2026. Bungie version `245114.26.10.13.2000-1-bnet.66137`. All counts here refer to definitions, including old inventory, unless the text explicitly refers to instances. Web listings provide independent implementations or observations. Several consume Bungie's data themselves, so agreement cannot establish a current drop rate.

## Reproduce

Run from this directory on Node 24. The saved files are sufficient offline. The optional fetch command skips any existing file. For a different manifest start with a fresh raw directory and keep the prior version intact.

```sh
node fetch.mjs
node extract.ts
node validate.mjs
node dim-test.mjs
```

The last two commands use the pinned reference files in ref. The local matcher harness uses Node's experimental TypeScript stripping API, which emits a warning. The extractor runs directly and needs no flags or dependencies. The measured wall times here were 1.31 s for extraction and 1.70 s for validation including the raw audit. A second offline extraction reproduced the metadata and every output checksum. See [validation.log](validation.log) for the numerical checks. Counts below also include separate queries of raw data.

## Coverage and adversarial checks

* 38,894 InventoryItem rows. 2,208 weapons, 2,208 distinct hashes, 1,318 distinct English names. Name multiplicities 1 through 6 have 738, 383, 116, 53, 24 and 4 groups. Category 1 alone adds 273 type-20 dummies. Seven classified items have type 0. No weapon definition was redacted, blacklisted, wrapped, missing a name, missing a socket block or missing a frame. All equipment slots matched their buckets.
* 1,913 Legendary, 146 Exotic, 94 Rare, 37 Uncommon, 18 Common. 762 Kinetic slot, 1,005 Energy, 441 Power. 1,120 Primary, 647 Special, 441 Heavy. 348 missing collectibles, 576 null acquisition texts after suppressing generic warnings. 16 review flags. The two rows with no perk columns are Khvostov 7G-02 1619016919 and Legend of Acrius 1744115122.
* 1,600 with a random pool, 592 with fixed options, 16 recipe exotics. 183 pattern weapons plus 36 reshape-only outputs. 168 Adepts, 123 holofoils, 12 both. All foil candidates have one matching non-foil by family, build and Adept status. Comparing sorted normalized hashes per column yields 121 matches and two differences. Liminal Vigil 1460079227 vs 2575844666 and the Adepts 3421639790 vs 1905934655 differ in magazine options. Do not copy lists blindly.
* 9,649 flat columns, 57,053 unique within-socket base choices. Column counts 0–6 occur on 2, 13, 39, 372, 471, 1,308 and 3 items. 45,731 random candidates, 4,777 false and 6,545 unknown. 7,732 curated including 4,500 also random and 106 unknown. 288 inferred recipe-only choices. No repeated canonical hash within a column and no empty socket or tracker labels. 1,280 origins columns. 690 have one choice, 431 two, 156 three, 3 four.
* 6,548 weapon perk sockets reference 2,691 distinct random sets. 75 sets contain exact repeats, affecting 107 sockets and 143 excess rows counting uses. 27 sockets contain inline hashes outside their random set. All 97,354 random row visits in this category have currentlyCanRoll true. The full PlugSet table does contain 4,416 false rows. This distinction matters.
* 425 base/enhanced links exactly equal DIM's pinned JSON in both keys and values. All flat options matched their normalized evidence bits and reverse postings. All referenced frame, auxiliary and masterwork options resolved. Out of 117 random Reconstruction postings, 38 distinct weapon hashes also have Bait and Switch in another socket. Same-column Subsistence and Perpetual Motion correctly excluded Funnelweb.
* 2,207 frame Champion markers. The single conflicting direct breaker appears in out/meta.json. After abstaining on the conflict and missing marker there are 954 Barrier, 655 Unstoppable and 597 Overload. Zero featured flags. 145 catalyst sockets with non-empty candidates. 126 exact catalyst record name candidates. No claim about player completion.
* Checked all emitted content hashes against meta.json. All 25,421 named base displays in the 79 used stat groups agreed with independently interpolating raw investment values. No equality claim about unscaled hidden fields or gameplay damage.

## Published weapon checks

These are the actual fields compared, with hash-specific links. A match means agreement on those fields. Site caches vary and do not necessarily include the latest perk additions.

| Weapon and external listing | Result |
|---|---|
| [The Mountaintop 3736001861](https://www.light.gg/db/items/3736001861/the-mountaintop/?_=806) | New Monument Legendary. Micro-Missile, blast 100, velocity 75, handling 69 and magazine 1 agree. The site uses a separate Monument season label. |
| [Funnelweb 3341893443](https://masterworked.gg/database/weapons/3341893443/funnelweb) | Old world drop. Published Subsistence + Frenzy with Extended Barrel and Flared Magwell fits four distinct sockets. [Foundry](https://d2foundry.gg/w/3341893443) confirms Lightweight, Void and engram source. |
| [Fatebringer (Timelost) 4219826183](https://d2foundry.gg/w/4219826183) | Kinetic Adaptive, Vault of Glass, Osmosis and Explosive Payload in first trait column agree. Foundry says craftable. Its recipe has three required sockets and no matching Weapon Pattern. Treat as reshape-only. |
| [Ammit AR2 2119346509](https://masterworked.gg/database/weapons/2119346509/ammit-ar2) | Published Dynamic Sway Reduction + Incandescent and Arrowhead + Ricochet combination exists. [Foundry](https://d2foundry.gg/w/2119346509) also identifies a craftable Solar Precision auto. |
| [The Mountaintop 4043921923](https://www.light.gg/db/items/4043921923/the-mountaintop/?_=686) | Listed as holofoil, Kinetic, Micro-Missile, 90 RPM. [Regular 568611922](https://d2foundry.gg/w/568611922) shares the frame and Lead from Gold pool. |
| [Austringer 3055790362](https://d2foundry.gg/w/3055790362) | Craftable Derelict Leviathan reissue, Adaptive, Air Assault and Triple Tap in first trait column. Old 2429822977 has a different identity. |
| [The Enigma 2595497736](https://d2foundry.gg/w/2595497736) | Void Special Adaptive Glaive from Witch Queen campaign, Impulse Amplifier in first trait column. Confirmed crafting. See selected stats below. |
| [Falling Guillotine 614426548](https://d2foundry.gg/w/614426548) | Void Heavy Vortex. Relentless Strikes and Whirlwind Blade in separate columns, three and four trait choices respectively. |
| [Biting Winds 1621657423](https://d2foundry.gg/w/1621657423) | Kinetic Precision bow, Fallen Empire campaign and Moving Target in first trait column. |
| [Gjallarhorn 1363886209](https://d2foundry.gg/w/1363886209) | Solar Heavy, Wolfpack Rounds and Pack Hunter. [Catalyst 2526801077](https://www.light.gg/db/items/2526801077/gjallarhorn-catalyst/?_=185) resolves via inline plug. Empty reusable set alone would miss it. |
| [SUROS Regime 2856683562](https://d2foundry.gg/w/2856683562) | Both Spinning Up and Dual Speed Receiver are selectable in one socket, with Tactical Mag and Hand-Laid Stock. No random set needed. |
| [Mechabre 3871226707](https://d2foundry.gg/w/3871226707) | Festival of the Lost, Arc Special Aggressive sniper. The old v400 release tag by itself would misdate it. |
| [Ergo Sum 1681583613](https://d2foundry.gg/w/1681583613) | Special sword, Gathering Light default and five selectable frame possibilities in socket 4 agree. Foundry prints Kinetic. The separate damage socket makes a single fixed element misleading. |
| [Praxic Blade 3049715579](https://destiny.wiki/wiki/Praxic_Blade) | Three tang and three grip choices, including Deflection Tang and Defensive Grip. [Light.gg](https://www.light.gg/db/items/3049715579/praxic-blade) also identifies Ranged Weapon. |
| [Hawkmoon 3856705927](https://destinytracker.com/destiny-2/db/items/3856705927-hawkmoon) | Paracausal Shot, Opening Shot default, selectable barrel and grip. Full selected numbers below. |

## Selected-roll tests

First three rows are Range / Stability / Handling / Reload. Static perks with no stat changes can be omitted. These tests select the base plugs, with no incidental masterwork except where specified.

| Inputs | Base → result | Published comparison |
|---|---|---|
| Ammit, 3250034553 + 3230963543 | 61/45/46/38 → 71/50/46/53 | [Base](https://www.light.gg/db/items/2119346509/ammit-ar2/?_=42), [Hammer-Forged](https://www.light.gg/db/items/3250034553/hammer-forged-rifling/?_=280), [Flared](https://www.light.gg/db/items/3230963543/flared-magwell/?_=147). [Historical combined listing](https://gamersdecide.com/articles/destiny-2-best-non-exotic-weapons) agrees on all four, but zoom 17 and magazine 32 there are stale versus 15 and 33 now. |
| Funnelweb, 1467527085 + 3230963543 | 39/44/70/31 → 49/49/60/46 | Reconstructed from [base](https://www.light.gg/db/items/3341893443/funnelweb/?_=750) and published [Extended Barrel](https://www.light.gg/db/items/1467527085/extended-barrel/?_=794) and Flared deltas. Recoil 96 + 10 caps at 100. No separate combined figure verified. |
| Hawkmoon, 4090651448 + 3326204863 | 52/63/71/59 → 57/73/81/59 | [Base](https://www.light.gg/db/items/3856705927/hawkmoon/) and [selected](https://destinytracker.com/destiny-2/db/items/3856705927-hawkmoon) agree, including 140 RPM and 8 magazine. |
| Enigma, 2713678205 + 4283235143 | Range 55 → 45, shield 45 → 55, reload 40 → 46 | [Selected listing](https://destinytracker.com/destiny-2/db/items/2595497736-the-enigma) agrees. Low-Impedance Windings gives +5 reload and the initial Reload masterwork gives +1. This is a reproducible explanation, not evidence every drop has that masterwork. |

## DIM tests

[dim-test.mjs](dim-test.mjs) executes the reviewed parser and expert matcher functions from the pinned TypeScript. It substitutes logging, timing, category checks for highlighting, normalizers backed by DIM's actual map and synthetic sockets. Tested both normalization directions, two aliases of one perk, two options in one socket, missing perks, leading whitespace, pipe and space truncation, item-only lines, negative duplicates in both orders, wildcard and category precedence, block reset, CRLF behavior, escaped newlines, one-character notes and cross-file deduplication. Passed. No sign-in, private profile, game-client drop, or live DIM UI test was used.
