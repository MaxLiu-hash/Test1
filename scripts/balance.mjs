import { build } from 'esbuild'
import { Worker } from 'node:worker_threads'
import { createHash } from 'node:crypto'
import { availableParallelism, tmpdir } from 'node:os'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const flags=new Map()
for(let i=2;i<process.argv.length;i+=2) {
  const name=process.argv[i]
  if(!['--min','--workers','--seed','--difficulty','--out'].includes(name)||process.argv[i+1]===undefined) throw new Error('参数无效：'+name)
  flags.set(name,process.argv[i+1])
}
const int=(name,def,lo,hi)=>{
  const n=Number(flags.get(name)??def)
  if(!Number.isSafeInteger(n)||n<lo||n>hi) throw new Error(name+' 超出有效范围')
  return n
}
const min=int('--min',500,1,100000), seed=int('--seed',125009,0,0xffffffff)
const workers=int('--workers',Math.min(6,availableParallelism()),1,32), difficulty=int('--difficulty',3,1,5)
const out=path.resolve(root,flags.get('--out')||'reports')
const dir=await mkdtemp(path.join(tmpdir(),'twinbridge-balance-'))
const pool=[]
try {
  // 仅临时编译纯模拟模块，测算完全复用客户端战斗代码，无需启动网页。
  const file=path.join(dir,'worker.cjs'), cfg=path.join(dir,'config.mjs')
  await Promise.all([
    build({entryPoints:[path.join(root,'scripts/balance-worker.ts')],bundle:true,platform:'node',outfile:file,format:'cjs'}),
    build({entryPoints:[path.join(root,'src/data/index.ts')],bundle:true,platform:'node',outfile:cfg,format:'esm'})
  ])
  const {CARDS,RULES}=await import(pathToFileURL(cfg))
  const totals=CARDS.map(()=>({n:0,w:0,d:0,l:0,played:0,playedScore:0}))
  let blocks=0, ticks=0, blue=0, draws=0
  const reasons={}
  for(let i=0;i<workers;i++)pool.push(new Worker(file))
  const dispatch=(w,block)=>new Promise((resolve,reject)=>{
    const onError=e=>{w.off('message',done);reject(e)}
    const done=result=>{w.off('error',onError);resolve(result)}
    w.once('error',onError); w.once('message',done)
    w.postMessage({block,seed,difficulty})
  })
  // 仅汇总达到覆盖目标所需的连续区块，结果不受线程数及线程完成先后影响。
  let least=0
  while(least<min) {
    const batch=await Promise.all(pool.map((w,i)=>dispatch(w,blocks+i)))
    for(const r of batch) {
      for(let i=0;i<totals.length;i++) for(const key of Object.keys(totals[i]))totals[i][key]+=r.stats[i][key]
      blocks++; ticks+=r.ticks; blue+=r.blue; draws+=r.draws
      for(const [k,n] of Object.entries(r.reasons))reasons[k]=(reasons[k]||0)+n
      least=Math.min(...totals.map(s=>s.played))
      if(least>=min)break
    }
    if(blocks%12===0 || least>=min)console.log('已完成',blocks*10,'局；每张卡至少实际打出',least,'局 /',min)
  }
  const games=blocks*10
  const rows=totals.map((s,i)=>({...s,c:CARDS[i],rate:(s.w+s.d*.5)/s.n})).sort((a,b)=>b.rate-a.rate||a.c.id.localeCompare(b.c.id,'en'))
  const pct=n=>(100*n).toFixed(2)+'%'
  const csv=['排名,卡牌ID,卡牌名,稀有度,费用,入组局数,胜,平,负,计分胜率,实际打出局数,打出局计分胜率',
    ...rows.map((r,i)=>[i+1,r.c.id,r.c.name,r.c.rarity,r.c.cost,r.n,r.w,r.d,r.l,pct(r.rate),r.played,pct(r.playedScore/r.played)].join(','))].join('\n')+'\n'
  function adjustment(c,strong){
    const factor=strong?.95:1.05
    const change=(label,v,minStep=1)=>label+'从 '+v+' 试调至 '+(Math.round(v*factor/minStep)*minStep).toFixed(minStep<1?2:0)
    if(c.spell) {
      if(c.spell.heal)return change('治疗量',c.spell.heal)
      if(c.spell.freeze)return change('冻结秒数',c.spell.freeze,.05)
      if(c.spell.poison)return change('毒雾强度',c.spell.poison)
      return change('直接伤害',c.spell.damage)
    }
    if(c.abilities?.some(a=>a.type==='summon'))return change('建筑寿命（秒）',c.lifetime)
    if(c.target==='buildings')return change('对建筑单击伤害',c.damage)
    if(c.kind==='building')return change('建筑生命',c.hp)
    return c.hp>=600?change('单体生命',c.hp):change('单体伤害',c.damage)
  }
  const table=(rs,strong)=>['|卡牌|费用|胜 / 平 / 负|计分胜率|单项调整提案|','|---|---:|---:|---:|---|',
    ...rs.map(r=>'|'+[r.c.name,r.c.cost,[r.w,r.d,r.l].join(' / '),pct(r.rate),adjustment(r.c,strong)].join('|')+'|')].join('\n')
  const reasonName={main:'主城倒塌',crowns:'常规时间王冠领先',sudden:'加时先破塔',hp:'剩余塔血',draw:'完全平局'}
  const hash=createHash('sha256')
  for(const sub of ['src/data','src/sim','src/ai','scripts']) {
    const names=(await readdir(path.join(root,sub))).filter(n=>n.endsWith('.ts') || n==='balance.mjs').sort()
    for(const name of names) hash.update(sub+'/'+name+'\n').update(await readFile(path.join(root,sub,name)))
  }
  const fingerprint=hash.digest('hex')
  const report=[
    '# 《烽火双桥》平衡实测','',
    '本次完成 **'+games.toLocaleString('zh-CN')+' 局** 等级 1、难度 '+difficulty+' 的 AI 对战。每张卡入组 '+rows[0].n+' 局，实际打出至少 '+least+' 局。完整 40 张卡的明细见同目录 `balance.csv`。','',
    '## 测试方法','','模拟、配置、AI 与测算脚本的 SHA-256 指纹为 `'+fingerprint+'`。','',
    '- 随机种子 '+seed+'，每块 10 局。40 张卡按部队、法术、建筑分层洗牌，组成五套互不重叠的八卡组。五组沿环配对，每一配对交换双方，再跑一局。镜像保留卡序、战斗种子和牌组对应的 AI 随机种子。',
    '- 每局完整运行正式 20 Hz 战斗模拟至结算，不缩短时钟，不给 AI 额外资源。计分胜率为（胜场 + 0.5 × 平场）÷ 入组局数。排名使用入组胜率，以避免只观察已打出卡牌引入的局势选择偏差。',
    '- 「实际打出局数」按对局去重。同一张卡在一局使用十次仍计一局。镜像配对和同组卡牌的结果有关联，排名体现当前 AI、卡组搭配与版本规则。小幅差距需要不同种子复核。','',
    '## 对局概况','',
    '蓝方胜 '+blue+' 局，红方胜 '+(games-blue-draws)+' 局，平 '+draws+' 局。平均每局 '+(ticks/RULES.tickRate/games).toFixed(1)+' 秒。'+Object.entries(reasons).map(([k,v])=>reasonName[k]+' '+v+' 局').join('，')+'。','',
    '## 入组胜率最高五张','',table(rows.slice(0,5),true),'',
    '## 入组胜率最低五张','',table([...rows.slice(-5)].reverse(),false),'',
    '## 复测办法','',
    '每次只应用表中一项提案，保留同种子对照组并换至少三个种子复测；同时检查该卡对空、群体清场和推进时的交互。上述调整尚未写入默认数值，本报告描述本次实测的配置。','',
    '`npm run balance -- --min '+min+' --seed '+seed+' --difficulty '+difficulty+'`',''
  ].join('\n')
  await mkdir(out,{recursive:true})
  await Promise.all([writeFile(path.join(out,'balance.csv'),'\ufeff'+csv),writeFile(path.join(out,'BALANCE.md'),report)])
  console.log('输出目录',out)
} finally {
  await Promise.all(pool.map(w=>w.terminate()))
  await rm(dir,{recursive:true,force:true})
}
