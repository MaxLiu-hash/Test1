/** 难度只改变思考间隔、留费、部署精度与战术判断；双方资源规则一致。 */
export const OPPONENTS = [
  {name:'见习守桥人', thinkTicks:32, jitter:12, reserve:1, rally:6.6, insight:.42, noise:2.1, error:1.25},
  {name:'苔川斥候', thinkTicks:25, jitter:9, reserve:1.5, rally:7.2, insight:.62, noise:1.45, error:.92},
  {name:'巡桥队长', thinkTicks:18, jitter:7, reserve:2, rally:7.9, insight:.83, noise:.91, error:.62},
  {name:'渡口将领', thinkTicks:13, jitter:5, reserve:2.4, rally:8.5, insight:1.03, noise:.59, error:.4},
  {name:'双桥掌旗使', thinkTicks:9, jitter:4, reserve:2.8, rally:8.9, insight:1.18, noise:.33, error:.22}
]
