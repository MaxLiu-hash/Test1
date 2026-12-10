import { CARD_BY_ID } from '../data'
import { RULES as R } from './rules'
import { CrowdGrid } from './spatial'
import { FORMATION_DIRECTIONS, SeededRandom } from './random'
import type { Action, BattleOptions, BattleResult, Card, Entity, GameEvent, Pair, PlayerState, RecordedAction, Replay, Side } from './types'

const hz = R.tickRate
const frames = (seconds: number) => Math.max(1, Math.round(seconds * hz))
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const enemy = (s: Side): Side => s === 0 ? 1 : 0
const squared = (x: number, y: number) => x*x + y*y
const toward = (s: Side) => s === 0 ? -1 : 1
const levelScale = (level: number) => 1 + (level - 1) * R.statGrowth
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
interface Field { x: number; y: number; side: Side; radius: number; damage: number; end: number; next: number; cardId: string }
interface RuntimeEntity extends Entity {
  def?: Card; scale: number; hit: number; reach: number; interval: number; mass: number
  decay: number; hasCharge: boolean; stuckX: number; obstacleId: number
}

export class Battle {
  readonly options: BattleOptions
  readonly players: Pair<PlayerState>
  readonly entities: RuntimeEntity[] = []
  /** 已倒塌的塔仍留在 towers/ entities 中（hp=0），以便判断领地及回放。 */
  readonly towers: Pair<RuntimeEntity[]> = [[], []]
  readonly actions: RecordedAction[] = []
  events: GameEvent[] = []
  tick = 0
  overtime = false
  result: BattleResult | null = null
  private nextId = 1
  private readonly byId = new Map<number, RuntimeEntity>()
  private readonly fields: Field[] = []
  private readonly grid = new CrowdGrid()
  private readonly structures: RuntimeEntity[] = []
  private readonly rng: SeededRandom
  private readonly collectEvents: boolean
  private readonly record: boolean
  private pendingEvents: GameEvent[] = []
  private stepping = false

  constructor(options: BattleOptions, flags: {events?: boolean; record?: boolean} = {}) {
    if (!Number.isFinite(options.seed)) throw new Error('战斗种子无效')
    for (const d of options.decks) {
      if (d.length !== R.deckSize || new Set(d).size !== R.deckSize || d.some(id => !CARD_BY_ID[id])) throw new Error('卡组必须包含八张不同的有效卡牌')
    }
    this.options = copy(options)
    this.rng = new SeededRandom(options.seed)
    this.collectEvents = flags.events !== false
    this.record = flags.record !== false
    const player = (d: string[]): PlayerState => ({ hand: d.slice(0, R.handSize), queue: d.slice(R.handSize), energy: R.initialEnergy, crowns: 0 })
    this.players = [player(options.decks[0]), player(options.decks[1])]
    if (options.unlimitedEnergy) this.players.forEach(p => { p.energy = R.energyCap })
    for (const s of [0,1] as const) {
      this.makeTower(s,'left')
      this.makeTower(s,'right')
      this.makeTower(s,'main')
    }
  }

  private makeTower(side: Side, type: 'left' | 'right' | 'main') {
    const main = type === 'main'
    const cfg = main ? R.mainTower : R.sideTower
    const x = type === 'right' ? R.width - cfg.x : cfg.x
    const y = side === 0 ? cfg.y : R.height - cfg.y
    const e = this.make(side, 'tower', 'tower-' + type, x, y)
    Object.assign(e,{tower:type, active:!main, hp:cfg.hp, maxHp:cfg.hp, radius:cfg.radius, hit:cfg.damage, reach:cfg.range, interval:frames(cfg.attackInterval)})
    this.towers[side].push(e)
    this.structures.push(e)
  }
  private make(side: Side, kind: Entity['kind'], cardId: string, x: number, y: number): RuntimeEntity {
    const e: RuntimeEntity = { id:this.nextId++, side, cardId, kind, active:true, flying:false, level:1, x,y,prevX:x,prevY:y,
      hp:1,maxHp:1,shield:0,radius:R.troopRadius,targetId:0,lastAttack:-1000,readyTick:this.tick,freezeUntil:0,slowUntil:0,
      slowFactor:1,cooldown:0,travel:0,summonTick:0,bornTick:this.tick,facingX:0,facingY:toward(side),scale:1,hit:0,
      reach:0,interval:1,mass:1,decay:0,hasCharge:false,stuckX:0,obstacleId:0 }
    this.entities.push(e)
    this.byId.set(e.id,e)
    return e
  }
  /** 法术指定落点；实体还需避开河道和固定建筑。资源与轮转仅在 play 时结算。 */
  canPlace(side: Side, cardId: string, x: number, y: number): boolean {
    const card = CARD_BY_ID[cardId]
    if ((side !== 0 && side !== 1) || !card || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < 0 || x > R.width || y < 0 || y > R.height || this.result) return false
    if (card.kind === 'spell') return true
    const pad = card.kind === 'building' ? R.deployedBuildingRadius : R.troopRadius
    if (x < pad || x > R.width-pad || y < pad || y > R.height-pad || Math.abs(y-R.riverY) < R.riverHalfWidth+pad) return false
    const lane = x < R.width/2 ? 0 : 1
    const limit = R.riverY + R.riverHalfWidth
    const forward = side === 0 ? y : R.height-y
    if (forward < limit && (this.towers[enemy(side)][lane].hp > 0 || forward < R.riverY-R.extension)) return false
    for (const o of this.structures) if (o.hp > 0 && squared(x-o.x,y-o.y) < (pad+o.radius)**2) return false
    if (card.kind === 'building') {
      for (const e of this.entities) if (e.hp>0 && e.kind==='troop' && !e.flying && squared(x-e.x,y-e.y)<(pad+e.radius)**2) return false
    }
    return true
  }

  play(input: Action): boolean {
    const {side,cardId} = input
    // 回放坐标固定到千分之一格，消除输入设备的小数噪声。
    const x = Math.round(input.x * 1000)/1000
    const y = Math.round(input.y * 1000)/1000
    if (!this.canPlace(side,cardId,x,y)) return false
    const p = this.players[side], card = CARD_BY_ID[cardId], slot = p.hand.indexOf(cardId)
    if (slot < 0 || p.energy < card.cost) return false
    if (card.kind !== 'spell' && this.entities.length+card.count > R.summonLimit) return false
    if (this.record) this.actions.push({tick:this.tick,side,cardId,x,y})
    if (!this.options.unlimitedEnergy) p.energy -= card.cost
    p.hand[slot] = p.queue.shift()!
    p.queue.push(cardId)
    const level = clamp(Math.floor(this.options.levels?.[side]?.[cardId] || 1),1,R.maxLevel)
    if (card.kind === 'spell') this.cast(card,side,x,y,level)
    else this.spawnGroup(card,side,x,y,level,card.count)
    return true
  }

  private emit(type: GameEvent['type'], x: number, y: number, side: Side, id?: number, cardId?: string, amount?: number, toX?: number, toY?: number) {
    if (!this.collectEvents) return
    ;(this.stepping ? this.events : this.pendingEvents).push({tick:this.tick,type,x,y,side,id,cardId,amount,toX,toY})
  }

  private spawnGroup(card: Card, side: Side, x: number, y: number, level: number, count: number) {
    const scale = levelScale(level)
    const headings = FORMATION_DIRECTIONS
    const phase = Math.floor(this.rng.next()*headings.length)
    for (let i=0; i<count && this.entities.length<R.summonLimit; i++) {
      const [dx,dy] = headings[(phase+i*24)%headings.length]
      const r = count === 1 ? 0 : Math.sqrt(i+.4)*R.spawnSpacing
      const e = this.make(side,card.kind==='building'?'building':'troop',card.id,x+r*dx/1000000,y+r*dy/1000000)
      Object.assign(e,{def:card, level, scale, flying:card.flying, hp:Math.round(card.hp*scale), maxHp:Math.round(card.hp*scale),
        radius:e.kind==='building' ? R.deployedBuildingRadius : R.troopRadius*(count>1 ? R.groupRadiusScale : 1), mass:card.weight,
        hit:Math.round(card.damage*scale), reach:card.range, interval:frames(card.attackInterval), readyTick:this.tick+Math.round(card.deployTime*hz),
        decay: card.lifetime && e.kind==='building' ? Math.round(card.hp*scale)/(card.lifetime*hz) : 0})
      this.constrain(e)
      if (e.kind==='building') this.structures.push(e)
      else this.resolveStructures(e)
      e.prevX=e.x; e.prevY=e.y
      this.emit('spawn',e.x,e.y,e.side,e.id,card.id)
      for (const ability of card.abilities || []) {
        if (ability.type==='shield') e.shield=Math.round(ability.hp*scale)
        if (ability.type==='charge') e.hasCharge=true
        if (ability.type==='summon') e.summonTick=e.readyTick+frames(ability.interval)
        if (ability.type==='spawnBurst') this.area(e.side,e.x,e.y,ability.radius,ability.damage*scale,card.id)
      }
    }
  }

  private cast(card: Card, side: Side, x: number, y: number, level: number) {
    const spell=card.spell
    if (!spell) return
    const scale=levelScale(level)
    this.emit('spell',x,y,side,undefined,card.id,spell.radius)
    if (spell.poison) this.poison(side,x,y,spell.radius,spell.poison*scale,spell.duration || 1,card.id)
    const limit=this.entities.length
    for(let i=0;i<limit;i++) {
      const e=this.entities[i]
      if (e.hp<=0 || squared(e.x-x,e.y-y)>(spell.radius+e.radius)**2) continue
      if (e.side===side) {
        if (spell.heal) {
          const n=Math.min(e.maxHp-e.hp,spell.heal*scale*(e.kind==='tower'?R.towerSpellMultiplier:1))
          e.hp+=n
          if(n>0) this.emit('heal',e.x,e.y,side,e.id,card.id,n)
        }
        continue
      }
      if(spell.damage) this.damage(e,spell.damage*scale*(e.kind==='tower'?R.towerSpellMultiplier:1),side,card.id)
      if(e.hp<=0) continue
      if(spell.freeze) { e.freezeUntil=Math.max(e.freezeUntil,this.tick+frames(spell.freeze)); this.emit('freeze',e.x,e.y,side,e.id,card.id) }
      if(spell.slow) { e.slowFactor=e.slowUntil>this.tick ? Math.min(e.slowFactor,spell.slow) : spell.slow; e.slowUntil=Math.max(e.slowUntil,this.tick+frames(spell.duration || 1)) }
    }
  }
  private area(side: Side, x: number, y: number, radius: number, dmg: number, cardId: string, filter?: Card['target']) {
    const limit=this.entities.length
    for(let i=0;i<limit;i++) {
      const e=this.entities[i]
      if(e.hp<=0 || e.side===side || squared(x-e.x,y-e.y)>(radius+e.radius)**2 || (filter && !this.legal(filter,e))) continue
      this.damage(e,dmg,side,cardId)
      if(this.result) return
    }
  }
  private poison(side: Side,x: number,y: number,radius: number,damage: number,duration: number,cardId: string) {
    this.fields.push({side,x,y,radius,damage,end:this.tick+frames(duration),next:this.tick+frames(R.poisonPeriod),cardId})
    this.emit('poison',x,y,side,undefined,cardId,radius)
  }
  private damage(e: RuntimeEntity, amount: number, source: Side, cardId: string) {
    if (this.result || e.hp<=0 || amount<=0) return
    if(e.kind==='tower' && e.tower==='main') e.active=true
    if(e.shield>0) {
      const used=Math.min(amount,e.shield)
      e.shield-=used; amount-=used
      this.emit('shield',e.x,e.y,source,e.id,cardId,used)
    }
    if(amount<=0) return
    const actual=Math.min(e.hp,amount)
    e.hp=Math.max(0,e.hp-amount)
    this.emit('damage',e.x,e.y,source,e.id,cardId,actual)
    if(e.hp===0) this.destroy(e,source)
  }
  private destroy(e: RuntimeEntity, source: Side) {
    this.emit(e.kind==='tower'?'collapse':'death',e.x,e.y,e.side,e.id,e.cardId)
    if(e.kind==='tower') {
      const p=this.players[source]
      p.crowns=e.tower==='main'?R.mainCrowns:p.crowns+R.sideCrowns
      this.emit('crown',e.x,e.y,source,e.id,undefined,p.crowns)
      this.towers[e.side][2].active=true
      if(e.tower==='main' || this.overtime) this.finish(source,e.tower==='main'?'main':'sudden')
    }
    for(const a of e.def?.abilities || []) {
      if(a.type==='deathBurst') this.area(e.side,e.x,e.y,a.radius,a.damage*e.scale,e.cardId)
      if(a.type==='poisonDeath') this.poison(e.side,e.x,e.y,a.radius,a.damage*e.scale,a.duration,e.cardId)
    }
  }
  private finish(winner: Side|null,reason: BattleResult['reason']) {
    if(!this.result) this.result={winner,reason,crowns:[this.players[0].crowns,this.players[1].crowns]}
  }
  private legal(target: Card['target'], e: RuntimeEntity): boolean {
    return target==='any' || (target==='buildings' ? e.kind!=='troop' : target==='air' ? e.flying : !e.flying)
  }

  private chooseTarget(e: RuntimeEntity): RuntimeEntity|undefined {
    const target=e.def?.target || 'any'
    let best: RuntimeEntity|undefined
    let bestPriority=4, bestD=Infinity
    // 先看可立即攻击的目标，再追索敌范围内的目标，最后沿路线接近建筑。
    for(const other of this.entities) {
      if(other.side===e.side || other.hp<=0 || !this.legal(target,other)) continue
      const d=squared(other.x-e.x,other.y-e.y)
      const reach=e.reach+e.radius+other.radius
      const priority=d<=reach*reach ? 0 : e.kind!=='troop' ? 3 : d<=R.sight*R.sight ? 1 : other.kind!=='troop' ? 2 : 3
      if(priority>=3 || priority>bestPriority || (priority===bestPriority && d>=bestD)) continue
      best=other; bestPriority=priority; bestD=d
    }
    e.targetId=best?.id || 0
    return best
  }
  private attack(e: RuntimeEntity, other: RuntimeEntity) {
    let amount=e.hit
    if(e.hasCharge) for(const a of e.def!.abilities!) {
      if(a.type==='charge' && e.travel>=a.distance) amount*=a.multiplier
    }
    e.lastAttack=this.tick; e.cooldown=e.interval; e.travel=0
    const dx=other.x-e.x, dy=other.y-e.y, len=Math.sqrt(dx*dx+dy*dy) || 1
    e.facingX=dx/len; e.facingY=dy/len
    this.emit('attack',e.x,e.y,e.side,e.id,e.cardId,amount,other.x,other.y)
    const splash=e.def?.splash
    if(splash) this.area(e.side,other.x,other.y,splash,amount,e.cardId,e.def?.target)
    else this.damage(other,amount,e.side,e.cardId)
  }
  private constrain(e: RuntimeEntity) {
    e.x=clamp(e.x,e.radius,R.width-e.radius)
    e.y=clamp(e.y,e.radius,R.height-e.radius)
    // 所有过河路径均经由两座桥。碰撞挤压也不能把单位送进河中。
    if(Math.abs(e.y-R.riverY)<R.riverHalfWidth+e.radius) {
      const b=e.x<R.width/2 ? R.bridgeXs[0] : R.bridgeXs[1]
      const w=R.bridgeHalfWidth-e.radius
      if(Math.abs(e.x-b)>w) {
        const bank=R.riverHalfWidth+e.radius
        if(Math.abs(e.prevY-R.riverY)>=bank-.001 || Math.abs(e.x-b)>R.bridgeHalfWidth+e.radius) {
          const dir=e.prevY===R.riverY ? -toward(e.side) : Math.sign(e.prevY-R.riverY)
          e.y=R.riverY+dir*bank
        } else e.x=clamp(e.x,b-w,b+w)
      }
    }
  }
  private resolveStructures(e: RuntimeEntity) {
    if(e.flying) return
    for(const o of this.structures) {
      if(o.hp<=0) continue
      const dx=e.x-o.x, dy=e.y-o.y, d2=dx*dx+dy*dy, r=e.radius+o.radius
      if(d2>=r*r) continue
      if(d2<1e-10) e.x+=e.id%2?r:-r
      else { const factor=r/Math.sqrt(d2)-1; e.x+=dx*factor; e.y+=dy*factor }
    }
    this.constrain(e)
  }
  private move(e: RuntimeEntity, tx: number, ty: number, speed: number, destinationId: number) {
    const relative=e.y-R.riverY, goal=ty-R.riverY
    if(relative*goal<0 || Math.abs(relative)<R.riverHalfWidth+e.radius) {
      const bank=R.riverHalfWidth+e.radius
      const b=e.x<R.width/2 ? R.bridgeXs[0] : R.bridgeXs[1]
      const edge=R.bridgeHalfWidth-e.radius
      // 岸上先找桥头；进入桥面后以对岸出口为目标。离桥后普通寻路恢复。
      if(Math.abs(relative)<=bank || Math.abs(e.x-b)>edge*.78 || Math.abs(tx-b)>edge*.78) {
        const far=goal===0 ? toward(e.side) : Math.sign(goal)
        ty=R.riverY+far*(bank+.18)
        if(Math.abs(relative)>=bank && Math.abs(e.x-b)>edge*.78) ty=R.riverY-far*(bank+.12)
        tx=b
      }
    }
    let dx=tx-e.x, dy=ty-e.y
    const dist=Math.sqrt(dx*dx+dy*dy)
    if(dist<1e-7) return
    dx/=dist; dy/=dist
    if(!e.flying) {
      let block: RuntimeEntity|undefined, closest=Infinity
      for(const o of this.structures) {
        if(o.hp<=0 || o.id===destinationId) continue
        const ox=o.x-e.x,oy=o.y-e.y
        const along=ox*dx+oy*dy, normal=ox*dy-oy*dx
        const pad=e.radius+o.radius+R.walkThroughPadding
        if(along<=0 || along>Math.min(dist,pad+.7) || Math.abs(normal)>=pad || along>=closest) continue
        closest=along; block=o
      }
      if(block) {
        const ox=e.x-block.x,oy=e.y-block.y,len=Math.sqrt(ox*ox+oy*oy) || 1
        if(e.obstacleId!==block.id) {
          e.obstacleId=block.id
          const dot=dx*(-oy)+dy*ox
          e.stuckX=Math.abs(dot)<.001 ? (e.x<R.width/2?1:-1) : Math.sign(dot)
        }
        dx=-oy/len*e.stuckX; dy=ox/len*e.stuckX
      } else e.obstacleId=0
    }
    const step=Math.min(speed/hz,dist)
    e.x+=dx*step; e.y+=dy*step
    e.facingX=dx; e.facingY=dy; e.travel+=step
    this.constrain(e); this.resolveStructures(e)
  }
  private readonly pushPair = (a0: Entity,b0: Entity) => {
    const a=a0 as RuntimeEntity,b=b0 as RuntimeEntity
    if(a.flying!==b.flying) return
    let dx=b.x-a.x,dy=b.y-a.y
    const r=a.radius+b.radius
    if(Math.abs(dx)>=r || Math.abs(dy)>=r) return
    let d=dx*dx+dy*dy
    if(d>=r*r) return
    if(d<1e-10) { dx=1; dy=0; d=1; const push=r/(a.mass+b.mass); a.x-=push*b.mass; b.x+=push*a.mass }
    else {
      const overlap=(r/Math.sqrt(d)-1)/(a.mass+b.mass)
      a.x-=dx*overlap*b.mass; a.y-=dy*overlap*b.mass
      b.x+=dx*overlap*a.mass; b.y+=dy*overlap*a.mass
    }
    this.constrain(a); this.constrain(b)
    this.resolveStructures(a); this.resolveStructures(b)
  }

  private act(e: RuntimeEntity) {
    if(e.decay>0) {
      e.hp-=e.decay
      if(e.hp<=1e-7) { e.hp=0; this.destroy(e,enemy(e.side)); return }
    }
    if(!e.active || e.readyTick>this.tick || e.freezeUntil>this.tick) return
    if(e.summonTick && this.tick>=e.summonTick) {
      for(const a of e.def!.abilities!) if(a.type==='summon') {
        e.summonTick=this.tick+frames(a.interval)
        const summoned=CARD_BY_ID[a.card]
        if(summoned) this.spawnGroup(summoned,e.side,e.x,e.y+toward(e.side)*(e.radius+.55),e.level,a.count)
      }
    }
    if(e.hit===0 && e.kind!=='troop') return
    const slow=e.slowUntil>this.tick ? e.slowFactor : 1
    e.cooldown=Math.max(0,e.cooldown-slow)
    let target=e.targetId ? this.byId.get(e.targetId) : undefined
    if((this.tick+e.id)%R.queryInterval===0 || (target && target.hp<=0) || (!target && e.kind==='troop') ||
       (target && e.cooldown===0 && squared(target.x-e.x,target.y-e.y)<=(e.radius+target.radius+e.reach)**2)) {
      target=this.chooseTarget(e)
    }
    if(!target || target.hp<=0) return
    const reach=e.reach+e.radius+target.radius
    if(squared(target.x-e.x,target.y-e.y)<=reach*reach) {
      if(e.cooldown<=0 && e.hit>0) this.attack(e,target)
    } else if(e.kind==='troop') this.move(e,target.x,target.y,e.def!.speed*slow,target.id)
  }

  step() {
    if(this.result) { if(this.pendingEvents.length) { this.events=this.pendingEvents;this.pendingEvents=[] } else this.events.length=0; return }
    this.tick++
    this.stepping=true
    if(this.collectEvents) {
      const old=this.events
      this.events=this.pendingEvents
      this.pendingEvents=old
      old.length=0
    }
    const inDouble=this.tick>(R.regularSeconds-R.doubleSeconds)*hz
    const rate=this.overtime ? R.overtimeMultiplier : inDouble ? R.doubleMultiplier : 1
    const denom=frames(R.energySeconds)
    for(const p of this.players) p.energy=this.options.unlimitedEnergy?R.energyCap:Math.min(R.energyCap,(Math.round(p.energy*denom)+rate)/denom)
    for(let i=this.fields.length-1;i>=0;i--) {
      const f=this.fields[i]
      if(this.tick>=f.next && this.tick<=f.end) {
        f.next+=frames(R.poisonPeriod)
        for(const e of this.entities) if(e.side!==f.side && e.hp>0 && squared(f.x-e.x,f.y-e.y)<=(e.radius+f.radius)**2) {
          this.damage(e,f.damage*R.poisonPeriod*(e.kind==='tower'?R.towerSpellMultiplier:1),f.side,f.cardId)
        }
      }
      if(this.tick>=f.end) this.fields.splice(i,1)
    }
    const n=this.entities.length
    for(let i=0;i<n && !this.result;i++) {
      const e=this.entities[i]
      e.prevX=e.x; e.prevY=e.y
      if(e.hp>0) this.act(e)
    }
    this.cleanup()
    if(!this.result) {
      for(let pass=0;pass<R.crowdPasses;pass++) { this.grid.build(this.entities); this.grid.pairs(this.pushPair) }
      this.clock()
    }
    this.stepping=false
  }
  private cleanup() {
    let write=0
    for(const e of this.entities) {
      if(e.hp>0 || e.kind==='tower') this.entities[write++]=e
      else this.byId.delete(e.id)
    }
    this.entities.length=write
    for(let i=this.structures.length-1;i>=0;i--) if(this.structures[i].hp<=0) this.structures.splice(i,1)
  }
  private clock() {
    if(this.tick===R.regularSeconds*hz) {
      const a=this.players[0].crowns,b=this.players[1].crowns
      if(a!==b) this.finish(a>b?0:1,'crowns')
      else this.overtime=true
    } else if(this.tick>=(R.regularSeconds+R.overtimeSeconds)*hz) {
      const hp=this.towers.map(ts=>ts.reduce((n,t)=>n+t.hp,0))
      const tie=Math.abs(hp[0]-hp[1])<.000001
      this.finish(tie?null:hp[0]>hp[1]?0:1,tie?'draw':'hp')
    }
  }
  get remainingSeconds(): number {
    return Math.max(0,Math.ceil((this.overtime?R.regularSeconds+R.overtimeSeconds:R.regularSeconds)-this.tick/hz))
  }
  exportReplay(): Replay {
    return {version:1,options:copy(this.options),actions:this.actions.map(a=>({...a})),endTick:this.tick,...(this.result?{outcome:copy(this.result)}:{})}
  }
}
