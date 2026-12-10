import { describe, expect, it } from 'vitest'
import { Battle, playReplay, ReplayPlayer, RULES } from '../src/sim'
import type { Action, Side } from '../src/sim'
import { CARD_BY_ID, CARDS, STARTER_DECK } from '../src/data'

const deck=(...front: string[])=>[...new Set([...front,...STARTER_DECK])].slice(0,8)
function match(front: string[]=[], options: { sandbox?: boolean; seed?: number }={}) {
  return new Battle({seed:options.seed ?? 8813,decks:[deck(...front),deck(...front)],unlimitedEnergy:options.sandbox})
}
function advance(b: Battle,n: number) { for(let i=0;i<n && !b.result;i++) b.step() }
const act=(b: Battle,side: Side,cardId: string,x: number,y: number)=>b.play({side,cardId,x,y})
describe('战场与指令',()=>{
  it('验证卡组，构建六座位置对称的塔',()=>{
    const b=match()
    expect(b.towers[0].map(t=>t.y)).toEqual(b.towers[1].map(t=>32-t.y))
    expect(b.towers[0][2].active).toBe(false)
    expect(()=>new Battle({seed:2,decks:[Array(8).fill('sail-guard'),STARTER_DECK]})).toThrow()
  })
  it('非法指令无副作用，出牌维持固定轮转、消耗与下一张',()=>{
    const b=match()
    const p=b.players[0],before=JSON.stringify(p)
    expect(act(b,0,'sail-guard',4,12)).toBe(false)
    expect(act(b,0,'unknown',4,22)).toBe(false)
    expect(act(b,0,'sail-guard',NaN,21)).toBe(false)
    expect(JSON.stringify(p)).toBe(before)
    expect(act(b,0,'sail-guard',4.4,21)).toBe(true)
    expect(p.energy).toBe(2)
    expect(p.hand[0]).toBe(STARTER_DECK[4])
    expect(p.queue).toEqual([...STARTER_DECK.slice(5),'sail-guard'])
    expect(act(b,0,'moss-rider',4.5,20)).toBe(false)
    expect(b.actions).toHaveLength(1)
  })
  it('能量上限、倍速阶段边界、加时与平局',()=>{
    const b=match()
    advance(b,56)
    expect(b.players[0].energy).toBe(6)
    advance(b,2344)
    expect(b.players[0].energy).toBe(10)
    b.players[0].energy=0
    advance(b,28)
    expect(b.players[0].energy).toBe(1)
    advance(b,1172)
    expect(b.overtime).toBe(true)
    expect(b.remainingSeconds).toBe(120)
    b.players[0].energy=0
    advance(b,56)
    expect(b.players[0].energy).toBe(3)
    advance(b,2344)
    expect(b.result).toEqual({winner:null,crowns:[0,0],reason:'draw'})
    expect(b.tick).toBe(6000)
  })
  it('副塔失守局部扩大领地并激活主城，主城毁坏终局记三冠',()=>{
    const b=match(['ember-vessel','slag-wheel'],{sandbox:true})
    expect(b.canPlace(0,'sail-guard',4,12)).toBe(false)
    const wing=b.towers[1][0]; wing.hp=10
    expect(act(b,0,'ember-vessel',wing.x,wing.y)).toBe(true)
    expect(b.players[0].crowns).toBe(1)
    expect(b.towers[1][2].active).toBe(true)
    expect(b.canPlace(0,'sail-guard',4,12)).toBe(true)
    expect(b.canPlace(0,'sail-guard',13.5,12)).toBe(false)
    expect(b.canPlace(0,'sail-guard',4,9)).toBe(false)
    expect(b.canPlace(0,'sail-guard',4.5,16)).toBe(false)
    const keep=b.towers[1][2]; keep.hp=10
    expect(act(b,0,'slag-wheel',keep.x,keep.y)).toBe(true)
    expect(b.result).toEqual({winner:0,crowns:[3,0],reason:'main'})
  })
  it('主城被击后启用，法术按塔伤系数结算；加时首塔制胜',()=>{
    const b=match(['ember-vessel','slag-wheel'],{sandbox:true}), main=b.towers[1][2]
    act(b,0,'ember-vessel',main.x,main.y)
    expect(main.active).toBe(true)
    expect(main.maxHp-main.hp).toBeCloseTo(CARD_BY_ID['ember-vessel'].spell!.damage!*RULES.towerSpellMultiplier)
    advance(b,3600)
    const wing=b.towers[1][1]; wing.hp=1
    act(b,0,'slag-wheel',wing.x,wing.y)
    expect(b.result?.reason).toBe('sudden')
  })
  it('正赛结束按冠数，加时结束按塔总血量判胜',()=>{
    const a=match(['ember-vessel'])
    const wing=a.towers[1][1]; wing.hp=4
    act(a,0,'ember-vessel',wing.x,wing.y)
    advance(a,3600)
    expect(a.result).toEqual({winner:0,reason:'crowns',crowns:[1,0]})
    const b=match(['ember-vessel'])
    act(b,1,'ember-vessel',4.5,26.1)
    advance(b,6000)
    expect(b.result?.reason).toBe('hp')
    expect(b.result?.winner).toBe(1)
  })
})

describe('路径、能力和回放',()=>{
  it('地面单位只从桥面过河，能绕开挡道的己方建筑',()=>{
    const b=match(['twist-tower','moss-rider'],{sandbox:true})
    act(b,0,'twist-tower',4.5,19)
    act(b,0,'moss-rider',4.5,23)
    const rider=b.entities.find(e=>e.cardId==='moss-rider')!
    let crossed=false
    for(let i=0;i<600;i++) {
      b.step()
      if(Math.abs(rider.y-RULES.riverY)<RULES.riverHalfWidth) {
        expect(Math.abs(rider.x-4.5)).toBeLessThanOrEqual(RULES.bridgeHalfWidth)
        crossed=true
      }
    }
    expect(crossed).toBe(true)
    expect(b.towers[1][0].hp).toBeLessThan(b.towers[1][0].maxHp)
  })
  it('建筑单位不追敌军，冻结使其完全停住，治疗只回复友军',()=>{
    const b=match(['moss-rider','still-dial','rain-chime','sail-guard'],{sandbox:true})
    act(b,0,'moss-rider',4.5,18)
    act(b,1,'sail-guard',4.5,14)
    advance(b,20)
    const rider=b.entities.find(e=>e.cardId==='moss-rider')!
    expect(b.entities.find(e=>e.id===rider.targetId)?.kind).toBe('tower')
    act(b,1,'still-dial',rider.x,rider.y)
    const pos=[rider.x,rider.y]
    advance(b,12)
    expect([rider.x,rider.y]).toEqual(pos)
    const hp=rider.hp
    act(b,0,'rain-chime',rider.x,rider.y)
    expect(rider.hp).toBeGreaterThan(hp)
    expect(rider.hp).toBeLessThanOrEqual(rider.maxHp)
  })
  it('护盾先承伤，召唤建筑按期产生部队、最后耗尽生命',()=>{
    const b=match(['sail-guard','glass-rain','echo-kiln'],{sandbox:true})
    act(b,0,'sail-guard',13.5,22)
    const shield=b.entities.find(e=>e.cardId==='sail-guard')!
    const before=shield.shield
    act(b,1,'glass-rain',shield.x,shield.y)
    expect(shield.hp).toBe(shield.maxHp)
    expect(shield.shield).toBeLessThan(before)
    act(b,0,'echo-kiln',4.5,24)
    advance(b,150)
    expect(b.entities.some(e=>e.cardId==='sedge-spears')).toBe(true)
    advance(b,600)
    expect(b.entities.some(e=>e.cardId==='echo-kiln')).toBe(false)
  })
  it('相同种子与双方日志逐帧等价，导出时刻的最后一次操作也保留',()=>{
    const b=match(['sedge-spears','lamp-moths','ember-vessel'],{sandbox:true})
    for(let i=0;i<400;i++) {
      if(i%28===0) {
        for(const side of [0,1] as const) {
          const cardId=b.players[side].hand[i%4]
          const input: Action={side,cardId,x:i%56===0?4.57:13.4,y:side===0?19.5:12.5}
          b.play(input)
        }
      }
      b.step()
    }
    act(b,0,b.players[0].hand[0],3.11223,21)
    const replay=JSON.parse(JSON.stringify(b.exportReplay()))
    const p=new ReplayPlayer(replay)
    while(!p.done) p.step()
    expect(p.battle.entities).toEqual(b.entities)
    expect(p.battle.players).toEqual(b.players)
    expect(p.battle.exportReplay()).toEqual(b.exportReplay())
    expect(playReplay(replay).tick).toBe(400)
  })
  it('同层单位在重合投放后会分离，空地群受各自移动规则约束',()=>{
    const b=match(['sail-guard','ember-ladle','lamp-moths'],{sandbox:true})
    act(b,0,'sail-guard',9,21)
    act(b,0,'ember-ladle',9,21)
    act(b,0,'lamp-moths',9,21)
    b.step()
    const [a,c]=b.entities.filter(e=>e.kind==='troop')
    expect(Math.hypot(a.x-c.x,a.y-c.y)).toBeCloseTo(a.radius+c.radius)
    expect(a.mass).toBeLessThan(c.mass)
    expect(Math.abs(a.x-9)).toBeGreaterThan(Math.abs(c.x-9))
  })
  it('保留最终结算帧和结果，回放可从终局恢复',()=>{
    const b=match()
    advance(b,6001)
    const replay=b.exportReplay(), other=playReplay(replay)
    expect(other.result).toEqual(replay.outcome)
    expect(other.tick).toBe(b.tick)
  })
  it('配置包含四个稀有度、四十张卡与八张基础卡',()=>{
    expect(new Set(CARDS.map(c=>c.id)).size).toBe(40)
    expect(CARDS.filter(c=>c.kind==='troop')).toHaveLength(26)
    expect(CARDS.filter(c=>c.kind==='spell')).toHaveLength(8)
    expect(CARDS.filter(c=>c.kind==='building')).toHaveLength(6)
    expect(new Set(CARDS.map(c=>c.rarity)).size).toBe(4)
    expect(STARTER_DECK).toHaveLength(8)
  })
})

describe('克制关系与效果边界',()=>{
  it('对空过滤与合法目标选择一致，范围内存在目标时不追更远的建筑',()=>{
    const b=match(['lamp-moths','sail-guard','reed-bolts','sedge-spears'],{sandbox:true})
    act(b,0,'sail-guard',4.5,19)
    act(b,0,'reed-bolts',5.2,19)
    act(b,1,'lamp-moths',4.5,13)
    act(b,1,'sedge-spears',7.2,13)
    const guard=b.entities.find(e=>e.cardId==='sail-guard')!
    const archer=b.entities.find(e=>e.cardId==='reed-bolts')!
    const flyer=b.entities.find(e=>e.cardId==='lamp-moths')!
    const ground=b.entities.find(e=>e.cardId==='sedge-spears')!
    // 固定交锋局面，消除部署时间和桥头拥堵的影响。
    Object.assign(guard,{x:4.5,y:20})
    Object.assign(archer,{x:4.5,y:21})
    Object.assign(flyer,{x:4.5,y:20.1})
    Object.assign(ground,{x:5.4,y:20})
    for(const e of b.entities) if(e.kind==='troop') e.readyTick=e.side===0?0:100
    b.step()
    expect(guard.targetId).toBe(ground.id)
    expect(archer.targetId).toBe(flyer.id)
  })
  it('溅射击中同一群的多个成员，冲锋满足距离后首击加成',()=>{
    const b=match(['dune-fan','sedge-spears','moss-rider'],{sandbox:true})
    act(b,0,'dune-fan',4.5,21)
    act(b,1,'sedge-spears',4.5,12)
    const fan=b.entities.find(e=>e.cardId==='dune-fan')!
    const defenders=b.entities.filter(e=>e.cardId==='sedge-spears')
    fan.readyTick=0
    defenders.forEach((e,i)=>Object.assign(e,{x:4.5+i*.08,y:20,readyTick:100}))
    b.step()
    expect(defenders.filter(e=>e.hp<e.maxHp)).toHaveLength(4)
    act(b,0,'moss-rider',13.5,18)
    const rider=b.entities.find(e=>e.cardId==='moss-rider')!
    const tower=b.towers[1][1]
    for(let i=0;i<700 && tower.hp===tower.maxHp;i++) b.step()
    const charge=CARD_BY_ID['moss-rider'].abilities!.find(a=>a.type==='charge')!
    expect(tower.maxHp-tower.hp).toBeCloseTo(rider.hit*charge.multiplier)
  })
  it('登场冲击、死亡毒雾和持续减速按帧结算',()=>{
    const b=match(['cinder-distiller','blue-kite','ochre-bind','slag-wheel'],{sandbox:true})
    act(b,0,'cinder-distiller',4.5,18)
    const chem=b.entities.find(e=>e.cardId==='cinder-distiller')!
    chem.x=4.5; chem.y=13
    const before=chem.hp
    act(b,1,'blue-kite',4.5,13.4)
    expect(chem.hp).toBeLessThan(before)
    act(b,1,'ochre-bind',chem.x,chem.y)
    expect(chem.slowUntil).toBeGreaterThan(b.tick)
    expect(chem.slowFactor).toBeLessThan(1)
    const enemy=b.entities.find(e=>e.cardId==='blue-kite')!
    enemy.readyTick=200
    act(b,1,'slag-wheel',chem.x,chem.y)
    expect(chem.hp).toBe(0)
    const prior=enemy.hp
    advance(b,10)
    expect(enemy.hp).toBeLessThan(prior)
  })
})
