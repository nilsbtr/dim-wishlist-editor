/**
 * Every update that added weapons, oldest first. The key is Bungie's build number, which the
 * manifest puts on each weapon. The pipeline fails on a build that is missing here, so a new
 * release always gets a proper name.
 */
export const RELEASES: Record<number, { season: number; name: string }> = {
  300: { season: 1, name: 'Red War' },
  310: { season: 2, name: 'Curse of Osiris' },
  320: { season: 3, name: 'Warmind' },
  400: { season: 4, name: 'Forsaken' },
  410: { season: 5, name: 'Season of the Forge' },
  420: { season: 6, name: 'Season of the Drifter' },
  450: { season: 7, name: 'Season of Opulence' },
  460: { season: 8, name: 'Shadowkeep' },
  470: { season: 9, name: 'Season of Dawn' },
  480: { season: 10, name: 'Season of the Worthy' },
  490: { season: 11, name: 'Season of Arrivals' },
  500: { season: 12, name: 'Beyond Light' },
  510: { season: 13, name: 'Season of the Chosen' },
  520: { season: 14, name: 'Season of the Splicer' },
  530: { season: 15, name: 'Season of the Lost' },
  540: { season: 15, name: '30th Anniversary' },
  600: { season: 16, name: 'The Witch Queen' },
  610: { season: 17, name: 'Season of the Haunted' },
  620: { season: 18, name: 'Season of Plunder' },
  630: { season: 19, name: 'Season of the Seraph' },
  700: { season: 20, name: 'Lightfall' },
  710: { season: 21, name: 'Season of the Deep' },
  720: { season: 22, name: 'Season of the Witch' },
  730: { season: 23, name: 'Season of the Wish' },
  800: { season: 24, name: 'The Final Shape' },
  810: { season: 25, name: 'Revenant' },
  820: { season: 26, name: 'Heresy' },
  900: { season: 27, name: 'The Edge of Fate' },
  910: { season: 27, name: 'Ash & Iron' },
  950: { season: 28, name: 'Renegades' },
  970: { season: 28, name: 'Monument of Triumph' },
}
