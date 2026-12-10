import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
// 与网页入口使用同一套源代码。临时编译产物仅驻留内存。
const compiled = await build({
  stdin: {
    contents: `export {Battle,RULES} from './src/sim'; export {BattleAI} from './src/ai'; export {ARENAS} from './src/data'`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent',
})
const url = 'data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64')
const { Battle, RULES, BattleAI, ARENAS } = await import(url)

const firstSeed = 70331
const warmupRounds = 3
const measuredRounds = 8
const pressureWindow = 400
const targetTroops = 130
const minTroops = 100
const pressureDeck = [
  'hoar-reeds', 'sedge-spears', 'violet-brood', 'reed-bolts',
  'copper-hounds', 'lamp-moths', 'jar-caravan', 'snow-pin',
]

function newSeries() {
  return { samples: [], min: Infinity, max: 0, troopSum: 0, attacks: 0, games: 0 }
}
function liveTroops(battle) {
  let total = 0
  for (const e of battle.entities) if (e.hp > 0 && e.kind === 'troop') total++
  return total
}
function record(series, battle, count, duration) {
  if (!series) return
  series.samples.push(duration)
  series.min = Math.min(series.min, count)
  series.max = Math.max(series.max, count)
  series.troopSum += count
  for (const event of battle.events) if (event.type === 'attack') series.attacks++
}
function routine(seed, series) {
  const deck = ARENAS[seed % ARENAS.length].deck
  const battle = new Battle({ seed, decks: [deck, deck] })
  const ai = [new BattleAI(0, 3, seed + 181), new BattleAI(1, 3, seed + 319)]
  while (!battle.result) {
    ai[0].update(battle)
    ai[1].update(battle)
    const count = liveTroops(battle)
    const start = performance.now()
    battle.step()
    const elapsed = performance.now() - start
    record(series, battle, count, elapsed)
  }
  if (series) series.games++
}
function pressure(seed, series) {
  const battle = new Battle({ seed, decks: [pressureDeck, pressureDeck], unlimitedEnergy: true })
  let rotation = 0
  function deployWave() {
    // 三列投放后走向双桥。补员只调用正式出牌接口，单位正常索敌、受伤和死亡。
    const columns = [3.3, 4.7, 6.1, 11.8, 13.5, 14.7]
    const x = columns[rotation % columns.length]
    const distance = 1.7 + (Math.floor(rotation / columns.length) % 3) * .85
    for (const side of [0, 1]) {
      const cardId = battle.players[side].hand[rotation % RULES.handSize]
      const y = RULES.riverY + (side === 0 ? distance : -distance)
      battle.play({ side, cardId, x, y })
    }
    rotation++
  }
  for (let frame = 0; frame < pressureWindow && !battle.result; frame++) {
    for (let wave = 0; wave < 26 && liveTroops(battle) < targetTroops; wave++) deployWave()
    const before = liveTroops(battle)
    const start = performance.now()
    battle.step()
    const elapsed = performance.now() - start
    if (Math.min(before, liveTroops(battle)) >= minTroops) record(series, battle, before, elapsed)
  }
  if (series) series.games++
}

const standard = newSeries(), crowded = newSeries()
for (let i = -warmupRounds; i < measuredRounds; i++) {
  const seed = firstSeed + i
  routine(seed, i >= 0 ? standard : null)
  pressure(seed, i >= 0 ? crowded : null)
}
if (!crowded.samples.length || !crowded.attacks) throw new Error('高负载样本未达到单位数或缺少实际交锋')
function tableRow(label, series) {
  const ordered = series.samples.sort((a, b) => a - b)
  const count = ordered.length
  const pct = p => ordered[Math.ceil(count * p) - 1].toFixed(4)
  return [label, series.games, count, series.min + '–' + series.max, (series.troopSum/count).toFixed(1),
    series.attacks, pct(.5), pct(.95), pct(.99), pct(1)].join(' | ')
}
const machine = os.cpus()[0]?.model?.trim() || '未标识的 CPU'
const report = [
  '# 战斗模拟性能实测', '',
  '## 复现', '',
  '安装项目依赖后，在项目根目录执行以下命令。脚本会刷新本报告。', '',
  '```sh', 'node benchmarks/sim-load.mjs', '```', '',
  `环境为 Node.js ${process.versions.node}，${os.platform()} ${os.arch()}，处理器为 ${machine}。各场景单线程运行，先各预热 ${warmupRounds} 局，再各采集 ${measuredRounds} 局。实测种子从 ${firstSeed} 连续递增。`, '',
  '## 每逻辑帧 CPU 耗时', '',
  '| 场景 | 局数 | 采样帧 | 帧初部队数 | 平均部队数 | 样本内攻击次数 | 中位数 ms | P95 ms | P99 ms | 最大 ms |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  '| ' + tableRow('常规 AI 对战', standard) + ' |',
  '| ' + tableRow('双桥持续交锋', crowded) + ' |', '',
  '常规场景轮换竞技场主题卡组，双方使用常规能量与三级 AI，每局运行至正式结算。部队数排除固定塔与部署建筑。攻击次数含塔和部队发起的攻击。', '',
  `高负载场景使用无限能量训练配置，双方业务接口轮换部署八张多兵种卡。每局上限 ${pressureWindow} 个逻辑帧，以 ${targetTroops} 个活部队为补员目标，只采集帧初、帧末都有至少 ${minTroops} 个活部队的帧。单位经桥会战，照常计算范围索敌、避让、推挤、伤害、死亡和出牌轮转。`, '',
  '两个场景均开启战斗事件和操作记录。计时区间为一次正式的 `Battle.step()`，AI 决策、部署调用、收集指标及初始化均在计时区间之外。统计的是 `performance.now()` 两次读数间的墙钟毫秒数，可能包含运行时调度或垃圾回收停顿。运行时钟不会改变 20 Hz 模拟规则。', '',
  '## 真机与渲染验证范围', '',
  '这里测得的是该主机上的战斗逻辑成本。Three.js 渲染、GPU 填充和光照、DOM 血条、触摸延迟、Web Audio 与手机散热降频均未纳入本次计时。中端手机 100 个单位时能否持续 60 FPS 仍需真机验证。真机验收应记录设备、操作系统、浏览器、画质档、持续交锋区间，以及逐帧耗时和掉帧情况。', '',
]
const output = path.join(root, 'reports', 'performance.md')
await mkdir(path.dirname(output), { recursive: true })
await writeFile(output, report.join('\n'))
console.log(report.join('\n'))
