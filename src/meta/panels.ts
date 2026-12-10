import { ARENAS, CARD_BY_ID, CARDS } from '../data'
import { RULES } from '../sim/rules'
import type { Card } from '../sim/types'
import { cardArt } from '../ui/art'
import { ECONOMY as E } from './config'
import { levelCost, type ProfileStore, type Settings } from './profile'
import './meta.css'

export type MetaTab = '卡组'|'竞技场之路'|'任务'|'设置'|'宝箱'
export interface MetaHooks {onChange?:()=>void;onReplay?:(data:unknown)=>void}
const num=(n:number)=>n.toLocaleString('zh-CN')
const html=(s:string)=>s.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!))
const lex={troop:'部队',spell:'法术',building:'建筑'} as const
const icons:Record<string,string>={
  card:'<rect x="4" y="4" width="12" height="16" rx="2"/><path d="m16 6 3 1 1 13-3 1M8 12l2-3 2 3-2 3Z"/>',
  road:'<path d="m3 18 5-12 6 3 5-3 2 12-7 3-6-3ZM8 6v12m6-9v12"/>',
  quest:'<path d="M5 4h13v13l-6.5 4L5 17Zm3 7 2.5 3 4-6"/>',
  settings:'<path d="M3 6h9m5 0h4M3 12h3m5 0h10M3 18h10m5 0h3"/><circle cx="14.5" cy="6" r="2.5"/><circle cx="8.5" cy="12" r="2.5"/><circle cx="15.5" cy="18" r="2.5"/>',
  chest:'<path d="M3 12V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm0-1h18M7 4v16m10-16v16"/><rect x="10" y="10" width="4" height="4" rx="1"/>',
  crown:'<path d="m3 7 5 4 4-7 4 7 5-4-2 11H5Zm3 14h12"/>',time:'<circle cx="12" cy="12" r="9"/><path d="M12 6v7l4 2"/>'
}
function glyph(id:string){return '<svg aria-hidden="true" class="m-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">'+icons[id]+'</svg>'}
const titles:Record<MetaTab,[string,string,string]>={
  卡组:['card','出征卡组','编排八张卡牌，带入下一场战斗。'],
  竞技场之路:['road','竞技场之路','夺取奖杯，解锁新的战场与卡牌。'],
  任务:['quest','任务手册','领取战斗记录中的金币与经验。'],
  设置:['settings','游戏设置','调整声音、显示和对手难度。'],
  宝箱:['chest','战利宝箱','解开封印，领取金币和卡牌碎片。']
}
function clock(ms:number) {
  const s=Math.max(0,Math.ceil(ms/1000))
  return Math.floor(s/60)+' 分 '+String(s%60).padStart(2,'0')+' 秒'
}
function cardTile(id:string,level:number,mode:string,body:string,chosen=false) {
  const c=CARD_BY_ID[id]
  const state = (level?'':'m-locked ')+(chosen?'m-picked':'')
  return `<button class="m-tile ${state}" style="--card-color:${c.color}" data-act="${mode}" data-value="${id}"
      aria-pressed="${chosen}" aria-label="${c.name}，${c.cost} 能量，${level?'等级 '+level:'未解锁'}">
    <span class="m-art">${cardArt(id)}</span><i class="m-price">${c.cost}</i>
    <strong>${c.name}</strong><small>${body}</small>
  </button>`
}
function button(action:string,label:string,value='',disabled=false,primary=false) {
  return '<button type="button" class="m-btn '+(primary?'m-primary':'')+'" data-act="'+action+'" data-value="'+html(value)+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
}
function chip(action:string,value:string,label:string,on:boolean) {
  return `<button class="${on?'is-on':''}" data-act="${action}" data-value="${html(value)}" aria-pressed="${on}">${label}</button>`
}
function statistics(c:Card,level:number) {
  const scale=1+(Math.max(level,1)-1)*RULES.statGrowth
  const stats:[string,string|number][]=[]
  if(c.spell) {
    stats.push(['作用半径',c.spell.radius+' 格'])
    if(c.spell.damage)stats.push(['伤害',Math.round(c.spell.damage*scale)])
    if(c.spell.heal)stats.push(['治疗',Math.round(c.spell.heal*scale)])
    if(c.spell.poison)stats.push(['毒雾强度',Math.round(c.spell.poison*scale)])
    if(c.spell.duration||c.spell.freeze)stats.push(['持续',(c.spell.duration||c.spell.freeze)+' 秒'])
  } else {
    stats.push(['单体生命',Math.round(c.hp*scale)],['单次伤害',Math.round(c.damage*scale)],['数量',c.count],['射程',c.range+' 格'],['攻击间隔',c.attackInterval+' 秒'],['目标',({air:'空中',ground:'地面',any:'空地',buildings:'建筑'}[c.target])])
  }
  return '<dl class="m-stats">'+stats.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'
}
function badge(s:string) {return '<span class="m-badge">'+s+'</span>'}

export function renderMeta(host:HTMLElement,tab:MetaTab,store:ProfileStore,hooks:MetaHooks={}) {
  const p=store.profile,root=document.createElement('section')
  root.className='meta-page';host.replaceChildren(root)
  let timer:ReturnType<typeof setTimeout>|undefined
  let slot:number|null=null,selected:string|null=null,filter='全部',taskTab:'quest'|'achievements'='quest',notice=''

  function decks() {
    const deck = store.deck()
    const equipped = deck.map((id,i) => cardTile(id, p.cardLevels[id], 'slot', '等级 '+p.cardLevels[id], slot===i))
    const card = selected ? CARD_BY_ID[selected] : null
    let detail = ''
    if (card) {
      const level = p.cardLevels[card.id] || 0
      const cost = levelCost(level)
      const inDeck = deck.includes(card.id)
      const canPay = cost && p.coins >= cost.coins && p.shards[card.id] >= cost.shards
      let equip = inDeck ? badge('已在出征卡组') : level ? badge('先选上方要替换的卡位') : ''
      if (slot!==null && level && deck[slot]!==card.id) {
        equip = button('equip', (inDeck?'交换顺位 · ':'替换 · ')+CARD_BY_ID[deck[slot]].name, card.id, false, true)
      }
      const progress = level ? `等级 ${level}　·　碎片 ${p.shards[card.id]||0}` : `解锁条件　${ARENAS[card.arena].trophies} 奖杯`
      const upgrade = level && cost ? button('upgrade', `强化 · ${cost.coins} 金币 / ${cost.shards} 碎片`, card.id, !canPay) : ''
      detail = `<section class="m-detail" aria-label="卡牌详情">
        <div class="m-detail-art" style="--card-color:${card.color}">${cardArt(card.id)}</div>
        <div class="m-detail-info">${badge(card.rarity+' · '+lex[card.kind])}
          <h3>${card.name}</h3><p>${card.description}</p><small>${progress}</small>
        </div>
        ${statistics(card,level)}
        <div class="m-actions">${equip}${upgrade}${button('close','收起')}</div>
      </section>`
    }
    const collection = CARDS.filter(c => filter==='全部' || (filter==='已解锁' ? p.cardLevels[c.id] : lex[c.kind]===filter))
    const tabs = p.decks.map((_,i) => chip('deck', String(i), ['先锋编队','远征编队','守备编队'][i], p.activeDeck===i))
    const filters = ['全部','已解锁','部队','法术','建筑'].map(v => chip('filter',v,v,v===filter))
    const tiles = collection.map(c => {
      const level = p.cardLevels[c.id]
      const caption = level ? `${c.rarity} · 等级 ${level}` : `需 ${ARENAS[c.arena].trophies} 杯`
      return cardTile(c.id,level,'card',caption,c.id===selected)
    })
    const hint = slot===null ? '点选出征卡位，再从收藏中选卡替换或交换顺位。' : `正在编辑第 ${slot+1} 位 · 从下方收藏中选卡。`
    return `<div class="m-bar">
      <div class="m-segments m-deck-select" role="group" aria-label="出征卡组选择">${tabs.join('')}</div>
      <span class="m-kpi">平均能量 <b>${store.avgCost().toFixed(1)}</b></span>
    </div>
    <div class="m-grid m-equipped">${equipped.join('')}</div>
    <p class="m-hint">${hint}</p>${detail}
    <div class="m-section"><h3>卡牌收藏</h3><span>${Object.keys(p.cardLevels).length} / ${CARDS.length}</span></div>
    <div class="m-filters">${filters.join('')}</div>
    <div class="m-grid">${tiles.join('')}</div>`
  }
  function road() {
    const next = ARENAS.find(a=>a.trophies>p.bestTrophies)
    const milestones = ARENAS.map(a => {
      const unlocked = a.index<=store.unlockedArena()
      const selected = p.arena===a.index
      const choose = button('arena', selected?'当前战场':unlocked?'选作战场':'尚未解锁', String(a.index), !unlocked||selected)
      const cards = CARDS.filter(c=>c.arena===a.index).map(c=>c.name)
      return `<article class="m-way ${unlocked?'m-open':''}" style="--tint:${a.colors.accent}">
        <div class="m-mile">${a.trophies} 杯</div>
        <div class="m-way-panel"><small>${a.region}</small><h3>${a.name}</h3>
          <p>${cards.join('、')}</p><div class="m-actions">${choose}</div>
        </div>
      </article>`
    })
    return `<div class="m-summary">
      ${glyph('crown')}<div><small>当前奖杯</small><strong>${num(p.trophies)}</strong></div>
      <aside>历史最高 <b>${num(p.bestTrophies)}</b><br>
        ${next?'距下一站还差 '+num(next.trophies-p.bestTrophies)+' 杯':'已抵达最终战场'}</aside>
    </div><div class="m-route">${milestones.join('')}</div>`
  }
  function tasks() {
    const daily = taskTab==='quest'
    const counts = daily?p.daily.totals:p.totals
    const claimed = daily?p.daily.claimed:p.achievements
    const startXp = E.baseLevelXp * (p.level-1) * p.level / 2
    const needed = E.baseLevelXp * p.level
    const level = `<div class="m-summary m-level">
      ${glyph('crown')}<div><small>指挥官等级</small><strong>${p.level}</strong></div>
      <div class="m-level-xp"><span>升至 ${p.level+1} 级</span>
        <progress aria-label="升级经验" value="${p.xp-startXp}" max="${needed}"></progress>
        <small>${p.xp-startXp} / ${needed} 经验</small></div>
    </div>`
    const rows = E[taskTab].map(task => {
      const got = claimed.includes(task.id)
      const count = Math.min(task.goal, counts[task.id])
      const claim = button('claim',got?'已领取':'领取',task.id,got||count<task.goal,!got&&count>=task.goal)
      return `<article class="m-row">
        <div class="m-medal">${glyph(daily?'quest':'crown')}</div>
        <div class="m-row-body"><h3>${task.name}</h3><p>${task.text} · ${count} / ${task.goal}</p>
          <progress aria-label="${task.name}" value="${count}" max="${task.goal}"></progress>
          <small>${task.coins} 金币 · ${task.xp} 经验</small>
        </div>${claim}
      </article>`
    })
    return `${level}<div class="m-bar">
      <div class="m-segments">${chip('category','quest','每日任务',daily)}${chip('category','achievements','永久成就',!daily)}</div>
      <span class="m-hint">${daily?'本地零点刷新':'累计进度'}</span>
    </div><div class="m-list">${rows.join('')}</div>`
  }
  function chests() {
    const now = Date.now()
    const busy = p.chests.some(c=>c.readyAt>now)
    if(!p.chests.length) return `<div class="m-empty">${glyph('chest')}<h3>还没有战利宝箱</h3><p>在对战中获胜，即可带回一只宝箱。</p></div>`
    const rows = p.chests.map(c => {
      const def = E.chests[c.tier]
      const ready = c.readyAt>0 && c.readyAt<=now
      const status = ready ? '封印已解开' : c.readyAt
        ? `<span data-until="${c.readyAt}">${clock(c.readyAt-now)}</span>`
        : '解封耗时 '+(p.settings.debug?'5 秒':def.time/60000+' 分钟')
      const action = ready ? button('openChest','开启',c.id,false,true)
        : button('startChest',c.readyAt?'解封中':busy?'待解封':'解封',c.id,busy||!!c.readyAt)
      return `<article class="m-row">
        <div class="m-medal">${glyph('chest')}</div>
        <div class="m-row-body"><h3>${def.name}</h3><p>${status}</p><small>${def.coins} 金币 · ${def.shards} 碎片</small></div>
        ${action}
      </article>`
    })
    return `<div class="m-list">${rows.join('')}</div>`
  }
  function settings() {
    const toggles:[keyof Settings,string,string][]=[['sound','战斗音效','出牌、命中和建筑倒塌时的合成音效'],['music','竞技场音乐','随战场变化的环境旋律'],['damageNumbers','伤害数字','在受击目标上方显示数值'],['debug','开发模式','显示调试工具，宝箱解封缩短为 5 秒']]
    const switches = toggles.map(([key,name,desc]) => `<div class="m-row">
      <div class="m-row-body"><h3>${name}</h3><p>${desc}</p></div>
      <button type="button" role="switch" aria-checked="${p.settings[key]}" aria-label="${name}"
        class="m-switch" data-act="toggle" data-value="${key}"><span></span></button>
    </div>`)
    const difficulties = ['见习','巡卫','精锐','统领','宗师'].map((s,i) =>
      `<option value="${i+1}" ${p.settings.difficulty===i+1?'selected':''}>${['一','二','三','四','五'][i]}级 · ${s}</option>`)
    const replays = p.replays.map((r,i) => `<div class="m-row">
      <div class="m-row-body"><h3>${({win:'胜利',loss:'落败',draw:'平局'}[r.result]||'战斗记录')}</h3>
        <p>${new Date(r.at).toLocaleString('zh-CN')}</p></div>
      ${button('replay','观看回放',String(i),!hooks.onReplay)}
    </div>`)
    return `<section class="m-list">${switches.join('')}
      <div class="m-row m-diff"><div class="m-row-body"><h3>对手难度</h3><p>下场对局生效</p></div>
        <select data-change="difficulty" aria-label="对手难度">${difficulties.join('')}</select></div>
    </section>
    <div class="m-section"><h3>近期回放</h3><span>最多 ${E.maxReplays} 场</span></div>
    <div class="m-list">${replays.join('')||'<p class="m-empty">完成一场对战后，可在此重看。</p>'}</div>`
  }
  function draw(){
    store.renewDay()
    const [icon,title,desc]=titles[tab],inner=tab==='卡组'?decks():tab==='竞技场之路'?road():tab==='任务'?tasks():tab==='宝箱'?chests():settings()
    root.innerHTML='<header class="m-heading"><div class="m-head-icon">'+glyph(icon)+'</div><div><h2>'+title+'</h2><p>'+desc+'</p></div></header>'+(notice?'<div role="status" class="m-notice">'+notice+'</div>':'')+(store.saveError?'<p role="alert" class="m-notice">当前浏览器未能保存进度，请检查可用存储空间。</p>':'')+inner
  }
  root.addEventListener('click',event=>{
    const btn=(event.target as Element).closest<HTMLButtonElement>('button[data-act]')
    if(!btn||btn.disabled)return
    const a=btn.dataset.act,v=btn.dataset.value||''
    notice=''
    if(a==='deck'){store.setDeckSlot(+v);slot=null;selected=null}
    else if(a==='slot'){slot=store.deck().indexOf(v);selected=v}
    else if(a==='card'){selected=v; if(slot===null&&store.deck().includes(v)) slot=store.deck().indexOf(v)}
    else if(a==='close')selected=null
    else if(a==='filter')filter=v
    else if(a==='equip'&&slot!==null){if(store.replaceCard(slot,v)){notice='已替换出征卡牌';slot=null;selected=null}}
    else if(a==='upgrade'){if(store.upgrade(v))notice=CARD_BY_ID[v].name+' 已升至 '+p.cardLevels[v]+' 级'}
    else if(a==='arena'){if(store.chooseArena(+v))notice='已选定 '+ARENAS[+v].name}
    else if(a==='category')taskTab=v==='quest'?'quest':'achievements'
    else if(a==='claim'){if(store.claim(taskTab,v))notice='奖励已领取'}
    else if(a==='startChest'){if(store.startChest(v))notice='宝箱开始解封'}
    else if(a==='openChest'){
      const loot=store.openChest(v)
      if(loot)notice='获得 '+loot.coins+' 金币 · '+Object.entries(loot.drops).map(([id,n])=>CARD_BY_ID[id].name+'碎片 ×'+n).join('、')
    }
    else if(a==='toggle'){const k=v as 'sound'|'music'|'damageNumbers'|'debug';store.setSetting(k,!p.settings[k])}
    else if(a==='replay'){const r=p.replays[+v];if(r)hooks.onReplay?.(r.data);return}
    draw();hooks.onChange?.()
    if(event.detail===0){
      const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-act]'))
      buttons.find(b=>!b.disabled && b.dataset.act===a && (b.dataset.value||'')===v)?.focus({preventScroll:true})
    }
    if(a==='card')root.querySelector('.m-detail')?.scrollIntoView({block:'nearest'})
  })
  root.addEventListener('change',e=>{
    const select=e.target as HTMLSelectElement
    if(select.dataset.change==='difficulty'){store.setSetting('difficulty',+select.value);hooks.onChange?.()}
  })
  draw()
  if(tab==='宝箱'||tab==='任务') {
    function refresh() {
      if(!root.isConnected)return
      if(tab==='任务'){const day=p.daily.day;store.renewDay();if(day!==p.daily.day)draw()}
      else for(const el of Array.from(root.querySelectorAll<HTMLElement>('[data-until]'))) {
        const ms=Number(el.dataset.until)-Date.now()
        if(ms<=0){draw();break}el.textContent=clock(ms)
      }
      timer=setTimeout(refresh,tab==='任务'?10000:750)
    }
    timer=setTimeout(refresh,750)
  }
  return () => {
    clearTimeout(timer)
    root.remove()
  }
}
