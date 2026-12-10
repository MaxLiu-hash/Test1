import { describe, it, expect } from 'vitest'
import { ProfileStore, initialProfile } from '../src/meta/profile'
import { ARENAS, CARDS, STARTER_DECK } from '../src/data'

const win = (id:string) => ({id,result:'win' as const,crowns:3,cardsPlayed:12})
describe('本地养成',()=>{
  it('八卡独立槽位、升级双重花费以及存档迁移',()=>{
    const store=new ProfileStore()
    expect(store.deck()).toEqual(STARTER_DECK)
    const card=store.deck()[0]
    const before={...store.profile.shards}
    expect(store.upgrade(card)).toBe(true)
    expect(store.profile.cardLevels[card]).toBe(2)
    expect(store.profile.shards[card]).toBe(before[card]-4)
    expect(store.upgrade(card)).toBe(false)
    const migrated=new ProfileStore({...store.profile,decks:[['unknown']],activeDeck:999})
    expect(migrated.deck()).toEqual(STARTER_DECK)
    expect(migrated.profile.cardLevels[card]).toBe(2)
    expect(migrated.replaceCard(0,store.deck()[1])).toBe(true)
    expect(migrated.deck().slice(0,2)).toEqual(store.deck().slice(0,2).reverse())
    expect(new Set(migrated.deck()).size).toBe(8)
  })
  it('结算幂等、调试不发奖，并保存回放',()=>{
    const store=new ProfileStore(), replay={version:1,options:{seed:5},actions:[]}
    const reward=store.settle({...win('a'),replay})
    expect(reward).toMatchObject({trophies:30,chest:true})
    const first=JSON.stringify(store.profile)
    expect(store.settle(win('a')).coins).toBe(0)
    expect(JSON.stringify(store.profile)).toBe(first)
    store.settle({...win('b'),practice:true,replay})
    expect(store.profile.trophies).toBe(30)
    expect(store.profile.chests).toHaveLength(1)
    expect(store.profile.replays.map(r=>r.id)).toEqual(['b','a'])
  })
  it('胜利解锁战场、卡牌与编组；降杯保留解锁',()=>{
    const store=new ProfileStore()
    for(let i=0;store.profile.trophies<ARENAS[1].trophies;i++)store.settle(win('w'+i))
    expect(store.unlockedArena()).toBe(1)
    expect(store.profile.arena).toBe(1)
    const unlocked=CARDS.find(c=>c.arena===1)!
    expect(store.replaceCard(0,unlocked.id)).toBe(true)
    store.setDeckSlot(1)
    expect(store.deck()).toEqual(STARTER_DECK)
    store.settle({...win('l'),result:'loss'})
    expect(store.unlockedArena()).toBe(1)
    expect(store.profile.cardLevels[unlocked.id]).toBe(1)
  })
  it('宝箱计时跨会话、同时一个解封、开箱只发奖一次',()=>{
    let t=1700000000000
    const store=new ProfileStore(undefined,undefined,()=>t)
    store.setSetting('debug',true)
    store.settle(win('first'));store.settle(win('second'))
    expect(store.startChest('first')).toBe(true)
    expect(store.startChest('second')).toBe(false)
    expect(store.openChest('first')).toBeUndefined()
    const fresh=new ProfileStore(JSON.parse(JSON.stringify(store.profile)),undefined,()=>t)
    t+=5000
    const loot=fresh.openChest('first')!
    expect(loot.coins).toBe(50)
    expect(Object.values(loot.drops).reduce((a,b)=>a+b,0)).toBe(6)
    expect(fresh.openChest('first')).toBeUndefined()
    expect(fresh.startChest('second')).toBe(true)
  })
  it('每日跨日重置，成就跨日保留；序列写入的最后一笔为最新状态',async()=>{
    let now=new Date(2026,5,1,23,59,59).getTime(),snapshot=initialProfile()
    const store=new ProfileStore(undefined,async value=>{snapshot=value},()=>now)
    store.settle(win('a'))
    expect(store.claim('quest','crowns')).toBe(true)
    expect(store.claim('quest','crowns')).toBe(false)
    expect(store.claim('achievements','wins')).toBe(true)
    now+=2000;store.renewDay()
    expect(store.profile.daily.claimed).toEqual([])
    expect(store.profile.daily.totals.crowns).toBe(0)
    expect(store.claim('achievements','wins')).toBe(false)
    await store.flush()
    expect(snapshot).toEqual(store.profile)
  })
})
