/** 时间单位均为秒，间距单位为格。修改比赛规则和场地参数请从这里入手。 */
export const RULES = {
  tickRate: 20, regularSeconds: 180, doubleSeconds: 60, overtimeSeconds: 120,
  energyCap: 10, initialEnergy: 5, energySeconds: 2.8, doubleMultiplier: 2, overtimeMultiplier: 3,
  handSize: 4, deckSize: 8, mainCrowns: 3, sideCrowns: 1,
  width: 18, height: 32, riverY: 16, riverHalfWidth: 1, bridgeXs: [4.5, 13.5], bridgeHalfWidth: 1.35,
  extension: 5, edgeMargin: 0.45, deployedBuildingRadius: .78, troopRadius: .31,
  sideTower: { x: 4.5, y: 26.1, hp: 1800, damage: 62, attackInterval: .95, range: 5.6, radius: .86 },
  mainTower: { x: 9, y: 29.8, hp: 2800, damage: 80, attackInterval: .9, range: 5.8, radius: 1.1 },
  towerSpellMultiplier: .33, statGrowth: .08, maxLevel: 10, sight: 5.4,
  spawnSpacing: .76, spatialCell: 2.25, crowdPasses: 2, queryInterval: 4,
  summonLimit: 220, poisonPeriod: .5, groupRadiusScale: .84, walkThroughPadding: .06
}
