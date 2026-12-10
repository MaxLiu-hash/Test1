/** 战场平面用 x、y 表示。蓝方在下端（y 大），坐标单位为格。 */
export type Side = 0 | 1
export type Pair<T> = [T, T]
export type Rarity = '普通' | '稀有' | '史诗' | '传奇'
export type Target = 'ground' | 'air' | 'any' | 'buildings'
export type CardKind = 'troop' | 'spell' | 'building'
export type Ability =
  | { type: 'shield'; hp: number }
  | { type: 'charge'; distance: number; multiplier: number }
  | { type: 'spawnBurst' | 'deathBurst'; radius: number; damage: number }
  | { type: 'poisonDeath'; radius: number; damage: number; duration: number }
  | { type: 'summon'; card: string; interval: number; count: number }
export interface Spell {
  radius: number; damage?: number; heal?: number; slow?: number; freeze?: number
  duration?: number; poison?: number
}
export interface Card {
  id: string; name: string; kind: CardKind; rarity: Rarity; cost: number
  arena: number; description: string; color: string; model: string
  hp: number; damage: number; attackInterval: number; range: number
  speed: number; target: Target; splash: number; weight: number; deployTime: number
  count: number; flying: boolean; lifetime?: number; abilities?: Ability[]; spell?: Spell
}
export interface Entity {
  id: number; side: Side; cardId: string; kind: 'troop' | 'building' | 'tower'
  tower?: 'main' | 'left' | 'right'; active: boolean; flying: boolean; level: number
  x: number; y: number; prevX: number; prevY: number; hp: number; maxHp: number; shield: number
  radius: number; targetId: number; lastAttack: number; readyTick: number; freezeUntil: number
  slowUntil: number; slowFactor: number; cooldown: number; travel: number; summonTick: number
  bornTick: number; facingX: number; facingY: number
}
export interface GameEvent {
  tick: number; type: 'spawn' | 'attack' | 'damage' | 'heal' | 'death' | 'collapse' | 'crown' | 'spell' | 'freeze' | 'poison' | 'shield'
  x: number; y: number; side: Side; id?: number; cardId?: string; toX?: number; toY?: number; amount?: number
}
export interface BattleOptions {
  seed: number; decks: Pair<string[]>; levels?: Pair<Record<string, number>>; arena?: number
  unlimitedEnergy?: boolean
}
export interface Action { side: Side; cardId: string; x: number; y: number }
export interface RecordedAction extends Action { tick: number }
export interface Replay { version: 1; options: BattleOptions; actions: RecordedAction[]; endTick: number; outcome?: BattleResult }
export interface BattleResult { winner: Side | null; crowns: Pair<number>; reason: 'main' | 'crowns' | 'sudden' | 'hp' | 'draw' }
export interface PlayerState { hand: string[]; queue: string[]; energy: number; crowns: number }
