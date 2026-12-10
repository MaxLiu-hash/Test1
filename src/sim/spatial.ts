import { RULES as R } from './rules'
import type { Entity } from './types'

/** 可重用格桶，仅用于单位推挤；格内对象按出生序排列，保证遍历次序稳定。 */
export class CrowdGrid {
  private readonly cols = Math.ceil(R.width / R.spatialCell)
  private readonly rows = Math.ceil(R.height / R.spatialCell)
  private readonly buckets: Entity[][] = Array.from({length: this.cols * this.rows}, () => [])
  private readonly touched: Entity[][] = []
  build(entities: Entity[]) {
    for (const b of this.touched) b.length = 0
    this.touched.length = 0
    for (const unit of entities) {
      if (unit.hp <= 0 || unit.kind !== 'troop') continue
      const i = Math.floor(unit.y / R.spatialCell) * this.cols + Math.floor(unit.x / R.spatialCell)
      const b = this.buckets[i]
      if (b.length === 0) this.touched.push(b)
      b.push(unit)
    }
  }
  pairs(visit: (a: Entity,b: Entity) => void) {
    for (const b of this.touched) {
      // 推挤时单位位置会更新，格索引必须取建桶时的位置。
      const index = this.indices.get(b)!
      const col = index % this.cols
      const row = Math.floor(index / this.cols)
      for (let i = 0; i < b.length; i++) {
        const a = b[i]
        for (let j = i + 1; j < b.length; j++) visit(a,b[j])
        if (col + 1 < this.cols) for (const n of this.buckets[index + 1]) visit(a,n)
        if (row + 1 < this.rows) {
          if (col > 0) for (const n of this.buckets[index + this.cols - 1]) visit(a,n)
          for (const n of this.buckets[index + this.cols]) visit(a,n)
          if (col + 1 < this.cols) for (const n of this.buckets[index + this.cols + 1]) visit(a,n)
        }
      }
    }
  }
  private readonly indices = new Map(this.buckets.map((b,i) => [b,i]))
}
