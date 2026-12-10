import { Battle, ReplayPlayer, RULES } from '../sim'
import type { BattleResult, GameEvent, Replay } from '../sim/types'
import { BattleAI } from '../ai'
import { ARENAS, CARD_BY_ID } from '../data'
import { ArenaView } from '../render'
import { cardArt } from '../ui/art'
import { BattleAudio } from './audio'
import { BattleClock } from './clock'
import { emotes, icon } from './icons'
import './battle.css'

type VisualReplay = Replay & { emotes?: {tick: number; index: number}[] }

export interface BattleSummary {
  id: string
  won: boolean
  isDraw: boolean
  crowns: [number, number]
  durationTicks: number
  cardsPlayed: number
  practice: boolean
  replay: Replay
}
interface Reward { coins: number; xp: number; trophies: number; chest: boolean; newArena?: number; practice: boolean }
type RewardText = string[] | Reward | void
export interface BattleOptions {
  arena: number
  difficulty: number
  deck: string[]
  levels?: Record<string, number>
  settings?: {sound?: boolean; music?: boolean; damageNumbers?: boolean; developer?: boolean; debug?: boolean}
  replay?: Replay
  onFinish?: (summary: BattleSummary) => RewardText | Promise<RewardText>
  onExit: () => void
}
const endText: Record<BattleResult['reason'],string> = {
  main: '主城陷落', crowns: '常规时间结束，按王冠决胜', sudden: '加时夺塔', hp: '加时结束，按塔血量决胜', draw:'双方王冠与塔血量相同',
}
type WorldPoint = { x: number; y: number }
type ModalAction = [string, () => void, boolean?]
const fmtClock = (s: number) => Math.floor(s / 60) + '∶' + String(s % 60).padStart(2, '0')
const framesPerSecond = RULES.tickRate
const introMs = 700

export function mountBattle(host: HTMLElement, options: BattleOptions): () => void {
  let childDispose: (()=>void) | undefined
  let disposed = false
  let ended = false
  let raf = 0, speed = 1
  let simulationClock: BattleClock
  let seed = crypto.getRandomValues(new Uint32Array(1))[0]
  let practice = false, unlimited = false
  const visualReplay: VisualReplay | undefined = options.replay
  const cues: NonNullable<VisualReplay['emotes']> = []
  let nextCue = 0
  const replayPlayer = options.replay ? new ReplayPlayer(options.replay) : null
  const arena = options.replay?.options.arena ?? options.arena
  const field = ARENAS[arena] ?? ARENAS[0]
  const settings = options.settings ?? {}
  const debug = settings.debug || settings.developer
  const makeLive = () => new Battle({seed, arena, decks:[[...options.deck], [...field.deck]],
    levels:[{...options.levels}, {}], unlimitedEnergy:unlimited})
  let battle = replayPlayer?.battle ?? makeLive()
  const audio = new BattleAudio(arena, settings.sound !== false, settings.music !== false)
  audio.unlock()
  let ai = new BattleAI(1, options.difficulty, seed ^ 0x5eed)
  let selected = '', handKey = '', frameLabel = '', noticeUntil = 0, callUntil = 0
  let paused = false, victoryAt = 0
  let contact: { id: number; onCard: boolean; initial: WorldPoint; dragged: boolean } | null = null
  const shell = document.createElement('section')
  shell.className = 'fh-match'
  shell.setAttribute('aria-label', '双桥战场')
  shell.innerHTML = `
    <header class="fh-hud">
      <div class="fh-hteam"><span class="fh-shield">${icon('crown')}</span><div class="fh-side-lab"><small>我方王冠</small><b data-own>0</b></div></div>
      <div class="fh-timer"><span data-phase>常规战</span><b data-clock>3∶00</b></div>
      <div class="fh-hteam op"><div class="fh-side-lab"><small>敌方王冠</small><b data-enemy>0</b></div><span class="fh-shield">${icon('crown')}</span></div>
    </header>
    <div class="fh-field"><div class="fh-world" aria-label="竞技场，选牌后点按地面布阵"></div>
      <div class="fh-field-tools"><button class="fh-iconbtn" data-face aria-label="表情" title="表情">${icon('smile')}</button>
        <button class="fh-iconbtn" data-pause aria-label="暂停" title="暂停">${icon('pause')}</button></div>
      <div class="fh-emotelist" hidden></div><div class="fh-tactical" hidden><span data-stats></span>
        <button data-speed>速度 ×1</button><button data-infinite>无限能量</button></div>
      <div class="fh-call" hidden></div><div class="fh-toast" role="status" hidden></div>
    </div>
    <div class="fh-deck"><div class="fh-supply"><small>下一张</small><div class="fh-next-art"></div><span class="fh-next-name"></span></div>
      <div class="fh-handbox"><div class="fh-hand"></div><div class="fh-energy" aria-label="能量">${icon('drop')}<strong>0</strong>
      <span class="fh-meter">${'<i></i>'.repeat(RULES.energyCap)}</span><span class="fh-factor">×1</span></div></div>
    </div>
    <div class="fh-modal" hidden><div class="fh-dialog" role="dialog" aria-modal="true"><small></small><h2></h2>
      <div class="fh-tally" hidden></div><p></p><div class="fh-rewards" hidden></div><div class="fh-actions"></div></div></div>`
  host.append(shell)
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => shell.querySelector<T>(sel)!
  const world = q('.fh-world'), modal = q('.fh-modal'), hand = q('.fh-hand'), emoteBox = q('.fh-emotelist')
  const notice = q('.fh-toast'), call = q('.fh-call'), debugBox = q('.fh-tactical')
  const view = new ArenaView(world, {mode:'battle', arena, damageNumbers:settings.damageNumbers !== false})
  const bars = Array.from(shell.querySelectorAll<HTMLElement>('.fh-meter i'))
  const clock = q('[data-clock]'), phase = q('[data-phase]'), energyNum = q('.fh-energy strong'), factorLabel = q('.fh-factor')
  const own = q('[data-own]'), enemy = q('[data-enemy]'), stats = q('[data-stats]')
  const speedButton = q<HTMLButtonElement>('[data-speed]')
  const infiniteButton = q<HTMLButtonElement>('[data-infinite]')
  const controls = new AbortController()
  const listeners = {signal:controls.signal}
  // 操作绑定在整个战斗容器上，支持从手牌跨过 DOM 边界拖至场地。
  shell.addEventListener('pointerdown', down, listeners)
  shell.addEventListener('pointermove', move, listeners)
  shell.addEventListener('pointerup', up, listeners)
  shell.addEventListener('pointercancel', cancel, listeners)
  shell.addEventListener('lostpointercapture', cancel, listeners)
  document.addEventListener('keydown', key, listeners)
  document.addEventListener('visibilitychange', visibility, listeners)
  hand.addEventListener('click', e => {
    if ((e as MouseEvent).detail !== 0 || paused || ended || replayPlayer) return
    const btn = (e.target as Element).closest<HTMLButtonElement>('.fh-card')
    if (btn?.dataset.id) select(btn.dataset.id)
  }, listeners)
  q('[data-face]').onclick = () => { emoteBox.hidden = !emoteBox.hidden }
  q('[data-face]').hidden = !!replayPlayer
  for (const [index, emote] of emotes.entries()) {
    const btn = document.createElement('button')
    btn.className = 'fh-emote'
    btn.innerHTML = icon(emote.icon)
    btn.append(emote.text)
    btn.onclick = () => {
      emoteBox.hidden = true
      if (ended || battle.result || replayPlayer) return
      cues.push({tick:battle.tick, index})
      banner(emote.text, emote.icon)
      audio.play('emote')
    }
    emoteBox.append(btn)
  }
  q('[data-pause]').onclick = pauseMenu
  debugBox.hidden = !debug && !replayPlayer
  infiniteButton.hidden = !debug || !!replayPlayer
  speedButton.onclick = () => {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1
    simulationClock.setSpeed(speed, performance.now())
    if (!replayPlayer) practice = true
    speedButton.textContent = '速度 ×' + speed
  }
  infiniteButton.onclick = () => {
    if (replayPlayer) return
    dialog('训练设置','重新开始训练？','切换能量规则会从开局重新模拟。本局计入练习，不发放天梯与养成奖励。',[
      ['保留当前对局', resume],['重新开始', () => {
        seed = crypto.getRandomValues(new Uint32Array(1))[0]
        unlimited = !unlimited
        practice = true
        cues.length = 0
        battle = makeLive()
        ai = new BattleAI(1,options.difficulty,seed ^ 0x5eed)
        handKey = ''
        infiniteButton.textContent = unlimited ? '恢复常规能量' : '无限能量'
        select('')
        const now = performance.now()
        simulationClock = new BattleClock(framesPerSecond, now, introMs)
        simulationClock.setSpeed(speed, now)
        frameLabel = ''
        resume()
        syncHud()
        banner(unlimited ? '无限能量训练' : '常规能量训练', 'flag')
      },true],
    ])
  }
  banner(replayPlayer ? '战局回放' : field.name, 'flag')
  if (!replayPlayer) message('选一张手牌，再点按己方阵地', 4400)
  syncHud()
  view.update(battle, 0, [])
  simulationClock = new BattleClock(framesPerSecond, performance.now(), introMs)
  visibility()
  raf = requestAnimationFrame(animate)

  function banner(text: string, glyph: Parameters<typeof icon>[0]) {
    call.innerHTML = icon(glyph)
    call.append(text)
    call.hidden = false
    callUntil = performance.now() + 1900
  }
  function message(text: string, ms = 1500) {
    notice.textContent = text
    notice.hidden = false
    noticeUntil = performance.now() + ms
  }
  function select(id: string) {
    selected = id
    for (const el of hand.querySelectorAll<HTMLButtonElement>('button')) el.setAttribute('aria-pressed', String(el.dataset.id === id))
    if (id) {
      audio.play('select')
      const card = CARD_BY_ID[id]
      message(card.name + ' · ' + (card.kind === 'spell' ? '点按目标位置施放' : '点按己方阵地部署'),2200)
    }
    showPreview(null)
  }
  function showPreview(point: WorldPoint | null) {
    if (!selected) { view.preview(null, null, false); return }
    const ext = (lane: 'left' | 'right') => !battle.entities.some(e => e.side === 1 && e.tower === lane && e.hp > 0)
    view.preview(CARD_BY_ID[selected], point, !!point && battle.canPlace(0, selected, point.x, point.y) && battle.players[0].energy >= CARD_BY_ID[selected].cost, [ext('left'),ext('right')])
  }
  function pointAt(e: PointerEvent): WorldPoint | null {
    const r = world.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null
    return view.toWorld(e.clientX, e.clientY)
  }
  function down(e: PointerEvent) {
    audio.unlock()
    if (paused || ended || battle.result || replayPlayer || contact || e.button !== 0) return
    const target = e.target as Element
    const btn = target.closest<HTMLButtonElement>('.fh-card')
    if (!btn && !world.contains(target)) return
    emoteBox.hidden = true
    if (btn?.dataset.id) select(btn.dataset.id)
    if (!selected) { message('先选一张手牌'); return }
    contact = {id:e.pointerId,onCard:!!btn,initial:{x:e.clientX,y:e.clientY},dragged:false}
    shell.setPointerCapture(e.pointerId)
    if (!btn) showPreview(pointAt(e))
    e.preventDefault()
  }
  function move(e: PointerEvent) {
    if (paused || ended || replayPlayer || !selected) return
    if (contact && contact.id !== e.pointerId) return
    if (contact && Math.hypot(e.clientX-contact.initial.x, e.clientY-contact.initial.y)>7) contact.dragged = true
    if (contact?.dragged || !contact || !contact.onCard) showPreview(pointAt(e))
  }
  function up(e: PointerEvent) {
    if (!contact || contact.id !== e.pointerId) return
    const point = pointAt(e), shouldPlay = !contact.onCard || contact.dragged || !!point
    contact = null
    if (shell.hasPointerCapture(e.pointerId)) shell.releasePointerCapture(e.pointerId)
    if (!selected || !shouldPlay) return
    if (!point) { showPreview(null); return }
    const card = CARD_BY_ID[selected]
    if (battle.play({side:0,cardId:selected,x:point.x,y:point.y})) {
      audio.play('deploy')
      select('')
      notice.hidden = true
      syncHud()
    } else {
      audio.play('deny')
      message(battle.players[0].energy < card.cost ? '能量不足，需要 ' + card.cost + ' 点' : '此处无法放置，请换个位置')
      showPreview(point)
    }
  }
  function cancel(e: PointerEvent) {
    if (contact?.id !== e.pointerId) return
    contact = null
    showPreview(null)
  }
  function key(e: KeyboardEvent) {
    if (e.repeat) return
    if (e.key === 'Escape') {
      if (ended) return
      if (paused) resume()
      else if (selected) select('')
      else pauseMenu()
    } else if (!paused && !ended && !replayPlayer && /^[1-4]$/.test(e.key)) {
      const id = battle.players[0].hand[Number(e.key)-1]
      if (id) select(id)
    }
  }
  function visibility() {
    if (document.hidden && !ended && !paused) pauseMenu()
  }
  function dialog(label: string, title: string, text: string, actions: ModalAction[]) {
    paused = true
    simulationClock.setPaused(true, performance.now())
    contact = null
    view.preview(null,null,false)
    audio.setPaused(!ended)
    emoteBox.hidden = true
    q('.fh-dialog small').textContent = label
    q('.fh-dialog h2').textContent = title
    q('.fh-dialog p').textContent = text
    q('.fh-tally').hidden = true
    q('.fh-rewards').hidden = true
    const footer = q('.fh-actions')
    footer.replaceChildren()
    for (const [label, handler, primary] of actions) {
      const btn = document.createElement('button')
      btn.textContent = label
      if (primary) btn.className = 'primary'
      btn.onclick = handler
      footer.append(btn)
    }
    modal.hidden = false
    footer.querySelector<HTMLButtonElement>('.primary')?.focus()
  }
  function resume() {
    if (ended) return
    modal.hidden = true
    paused = false
    simulationClock.setPaused(false, performance.now())
    audio.setPaused(false)
    showPreview(null)
    audio.unlock()
  }
  function pauseMenu() {
    if (ended || battle.result) return
    dialog(field.name, replayPlayer ? '回放暂停' : '战斗暂停', replayPlayer ? '继续观看本场战局。' : '当前阵地与剩余时间已保留。', [
      ['离开战场',() => replayPlayer ? exitBattle() : dialog('离开战场','结束这场对局？','未完成的对局不领取奖励，也不记录奖杯。', [['返回战斗',resume,true],['离开',exitBattle]])],
      ['继续',resume,true],
    ])
  }
  function syncHud() {
    const p = battle.players[0], queueTop = p.queue[0], key = p.hand.join('|') + '/' + queueTop
    if (key !== handKey) {
      handKey = key
      hand.replaceChildren()
      for (const id of p.hand) {
        const card = CARD_BY_ID[id]
        const btn = document.createElement('button')
        btn.className = 'fh-card'
        btn.dataset.id = id
        btn.setAttribute('aria-label', card.name + '，' + card.cost + ' 点能量')
        btn.setAttribute('aria-pressed', String(selected === id))
        btn.disabled = !!replayPlayer
        btn.style.setProperty('--cardcolor',card.color)
        btn.innerHTML = '<span class="fh-img">'+cardArt(id)+'</span><span class="fh-cost">'+card.cost+'</span><span class="fh-cname">'+card.name+'</span>'
        hand.append(btn)
      }
      q('.fh-next-art').innerHTML = queueTop ? cardArt(queueTop) : ''
      q('.fh-next-name').textContent = CARD_BY_ID[queueTop]?.name ?? ''
    }
    const secs = Math.max(0, Math.ceil((battle.overtime ? RULES.regularSeconds + RULES.overtimeSeconds : RULES.regularSeconds) - battle.tick / framesPerSecond))
    const factor = battle.overtime ? RULES.overtimeMultiplier : secs <= RULES.doubleSeconds ? RULES.doubleMultiplier : 1
    const label = battle.overtime ? '加时 · 金冠' : factor === 1 ? '常规战' : factor === 2 ? '双倍能量' : factor + ' 倍能量'
    if (label !== frameLabel) {
      if (frameLabel) banner(label, 'spark')
      frameLabel = label
      phase.textContent = replayPlayer ? '回放 · ' + label : label
      phase.parentElement?.classList.toggle('hot',factor > 1)
    }
    clock.textContent = fmtClock(secs)
    own.textContent = String(p.crowns)
    enemy.textContent = String(battle.players[1].crowns)
    energyNum.textContent = String(Math.floor(p.energy))
    factorLabel.textContent = '×' + factor
    for (let i = 0; i < bars.length; ++i) bars[i].style.setProperty('--fill', Math.round(100 * Math.max(0, Math.min(1,p.energy-i))) + '%')
    for (const btn of hand.children) {
      const el = btn as HTMLButtonElement
      el.dataset.afford = p.energy >= CARD_BY_ID[el.dataset.id!].cost ? 'yes' : 'no'
    }
    if (!debugBox.hidden) stats.textContent = debug ? Math.round(view.fps) + ' 帧/秒 · ' + view.unitCount + ' 单位' : '回放'
  }
  function animate(now: number) {
    if (disposed) return
    if (!paused && !ended) {
      const events: GameEvent[] = []
      const due = simulationClock.stepsDue(now)
      let steps = 0
      // 渲染的可变帧率只改变插值比例。每次固定推进一个 50 ms 逻辑帧。
      while (steps < due && !battle.result && !replayPlayer?.done) {
        if (replayPlayer) replayPlayer.step()
        else { ai.update(battle); battle.step() }
        events.push(...battle.events)
        steps++
      }
      // 直接用法术结束战斗时，最后一组事件仍待消费；只排空事件，不推进时间。
      const complete = !!battle.result || !!replayPlayer?.done
      const newlyComplete = complete && !victoryAt
      if (newlyComplete) {
        if (battle.result) {
          battle.step()
          events.push(...battle.events)
        }
        victoryAt = now + 1180
        select('')
        emoteBox.hidden = true
        debugBox.hidden = true
      }
      if (steps || newlyComplete) syncHud()
      // 表情属于演出轨道；复演时按原逻辑帧触发，不参与战斗状态与胜负。
      const emoteLog = visualReplay?.emotes
      while (emoteLog && nextCue < emoteLog.length && emoteLog[nextCue].tick <= battle.tick) {
        const emote = emotes[emoteLog[nextCue++].index]
        if (emote) { banner(emote.text, emote.icon); audio.play('emote') }
      }
      for (const ev of events) {
        if (ev.type === 'attack') audio.play('strike')
        else if (ev.type === 'spell' || ev.type === 'collapse') audio.play(ev.type)
        else if (ev.type === 'crown') { audio.play('crown'); banner(ev.side === 0 ? '我方夺冠' : '敌方夺冠','crown') }
      }
      view.update(battle, simulationClock.alpha, events)
      if (complete && now >= victoryAt) finish()
    }
    if (now >= callUntil && !call.hidden) call.hidden = true
    if (now >= noticeUntil && !notice.hidden) notice.hidden = true
    raf = requestAnimationFrame(animate)
  }
  function exitBattle() { dispose(); options.onExit() }
  function finish() {
    if (ended) return
    ended = true
    const result = battle.result
    const record: VisualReplay = visualReplay ?? {...battle.exportReplay(), emotes:cues.slice()}
    const crowns = result?.crowns ?? [battle.players[0].crowns,battle.players[1].crowns]
    const won = result?.winner === 0, draw = result?.winner === null
    const text = result ? endText[result.reason] : '已到达最后一条回放记录'
    audio.play(result && !won && !draw ? 'loss' : 'win')
    const watch = () => {
      dispose()
      childDispose = mountBattle(host,{...options,replay:record})
    }
    dialog(options.replay ? '战局回放' : field.name, result ? (won ? '双桥告捷' : draw ? '两军持平' : '守桥失利') : '回放完毕',
      text + ' · 用时 ' + fmtClock(Math.round(battle.tick / framesPerSecond)), [
        ['返回营地',exitBattle,true],[options.replay ? '重新播放' : '观看回放',watch],
      ])
    const tally = q('.fh-tally')
    tally.hidden = false
    tally.innerHTML = icon('crown') + crowns[0] + '<span>∶</span>' + crowns[1] + icon('crown')
    if (options.replay) return
    const summary: BattleSummary = {id:'battle-'+seed+'-'+Date.now(),won,isDraw:draw,crowns,durationTicks:battle.tick,
      replay:record,cardsPlayed:record.actions.filter(a=>a.side===0).length,practice}
    const rewardBox = q('.fh-rewards')
    const showRewards = (spans:string[]) => {
      if (disposed) return
      rewardBox.hidden = !spans.length
      rewardBox.replaceChildren(...spans.map(s => { const el=document.createElement('span'); el.textContent=s; return el }))
    }
    void Promise.resolve().then(()=>options.onFinish?.(summary)).then(reward=>{
      if (Array.isArray(reward)) { showRewards(reward); return }
      if (practice || reward?.practice) { showRewards(['训练对局']); return }
      if (!reward) return
      const labels = ['金币 +'+reward.coins,'经验 +'+reward.xp,'奖杯 '+(reward.trophies>=0?'+':'')+reward.trophies]
      if (reward.chest) labels.push('获得宝箱')
      if (reward.newArena != null && ARENAS[reward.newArena]) labels.push('解锁 '+ARENAS[reward.newArena].name)
      showRewards(labels)
    }).catch(()=> showRewards(['结算数据保存失败']))
  }
  function dispose() {
    childDispose?.()
    if (disposed) return
    disposed = true
    cancelAnimationFrame(raf)
    controls.abort()
    audio.dispose()
    view.dispose()
    shell.remove()
  }
  // 保留在闭包中，内部再次回放也会跟随顶层页面释放。
  return dispose
}
