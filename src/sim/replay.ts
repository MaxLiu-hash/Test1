import { Battle } from './battle'
import type { Replay } from './types'

/** 回放只喂双方实际提交的命令，不调用 AI，也不依赖录制时的帧率。 */
export class ReplayPlayer {
  readonly battle: Battle
  private cursor=0
  constructor(private readonly replay: Replay) {
    if(replay.version!==1 || !Number.isSafeInteger(replay.endTick) || replay.endTick<0) throw new Error('回放版本或帧数无效')
    this.battle=new Battle(replay.options)
    this.apply()
  }
  private apply() {
    while(this.cursor<this.replay.actions.length && this.replay.actions[this.cursor].tick===this.battle.tick) {
      if(!this.battle.play(this.replay.actions[this.cursor++])) throw new Error('回放与当前规则不一致')
    }
  }
  get done() { return this.battle.tick>=this.replay.endTick || !!this.battle.result }
  step() {
    if(this.done) return
    this.battle.step()
    this.apply()
  }
}
export function playReplay(replay: Replay): Battle {
  const player=new ReplayPlayer(replay)
  while(!player.done) player.step()
  return player.battle
}
