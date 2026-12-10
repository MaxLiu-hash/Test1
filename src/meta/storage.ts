const KEY = 'twinbridge.profile.v1'

interface Envelope { savedAt:number; value:unknown }
function openDB():Promise<IDBDatabase> {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open('twinbridge', 1)
    const timer = setTimeout(() => reject(new Error('存档打开超时')), 1800)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('profiles')) req.result.createObjectStore('profiles')
    }
    req.onblocked = req.onerror = () => { clearTimeout(timer); reject(new Error('存档被占用')) }
    req.onsuccess = () => { clearTimeout(timer); resolve(req.result) }
  })
}
function readDB(db:IDBDatabase):Promise<Envelope|undefined> {
  return new Promise((resolve,reject) => {
    const req = db.transaction('profiles').objectStore('profiles').get(KEY)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
function writeDB(db:IDBDatabase,value:Envelope):Promise<void> {
  return new Promise((resolve,reject) => {
    const tx = db.transaction('profiles','readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = tx.onerror = () => reject(tx.error)
    tx.objectStore('profiles').put(value,KEY)
  })
}
export interface Persistence {
  value?:unknown
  save:(profile:unknown)=>Promise<void>
}
/** 任一存储后端不可用时读取另一份。恢复 IndexedDB 后取时间较新的快照。 */
export async function persistence():Promise<Persistence> {
  let fallback:Envelope|undefined, primary:Envelope|undefined, db:IDBDatabase|undefined
  try { fallback = JSON.parse(localStorage.getItem(KEY) || 'null') || undefined } catch { /* 隐私模式 */ }
  try { db = await openDB(); primary = await readDB(db) } catch { db?.close(); db = undefined }
  const newest = (fallback?.savedAt ?? -1) > (primary?.savedAt ?? -1) ? fallback : primary
  let lastTime = newest?.savedAt ?? 0
  return {
    value: newest?.value,
    async save(value) {
      lastTime = Math.max(Date.now(),lastTime + 1)
      const snapshot = { savedAt:lastTime,value }
      if (db) {
        try { await writeDB(db,snapshot); return } catch { db.close(); db = undefined }
      }
      localStorage.setItem(KEY,JSON.stringify(snapshot))
    }
  }
}
