import { ARENAS, CARDS, CARD_BY_ID, STARTER_DECK } from '../data'
import { RULES } from '../sim/rules'
import { ECONOMY as E } from './config'
import { persistence } from './storage'

export interface BattleOutcome { id:string; result:'win'|'loss'|'draw'; crowns:number; cardsPlayed:number; replay?:unknown; practice?:boolean }
export interface Reward { coins:number; xp:number; trophies:number; chest:boolean; newArena?:number; practice:boolean }
export interface Settings { sound:boolean; music:boolean; damageNumbers:boolean; debug:boolean; difficulty:number }
export interface Chest { id:string; tier:number; readyAt:number; arena:number }
export interface SavedReplay { id:string; at:number; result:BattleOutcome['result']; data:unknown }
type Counters = { battles:number; cards:number; crowns:number; wins:number; upgrades:number }
export interface Profile {
  version:1; trophies:number; bestTrophies:number; coins:number; xp:number; level:number; wins:number;
  arena:number; activeDeck:number; decks:string[][]; cardLevels:Record<string,number>; shards:Record<string,number>;
  settings:Settings; chests:Chest[]; replays:SavedReplay[]; settled:string[];
  totals:Counters; daily:{day:string; totals:Counters; claimed:string[]}; achievements:string[]
}
function counters():Counters { return {battles:0,cards:0,crowns:0,wins:0,upgrades:0} }
function localDay(t:number) {
  const d = new Date(t)
  return [d.getFullYear(), d.getMonth()+1,d.getDate()].join('-')
}
function bounded(v:unknown, max=Number.MAX_SAFE_INTEGER, min=0) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max,Math.max(min,Math.floor(v))) : min
}
export function initialProfile(now=Date.now()):Profile {
  const unlocked = CARDS.filter(c=>c.arena===0)
  return {version:1,trophies:0,bestTrophies:0,coins:E.startingCoins,xp:0,level:1,wins:0,arena:0,activeDeck:0,
    decks:Array.from({length:E.deckSlots},()=>[...STARTER_DECK]),
    cardLevels:Object.fromEntries(unlocked.map(c=>[c.id,1])),shards:Object.fromEntries(unlocked.map(c=>[c.id,E.startingShards])),
    settings:{sound:true,music:true,damageNumbers:true,debug:false,difficulty:3},
    chests:[],replays:[],settled:[],totals:counters(),daily:{day:localDay(now),totals:counters(),claimed:[]},achievements:[] }
}
function arenaAt(trophies:number) { return ARENAS.reduce((a,arena)=> trophies>=arena.trophies ? arena.index : a,0) }
export function xpLevel(xp:number) {
  // 各级经验需求依次为 100、200、300……，保存累计经验便于一致重算。
  return Math.floor((Math.sqrt(1+8*xp/E.baseLevelXp)-1)/2)+1
}
function levelCost(level:number) {
  if(level<1 || level>=RULES.maxLevel) return undefined
  return {coins:E.upgradeCoins[level],shards:E.upgradeShards[level]}
}
export { levelCost }
function enrich(p:Profile) {
  p.level=xpLevel(p.xp)
  p.bestTrophies=Math.max(p.trophies,p.bestTrophies)
  const unlocked=arenaAt(p.bestTrophies)
  p.arena=Math.min(p.arena,unlocked)
  for(const c of CARDS) if (c.arena<=unlocked && !p.cardLevels[c.id]) {
    p.cardLevels[c.id]=1; p.shards[c.id]=0
  }
}
function restore(value:unknown,now:number):Profile {
  const base=initialProfile(now)
  if(!value || typeof value!=='object' || !('version' in value) || value.version!==1) return base
  const raw=value as Partial<Profile>
  const p={...base}
  for(const k of ['trophies','bestTrophies','coins','xp','wins','arena','activeDeck'] as const) p[k]=bounded(raw[k]??base[k])
  p.activeDeck=bounded(p.activeDeck,E.deckSlots-1); p.arena=bounded(p.arena,ARENAS.length-1)
  for(const c of CARDS) {
    if(c.arena<=arenaAt(Math.max(p.bestTrophies,p.trophies))) {
      p.cardLevels[c.id]=bounded(raw.cardLevels?.[c.id]??1,RULES.maxLevel,1)
      p.shards[c.id]=bounded(raw.shards?.[c.id]??p.shards[c.id])
    }
  }
  for(let i=0;i<E.deckSlots;i++) {
    const deck=raw.decks?.[i]
    if(Array.isArray(deck) && deck.length===RULES.deckSize && new Set(deck).size===deck.length && deck.every(id=>typeof id==='string' && p.cardLevels[id])) p.decks[i]=[...deck]
  }
  for(const k of ['sound','music','debug','damageNumbers'] as const) if(typeof raw.settings?.[k]==='boolean') p.settings[k]=raw.settings[k]
  p.settings.difficulty=bounded(raw.settings?.difficulty??3,5,1)
  for(const k of Object.keys(p.totals) as (keyof Counters)[]) {
    p.totals[k]=bounded(raw.totals?.[k])
    if(raw.daily?.day===localDay(now)) p.daily.totals[k]=bounded(raw.daily.totals?.[k])
  }
  const strings=(list:unknown):string[]=>Array.isArray(list)?list.filter((x):x is string=>typeof x==='string'):[]
  p.settled=strings(raw.settled); p.achievements=strings(raw.achievements)
  if(raw.daily?.day===p.daily.day) p.daily.claimed=strings(raw.daily.claimed)
  if(Array.isArray(raw.chests)) p.chests=raw.chests.filter(c=>c&&typeof c.id==='string'&&Number.isInteger(c.tier)&&E.chests[c.tier]&&Number.isFinite(c.readyAt)).map(c=>({...c,arena:bounded(c.arena,ARENAS.length-1)}))
  if(Array.isArray(raw.replays)) p.replays=raw.replays.filter(r=>r&&typeof r.id==='string'&&r.data).slice(0,E.maxReplays)
  enrich(p); return p
}

export class ProfileStore {
  profile:Profile
  saveError=false
  private pending:Promise<void>=Promise.resolve()
  constructor(value?:unknown,private save:(p:Profile)=>Promise<void>=async()=>{},private clock=()=>Date.now()) {
    this.profile=restore(value,this.clock())
  }
  private commit() {
    enrich(this.profile)
    const snapshot=JSON.parse(JSON.stringify(this.profile)) as Profile
    this.pending=this.pending.then(()=>this.save(snapshot)).then(()=>{this.saveError=false},()=>{this.saveError=true})
  }
  flush() { return this.pending }
  deck() { return [...this.profile.decks[this.profile.activeDeck]] }
  level() { return this.profile.level }
  arenaIndex() { return this.profile.arena }
  unlockedArena() { return arenaAt(this.profile.bestTrophies) }
  renewDay() {
    const day=localDay(this.clock())
    if(this.profile.daily.day!==day) {this.profile.daily={day,totals:counters(),claimed:[]}; this.commit()}
  }
  private count(id:keyof Counters,n:number) {this.profile.totals[id]+=n;this.profile.daily.totals[id]+=n}
  setDeckSlot(i:number) {if(Number.isInteger(i)&&this.profile.decks[i]) {this.profile.activeDeck=i;this.commit()}}
  replaceCard(index:number,id:string) {
    const deck=this.profile.decks[this.profile.activeDeck]
    if(!Number.isInteger(index)||!deck[index]||!this.profile.cardLevels[id]||deck[index]===id) return false
    // 已出阵的卡互换顺位，可在仅有八张初始牌时调整起手四张。
    const old=deck.indexOf(id)
    if(old>=0) deck[old]=deck[index]
    deck[index]=id;this.commit();return true
  }
  chooseArena(i:number) {if(Number.isInteger(i)&&i>=0&&i<=this.unlockedArena()){this.profile.arena=i;this.commit();return true} return false}
  setSetting<K extends keyof Settings>(key:K,value:Settings[K]) {
    this.profile.settings[key]=key==='difficulty' ? bounded(value,5,1) as Settings[K] : value
    this.commit()
  }
  upgrade(id:string) {
    const p=this.profile,cost=levelCost(p.cardLevels[id]||0)
    if(!cost||p.coins<cost.coins||(p.shards[id]??0)<cost.shards) return false
    this.renewDay()
    p.coins-=cost.coins;p.shards[id]-=cost.shards;p.cardLevels[id]++;this.count('upgrades',1);this.commit();return true
  }
  settle(outcome:BattleOutcome):Reward {
    const p=this.profile
    const none={coins:0,xp:0,trophies:0,chest:false,practice:!!outcome.practice}
    if(!outcome.id||p.settled.includes(outcome.id)) return none
    p.settled.push(outcome.id)
    if(outcome.replay) p.replays=[{id:outcome.id,at:this.clock(),result:outcome.result,data:outcome.replay},...p.replays].slice(0,E.maxReplays)
    if(outcome.practice){this.commit();return none}
    this.renewDay()
    const old=this.unlockedArena(),win=outcome.result==='win'
    const before=p.trophies
    p.trophies=Math.max(0,before+(win?E.trophyWin:outcome.result==='loss'?-E.trophyLoss:0))
    const reward={...E[outcome.result], trophies:p.trophies-before,chest:win,practice:false,newArena:undefined as number|undefined}
    p.coins+=reward.coins;p.xp+=reward.xp
    this.count('battles',1);this.count('cards',bounded(outcome.cardsPlayed));this.count('crowns',bounded(outcome.crowns,3))
    if(win){p.wins++;this.count('wins',1);p.chests.push({id:outcome.id,tier:p.wins%9===0?2:p.wins%3===0?1:0,readyAt:0,arena:p.arena})}
    enrich(p)
    if(this.unlockedArena()>old){reward.newArena=this.unlockedArena();p.arena=reward.newArena}
    this.commit();return reward
  }
  startChest(id:string) {
    const c=this.profile.chests.find(c=>c.id===id)
    if(!c||c.readyAt||this.profile.chests.some(o=>o.readyAt>this.clock())) return false
    c.readyAt=this.clock()+(this.profile.settings.debug?E.fastUnlockMs:E.chests[c.tier].time)
    this.commit();return true
  }
  openChest(id:string) {
    const p=this.profile,c=p.chests.find(c=>c.id===id)
    if(!c||!c.readyAt||c.readyAt>this.clock()) return undefined
    const def=E.chests[c.tier],pool=CARDS.filter(card=>card.arena<=c.arena)
    // 按宝箱编号固定掉落，刷新页面不能重掷。
    let seed=2166136261
    for(const ch of id) seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0
    const drops:Record<string,number>={}
    for(let i=0;i<def.shards;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const card=pool[Math.floor(seed/4294967296*pool.length)].id
      p.shards[card]=(p.shards[card]||0)+1;drops[card]=(drops[card]||0)+1
    }
    p.coins+=def.coins;p.chests=p.chests.filter(box=>box.id!==id);this.commit()
    return {coins:def.coins,drops}
  }
  claim(type:'quest'|'achievements',id:string) {
    this.renewDay()
    const p=this.profile, item=E[type].find(x=>x.id===id)
    if(!item)return false
    const claimed=type==='quest'?p.daily.claimed:p.achievements,counts=type==='quest'?p.daily.totals:p.totals
    if(claimed.includes(id)||counts[item.id]<item.goal)return false
    claimed.push(id);p.coins+=item.coins;p.xp+=item.xp;this.commit();return true
  }
  avgCost() { return this.deck().reduce((sum,id)=>sum+CARD_BY_ID[id].cost,0)/RULES.deckSize }
}
export async function openProfile() {
  const storage=await persistence()
  return new ProfileStore(storage.value,storage.save)
}
