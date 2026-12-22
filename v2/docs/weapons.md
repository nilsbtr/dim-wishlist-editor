# Weapons

How `data/catalog.json` is filled. Code: `pipeline/extract/weapons.ts` and `release.ts`.

**Which items count:** type "weapon", equippable, with a name and sockets, and not redacted, blacklisted or a dummy. That gives 2,208 weapons. Retired ones are included, because old copies stay in the vault. Every hash is a weapon of its own, as in DIM.

| Field       | Comes from                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------ |
| `hash`      | `InventoryItem.hash`                                                                       |
| `name`      | `displayProperties.name`                                                                   |
| `type`      | `itemTypeDisplayName`, such as "Hand Cannon"                                               |
| `rarity`    | `inventory.tierTypeName`                                                                   |
| `element`   | `defaultDamageTypeHash` → `DamageType`. Missing if the player picks the element (Ergo Sum) |
| `slot`      | `equippingBlock.equipmentSlotTypeHash` → `EquipmentSlot`, without " Weapons"               |
| `ammo`      | `equippingBlock.ammoType`: 1 Primary, 2 Special, 3 Heavy                                   |
| `frame`     | Name of the plug in the intrinsic socket                                                   |
| `release`   | Bungie's build number, see below                                                           |
| `event`     | Mark on the icon, see below                                                                |
| `champions` | See below                                                                                  |
| `tags`      | See below                                                                                  |
| `source`    | `Collectible.sourceString`, otherwise `displaySource`. Empty for 576 weapons               |
| `icon`      | `displayProperties.icon`, a path on bungie.net                                             |
| `watermark` | `iconWatermark`, stored as an index because only 45 different ones exist                   |

The source text "Random Perks: …" is a general hint and not a source, so 527 weapons lose it.

## Release and event

- **Release:** the number in the trait `releases.v950…`. One weapon has no such trait, and there the file name of its icon mark says it. `src/domain/releases.ts` turns the number into a season and a name.
- **Build 960** counts as 970. It prepared that update, and its 29 weapons came out with it.
- **Festival of the Lost** uses one release tag for all years. The 16 affected weapons are listed by hand.
- **Event:** the file name of the mark behind the icon (`Icon.secondaryBackground`), such as `event_dawning`. Five weapons carry the mark of the season instead and are listed by hand.

An unknown release or mark stops the build, so nothing gets a wrong season silently.

## Champions

A weapon can name its champion type itself (`breakerTypeHash`), and its frame can grant one through an effect called, for example, "[Disruption] Overload". Both are read:

- If they contradict each other, the build stops. Salvation's Grip is a known case and shown without a type.
- If an Exotic has several intrinsics to choose from, it gets all of their types (Ergo Sum).
- Legend of Acrius has none.

## Tags

| Tag           | Weapons | Rule                                                                                                  |
| ------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `craftable`   | 183     | Has a recipe and a weapon pattern in `Record`, and is not an Adept                                    |
| `enhanceable` | 380     | Has a socket for enhancing a single copy                                                              |
| `tiered`      | 749     | Has a socket for combat flairs, which only gear tier 5 takes. Includes shaped weapons and raid Adepts |
| `adept`       | 168     | `isAdept`                                                                                             |
| `holofoil`    | 123     | `isHolofoil`                                                                                          |

36 raid Adepts have a recipe too, but only to reshape copies that were enhanced before. That is why they are not craftable.

## Worked out in the app

`src/domain/armory.ts` finds these when the data is loaded:

- **Versions:** same name without "(Adept)", "(Timelost)" or "(Harrowed)", and the same type, rarity, element and slot.
- **Duplicates:** versions with the same full name and release, such as holofoils. DIM sees them as different weapons.
- **Rate of fire** for the search ("140 hc"): calculated from the stats of the weapon and its frame.
