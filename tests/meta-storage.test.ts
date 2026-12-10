import { afterEach, expect, it, vi } from 'vitest'
import { openProfile } from '../src/meta/profile'

afterEach(()=>vi.unstubAllGlobals())

it('IndexedDB 不可用时，刷新后可从 localStorage 恢复',async()=>{
  const records=new Map<string,string>()
  vi.stubGlobal('indexedDB',undefined)
  vi.stubGlobal('localStorage',{
    getItem:(key:string)=>records.get(key)??null,
    setItem:(key:string,value:string)=>records.set(key,value)
  })
  const first=await openProfile()
  first.setSetting('music',false)
  first.settle({id:'round-one',result:'win',crowns:2,cardsPlayed:18})
  await first.flush()
  expect(first.saveError).toBe(false)
  const restored=await openProfile()
  expect(restored.profile.settings.music).toBe(false)
  expect(restored.profile.trophies).toBe(30)
  expect(restored.profile.chests).toHaveLength(1)
  expect(restored.settle({id:'round-one',result:'win',crowns:2,cardsPlayed:18}).coins).toBe(0)
})

it('两个存储后端均不可用时仍可对战，公开存档失败状态',async()=>{
  vi.stubGlobal('indexedDB',undefined)
  vi.stubGlobal('localStorage',undefined)
  const store=await openProfile()
  store.settle({id:'offline',result:'draw',crowns:1,cardsPlayed:6})
  await store.flush()
  expect(store.saveError).toBe(true)
  expect(store.profile.totals.battles).toBe(1)
})
