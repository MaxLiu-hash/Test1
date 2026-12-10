import { STARTER_DECK } from './cards'

export interface Arena {
  id: string; index: number; name: string; region: string; trophies: number; deck: string[]
  colors: {grass: string; water: string; stone: string; accent: string; sky: string}
  musicRoot: number; description: string
}
/** 同一地图坐标允许跨场景复用回放。地域配置控制灯光、地貌、对手卡组和乐调。 */
export const ARENAS: Arena[] = [
  {id:'moss-meadow',index:0,name:'苍苔哨境',region:'草原',trophies:0,musicRoot:196,
    description:'双桥跨过苔川，风帆哨塔守望着草甸深处。',
    colors:{grass:'#74964b',water:'#497f85',stone:'#8b9380',accent:'#dcc584',sky:'#a2b3a0'},deck:[...STARTER_DECK]},
  {id:'ochre-sanctum',index:1,name:'砂镜祭庭',region:'沙漠神殿',trophies:120,musicRoot:164.81,
    description:'琥珀石阶下，陶壶驮队沿干谷抵达双桥。',
    colors:{grass:'#c39a5b',water:'#679393',stone:'#c5a778',accent:'#ecca76',sky:'#c6a98c'},
    deck:['jar-caravan','dune-fan','sun-finch','salt-lancer','glass-rain','echo-kiln','reed-bolts','ochre-bind']},
  {id:'slag-keep',index:2,name:'红砧隘堡',region:'熔岩堡垒',trophies:300,musicRoot:146.83,
    description:'赤流穿过锻炉，桥栓映着未冷的铁光。',
    colors:{grass:'#765445',water:'#cd6334',stone:'#5f5859',accent:'#f1a14c',sky:'#99776d'},
    deck:['ember-ladle','kiln-slinger','copper-hounds','cinder-distiller','coal-bell','slag-wheel','reed-bolts','rivet-mason']},
  {id:'frost-watch',index:3,name:'夜雪梭城',region:'冰雪夜城',trophies:550,musicRoot:220,
    description:'雪花掠过深蓝夜空，极光织亭仍然亮着。',
    colors:{grass:'#a6c0c6',water:'#587b9e',stone:'#859bb6',accent:'#a2e7e1',sky:'#253653'},
    deck:['rime-fur','snow-pin','hoar-reeds','blue-kite','still-dial','aurora-loom','moss-rider','glass-rain']},
  {id:'drift-isles',index:4,name:'垂云渡屿',region:'天空浮岛',trophies:850,musicRoot:246.94,
    description:'旧渡桥连着悬空岛岸，云帆在浮石间升起。',
    colors:{grass:'#87af7d',water:'#93c4d4',stone:'#a3aaaa',accent:'#f2c57f',sky:'#abcbd5'},
    deck:['storm-ray','sail-oracle','rain-awl','balloon-drum','gale-seeds','seed-well','sail-guard','sedge-spears']},
  {id:'thorn-court',index:5,name:'暮棘王庭',region:'暗影王庭',trophies:1200,musicRoot:130.81,
    description:'黑棘篱垣深处，古老的风琴再次鸣响。',
    colors:{grass:'#666479',water:'#72688f',stone:'#797889',accent:'#b99cc8',sky:'#514a67'},
    deck:['dusk-hinge','umber-cantor','violet-brood','thorn-mask','ink-mire','thorn-organ','snow-pin','glass-rain']},
]
