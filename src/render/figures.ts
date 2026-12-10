import * as T from 'three'
import type { Card,Entity } from '../sim/types'
import { CARD_BY_ID } from '../data'
import { Sculpture as S } from './geometry'

const V = new T.Vector3(),scale = new T.Vector3(),quat = new T.Quaternion()
const euler = new T.Euler(),mat = new T.Matrix4(),col=new T.Color()
const identity=new T.Quaternion()
export function figure(c:Card,side:number) {
  const s=new S(), team=side?'#db7158':'#49ae9a', armor=c.color,trim='#e6c37d',steel='#bbc8b9'
  if(c.kind==='building') {
    s.frustum(0,.11,0,.63,.62,.22,6,'#737e75')
    s.frustum(0,.45,0,.52,.45,.64,6,'#c6b28a')
    s.frustum(0,.82,0,.56,.55,.16,6,team)
    s.frustum(0,1.02,0,.48,.32,.34,4,armor,Math.PI/4)
    if(c.model==='spire') {
      s.box(0,1.3,0,.19,.2,.78,'#755c48');s.box(0,1.3,.14,.82,.08,.13,trim)
    } else {
      s.gem(0,1.35,0,.31,.42,.3,trim);s.frustum(0,1.65,0,.15,.03,.26,5,armor)
    }
  } else if(c.flying) {
    s.gem(0,.47,0,.23,.21,.48,armor);s.gem(0,.52,.28,.17,.19,.19,trim)
    for(const a of [-1,1]) {
      s.tri([a*.06,.5,.29],[a*.83,.86,-.09],[a*.48,.59,-.35],team)
      s.tri([a*.06,.5,.29],[a*.48,.59,-.35],[a*.08,.38,-.24],armor)
      s.tri([a*.09,.39,-.17],[a*.38,.53,-.53],[a*.11,.44,-.49],trim)
    }
    if(c.model==='drum') s.gem(0,.88,-.08,.37,.47,.38,team)
  } else if(['ram','rider','wolf','mortar'].includes(c.model)) {
    const cart=c.model==='mortar'
    s.gem(0,.42,-.03,.32,.28,.53,armor)
    for(const a of [-1,1])for(const k of [-1,1])
      s.frustum(a*.21,.22,k*.26,.09,.105,.39,5,cart?'#6d5745':'#765f4a')
    if(cart) {
      s.box(0,.67,.13,.27,.28,.77,'#6c7070',0,-.29);s.box(0,.75,.47,.34,.32,.13,'#9daca6')
    } else {
      s.gem(0,.69,.35,.20,.24,.26,c.model==='wolf'?armor:'#ac8761')
      s.gem(0,.62,.52,.15,.11,.17,'#7a6953')
      for(const a of [-1,1])s.frustum(a*.14,.89,.34,.056,.018,.31,5,trim)
      if(c.model==='rider'){s.gem(0,.88,-.05,.2,.28,.2,team);s.gem(0,1.17,-.05,.15,.17,.15,trim)}
    }
    s.box(0,.53,-.13,.67,.14,.32,team)
  } else {
    const heavy=c.weight>=2.4,k=heavy?1.18:1
    s.box(-.117,.18,0,.146,.32,.19,'#615a4b');s.box(.117,.18,0,.146,.32,.19,'#615a4b')
    s.frustum(0,.49,0,.26*k,.20,.39,6,team)
    s.box(0,.42,0,.46*k,.07,.35,'#826a4a')
    s.gem(0,.8,.025,.17,.21,.16,'#e1b28b')
    s.frustum(0,.93,0,.23,.10,.21,6,armor)
    s.gem(0,1.055,-.055,.078,.13,.11,trim)
    if(c.model==='shield') {
      s.gem(-.21,.49,.17,.21,.34,.09,armor);s.box(-.21,.51,.25,.047,.39,.035,trim)
    } else {
      s.gem(-.23,.55,.04,.095,.16,.1,armor)
    }
    if(c.model==='pike' || c.model==='axe') {
      s.box(.25,.63,.09,.05,1.14,.05,'#9c7954')
      s.gem(.25,1.19,.09,c.model==='axe'?.17:.079,.18,.064,steel)
    } else if(c.model==='bow') {
      s.box(.18,.53,.17,.11,.12,.47,'#806b50');s.box(.18,.54,.34,.42,.064,.055,trim)
    } else if(c.model==='orb'||c.model==='bell'||c.model==='thorn'){
      s.frustum(.24,.54,.09,.036,.037,.93,6,'#957b56')
      s.gem(.24,1.01,.09,.135,.16,.14,armor)
    } else {
      s.gem(.24,.65,.18,.089,.31,.06,steel)
    }
  }
  return s.mesh()
}
const capacity=256
interface Fade{e:Entity; age:number}
export class Figures {
  private batches=new Map<string,T.InstancedMesh>()
  private current=new Map<number,Entity>()
  private fades:Fade[]=[]
  private bars:T.InstancedMesh
  private shadows:T.InstancedMesh
  constructor(private scene:T.Scene) {
    this.bars = new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({depthTest:false,side:T.DoubleSide}),capacity*3)
    this.bars.frustumCulled=false;this.bars.renderOrder=8;this.bars.count=0;scene.add(this.bars)
    const g=new T.CircleGeometry(1,8);g.rotateX(-Math.PI/2)
    this.shadows=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:'#283d34',transparent:true,opacity:.23,depthWrite:false}),capacity)
    this.shadows.frustumCulled=false;this.shadows.count=0;scene.add(this.shadows)
  }
  private get(e:Entity) {
    const key=e.cardId+e.side
    if(!this.batches.has(key)){
      const c=CARD_BY_ID[e.cardId];if(!c)return
      const f=figure(c,e.side), b=new T.InstancedMesh(f.geometry,f.material,capacity)
      b.instanceMatrix.setUsage(T.DynamicDrawUsage);b.frustumCulled=false;b.count=0
      this.batches.set(key,b);this.scene.add(b)
    }
    return this.batches.get(key)!
  }
  private matrix(x:number,y:number,z:number,q:T.Quaternion,sx:number,sy:number,sz:number){
    return mat.compose(V.set(x,y,z),q,scale.set(sx,sy,sz))
  }
  private bar(x:number,y:number,z:number,width:number,fraction:number,side:number,camera:T.Camera) {
    const bar=this.bars
    if(bar.count+2>=capacity*3)return
    let i=bar.count++
    bar.setMatrixAt(i,this.matrix(x,y,z,camera.quaternion,width+.04,.085,1))
    bar.setColorAt(i,col.set('#273e3b'))
    const offset=(fraction-1)*width/2
    const dx=camera.matrixWorld.elements[0]*offset,dz=camera.matrixWorld.elements[2]*offset
    i=bar.count++;bar.setMatrixAt(i,this.matrix(x+dx,y+.002,z+dz,camera.quaternion,Math.max(.003,width*fraction),.049,1))
    bar.setColorAt(i,col.set(side?'#f29576':'#80e0ba'))
  }
  update(entities:Entity[],tick:number,alpha:number,dt:number,camera:T.Camera) {
    for(const b of this.batches.values()) b.count=0
    this.bars.count=this.shadows.count=0
    const next=new Map<number,Entity>()
    for(const e of entities) {
      if(e.hp<=0)continue
      if(e.kind==='tower') {
        this.bar(e.x,e.tower==='main'?4.48:3.16,e.y,e.tower==='main'?1.62:1.18,e.hp/e.maxHp,e.side,camera)
        continue
      }
      next.set(e.id,e)
      this.draw(e,tick,alpha,1,0,camera)
    }
    for(const [id,e] of this.current)if(!next.has(id))this.fades.push({e,age:0})
    this.current=next
    for(let i=this.fades.length-1;i>=0;i--) {
      const f=this.fades[i];f.age+=dt
      if(f.age>=.32) {this.fades.splice(i,1);continue}
      this.draw(f.e,tick,1,1-f.age/.32,f.age*4,camera)
    }
    for(const b of [...this.batches.values(),this.bars,this.shadows]) {
      if(b.count){b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true}
    }
  }
  private draw(e:Entity,tick:number,alpha:number,life:number,roll:number,camera:T.Camera) {
    const b=this.get(e)
    if(!b||b.count>=capacity)return
    const x=e.prevX+(e.x-e.prevX)*alpha,z=e.prevY+(e.y-e.prevY)*alpha
    const phase=(tick+alpha)*.31+e.id*1.42
    const moving=Math.abs(e.x-e.prevX)+Math.abs(e.y-e.prevY)>.004
    const attack=Math.max(0,1-(tick+alpha-e.lastAttack)/4)
    const t=e.flying?1.1+Math.sin(phase*.52)*.12:0
    const bounce=e.kind==='building'?0:moving?Math.abs(Math.sin(phase))*.065:Math.sin(phase*.46)*.014
    const s=life*Math.min(1,Math.max(.12,(tick+alpha-e.bornTick+1)/5))
    const y=t+Math.max(0,bounce)
    quat.setFromEuler(euler.set(attack*.21,Math.atan2(e.facingX,e.facingY),roll+(moving?Math.sin(phase)*.063:0),'YXZ'))
    const id=b.count++
    b.setMatrixAt(id,this.matrix(x+attack*e.facingX*.11,y,z+attack*e.facingY*.11,quat,s,s*(1+attack*.054),s))
    b.setColorAt(id,col.set(e.freezeUntil>tick?'#90cafa':e.shield>0?'#ffedb3':'#ffffff'))
    if(life<1) return
    const shadow=this.shadows
    if(shadow.count<capacity) shadow.setMatrixAt(shadow.count++,this.matrix(x,.04,z,identity,e.radius*1.18,1,e.radius*.89))
    if(e.hp<e.maxHp || e.kind==='building') this.bar(x,y+(e.kind==='building'?1.86:1.37),z,.72,Math.max(0,e.hp/e.maxHp),e.side,camera)
  }
}
