import { CARD_BY_ID, OPPONENTS, RULES } from '../data'
import type { Battle } from '../sim/battle'
import type { Card, Entity, Side } from '../sim/types'
import { SeededRandom } from '../sim/random'

type Point = {x:number; y:number}
type Choice = Point & {cardId:string; score:number}
const bound = (v:number, lo:number, hi:number)=>Math.min(hi,Math.max(lo,v))
const sideLane = (x:number)=> x < RULES.width/2 ? 0 : 1

/** AI 只读取手牌、自己的资源、公共场面，经与触控完全相同的 play 接口提交。 */
export class BattleAI {
  private readonly rng: SeededRandom
  private readonly policy: typeof OPPONENTS[number]
  private nextDecision = 0
  private lane: number
  private hadThreat = false
  private rallyUntil = 0

  constructor(readonly side: Side, difficulty: number, seed: number) {
    this.rng = new SeededRandom(seed)
    this.policy = OPPONENTS[bound(Math.round(difficulty) || 1,1,5)-1]
    this.lane = this.rng.next()<.5?0:1
  }
  /** 返回实际打出的牌，供离线统计核验出场次数。 */
  update(b: Battle): string | null {
    if (b.result || b.tick < this.nextDecision) return null
    const p = this.policy
    this.nextDecision = b.tick + p.thinkTicks + Math.floor(this.rng.next()*p.jitter)
    const me = b.players[this.side]
    const enemies = b.entities.filter(e=>e.side!==this.side && e.hp>0)
    const allies = b.entities.filter(e=>e.side===this.side && e.hp>0)
    const inOurHalf = (e: Point)=>this.side===0 ? e.y-RULES.riverY : RULES.riverY-e.y
    const threats = enemies.filter(e=>e.kind==='troop' && inOurHalf(e)>-2)
    const strongThreat = threats.reduce<Entity|undefined>((best,e)=>
      !best || e.maxHp*.003+inOurHalf(e)>best.maxHp*.003+inOurHalf(best) ? e : best,undefined)
    if (this.hadThreat && !strongThreat) this.rallyUntil = b.tick + RULES.tickRate*6
    this.hadThreat = !!strongThreat
    if (strongThreat) this.lane=sideLane(strongThreat.x)
    else if (this.rng.next()<.32) {
      // 选择较脆弱的翼塔，或跟随前进最远的友军，不读取对手手牌。
      const surviving = allies.filter(e=>e.kind==='troop')
      const front = surviving.sort((a,z)=>inOurHalf(a)-inOurHalf(z))[0]
      if (front) this.lane=sideLane(front.x)
      else {
        const wings = enemies.filter(e=>e.tower==='left'||e.tower==='right')
        if (wings.length) this.lane=sideLane(wings.reduce((a,z)=>a.hp<=z.hp?a:z).x)
      }
    }
    if (!strongThreat && me.energy>=p.rally) this.rallyUntil=b.tick+RULES.tickRate*5
    const counter = this.rallyUntil>b.tick
    if (!strongThreat && !counter && me.energy<p.rally) return null

    const forward = this.side===0?-1:1
    const laneX = RULES.bridgeXs[this.lane]
    const crowd = strongThreat ? threats.filter(e=>Math.hypot(e.x-strongThreat.x,e.y-strongThreat.y)<2.8).length : 0
    const choices: Choice[]=[]
    for (const cardId of me.hand) {
      const card=CARD_BY_ID[cardId]
      const reserve = (strongThreat || b.overtime)?0:counter ? p.reserve*.45:p.reserve
      if (me.energy-card.cost<reserve) continue
      let spot:Point, score:number
      if (card.spell) {
        const spellChoice = this.bestSpell(card,card.spell.heal?allies:enemies,allies)
        if (!spellChoice) continue
        spot=spellChoice; score=spellChoice.score
      } else if (strongThreat) {
        const retreat = strongThreat.flying && card.target==='ground' ? 2 : 0
        const behind = card.range>2 ? 3.1 : 1.25
        const ownDepth=bound(inOurHalf(strongThreat)+behind+retreat,2.4,12.5)
        spot={x:strongThreat.x + (card.kind==='building' ? (this.lane===0?1.8:-1.8) : 0),
          y:RULES.riverY-forward*ownDepth}
        score=1.5
        const tactics = (card.target==='buildings'?-2.7:0)
          +(strongThreat.flying?(card.target==='any'||card.target==='air'?2.8:-3.2):0)
          +(crowd>=3?(card.splash>0?2.75:-.4):0)
          +(strongThreat.maxHp>600 ? Math.min(3,card.damage/card.attackInterval*card.count/55):0)
          +(CARD_BY_ID[strongThreat.cardId]?.target==='buildings' && card.kind==='building'?2.6:0)
        score+=tactics*p.insight
      } else {
        const forwardCamp = !enemies.some(e=>e.tower===(this.lane===0?'left':'right')) && counter
        const depth=card.kind==='building' ? (card.damage ? 4 : 7.4) : forwardCamp ? -3.9 : card.hp>=650 ? 3.7 : 2.3
        spot={x:laneX,y:RULES.riverY-forward*depth}
        score=card.kind==='building'?(card.damage ? .65 : 1.8):2.2
        score+=p.insight*((card.target==='buildings'?1.25:0)+(card.hp>600?.62:0))
        if (counter && allies.some(e=>e.kind==='troop' && sideLane(e.x)===this.lane)) {
          score+=p.insight*(card.range>2||card.flying?1.6:.2)
        }
      }
      const dx=(this.rng.next()-.5)*p.error
      const dy=(this.rng.next()-.5)*p.error
      const x=bound(spot.x+dx,.9,RULES.width-.9), y=bound(spot.y+dy,.9,RULES.height-.9)
      choices.push({cardId,x,y,score:score+this.rng.next()*p.noise})
    }
    choices.sort((a,z)=>z.score-a.score)
    for (const choice of choices) {
      // 建筑占地冲突时尝试相邻格，所有候选位置仍由模拟层判定。
      for (const offset of [0,1.65,-1.65,3,-3]) {
        if (b.play({side:this.side,cardId:choice.cardId,x:choice.x+offset,y:choice.y})) return choice.cardId
      }
    }
    return null
  }

  private bestSpell(card:Card, targets:Entity[], allies:Entity[]): (Point & {score:number}) | null {
    const s=card.spell!
    let best: (Point & {score:number}) | null=null
    for(const center of targets) {
      let value=0
      for (const e of targets) {
        if ((e.x-center.x)**2+(e.y-center.y)**2 > (s.radius+e.radius)**2) continue
        const tower=e.kind==='tower', factor=tower?RULES.towerSpellMultiplier:1
        if (s.heal) {
          value+=Math.min(e.maxHp-e.hp,s.heal*factor)/95
        } else {
          const raw=(s.damage||0)+(s.poison||0)*(s.duration||0)*(tower?.9:.58)
          value+=Math.min(e.hp,raw*factor)/124
          if(s.freeze || s.slow) {
            // 控场收益取决于停顿期间能否集火。只有进入射程的友军可以贡献预计伤害。
            const seconds=s.freeze || (1-(s.slow||1))*(s.duration||0)
            let nearbyDps=0
            for(const ally of allies) {
              if(!ally.active || ally.hp<=0)continue
              const def=CARD_BY_ID[ally.cardId]
              const range=def?.range || RULES.sideTower.range
              if((ally.x-e.x)**2+(ally.y-e.y)**2>(range+ally.radius+e.radius+1.35)**2)continue
              if(def?.target==='buildings' && e.kind==='troop' || def?.target==='ground' && e.flying) continue
              nearbyDps+=def ? def.damage/def.attackInterval : RULES.sideTower.damage/RULES.sideTower.attackInterval
            }
            value+=Math.min(e.hp,nearbyDps*seconds)/115
          }
          if(tower && raw*factor>=e.hp) value+=14
          if(tower && e.tower==='main' && !e.active) value-=3.2
        }
      }
      const score=value*(.7+this.policy.insight*.3)-card.cost*.17
      if (value>.55 && (!best || score>best.score)) best={x:center.x,y:center.y,score}
    }
    return best
  }
}
