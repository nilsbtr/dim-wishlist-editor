/**
 * What players write instead of the full name. A short form stands for any of its long ones, and
 * still finds everything that starts with it.
 */
const SHORT_FORMS: Record<string, string[]> = {
  // Weapon types
  ar: ['auto rifle'],
  bgl: ['grenade launcher'],
  fr: ['fusion rifle'],
  gl: ['grenade launcher'],
  hc: ['hand cannon'],
  hgl: ['heavy grenade launcher'],
  hmg: ['machine gun'],
  lfr: ['linear fusion rifle'],
  lmg: ['machine gun'],
  mg: ['machine gun'],
  pr: ['pulse rifle'],
  rl: ['rocket launcher'],
  sg: ['shotgun'],
  smg: ['submachine gun'],
  sr: ['scout rifle', 'sniper rifle'],
  tr: ['trace rifle'],

  // Raids, dungeons and events
  ce: ["Crota's End"],
  cos: ['Crown of Sorrow'],
  dsc: ['Deep Stone Crypt'],
  fotl: ['Festival of the Lost'],
  gg: ['Guardian Games'],
  gm: ['Grandmaster'],
  goa: ['Grasp of Avarice'],
  gos: ['Garden of Salvation'],
  gotd: ['Ghosts of the Deep'],
  ib: ['Iron Banner'],
  kf: ["King's Fall"],
  lw: ['Last Wish'],
  poh: ['Pit of Heresy'],
  ron: ['Root of Nightmares'],
  se: ["Salvation's Edge"],
  sotp: ['Scourge of the Past'],
  sotw: ['Spire of the Watcher'],
  srl: ['Sparrow Racing League'],
  tdp: ['The Desert Perpetual'],
  vh: ["Vesper's Host"],
  vog: ['Vault of Glass'],
  votd: ['Vow of the Disciple'],
  wr: ["Warlord's Ruin"],

  // Perks
  alh: ['Auto-Loading Holster'],
  bns: ['Bait and Switch'],
  cr: ['Chain Reaction'],
  ep: ['Explosive Payload'],
  eots: ['Eye of the Storm'],
  fttc: ["Fourth Time's the Charm"],
  kc: ['Kill Clip'],
  mkc: ['Multikill Clip'],
  rh: ['Rapid Hit'],
  tt: ['Triple Tap'],
  ttt: ['Tap the Trigger'],
}

export const longFormsOf = (word: string) =>
  Object.hasOwn(SHORT_FORMS, word) ? SHORT_FORMS[word]! : []
