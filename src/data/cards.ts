import type { Card, Spell, Target } from '../sim/types'

export interface ConfigCard extends Card { motif: string }
type Identity = [id: string, name: string, rarity: Card['rarity'], cost: number, arena: number, motif: string, color: string]
type Stats = [hp: number, damage: number, interval: number, range: number, speed: number, target: Target]
const colors = {
  moss:'#719749', reed:'#b3994f', clay:'#c86647', iron:'#7098a3', amber:'#e1a647',
  ice:'#79b8c2', sky:'#6fa3be', plum:'#9a79a0', ash:'#85838e', flame:'#d8854f'
}
// 格为单位，时间均以秒计。卡牌在这里完整展开，模拟器与客户端共同读取同一份配置。
function troop(identity: Identity, description: string, stats: Stats, extra: Partial<Card> = {}): ConfigCard {
  const [id,name,rarity,cost,arena,motif,color] = identity
  const [hp,damage,attackInterval,range,speed,target] = stats
  return {id,name,rarity,cost,arena,motif,model:motif,color,description,kind:'troop',
    hp,damage,attackInterval,range,speed,target,weight:1,deployTime:.65,count:1,splash:0,flying:false,...extra}
}
function building(identity: Identity, description: string, stats: Stats, lifetime: number, extra: Partial<Card> = {}): ConfigCard {
  return troop(identity,description,stats,{kind:'building',weight:100,lifetime,deployTime:.9,...extra})
}
function spell(identity: Identity, description: string, effect: Spell): ConfigCard {
  return troop(identity,description,[1,0,1,effect.radius,0,'any'],{kind:'spell', spell:effect, deployTime:0})
}

export const CARDS: ConfigCard[] = [
  troop(['sail-guard','帆盾卫','普通',3,0,'shield',colors.moss],'把风帆骨编成重盾，能替后排承受第一轮集火。',
    [710,75,1.25,.72,1.05,'ground'],{weight:2.6,abilities:[{type:'shield',hp:180}]}),
  troop(['reed-bolts','苇羽三弩','普通',3,0,'bow',colors.reed],'三名苇原弩手合射空地目标，密集阵形惧怕溅射。',
    [131,36,1.2,4.2,1.28,'any'],{count:3,weight:.72}),
  spell(['ember-vessel','赤瓷火种','稀有',4,0,'comet',colors.clay],'砸碎盛着余烬的陶胆，对圈内空地目标造成爆裂伤害。',
    {radius:2.5,damage:312}),
  troop(['moss-rider','苔角突骑','稀有',4,0,'rider',colors.moss],'骑着宽角草鹿直取建筑，跑足一段距离后发动冲撞。',
    [685,109,1.25,.85,2.15,'buildings'],{weight:2,abilities:[{type:'charge',distance:4.2,multiplier:1.9}]}),
  troop(['sedge-spears','青穗枪阵','普通',2,0,'pike',colors.reed],'四支细枪合围单个重甲目标，适合贴身解围。',
    [107,33,.94,.84,1.6,'ground'],{count:4,weight:.62}),
  troop(['lamp-moths','灯翼双蛾','普通',2,0,'moth',colors.amber],'两只悬灯蛾用萤光袭敌，能越过地面部队。',
    [137,37,1.06,1.5,1.72,'any'],{count:2,flying:true,weight:.7}),
  building(['twist-tower','绞木箭楼','普通',3,0,'spire',colors.reed],'用绞索拉紧长弓，适合布在桥后引走突骑。',
    [620,54,1.05,5.35,0,'any'],32),
  spell(['rain-chime','雨铃回响','稀有',2,0,'bell',colors.ice],'摇响蓄雨铃，一次为圈内友军回复生命，塔的回复量降低。',
    {radius:3.25,heal:290}),

  troop(['dune-fan','砂扇侍','普通',3,1,'axe',colors.amber],'以砂岩阔扇横扫前方，能处理成群地面兵。',
    [473,83,1.21,.98,1.32,'ground'],{splash:1.35,weight:1.6}),
  troop(['salt-lancer','盐镜矛士','稀有',4,1,'pike',colors.iron],'以盐晶长枪击穿厚甲；攻速慢，需要同伴掩护。',
    [568,195,1.58,1.3,1.34,'ground'],{weight:1.6}),
  troop(['jar-caravan','釉壶驮队','史诗',5,1,'ram',colors.clay],'两头驮壶兽分担伤害，靠近建筑后轮流顶撞。',
    [549,89,1.2,.9,1.57,'buildings'],{count:2,weight:2.1}),
  troop(['sun-finch','日轮铜雀','稀有',3,1,'wing',colors.amber],'黄铜圆翼拖着耀光，在高空狙击单体地面目标。',
    [280,93,1.35,3.75,1.48,'ground'],{flying:true}),
  spell(['glass-rain','碎琉星雨','普通',2,1,'spark',colors.iron],'撒出宽幅琉璃碎屑，擅长压制低血量集群。',
    {radius:3.05,damage:133}),
  spell(['ochre-bind','赭沙缚足','稀有',2,1,'mist',colors.reed],'赭沙落下时造成轻伤并降低移速和攻速。',
    {radius:3.25,damage:70,slow:.52,duration:4.2}),
  building(['echo-kiln','回声陶窑','史诗',4,1,'totem',colors.clay],'低声哨音引来一波波持枪的青穗哨兵。',
    [685,0,1,0,0,'ground'],36,{abilities:[{type:'summon',card:'sedge-spears',interval:5,count:2}]}),

  troop(['ember-ladle','铸红勺卫','普通',4,2,'shield',colors.flame],'巨勺形臂甲挡下攻势，掩护远程火力推进。',
    [1120,92,1.45,.78,.92,'ground'],{weight:3.35}),
  troop(['kiln-slinger','炉脊抛石匠','史诗',4,2,'mortar',colors.clay],'以背负式窑架远投灼石，只攻击建筑，需要近卫保护。',
    [540,166,2.19,6.75,.98,'buildings'],{splash:1.25,weight:2.5,deployTime:1.45}),
  troop(['copper-hounds','铜舌猎犬','普通',3,2,'wolf',colors.flame],'三只疾行猎犬以快攻截住落单敌军。',
    [162,44,.88,.66,2.02,'ground'],{count:3,weight:.82}),
  troop(['cinder-distiller','烬露调香师','史诗',4,2,'orb',colors.plum],'掷出烬露瓶，倒下时留下一片持续侵蚀的雾。',
    [320,81,1.53,3.6,1.16,'any'],{splash:1.05,abilities:[{type:'poisonDeath',radius:2.1,damage:31,duration:3.3}]}),
  troop(['rivet-mason','铆环砧士','稀有',5,2,'gear',colors.iron],'以铆锤重击地面精英，笨重步法容易受到牵制。',
    [980,190,1.7,.78,1.02,'ground'],{weight:3.3}),
  spell(['slag-wheel','熔轮坠印','史诗',5,2,'comet',colors.flame],'在小范围烙下熔红圆印，对密集精英造成高额伤害。',
    {radius:1.95,damage:492}),
  building(['coal-bell','锻火钟台','稀有',4,2,'bell',colors.flame],'钟槌溅起火星，专门截断成群的地面推进者。',
    [825,109,1.85,4.9,0,'ground'],35,{splash:1.6}),

  troop(['rime-fur','寒绒驮卫','稀有',5,3,'shield',colors.ice],'山口披着冰绒的驮卫，厚实霜甲承受首轮炮火。',
    [945,103,1.42,.82,.96,'ground'],{weight:3.4,abilities:[{type:'shield',hp:280}]}),
  troop(['snow-pin','凝针夜哨','普通',3,3,'bow',colors.ice],'双哨以冰晶针交错射击，兼顾地面和空中威胁。',
    [169,46,1.24,4.35,1.25,'any'],{count:2}),
  troop(['blue-kite','蓝炬纸鸢','史诗',4,3,'wing',colors.sky],'蓝焰纸鸢飞抵战线时迸出冷光，随后集中火力点射。',
    [365,89,1.2,2.95,1.45,'any'],{flying:true,abilities:[{type:'spawnBurst',radius:2.1,damage:78}]}),
  troop(['hoar-reeds','银霜苇丛','普通',3,3,'pike',colors.ice],'五名纤瘦的伏兵抱团合刺，靠数量压制慢速重兵。',
    [123,36,.93,.88,1.5,'ground'],{count:5,weight:.65}),
  spell(['still-dial','凝时霜晷','史诗',3,3,'frost',colors.ice],'霜纹合拢时冻住敌人并造成轻伤，适合配合前线爆发。',
    {radius:2.85,damage:115,freeze:3.25}),
  building(['aurora-loom','极光梭亭','稀有',3,3,'spire',colors.sky],'纺出细密光梭，尤其擅长拦截敌方飞兵。',
    [580,58,.97,5.5,0,'any'],29),

  troop(['sail-oracle','云帆唱师','史诗',4,4,'bell',colors.sky],'四面音帆传出窄域震波，为前排清理聚集的空地敌军。',
    [376,72,1.4,4.15,1.18,'any'],{splash:1.28}),
  troop(['storm-ray','电鳍浮鳐','传奇',5,4,'wing',colors.iron],'两道电鳍聚焦蓄能，擅长空对空、空对地的重击。',
    [475,176,1.74,3.1,1.42,'any'],{flying:true,weight:1.65}),
  troop(['balloon-drum','风囊鼗手','普通',3,4,'drum',colors.amber],'风囊让鼗手悬在半空，败退时鼓膜爆开。',
    [339,68,1.24,2.1,1.56,'ground'],{flying:true,abilities:[{type:'deathBurst',radius:1.85,damage:123}]}),
  troop(['rain-awl','霆锥匠','稀有',4,4,'axe',colors.iron],'锥匠加速冲向地面敌人，适合从桥后发动反推。',
    [595,104,1.27,.94,1.72,'ground'],{abilities:[{type:'charge',distance:3.8,multiplier:2.05}],weight:1.8}),
  spell(['gale-seeds','逆风荚雨','稀有',3,4,'leaf',colors.moss],'风荚炸开造成伤害，并以逆风拖慢圈内敌军。',
    {radius:2.8,damage:178,slow:.62,duration:3.1}),
  building(['seed-well','悬籽井','史诗',4,4,'well',colors.moss],'悬空的井口定时放出灯翼蛾，适合在后方积累兵力。',
    [650,0,1,0,0,'any'],37,{abilities:[{type:'summon',card:'lamp-moths',interval:4.7,count:1}]}),

  troop(['umber-cantor','黛冠咏者','传奇',5,5,'orb',colors.plum],'咏者的短距回声能穿过群阵，登场时发出第一声明咒。',
    [490,116,1.48,3.75,1.14,'any'],{splash:1.4,abilities:[{type:'spawnBurst',radius:2.15,damage:103}]}),
  troop(['dusk-hinge','暮铰重偶','史诗',6,5,'gear',colors.ash],'铰链接合的重偶只推建筑，散架后配重块震伤周围敌军。',
    [1520,151,1.62,.88,.92,'buildings'],{weight:4,abilities:[{type:'deathBurst',radius:1.8,damage:111}]}),
  troop(['violet-brood','绛羽群雏','普通',3,5,'moth',colors.plum],'四只绛色幼鸟捕捉落单目标，遇到溅射时格外脆弱。',
    [99,33,1.08,1.22,1.72,'any'],{count:4,flying:true,weight:.55}),
  troop(['thorn-mask','刺面夜行者','传奇',4,5,'axe',colors.moss],'木刺面具抵御首次交锋，短刃连续出手克制慢攻重兵。',
    [446,94,.8,.77,1.78,'ground'],{abilities:[{type:'shield',hp:125}]}),
  spell(['ink-mire','墨棘侵池','史诗',4,5,'mist',colors.plum],'墨池残留数秒，持续侵蚀停留其间的敌军。',
    {radius:2.75,damage:39,poison:57,duration:5}),
  building(['thorn-organ','棘管风琴','传奇',5,5,'thorn',colors.plum],'以棘管蓄能发射穿甲长音，适合对付单个高血量目标。',
    [850,172,1.53,5.55,0,'any'],34),
]
export const CARD_BY_ID = Object.fromEntries(CARDS.map(c=>[c.id,c])) as Record<string,ConfigCard>
export const STARTER_DECK = CARDS.filter(c=>c.arena===0).map(c=>c.id)
