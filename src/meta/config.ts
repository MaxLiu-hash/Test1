/** 所有养成经济都使用本地虚拟资源。时间用毫秒，奖杯门槛见竞技场配置。 */
export const ECONOMY = {
  startingCoins: 100, startingShards: 4, baseLevelXp: 100,
  trophyWin: 30, trophyLoss: 18, maxReplays: 12, deckSlots: 3,
  win: { coins: 32, xp: 35 }, loss: { coins: 12, xp: 12 }, draw: { coins: 18, xp: 18 },
  // 下标是当前星级，换到下一等级须同时支付金币与同名碎片。
  upgradeCoins: [0, 60, 100, 160, 240, 340, 460, 600, 760, 940],
  upgradeShards: [0, 4, 7, 11, 16, 23, 32, 43, 56, 71],
  chests: [
    { name: '苔纹木匣', time: 20 * 60_000, coins: 50, shards: 6 },
    { name: '青铜戍匣', time: 45 * 60_000, coins: 100, shards: 10 },
    { name: '琥珀纹匣', time: 90 * 60_000, coins: 160, shards: 16 }
  ], fastUnlockMs: 5000,
  quest: [
    { id: 'battles', name: '今日巡桥', text: '完成 3 场对战', goal: 3, coins: 40, xp: 20 },
    { id: 'cards', name: '整备出阵', text: '打出 20 张卡牌', goal: 20, coins: 35, xp: 15 },
    { id: 'crowns', name: '夺下旗冠', text: '累计夺取 3 顶王冠', goal: 3, coins: 50, xp: 25 }
  ],
  achievements: [
    { id: 'wins', name: '初捷', text: '赢得第一场对局', goal: 1, coins: 80, xp: 30 },
    { id: 'crowns', name: '渡口领旗人', text: '累计夺取 30 顶王冠', goal: 30, coins: 160, xp: 80 },
    { id: 'upgrades', name: '铸盾匠', text: '累计强化 5 次卡牌', goal: 5, coins: 120, xp: 60 },
    { id: 'battles', name: '百战守桥人', text: '完成 100 场对战', goal: 100, coins: 300, xp: 180 }
  ]
} as const
