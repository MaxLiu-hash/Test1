import { describe, expect, it } from 'vitest'
import { BattleAI } from '../src/ai'
import { ARENAS, CARDS, CARD_BY_ID, OPPONENTS, RULES, STARTER_DECK } from '../src/data'
import { Battle, playReplay } from '../src/sim'

describe('配置完整性',()=>{
  it('40 张不同的卡牌与六组地域卡组均可实例化',()=>{
    expect([CARDS.length,...['troop','spell','building'].map(k=>CARDS.filter(c=>c.kind===k).length)]).toEqual([40,26,8,6])
    expect(new Set(CARDS.map(c=>c.id)).size).toBe(40)
    expect(new Set(CARDS.map(c=>c.name)).size).toBe(40)
    expect(new Set(CARDS.map(c=>c.rarity)).size).toBe(4)
    expect(STARTER_DECK).toHaveLength(RULES.deckSize)
    expect(ARENAS).toHaveLength(6)
    for (const arena of ARENAS) {
      expect(new Set(arena.deck).size).toBe(RULES.deckSize)
      for (const id of arena.deck) expect(CARD_BY_ID[id].arena).toBeLessThanOrEqual(arena.index)
    }
    for (const c of CARDS) {
      expect(c.cost).toBeGreaterThan(0)
      expect(c.cost).toBeLessThanOrEqual(RULES.energyCap)
      if(c.kind==='building') expect(c.lifetime).toBeGreaterThan(0)
      if(c.kind==='spell') expect(c.spell?.radius).toBeGreaterThan(0)
      for (const a of c.abilities || []) if(a.type==='summon') expect(CARD_BY_ID[a.card]?.kind).toBe('troop')
    }
  })
})
function runAi(difficulty:number,seed:number) {
  const b=new Battle({seed,decks:[STARTER_DECK,ARENAS[3].deck]},{events:false})
  const players=[new BattleAI(0,difficulty,seed+1),new BattleAI(1,difficulty,seed+2)]
  while(!b.result) {
    for (const bot of players) bot.update(b)
    b.step()
  }
  return b
}
describe('AI 与公开操作通道',()=>{
  it('固定随机种子产生相同指令并能完整重放',()=>{
    const first=runAi(4,1094)
    const replay=first.exportReplay()
    expect(first.actions.length).toBeGreaterThan(16)
    expect(replay).toEqual(runAi(4,1094).exportReplay())
    const replayed=playReplay(replay)
    expect(replayed.result).toEqual(first.result)
    expect(replayed.tick).toBe(first.tick)
    expect(replayed.towers.map(t=>t.map(e=>e.hp))).toEqual(first.towers.map(t=>t.map(e=>e.hp)))
  })
  it('五个难度均在普通资源规则内结束对局',()=>{
    expect(OPPONENTS).toHaveLength(5)
    for(let difficulty=1;difficulty<=5;difficulty++) {
      const b=runAi(difficulty,179+difficulty)
      expect(b.options.unlimitedEnergy).toBeFalsy()
      expect(b.tick).toBeLessThanOrEqual((RULES.regularSeconds+RULES.overtimeSeconds)*RULES.tickRate)
      expect(b.actions.some(a=>a.side===0)).toBe(true)
      expect(b.actions.some(a=>a.side===1)).toBe(true)
      for(const side of [0,1] as const) {
        const spent=b.actions.filter(a=>a.side===side).reduce((sum,a)=>sum+CARD_BY_ID[a.cardId].cost,0)
        const seconds=b.tick/RULES.tickRate
        const beforeDouble=RULES.regularSeconds-RULES.doubleSeconds
        const unlocked=RULES.initialEnergy+(Math.min(seconds,beforeDouble)+Math.max(0,Math.min(seconds,RULES.regularSeconds)-beforeDouble)*RULES.doubleMultiplier+Math.max(0,seconds-RULES.regularSeconds)*RULES.overtimeMultiplier)/RULES.energySeconds
        expect(spent).toBeLessThanOrEqual(unlocked+.1)
      }
    }
  })
})
