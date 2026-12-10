import { parentPort } from 'node:worker_threads'
import { CARDS } from '../src/data'
import { Battle } from '../src/sim/battle'
import { SeededRandom } from '../src/sim/random'
import { BattleAI } from '../src/ai'

const index = new Map(CARDS.map((c,i)=>[c.id,i]))
const shuffle = <T>(items:T[],rng:SeededRandom) => {
  for(let i=items.length-1; i>0; i--) {
    const j=Math.floor(rng.next()*(i+1))
    ;[items[i],items[j]]=[items[j],items[i]]
  }
  return items
}
// 各类先单独洗牌再轮流入组。每组总计八张，并保留至少一张法术和一座建筑。
function decksFor(rng: SeededRandom) {
  const groups: string[][]=Array.from({length:5},()=>[])
  let offset=0
  for(const kind of ['spell','building','troop'] as const) {
    const ids=shuffle(CARDS.filter(c=>c.kind===kind).map(c=>c.id),rng)
    for(const id of ids) groups[offset++%5].push(id)
  }
  return groups.map(d=>shuffle(d,rng))
}
function runBlock(block:number, seed:number, difficulty:number) {
  const rng=new SeededRandom((Math.imul(0x9e3779b1,block+1)^seed)>>>0)
  const groups=decksFor(rng)
  // 每个环形配对交换攻守，沿用同一卡序和各自决策种子。每张牌每块恰好四次入组。
  const stats=CARDS.map(()=>({n:0,w:0,d:0,l:0,played:0,playedScore:0}))
  const reasons:Record<string,number>={}
  let ticks=0, blue=0, draws=0
  for(let i=0; i<groups.length; i++) {
    const next=(i+1)%groups.length
    const baseSeed=Math.floor(rng.next()*0x100000000)
    const aiSeeds=[Math.floor(rng.next()*0x100000000),Math.floor(rng.next()*0x100000000)]
    for(let swap=0; swap<2; swap++) {
      const decks:[string[],string[]]=swap?[groups[next],groups[i]]:[groups[i],groups[next]]
      const b=new Battle({seed:baseSeed,decks},{events:false,record:false})
      const players=[new BattleAI(0,difficulty,aiSeeds[swap]),new BattleAI(1,difficulty,aiSeeds[1-swap])]
      const used=new Set<string>()
      while(!b.result) {
        // 每 tick 先后提交顺序交替，避免固定先手；镜像局中交换该顺序。
        const first=(b.tick+swap)%2 as 0|1
        for(let k=0;k<2;k++) {
          const id=players[(first+k)%2].update(b)
          if(id) used.add(id)
        }
        b.step()
      }
      ticks+=b.tick
      const {winner,reason}=b.result
      if(winner===0) blue++
      if(winner===null) draws++
      reasons[reason]=(reasons[reason]||0)+1
      for(const side of [0,1] as const) for(const id of decks[side]) {
        const item=stats[index.get(id)!]
        const score=winner===null?.5:winner===side?1:0
        item.n++
        if(score===.5)item.d++
        else if(score===1)item.w++
        else item.l++
        if(used.has(id)) {item.played++; item.playedScore+=score}
      }
    }
  }
  return {stats,ticks,blue,draws,reasons}
}
parentPort!.on('message',({block,seed,difficulty})=>parentPort!.postMessage({block,...runBlock(block,seed,difficulty)}))
