/** 单个渲染帧最多补算四秒逻辑，剩余欠帧在后续渲染帧偿还。 */
export class BattleClock {
  private debt = 0
  private introRemaining: number
  private last: number
  private paused = false
  private speed = 1
  private readonly stepUs: number
  private readonly limit: number

  constructor(hz: number, startedAt: number, introMs = 0) {
    this.stepUs = 1_000_000 / hz
    this.limit = 4 * hz
    this.introRemaining = Math.round(introMs * 1000)
    this.last = Math.round(startedAt * 1000)
  }

  private accrue(now: number) {
    // rAF 的时间戳有时早于同一帧中按钮事件的 performance.now()。
    // 将绝对时间量化成整数微秒，避免多次累加 60 Hz 的循环小数。
    const end = Math.max(this.last, Math.round(now * 1000))
    const elapsed = end - this.last
    this.last = end
    if (this.paused) return
    const opening = Math.min(this.introRemaining, elapsed)
    this.introRemaining -= opening
    this.debt += (elapsed - opening) * this.speed
  }

  setPaused(value: boolean, now: number) {
    this.accrue(now)
    this.paused = value
  }

  setSpeed(value: number, now: number) {
    this.accrue(now)
    this.speed = value
  }

  stepsDue(now: number) {
    this.accrue(now)
    if (this.paused) return 0
    const count = Math.min(this.limit, Math.floor(this.debt / this.stepUs))
    this.debt -= count * this.stepUs
    return count
  }

  get alpha() { return Math.min(1, this.debt / this.stepUs) }
}
