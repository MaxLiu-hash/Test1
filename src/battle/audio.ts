import { ARENAS } from '../data'
/** 原创音列与事件音色均实时合成。首个用户手势唤醒音频，停止战斗时释放节点。 */
const SCORES = [
  { notes: [0, 7, 9, 4, 2, 7, 4, 0], pulse: .51, wave: 'sine' },
  { notes: [0, 1, 7, 8, 3, 7, 1, 0], pulse: .43, wave: 'triangle' },
  { notes: [0, 6, 3, 0, 7, 3, 6, 0], pulse: .38, wave: 'triangle' },
  { notes: [0, 7, 14, 10, 5, 14, 7, 2], pulse: .61, wave: 'sine' },
  { notes: [0, 4, 11, 7, 14, 11, 4, 2], pulse: .48, wave: 'sine' },
  { notes: [0, 3, 8, 1, 7, 3, 1, 0], pulse: .57, wave: 'triangle' },
] as const
type Sound = 'select' | 'deploy' | 'strike' | 'spell' | 'collapse' | 'crown' | 'emote' | 'win' | 'loss' | 'deny'
export class BattleAudio {
  private ctx?: AudioContext
  private bus?: GainNode
  private interval?: ReturnType<typeof setInterval>
  private beat = 0
  private nextBeat = 0
  private lastStrike = -1
  private lastSpell = -1
  private paused = false
  private voices = 0
  constructor(private arena: number, private sound: boolean, private music: boolean) {}
  unlock() {
    if ((!this.sound && !this.music) || typeof AudioContext === 'undefined') return
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext()
        this.bus = this.ctx.createGain()
        this.bus.gain.value = .48
        this.bus.connect(this.ctx.destination)
        if (this.music) this.interval = setInterval(() => this.conduct(), 140)
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
    } catch { /* 音频设备忙时，仍可继续对局。 */ }
  }
  private tone(hz: number, end: number, time: number, duration: number, gain: number, wave: OscillatorType) {
    const c = this.ctx
    if (!c || !this.bus || this.voices >= 22) return
    const osc = c.createOscillator(), vol = c.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(hz, time)
    osc.frequency.exponentialRampToValueAtTime(end, time + duration)
    vol.gain.setValueAtTime(.0001, time)
    vol.gain.exponentialRampToValueAtTime(gain, time + .016)
    vol.gain.exponentialRampToValueAtTime(.0001, time + duration)
    osc.connect(vol)
    vol.connect(this.bus)
    this.voices++
    osc.onended = () => { osc.disconnect(); vol.disconnect(); this.voices-- }
    osc.start(time)
    osc.stop(time + duration + .015)
  }
  private conduct() {
    if (!this.ctx || this.ctx.state !== 'running' || this.paused) return
    const score = SCORES[this.arena] ?? SCORES[0]
    const root = (ARENAS[this.arena] ?? ARENAS[0]).musicRoot
    const t = this.ctx.currentTime
    if (this.nextBeat < t) this.nextBeat = t + .02
    while (this.nextBeat < t + .17) {
      const p = root * 2 ** (score.notes[this.beat % 8] / 12)
      this.tone(p * 2, p * 2, this.nextBeat, score.pulse * 1.8, .052, score.wave)
      if (this.beat % 4 === 0) this.tone(root / 2, root / 2, this.nextBeat, 1.4, .09, 'sine')
      this.beat++
      this.nextBeat += score.pulse
    }
  }
  setPaused(value: boolean) {
    this.paused = value
    if (this.ctx && this.bus) this.bus.gain.setTargetAtTime(value ? .0001 : .48, this.ctx.currentTime, .045)
  }
  play(sound: Sound) {
    if (!this.sound || this.paused || !this.ctx || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    if (sound === 'strike') {
      if (t - this.lastStrike < .12) return
      this.lastStrike = t
      this.tone(180, 48, t, .085, .23, 'triangle')
    } else if (sound === 'spell' || sound === 'collapse') {
      if (t - this.lastSpell < .16) return
      this.lastSpell = t
      if (sound === 'spell') this.tone(520, 220, t, .32, .19, 'sine')
      else this.tone(113, 31, t, .53, .32, 'sawtooth')
    } else if (sound === 'deploy') {
      this.tone(110, 185, t, .14, .25, 'triangle')
      this.tone(310, 410, t + .042, .14, .1, 'sine')
    } else if (sound === 'win' || sound === 'loss' || sound === 'crown' || sound === 'emote') {
      const notes = {win:[0,4,7,14], loss:[7,3,0], crown:[0,7,12], emote:[2,9,5]}[sound]
      notes.forEach((n, i) => {
        const p = 290 * 2 ** (n / 12)
        this.tone(p, p, t + i * .11, .28, .19, 'triangle')
      })
    } else this.tone(sound === 'deny' ? 160 : 440, sound === 'deny' ? 86 : 620, t, .09, .13, 'sine')
  }
  dispose() {
    clearInterval(this.interval)
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close().catch(() => {})
    this.ctx = undefined
  }
}
