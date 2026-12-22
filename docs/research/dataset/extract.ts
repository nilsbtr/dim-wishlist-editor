// Node 24, English snapshot. Only the files downloaded by fetch.mjs are inputs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
type Row = Record<string,any>
const read=(t:string):Row=>JSON.parse(readFileSync('raw/'+t+'.json','utf8'))
const values=(t:Row):Row[]=>Object.values(t)
const name=(x?:Row)=>x?.displayProperties?.name || null
const category=(x?:Row)=>x?.plug?.plugCategoryIdentifier
const unique=<T>(a:T[])=>Array.from(new Set(a))
const I=read('InventoryItem'), items=values(I), P=read('PlugSet'), types=read('SocketType')
const C=read('Collectible'), icons=read('Icon'), stats=read('Stat'), groups=read('StatGroup')
const breakers=read('BreakerType'),damage=read('DamageType'), slots=read('EquipmentSlot'), sandbox=read('SandboxPerk')
const sockets=(x?:Row):Row[]=>x?.sockets?.socketEntries??[]
const indexes=(w:Row,category:number):number[]=>w.sockets.socketCategories.find((x:Row)=>x.socketCategoryHash===category)?.socketIndexes??[]
const set=(h:number):Row[]=>P[h]?.reusablePlugItems??[]
const whitelist=(s:Row):string[]=>types[s.socketTypeHash]?.plugWhitelist.map((x:Row)=>x.categoryIdentifier)??[]
const recipe:Row=Object.fromEntries(items.filter(x=>x.crafting).map(x=>[x.crafting.outputItemHash,x]))
const records=values(read('Record'))
const patterns=Object.groupBy(records.filter(x=>x.recordTypeName==='Weapon Pattern'),name)
const catalysts=Object.groupBy(records.filter(x=>x.recordTypeName==='Exotic Catalysts'),name)
const dummy=values(read('ItemCategory')).find(x=>name(x)==='Dummies')!.hash
const weapons=items.filter(w=>w.itemType===3 && w.equippable && !w.blacklisted && !w.redacted &&
  name(w) && w.sockets && !w.itemCategoryHashes?.includes(dummy))
const weaponPerks=4241085061 // Weapon Perks, on outputs
const intrinsic=3956125808 // Intrinsic Traits
const exotic=6 // TierType.Exotic (rarity)
const warnings:Row[]=[]
const dimPairs:Row={
  205890336:320071920, // Pulse Monitor, former Underdog pair
  972757866:1685378950, // other Pulse Monitor
  1716000303:2406549743, // Concussion Grenades, both Basic
  4134353779:3678323611, // Drop Mag, both Basic
}
// A global name join confuses different plug families. Require a common pool.
const candidates=new Map<number,Set<number>>()
function learn(rows:Row[]){
  const p=unique(rows.map(t=>I[t.plugItemHash]).filter(x=>x?.inventory&&name(x)))
  const basic=p.filter(x=>x.inventory.tierType===2)
  for(const b of p.filter(x=>x.inventory.tierType===3)){
    for(const a of basic)if(category(a)===category(b) &&
      (name(a)===name(b)||name(a)+' Enhanced'===name(b))){
      if(!candidates.has(a.hash))candidates.set(a.hash,new Set())
      candidates.get(a.hash)!.add(b.hash)
    }
  }
}
for(const p of values(P))learn(p.reusablePlugItems)
for(const w of weapons)for(const s of sockets(w))learn(s.reusablePlugItems)
for(const [a,bs] of candidates)if(!dimPairs[a]&&bs.size===1)dimPairs[a]=[...bs][0]
const inverse:Row={}
for(const [a,b] of Object.entries(dimPairs)){
  if(inverse[b]||!I[a]||!I[b])throw Error('Re-audit enhanced mapping '+a)
  inverse[b]=Number(a)
}
const base=(h:number):number=>inverse[h]??h
// Build-code chronology, not IDs from SeasonDefinition. 28 spans Lawless and MoT.
const codes:Row={300:1,310:2,320:3,400:4,410:5,420:6,450:7,460:8,470:9,480:10,490:11,
  500:12,510:13,520:14,530:15,540:15,600:16,610:17,620:18,630:19,700:20,710:21,
  720:22,730:23,800:24,810:25,820:26,900:27,910:27,950:28,960:28,970:28}
// Festival reissues share a legacy release tag. Historical assignments from DIM
// d2-additional-info seasons.json (MIT, 5ca95a1). Hashes grouped by weapon.
const festival:Row={
  177568179:22,3829285960:4, // Horror Story
  413901114:22,425681240:25, // Acosmic
  528834068:8, // BrayTech Werewolf, 2019 Festival collectible, verified on light.gg
  2869466318:18,3558681245:25, // BrayTech Werewolf
  689294985:25,2261046232:15,2603335652:18,3103255595:22, // Jurassic Green
  1280894514:18,2477980485:25,3871226707:22, // Mechabre
  3325463374:4, // Thunderlord
  3649985571:25 // Arcane Embrace
}
function era(w:Row){
  const release=w.traitIds?.find((x:string)=>x.startsWith('releases.'))??null
  const mark=icons[w.displayProperties.iconHash]?.secondaryBackground?.split('/').pop()||''
  const build=release?.match(/v(\d+)/)?.[1]??(mark.startsWith('v320_')?'320':null)
  const season=release==='releases.v400.season'?festival[w.hash]??null:codes[build]??null
  const event=Object.entries({event_dawning:'The Dawning',event_summer:'Solstice',
    event_guardian_games:'Guardian Games',event_crimson_days:'Crimson Days',v404_:'Festival of the Lost',
    v826_rot9:'Rite of the Nine',v736_starburst:'Into the Light',v910_rally:'Call to Arms'}).find(([s])=>mark.startsWith(s))?.[1]??null
  return {release,build,season,event,monument:mark.startsWith('mot_')}
}
const labels:Row={barrels:'Barrel',scopes:'Sight',magazines:'Magazine',magazines_gl:'Magazine',
  batteries:'Battery',frames:'Trait',origins:'Origin Trait',tubes:'Launcher Barrel',arrows:'Arrow',
  bowstrings:'Bowstring',guards:'Guard',blades:'Blade',hafts:'Haft',stocks:'Stock',grips:'Grip',
  rails:'Rail',bolts:'Bolt',intrinsics:'Intrinsic','v950.new.sword0.blades':'Tang',
  'v950.new.sword0.guards':'Grips'}
const investments=(x:Row)=>x.investmentStats?.map((t:Row)=>[t.statTypeHash,t.value,+t.isConditionallyActive])??[]
const plugs:Row={}, effects:Row={}, pools:Row={}, reverse:Row={}, materials:Row={}
function save(h:number){
  const x=I[h]
  if(!x||plugs[h])return
  const perks=x.perks?.map((p:Row)=>p.perkHash)??[]
  for(const k of perks)if(sandbox[k]?.isDisplayable)effects[k]=sandbox[k].displayProperties
  plugs[h]={name:name(x),description:x.displayProperties.description,icon:x.displayProperties.icon,
    category:category(x),type:x.itemTypeDisplayName,tier:x.inventory?.tierType,
    stats:investments(x),perks,traits:x.traitIds,objectives:x.objectives?.objectiveHashes,
    ui:x.plug?.uiPlugLabel||undefined}
}
const usable=(p:Row)=>p&&name(p)&&!p.redacted&&!p.blacklisted&&!p.plug?.isDummyPlug&&
  !['crafting.recipes.empty_socket','v400.empty.exotic.masterwork'].includes(category(p))&&
  !/^Empty .* Socket$/.test(name(p))
// Source bits for actual hashes, before base/enhanced collapse
const RANDOM=1, REUSABLE=2, INLINE=4, INITIAL=8, RECIPE=16, LIVE=32
function evidence(s:Row,r?:Row){
  const flags=new Map<number,number>()
  function add(t:Row,mask:number){
    const h=t.plugItemHash
    if(!usable(I[h]))return
    flags.set(h,(flags.get(h)??0)|mask)
  }
  for(const t of set(s.randomizedPlugSetHash))add(t,RANDOM|(t.currentlyCanRoll?LIVE:0))
  for(const t of set(s.reusablePlugSetHash))add(t,REUSABLE)
  for(const t of s.reusablePlugItems)add(t,INLINE)
  add({plugItemHash:s.singleInitialItemHash},INITIAL)
  if(r)for(const t of [...set(r.reusablePlugSetHash),...set(r.randomizedPlugSetHash),...r.reusablePlugItems])add(t,RECIPE)
  return flags
}
const catalog:Row[]=[], details:Row={}, flat:Row[]=[], layers:Row={}, statGroups:Row={}
const poolIndex=new Map<string,number>()
function intern(rows:any[]){
  const key=JSON.stringify(rows)
  if(!poolIndex.has(key)){pools[poolIndex.size]=rows;poolIndex.set(key,poolIndex.size)}
  return poolIndex.get(key)!
}
const release=Object.fromEntries(weapons.map(w=>[w.hash,era(w)]))
const normalizedName=(w:Row)=>name(w).replace(/ \((Adept|Timelost|Harrowed)\)$/,'')
const family=(w:Row)=>[normalizedName(w),w.itemTypeDisplayName,w.inventory.tierType,w.defaultDamageTypeHash,w.equippingBlock.equipmentSlotTypeHash].join('|')
const families=Object.groupBy(weapons,family)
for(const w of weapons){
  const {hash}=w, r=recipe[hash], isExotic=w.inventory.tierType===exotic
  const pat=r?patterns[name(w)]?.filter(p=>!p.redacted):undefined
  const craftable=!!r&&pat?.length===1
  const reshapeOnly=!!r&&!craftable&&w.isAdept&&r.crafting.requiredSocketTypeHashes.length===3
  if(r&&!craftable&&!reshapeOnly)throw Error('Unknown recipe '+hash)
  const coll=C[w.collectibleHash], icon=icons[w.displayProperties.iconHash]
  const catalystRecords=isExotic?catalysts[name(w)+' Catalyst']:undefined
  if(icon)layers[icon.hash]=[icon.background,icon.foreground,icon.secondaryBackground,icon.specialBackground]
  const frameIndex=indexes(w,intrinsic)[0], frameSocket=sockets(w)[frameIndex], frame=I[frameSocket?.singleInitialItemHash]
  const champ=frame?.perks.map((p:Row)=>sandbox[p.perkHash]).find((x:Row)=>/^\[.*?\] (Barrier|Overload|Unstoppable)$/.test(name(x)))
  const breaker=champ?name(champ).split(' ').at(-1):null
  const direct:Row={'Shield Piercing':'Barrier',Disruption:'Overload',Stagger:'Unstoppable'}
  const directBreaker=direct[name(breakers[w.breakerTypeHash])]
  const conflict=directBreaker&&breaker&&directBreaker!==breaker
  if(conflict)warnings.push({hash,breaker,directBreaker})
  const eraInfo=release[hash], siblings=families[family(w)]!.filter(x=>x.hash!==hash)
  const linked=siblings.filter(x=>release[x.hash].build===eraInfo.build&&x.isAdept===w.isAdept&&!x.isHolofoil)
  const source=coll?.sourceString||w.displaySource||null
  const tierSocket=sockets(w).some(s=>whitelist(s).includes('weapon_tiering.plugs.mods.enhancers'))
  const enhanceSocket=sockets(w).some(s=>whitelist(s).includes('crafting.plugs.weapons.mods.enhancers'))
  const columns:Row[]=[], normalized:Row[]=[], extra:Row[]=[], mw:Row[]=[]
  const perkIndexes=indexes(w,weaponPerks)
  let traitNumber=0, random=false
  for(const i of [frameIndex,...perkIndexes]){
    const s=sockets(w)[i]
    if(!s)continue
    const allowed=whitelist(s)
    if(allowed.some(k=>k.includes('trackers')||k==='catalysts'))continue
    // Stat-specialized recipe frames are upgrades, not ten random intrinsics.
    const rs=i===frameIndex&&!isExotic?undefined:sockets(r)[i]
    const f=evidence(s,rs)
    const actual=[...f.keys()].filter(h=>labels[category(I[h])])
    if(actual.length!==f.size)warnings.push({hash,i,unexpected:[...f.keys()].filter(h=>!actual.includes(h))})
    if(!actual.length)continue
    const kind=category(I[actual[0]])
    const display=unique(actual.map(h=>I[h].itemTypeDisplayName?.replace(/^Enhanced /,'')))
    let label=display.length===1&&display[0]?display[0]:labels[kind]
    if(kind==='scopes'&&label==='Trait')label='Sight'
    if(kind==='frames'&&label!=='Blade'&&!(display.includes('Intrinsic')&&w.itemTypeDisplayName==='Sword'))label='Trait '+(++traitNumber)
    if(kind==='frames'&&display.includes('Intrinsic')&&w.itemTypeDisplayName==='Sword')label='Sword Frame'
    const rows:any[]=[], perks:Row[]=[]
    const randomItems=set(s.randomizedPlugSetHash)
    const firstEnhanced=randomItems.findIndex(t=>!!inverse[t.plugItemHash])
    const hasRecipeOptions=[...f.values()].some(mask=>mask&RECIPE)
    for(const h of unique(actual.map(base))){
      const enhanced=dimPairs[h]??null, a=f.get(h)??0, b=f.get(enhanced)??0, flags=a|b
      const x=I[h]
      save(h)
      if(enhanced)save(enhanced)
      const inRecipe=!!(flags&RECIPE)
      const curated=!!(a&INITIAL||b&INITIAL)||!!((a|b)&INLINE)&&!!s.randomizedPlugSetHash
      const recipeExotic=isExotic&&craftable
      // "currentlyCanRoll" describes the set row. A crafting UI, a placeholder
      // or a shotgun component in a shared rifle set is not proof of an RNG drop.
      // Some component sets append a second group after all enhanced plugs.
      // Mark this as uncertain, never silently delete it. Recipe choices and
      // independent evidence (e.g. observed rolls) should be shown separately.
      const tail=['barrels','magazines','magazines_gl'].includes(kind)&&firstEnhanced>=0&&
        randomItems.findIndex(t=>base(t.plugItemHash)===h)>firstEnhanced
      const suspect=!!(flags&RANDOM)&&((tail&&!inRecipe)||
        (hasRecipeOptions&&!inRecipe)||['Drop Mag','Concussion Grenades'].includes(name(x)))
      const transform=name(x)==='Transformative'
      let canRoll:boolean|null=!!(flags&LIVE)
      let craftedOnly:boolean|null=inRecipe&&!(flags&(RANDOM|INITIAL|INLINE|REUSABLE))
      if(recipeExotic){
        canRoll=null
        craftedOnly=inRecipe&&!!(flags&RANDOM)&&!(flags&(INITIAL|REUSABLE))?true:null
      }else if(suspect||transform||(!(flags&LIVE)&&!!(flags&RANDOM)&&set(s.randomizedPlugSetHash).every(t=>t.currentlyCanRoll==null))){
        canRoll=null
        craftedOnly=null
      }
      if(canRoll&&kind!=='origins')random=true
      const mode=(canRoll===true?1:canRoll===null?2:0)|(curated?4:0)|(craftedOnly===true?8:craftedOnly===null?16:0)
      rows.push([h,a,b,mode])
      perks.push({hash:h,name:name(x),enhancedHash:enhanced,canRoll,curated,craftedOnly})
      ;(reverse[h]??=[]).push([hash,i,mode])
    }
    const ids=[s.randomizedPlugSetHash,s.reusablePlugSetHash,rs?.reusablePlugSetHash]
    for(const key of ids)if(key&&!materials[key]){
      const cost=set(key).filter(t=>t.craftingRequirements?.materialRequirementHashes?.length||t.craftingRequirements?.requiredLevel||t.craftingRequirements?.unlockRequirements?.length)
      if(cost.length)materials[key]=cost.map(t=>[t.plugItemHash,t.craftingRequirements])
    }
    normalized.push({socketIndex:i,kind,label,pool:intern(rows),socketType:s.socketTypeHash,sets:ids,initial:s.singleInitialItemHash||null})
    if(i!==frameIndex||perks.length>1)columns.push({socketIndex:i,kind,label,perks})
  }
  for(const [i,s] of sockets(w).entries()){
    const k=whitelist(s)
    const catalyst=isExotic&&k.some(x=>/masterwork$|^catalysts$/.test(x))
    const special=k.some(x=>/^v950\.new\.sword0\.(forms|stat_upgrades|perk_upgrades)$/.test(x)||x==='v300.weapon.damage_type.energy'&&s.randomizedPlugSetHash)
    const masterwork=!isExotic&&k.some(x=>/\.weapons\.masterworks($|\.stat)/.test(x))
    if(!(catalyst||special||masterwork))continue
    const rows=[...evidence(s)].filter(([h])=>!masterwork||category(I[h])?.includes('.weapons.masterworks'))
    if(!rows.length)continue
    for(const [h]of rows)save(h)
    const entry={socketIndex:i,kind:catalyst?'catalyst':k[0],pool:intern(rows),
      initial:rows.some(([h])=>h===s.singleInitialItemHash)?s.singleInitialItemHash:null}
    if(masterwork)mw.push(entry)
    else extra.push(entry)
  }
  if(r){
    const frameOptions=[...evidence(sockets(r)[frameIndex])].filter(([h])=>category(I[h])==='intrinsics')
    for(const [h]of frameOptions)save(h)
    if(frameOptions.length)extra.push({socketIndex:frameIndex,kind:'recipeIntrinsic',pool:intern(frameOptions)})
  }
  const statGroup=w.stats.statGroupHash, g=groups[statGroup]
  statGroups[statGroup]=g
  const baseStats:Row={}
  for(const t of g?.scaledStats??[]){
    const key=name(stats[t.statHash]),value=w.stats.stats[t.statHash]?.value
    if(key&&value!=null)baseStats[key]=value
  }
  const identity={hash,name:name(w),type:w.itemTypeDisplayName,rarity:w.inventory.tierTypeName,
    element:extra.some(e=>e.kind==='v300.weapon.damage_type.energy')?null:name(damage[w.defaultDamageTypeHash]),
    slot:name(slots[w.equippingBlock.equipmentSlotTypeHash])?.replace(/ Weapons$/,'')??null,
    ammo:[null,'Primary','Special','Heavy'][w.equippingBlock.ammoType]??null,
    frameHash:frame?.hash??null,frameName:name(frame),season:eraInfo.season,event:eraInfo.event,
    craftable,adept:w.isAdept,holofoil:w.isHolofoil,featured:w.isFeaturedItem,
    breaker:conflict?null:breaker??directBreaker??null}
  const originTraits=columns.filter(c=>c.kind==='origins').flatMap(c=>c.perks.map((p:Row)=>p.hash))
  const rollType=isExotic&&craftable?'recipe':random?'random-pool':'fixed-options'
  const review=!coll&&!siblings.some(x=>x.collectibleHash)||!columns.length
  catalog.push({...identity,icon:w.displayProperties.iconHash,rollType,reshapeOnly,tierSocket,enhanceSocket,review,monument:eraInfo.monument})
  flat.push({...identity,source:source?.startsWith('Random Perks:')?null:source,columns,originTraits,stats:baseStats})
  details[hash]={flavor:w.flavorText,description:w.displayProperties.description,screenshot:w.screenshot,
    icon:w.displayProperties.icon,watermark:w.iconWatermark,version:w.quality.currentVersion,
    versions:w.quality.displayVersionWatermarkIcons,secondary:w.secondaryIcon,release:eraInfo.release,
    foundries:w.traitIds.filter((x:string)=>x.startsWith('foundry.')),traits:w.traitIds,categories:w.itemCategoryHashes,
    collectible:w.collectibleHash,sourceHash:coll?.sourceHash,source,recipe:r?.hash,pattern:pat?.[0]?.hash,
    catalystRecordCandidate:catalystRecords?.length===1&&extra.some(e=>e.kind==='catalyst')?catalystRecords[0].hash:undefined,
    breakerHash:w.breakerTypeHash,breakerPerk:champ?.hash,damage:w.defaultDamageTypeHash,obtainable:null,
    related:siblings.map(x=>x.hash),foilParent:w.isHolofoil&&linked.length===1?linked[0].hash:null,
    statGroup,stats:investments(w),display:Object.fromEntries(values(w.stats.stats).map(t=>[t.statHash,t.value])),
    columns:normalized,extra,masterworks:mw}
}
mkdirSync('out',{recursive:true})
const files:Row={}
function write(k:string,obj:any){
  const s=JSON.stringify(obj)
  writeFileSync('out/'+k+'.json',s)
  files[k]={bytes:Buffer.byteLength(s),gzip:gzipSync(s).length,sha256:createHash('sha256').update(s).digest('hex')}
}
write('flat',flat)
write('catalog',catalog)
write('art',{layers,constants:values(read('InventoryItemConstants'))[0]})
write('stats',{stats,statGroups})
write('plugs',{plugs,effects,enhanced:dimPairs})
write('pools',pools)
write('craft',materials)
write('reverse',reverse)
for(const [slot,list] of Object.entries(Object.groupBy(catalog,x=>x.slot)))write('details-'+slot,Object.fromEntries(list!.map(x=>[x.hash,details[x.hash]])))
write('meta',{schema:1,version:read('manifest').Response.version,locale:'en',files,warnings})
console.log({weapons:flat.length,pairs:Object.keys(dimPairs).length,pools:poolIndex.size,warnings:warnings.length})
