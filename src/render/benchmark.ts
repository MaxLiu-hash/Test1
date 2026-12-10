import { ArenaView } from './index'
import { BattleClock } from '../battle/clock'
import { Battle, RULES, SeededRandom, type GameEvent, type Side } from '../sim'

const deck=['sail-guard','moss-rider','dune-fan','salt-lancer','sun-finch','kiln-slinger','cinder-distiller','rivet-mason']
const idleWindow=3000,warmup=3000,duration=10000,seed=104729
const mean=(v:number[])=>v.reduce((sum,x)=>sum+x,0)/Math.max(1,v.length)
const percentile95=(v:number[])=>v.slice().sort((a,b)=>a-b)[Math.max(0,Math.ceil(v.length*.95)-1)]??0
/** 在用户实际浏览器中量取整帧间隔；两边使用真实的输入、寻路、战斗和绘制。 */
export function renderBenchmark(host:HTMLElement) {
  host.innerHTML=''
  const shell=document.createElement('section')
  Object.assign(shell.style,{position:'fixed',inset:'0',display:'grid',gridTemplateRows:'auto minmax(0,1fr) auto',background:'#142329',zIndex:'100',color:'#f1ead8',font:'15px/1.5 system-ui,sans-serif'})
  shell.innerHTML='<header style="padding:max(12px,env(safe-area-inset-top)) 16px 10px;display:flex;align-items:center;justify-content:space-between"><strong>百兵同场 · 性能实测</strong><a style="color:#e7c387">返回大厅</a></header><div data-field style="position:relative;overflow:hidden"></div><footer style="padding:12px 16px max(14px,env(safe-area-inset-bottom));min-height:88px"><strong data-info></strong><div data-detail style="color:#bdd0c5;white-space:pre-line"></div><button data-retry hidden style="margin-top:6px;background:#29413f;color:#e8ddbb;border:1px solid #6f8b79;padding:4px 14px">重新测量</button></footer>'
  host.append(shell)
  shell.querySelector('a')!.href=location.pathname
  const field=shell.querySelector<HTMLElement>('[data-field]')!
  const info=shell.querySelector<HTMLElement>('[data-info]')!
  const detail=shell.querySelector<HTMLElement>('[data-detail]')!
  const retry=shell.querySelector<HTMLButtonElement>('[data-retry]')!
  const view=new ArenaView(field,{arena:0,mode:'battle',quality:'auto',damageNumbers:true})
  let battle:Battle,rng:SeededRandom,elapsed=0,last=0,raf=0,done=false,untilText=0
  const samples:number[]=[],idle:number[]=[],work:number[]=[],submit:number[]=[]
  let measuringIdle=true,idleElapsed=0
  let clock:BattleClock
  function refill(){
    const counts=[0,0]
    for(const e of battle.entities)if(e.kind==='troop'&&e.hp>0)counts[e.side]++
    for(const side of [0,1] as Side[]){
      for(let i=0;i<250&&counts[side]<50;i++){
        const p=battle.players[side].hand
        const cardId=p[Math.floor(rng.next()*p.length)]
        const x=2+rng.next()*(RULES.width-4),fromRiver=2.3+rng.next()*8
        const y=RULES.riverY+(side?-fromRiver:fromRiver)
        if(battle.play({cardId,side,x,y}))counts[side]++
      }
    }
  }
  function resetBattle(){
    battle=new Battle({seed,decks:[[...deck],[...deck]],unlimitedEnergy:true},{record:false})
    rng=new SeededRandom(seed);refill()
  }
  function frame(now:number){
    if(done)return
    if(document.hidden) {last=0;raf=requestAnimationFrame(frame);return}
    const dt=last?now-last:0;last=now
    if(measuringIdle) {
      if(dt>0)idle.push(dt)
      idleElapsed+=dt
      if(idleElapsed>=idleWindow){
        measuringIdle=false;elapsed=0;last=0;clock=new BattleClock(RULES.tickRate,now)
        info.textContent='开始百兵预热'
      }
      raf=requestAnimationFrame(frame);return
    }
    const sampling=elapsed>=warmup&&dt>0
    if(sampling)samples.push(dt)
    const workStart=performance.now()
    elapsed+=dt
    const events:GameEvent[]=[]
    const due=clock.stepsDue(now)
    for(let step=0;step<due;step++) {
      if(battle.result)resetBattle()
      battle.step();refill()
      events.push(...battle.events)
    }
    const renderStart=performance.now()
    view.update(battle,clock.alpha,events)
    const submitted=performance.now()
    if(sampling){work.push(submitted-workStart);submit.push(submitted-renderStart)}
    if(elapsed>=warmup+duration&&samples.length) {
      done=true
      info.textContent='百兵 '+(1000/mean(samples)).toFixed(1)+' FPS　·　帧间隔 P95 '+percentile95(samples).toFixed(1)+' 毫秒'
      detail.textContent=view.backend+' · '+view.quality+'画质 · '+view.unitCount+' 名单位 · '+samples.length+' 帧 · '+field.clientWidth+' × '+field.clientHeight+' CSS 像素'
        +'\n空闲 '+(1000/mean(idle)).toFixed(1)+' FPS（'+idle.length+' 帧） · 脚本总耗时 P95 '+percentile95(work).toFixed(1)+' 毫秒 · 绘制提交 P95 '+percentile95(submit).toFixed(1)+' 毫秒'
      retry.hidden=false
      return
    }
    if(now>=untilText){
      untilText=now+200
      info.textContent=(elapsed<warmup?'预热中':'采样中')+'　'+view.unitCount+' 名单位　'+view.fps+' FPS'
      detail.textContent=view.backend+' · '+view.quality+'画质 · 剩余 '+Math.max(1,Math.ceil((warmup+duration-elapsed)/1000))+' 秒'
    }
    raf=requestAnimationFrame(frame)
  }
  function run(){
    cancelAnimationFrame(raf);resetBattle();samples.length=idle.length=work.length=submit.length=0;done=false
    idleElapsed=0;measuringIdle=true
    elapsed=last=untilText=0;retry.hidden=true;info.textContent='测量空闲帧率';detail.textContent='3 秒空闲基线 · 3 秒预热 · 10 秒百兵实测'
    raf=requestAnimationFrame(frame)
  }
  function visibility(){
    last=0
    if(document.hidden&&!done){idle.length=samples.length=work.length=submit.length=0;elapsed=idleElapsed=0;measuringIdle=true;info.textContent='测量空闲帧率'}
  }
  function dispose(){
    done=true;cancelAnimationFrame(raf);view.dispose();shell.remove()
    document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',dispose)
  }
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',dispose)
  retry.addEventListener('click',run);run()
  return dispose
}
