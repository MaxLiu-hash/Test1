import { describe, expect, it } from 'vitest'
import { BattleClock } from '../src/battle/clock'
import { Battle, ReplayPlayer } from '../src/sim'
import { RULES, STARTER_DECK } from '../src/data'

describe('前台时间与战斗逻辑时钟', () => {
  it.each([2, 3, 20, 30, 60, 120])('%i FPS 的三分钟都恰好进入加时', fps => {
    const clock = new BattleClock(RULES.tickRate, 0, 700)
    const battle = new Battle({seed: 912, decks: [STARTER_DECK, STARTER_DECK]})
    const end = 700 + RULES.regularSeconds * 1000
    const frameCount = Math.ceil(end * fps / 1000)
    for (let i = 1; i <= frameCount; i++) {
      const due = clock.stepsDue(Math.min(end, i * 1000 / fps))
      for (let j = 0; j < due; j++) battle.step()
    }
    expect(battle.tick).toBe(RULES.regularSeconds * RULES.tickRate)
    expect(battle.overtime).toBe(true)
  })

  it('长帧有补算上限，剩余时间会在后续帧还清', () => {
    const clock = new BattleClock(20, 0)
    const first = clock.stepsDue(12_345)
    expect(first).toBeGreaterThan(0)
    expect(first).toBeLessThan(246)
    let count = first
    for (let frame = 0; frame < 10; frame++) count += clock.stepsDue(12_345)
    expect(count).toBe(246)
    expect(clock.alpha).toBeCloseTo(.9)
  })

  it('切后台前保留上一个渲染帧到暂停之间的时间，后台本身不推进', () => {
    const clock = new BattleClock(20, 0)
    expect(clock.stepsDue(70)).toBe(1)
    clock.setPaused(true, 95)
    expect(clock.stepsDue(91_000)).toBe(0)
    clock.setPaused(false, 95_000)
    expect(clock.stepsDue(94_999)).toBe(0)
    expect(clock.stepsDue(95_005)).toBe(1)
  })

  it('倍速变更只作用于变更之后的时间，同一场的低帧率回放逐帧重现', () => {
    const live = new Battle({seed: 841, decks:[STARTER_DECK, STARTER_DECK]})
    const timer = new BattleClock(20, 0)
    let sent = false
    for (const t of [570, 930, 3020, 5400, 8200, 10_000]) {
      if (t === 3020) timer.setSpeed(2, 2000)
      for (let n=timer.stepsDue(t); n>0; n--) {
        if (!sent && live.tick===30) sent=live.play({side:0,cardId:STARTER_DECK[0],x:4,y:20})
        live.step()
      }
    }
    // 补完加速后的欠帧，2 秒常速 + 8 秒两倍速。
    for (let n=timer.stepsDue(10_000);n>0;n--) live.step()
    expect(live.tick).toBe(360)
    expect(sent).toBe(true)
    const replay = new ReplayPlayer(live.exportReplay())
    const replayClock = new BattleClock(20,0)
    for (let t=675; !replay.done; t+=675) {
      for(let n=replayClock.stepsDue(t); n>0 && !replay.done;n--) replay.step()
    }
    expect(replay.battle.entities).toEqual(live.entities)
    expect(replay.battle.players).toEqual(live.players)
  })
})
