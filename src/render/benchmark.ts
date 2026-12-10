import { ArenaView } from './index'
import { Battle, RULES, SeededRandom, type GameEvent, type Side } from '../sim'

const deck=['sail-guard','moss-rider','dune-fan','salt-lancer','sun-finch','kiln-slinger','cinder-distiller','rivet-mason']
const warmup=3000, duration=10000,seed=104729
/** 在用户实际浏览器中量取整帧间隔；两边使用真实的输入、寻路、战斗和绘制。 */
export function renderBenchmark(host:HTMLElement) {
  host.innerHTML=''
  const shell=document.createElement('section')
  Object.assign(shell.style,{position:'fixed',inset:'0',display:'grid',gridTemplateRows:'auto minmax(0,1fr) auto',background:'#142329',zIndex:'100',color:'#f1ead8',font:'15px/1.5 system-ui,sans-serif'})
  shell.innerHTML='<header style="padding:max(12px,env(safe-area-inset-top)) 16px 10px;display:flex;align-items:center;justify-content:space-between"><strong>百兵同场 · 性能实测</strong><a style="color:#e7c387">返回大厅</a></header><div data-field style="position:relative;overflow:hidden"></div><footer style="padding:12px 16px max(14px,env(safe-area-inset-bottom));min-height:88px"><strong data-info></strong><div data-detail style="color:#bdd0c5"></div><button data-retry hidden style="margin-top:6px;background:#29413f;color:#e8ddbb;border:1px solid #6f8b79;padding:4px 14px">重新测量</button></footer>'
  host.append(shell)
  shell.querySelector('a')!.href=location.pathname
  const field=shell.querySelector<HTMLElement>('[data-field]')!
  const info=shell.querySelector<HTMLElement>('[data-info]')!
  const detail=shell.querySelector<HTMLElement>('[data-detail]')!
  const retry=shell.querySelector<HTMLButtonElement>('[data-retry]')!
  const view=new ArenaView(field,{arena:0,mode:'battle',quality:'auto',damageNumbers:true})
  let battle:Battle,rng:SeededRandom,elapsed=0,clock=0,last=0,raf=0,done=false,untilText=0
  const samples:number[]=[]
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
    if(elapsed>=warmup&&dt>0)samples.push(dt)
    elapsed+=dt;clock+=Math.min(dt,250)
    const events:GameEvent[]=[]
    while(clock>=1000/RULES.tickRate) {
      if(battle.result)resetBattle()
      battle.step();refill()
      events.push(...battle.events);clock-=1000/RULES.tickRate
    }
    view.update(battle,clock*RULES.tickRate/1000,events)
    if(elapsed>=warmup+duration&&samples.length) {
      done=true
      const avg=samples.reduce((sum,v)=>sum+v,0)/samples.length
      samples.sort((a,b)=>a-b)
      const p95=samples[Math.max(0,Math.ceil(samples.length*.95)-1)]
      info.textContent='平均 '+(1000/avg).toFixed(1)+' FPS　·　P95 '+p95.toFixed(1)+' 毫秒'
      detail.textContent=view.backend+' · '+view.quality+'画质 · '+view.unitCount+' 名单位 · '+samples.length+' 帧 · '+field.clientWidth+' × '+field.clientHeight+' CSS 像素'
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
    cancelAnimationFrame(raf);resetBattle();samples.length=0;done=false
    elapsed=clock=last=untilText=0;retry.hidden=true;info.textContent='准备战场'
    raf=requestAnimationFrame(frame)
  }
  function visibility(){
    last=0
    if(document.hidden&&!done){samples.length=0;elapsed=0;clock=0}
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
