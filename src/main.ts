import './style.css'
import { ARENAS, CARD_BY_ID, RULES } from './data'
import { ArenaView } from './render'
import { renderBenchmark } from './render/benchmark'
import { openProfile, renderMeta } from './meta'
import type { ProfileStore } from './meta'
import { mountBattle } from './battle'
import type { Replay } from './sim/types'
import { cardArt } from './ui/art'
import { crest, icon, supplyChest } from './ui/icons'
import { atlasContours } from './ui/atlas'

const tabs = ['卡组','战斗','竞技场之路','任务','设置'] as const
type Tab = typeof tabs[number] | '宝箱'
const navIcons=['cards','sword','map','quest','gear']
const arenaNumerals=['一','二','三','四','五','六']
const slotNames=['先锋编队','远征编队','守备编队']
const difficulty=['见习','巡卫','精锐','统领','宗师']
const root=document.querySelector<HTMLDivElement>('#app')!
let store:ProfileStore
let tab:Tab='战斗', visibleHalf=0, lobbyScene:ArenaView|undefined, stopMeta:(()=>void)|undefined, stopBattle:(()=>void)|undefined
let main:HTMLElement, top:HTMLElement, nav:HTMLElement
let contours=''

function stats(){
  const p=store.profile
  top.innerHTML=`<div class="global-inner"><button class="brand" data-tab="战斗" aria-label="烽火双桥 战斗大厅"><span class="brand-seal">${crest}</span><span>烽火双桥</span></button><div class="header-resources"><span class="resources" aria-label="奖杯 ${p.trophies}，金币 ${p.coins}"><span title="奖杯">${icon('trophy',19)}<b>${p.trophies}</b></span><i></i><span title="金币">${icon('coin',19)}<b>${p.coins.toLocaleString('zh-CN')}</b></span></span><button class="rank-button" data-tab="任务" aria-label="指挥官等级 ${p.level}，查看任务"><span class="rank-rhomb"><i></i></span><b>${p.level}</b></button></div></div>`
}
function navigation(){
  nav.innerHTML='<div>'+tabs.map((v,i)=>`<button data-tab="${v}" ${v===tab?'class="active" aria-current="page"':''}>${icon(navIcons[i],23)}<span>${v}</span></button>`).join('')+'</div>'
}
function stopPanels(){
  lobbyScene?.dispose();lobbyScene=undefined;stopMeta?.();stopMeta=undefined
}
function go(next:Tab){
  closeDialog();stopPanels();tab=next;document.title=`烽火双桥 · ${next==='战斗'?'战斗大厅':next}`;stats();navigation()
  if(next==='战斗') lobby()
  else{
    main.innerHTML='<section class="meta-container"></section>'
    const disposer=renderMeta(main.firstElementChild as HTMLElement,next,store,{onChange:stats,onReplay:data=>launch(data as Replay)})
    if(typeof disposer==='function')stopMeta=disposer
  }
  window.scrollTo(0,0)
}
function fourCards(){
  const p=store.profile,deck=store.deck()
  const entries=deck.slice(visibleHalf*4,visibleHalf*4+4)
  return entries.map(id=>{
    const c=CARD_BY_ID[id]
    return `<button class="lobby-card" data-card="${id}" aria-label="${c.name}，${c.cost}点能量，查看卡牌"><div class="card-image">${cardArt(c.id)}<span class="card-cost">${c.cost}</span></div><div class="card-caption"><strong>${c.name}</strong><small>${p.cardLevels[id]||1} 级</small></div></button>`
  }).join('')
}
function lobby(){
  const p=store.profile,arena=ARENAS[store.arenaIndex()],deck=store.deck(),avg=(deck.reduce((s,id)=>s+CARD_BY_ID[id].cost,0)/deck.length).toFixed(1)
  main.innerHTML=`<div class="screen-heading"><div class="heading-left"><span class="section-mark"></span><h1>战斗大厅</h1></div><button class="guide-link" data-guide>${icon('book',17)} 作战指南</button></div>
  <section class="war-hero"><div class="hero-world" aria-hidden="true"></div><div class="hero-shade"></div><div class="hero-frame"></div><div class="hero-text">
  <div class="arena-tag">${icon('field',16)} 第${arenaNumerals[arena.index]}竞技场</div>
  <h2>${arena.name}</h2><p>${arena.description}</p><div class="arena-facts"><span>${icon('map',16)}${arena.region}</span><i></i><span>${icon('timer',16)}${RULES.regularSeconds/60} 分钟</span></div>
  <button class="engage" data-engage>${icon('sword',24)} 进入战斗</button></div>
  <button class="hero-atlas" data-tab="竞技场之路">${icon('compass',17)}<span>竞技场之路</span>${icon('arrow',13)}</button></section>
  <div class="lobby-lower"><section class="home-panel deck-panel"><div class="panel-title"><div class="panel-title-text"><i class="panel-emblem">${icon('cards',23)}</i><h2>出战卡组</h2></div><button class="text-action" data-tab="卡组">编辑卡组 ${icon('arrow',13)}</button></div>
  <div class="deck-context"><span>${slotNames[p.activeDeck]}</span><b></b><span class="avg-cost">${icon('drop',13)} 平均费用 <strong>${avg}</strong></span></div><div class="deck-preview">${fourCards()}</div>
  <div class="deck-pager"><span>卡牌 <b class="num-start">${visibleHalf?5:1} – ${visibleHalf?8:4}</b> / 8</span><div><button data-half aria-label="翻到上一组卡牌">${icon('left',13)}</button><span class="page-dots ${visibleHalf?'page-two':''}"><i></i><i></i></span><button data-half aria-label="翻到下一组卡牌">${icon('arrow',13)}</button></div></div></section>
  <section class="home-panel supply-panel"><div class="panel-title"><div class="panel-title-text"><i class="panel-emblem">${icon('chest',23)}</i><h2>战地补给</h2></div><span class="chest-count">${p.chests.length} 个宝箱</span></div>
  <div class="supply-content"><div class="chest-orbit"></div><div class="chest-illustration">${supplyChest}</div><div class="supply-copy"><h3>${p.chests.length?'补给已送达':'胜利宝箱'}</h3><p>${p.chests.length?'打开补给，领取金币与卡牌碎片。':'赢得对战，获取金币与卡牌碎片。'}</p></div></div><button class="supply-link" data-tab="宝箱">${icon('chest',15)} 查看宝箱 ${icon('arrow',13)}</button></section></div>`
  lobbyScene=new ArenaView(main.querySelector<HTMLElement>('.hero-world')!,{mode:'lobby',arena:arena.index})
}
function closeDialog(){document.querySelector<HTMLDialogElement>('#field-dialog')?.close()}
function dialog(title:string,body:string){
  closeDialog()
  const d=document.createElement('dialog');d.id='field-dialog';d.className='field-dialog'
  d.innerHTML=`<div class="dialog-head"><h2>${title}</h2><button data-close aria-label="关闭">${icon('close',18)}</button></div>${body}`
  d.addEventListener('close',()=>d.remove(),{once:true});d.addEventListener('click',e=>{if(e.target===d|| (e.target as Element).closest('[data-close]'))d.close()})
  document.body.append(d);d.showModal()
}
function guide(){
  dialog('作战指南',`<div class="guide-lines"><h3>出牌与过桥</h3><p>先点手牌，再点战场，或直接拖动手牌部署。部队在己方半场集结，沿双桥向对岸推进。攻下一座副塔后，该路可以向前部署。</p><h3>能量与循环</h3><p>起始 ${RULES.initialEnergy} 点能量，每 ${RULES.energySeconds} 秒恢复 1 点，最多 ${RULES.energyCap} 点。出牌后从队尾依序轮转，末分钟恢复翻倍。</p><h3>如何获胜</h3><p>副塔值 1 冠，主城值 3 冠并立即结束。常规时间比较王冠，平局进入 2 分钟三倍能量加时，先破塔者胜。加时结束比较剩余塔血总和。</p><div class="guide-tip">${icon('compass',18)} 当前对手难度为「${difficulty[store.profile.settings.difficulty-1]}」，可在设置中调整。</div></div>`)
}
function showCard(id:string){
  const c=CARD_BY_ID[id],p=store.profile
  const info=c.kind==='spell'?[['半径',`${c.spell?.radius} 格`],['基础伤害',c.spell?.damage||0]]:[['基础生命',c.hp],['基础伤害',c.damage],['射程',`${c.range} 格`]]
  dialog(c.name,`<div class="detail-art">${cardArt(id)}</div><div class="detail-tags">${c.rarity} · ${c.kind==='spell'?'法术':c.kind==='building'?'建筑':c.flying?'空中部队':'地面部队'} · ${p.cardLevels[id]} 级</div><p>${c.description}</p><div class="detail-stats">${[['费用',c.cost],...info].map(([k,v])=>`<span><small>${k}</small><b>${v}</b></span>`).join('')}</div><button class="dialog-edit" data-tab="卡组">前往卡组编辑器 ${icon('arrow',15)}</button>`)
}
function launch(replay?:Replay){
  closeDialog();stopPanels();stopBattle?.()
  root.hidden=true
  const arena=replay?.options.arena??store.arenaIndex()
  const host=document.createElement('div');host.id='game-field';document.body.append(host)
  let disposed=false
  const clear=mountBattle(host,{arena,difficulty:store.profile.settings.difficulty,deck:store.deck(),levels:{...store.profile.cardLevels},settings:{...store.profile.settings},replay,
    onFinish:async s=>{const reward=store.settle({id:s.id,result:s.isDraw?'draw':s.won?'win':'loss',crowns:s.crowns[0],cardsPlayed:s.cardsPlayed,replay:s.replay,practice:s.practice});await store.flush();return reward},
    onExit:()=>{stopBattle?.();root.hidden=false;go('战斗')}})
  stopBattle=()=>{if(disposed)return;disposed=true;clear();host.remove();stopBattle=undefined}
}
async function boot(){
  if(new URLSearchParams(location.search).get('bench')==='100'){renderBenchmark(root);return}
  store=await openProfile()
  contours=atlasContours()
  root.innerHTML='<div class="atlas-paper" aria-hidden="true">'+contours+'</div><header class="global-bar"></header><main class="command-main"></main><nav class="command-nav" aria-label="游戏主菜单"></nav>'
  main=root.querySelector('main')!;top=root.querySelector('header')!;nav=root.querySelector('nav')!
  document.addEventListener('click',e=>{
    const el=(e.target as Element)?.closest<HTMLElement>('button')
    if(!el||root.hidden)return
    if(el.dataset.tab){visibleHalf=0;go(el.dataset.tab as Tab)}
    else if(el.hasAttribute('data-engage'))launch()
    else if(el.hasAttribute('data-guide'))guide()
    else if(el.dataset.card)showCard(el.dataset.card)
    else if(el.hasAttribute('data-half')){
      visibleHalf=1-visibleHalf;main.querySelector('.deck-preview')!.innerHTML=fourCards()
      main.querySelector('.num-start')!.textContent=visibleHalf?'5 – 8':'1 – 4'
      main.querySelector('.page-dots')!.classList.toggle('page-two',!!visibleHalf)
    }
  });go('战斗')
}
void boot().catch(error=>{console.error(error);root.innerHTML='<div class="boot">烽火双桥未能启动，请刷新页面重试。</div>'})
