import * as T from 'three'
import type { Entity } from '../sim/types'
import { CARD_BY_ID } from '../data'
import { figure } from './figures'

export type ScreenPoint={x:number;y:number}
export type Project=(x:number,h:number,z:number)=>ScreenPoint
const p0=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3()
const n=new T.Vector3(),u=new T.Vector3(),lamp=new T.Vector3(-.56,.86,.46).normalize(),camDirection=new T.Vector3()
const tint=new T.Color()
/** 正交镜头中深度可在屏幕空间线性插值。软件 Z 缓冲可正确处理巨型地面和细小塔身交叠。 */
export function paintStatic(canvas:HTMLCanvasElement,width:number,height:number,meshes:T.Mesh[],cam:T.Camera, ratio=Math.min(devicePixelRatio||1,1.5)) {
  const c=canvas.getContext('2d')
  if(!c)return
  const W=canvas.width=Math.round(width*ratio),H=canvas.height=Math.round(height*ratio)
  if(!W||!H)return
  const image=c.createImageData(W,H),pixels=new Uint32Array(image.data.buffer)
  const depth=new Float32Array(W*H);depth.fill(Infinity)
  cam.getWorldDirection(camDirection)
  for(const mesh of meshes){
    if(!mesh.visible)continue
    mesh.updateMatrixWorld(true)
    const pos=mesh.geometry.getAttribute('position'),colors=mesh.geometry.getAttribute('color')
    for(let i=0;i<pos.count;i+=3) {
      p0.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
      p1.fromBufferAttribute(pos,i+1).applyMatrix4(mesh.matrixWorld)
      p2.fromBufferAttribute(pos,i+2).applyMatrix4(mesh.matrixWorld)
      n.subVectors(p1,p0).cross(u.subVectors(p2,p0)).normalize()
      if(n.dot(camDirection)>0)n.negate()
      const shade=.59+Math.max(0,n.dot(lamp))*.6+Math.max(0,n.y)*.11
      const rgb=tint.fromBufferAttribute(colors,i).multiplyScalar(shade).getHex()
      const color=0xff000000|((rgb&255)<<16)|(rgb&0xff00)|(rgb>>16)
      p0.project(cam);p1.project(cam);p2.project(cam)
      const ax=(p0.x+1)*W/2,ay=(1-p0.y)*H/2,bx=(p1.x+1)*W/2,by=(1-p1.y)*H/2
      const cx=(p2.x+1)*W/2,cy=(1-p2.y)*H/2
      const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxX=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx)))
      const minY=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxY=Math.min(H-1,Math.ceil(Math.max(ay,by,cy)))
      const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
      if(Math.abs(d)<.001||minX>maxX||minY>maxY)continue
      const du=(by-cy)/d,dv=(cy-ay)/d,dw=(cx-bx)/d,dh=(ax-cx)/d
      for(let y=minY;y<=maxY;y++){
        let aa=du*(minX+.5-cx)+dw*(y+.5-cy),bb=dv*(minX+.5-cx)+dh*(y+.5-cy)
        let idx=y*W+minX
        for(let x=minX;x<=maxX;x++,idx++,aa+=du,bb+=dv) {
          if(aa<-.0001||bb<-.0001||aa+bb>1.0001)continue
          const z=p2.z+aa*(p0.z-p2.z)+bb*(p1.z-p2.z)
          if(z<=depth[idx]){depth[idx]=z;pixels[idx]=color}
        }
      }
    }
  }
  c.putImageData(image,0,0)
}

const tile=48, cols=16, extent=2.4
interface Sprite {page:HTMLCanvasElement; x:number;y:number}
interface Bar {x:number;y:number;w:number;life:number;side:number}
const stampCamera=new T.OrthographicCamera(-extent/2,extent/2,extent/2,-extent/2,.1,20)
stampCamera.position.set(.132,6.34,2.94);stampCamera.lookAt(0,.76,0);stampCamera.updateProjectionMatrix();stampCamera.updateMatrixWorld()

/** 把真实的三维兵模依阵营、朝向烘入本地精灵图集；每兵每帧只需一次 drawImage。 */
export class SoftwareFigures {
  private stamps=new Map<string,Sprite>()
  private pages:HTMLCanvasElement[]=[]
  private glyph=document.createElement('canvas')
  private ordered:Entity[]=[]
  private lastTick=-1
  private bars:Bar[]=[]
  private models=new Map<string,T.Mesh>()
  private sprite(e:Entity,heading:number,frozen:boolean){
    const key=e.cardId+':'+e.side,stampKey=key+':'+heading+(frozen?'f':'')
    let item=this.stamps.get(stampKey)
    if(item)return item
    let model=this.models.get(key)
    if(!model){
      const def=CARD_BY_ID[e.cardId]
      if(!def)return
      model=figure(def,e.side);this.models.set(key,model)
    }
    model.rotation.y=heading*Math.PI/2
    paintStatic(this.glyph,tile,tile,[model],stampCamera,1)
    const c=this.glyph.getContext('2d')!
    if(frozen){
      c.globalCompositeOperation='source-atop';c.fillStyle='rgba(152,218,255,.68)';c.fillRect(0,0,tile,tile);c.globalCompositeOperation='source-over'
    }
    if(!e.flying) {
      const ground=new T.Vector3(0,.01,0).project(stampCamera)
      c.globalCompositeOperation='destination-over';c.fillStyle='rgba(28,55,44,.29)';c.beginPath()
      c.ellipse((ground.x+1)*tile/2,(1-ground.y)*tile/2,e.radius*tile/extent*1.12,e.radius*tile/extent*.66,0,0,Math.PI*2);c.fill();c.globalCompositeOperation='source-over'
    }
    const index=this.stamps.size,pageNo=Math.floor(index/(cols*cols))
    if(!this.pages[pageNo]){
      const page=document.createElement('canvas');page.width=page.height=tile*cols;this.pages[pageNo]=page
    }
    const page=this.pages[pageNo],x=index%cols*tile,y=Math.floor(index/cols)%cols*tile
    page.getContext('2d')!.drawImage(this.glyph,x,y)
    item={page,x,y};this.stamps.set(stampKey,item)
    return item
  }
  draw(c:CanvasRenderingContext2D,entities:Entity[],tick:number,alpha:number,project:Project,unit:number){
    if(this.lastTick!==tick||this.ordered.length!==entities.length){
      this.ordered=entities.slice().sort((a,b)=>a.y-b.y);this.lastTick=tick
    }
    let n=0
    for(const e of this.ordered){
      if(e.hp<=0)continue
      const x=e.prevX+(e.x-e.prevX)*alpha,z=e.prevY+(e.y-e.prevY)*alpha
      if(e.kind!=='tower'){
        const angle=Math.atan2(e.facingX,e.facingY)
        const heading=(Math.round(angle/(Math.PI/2))+4)%4
        const sprite=this.sprite(e,heading,e.freezeUntil>tick)
        if(!sprite)continue
        const h=e.flying?1.15+Math.sin((tick+alpha)*.16+e.id)*.1:0
        const moving=Math.abs(e.x-e.prevX)+Math.abs(e.y-e.prevY)>.004
        const rise=moving?Math.abs(Math.sin((tick+alpha)*.31+e.id))*.073:.012*Math.sin((tick+alpha)*.16+e.id)
        const strike=Math.max(0,1-(tick+alpha-e.lastAttack)/4)*.17
        const at=project(x+e.facingX*strike,.76+h+rise,z+e.facingY*strike)
        const size=extent*unit*Math.min(1,Math.max(.22,(tick+alpha-e.bornTick+1)/5))
        c.drawImage(sprite.page,sprite.x,sprite.y,tile,tile,at.x-size/2,at.y-size/2,size,size)
      }
      if(e.hp<e.maxHp||e.kind==='tower') {
        const y=e.kind==='tower'?(e.tower==='main'?4.45:3.18):e.kind==='building'?1.86:e.flying?2.6:1.38
        const v=project(x,y,z),w=unit*(e.kind==='tower'?1.43:.72)
        const b=this.bars[n++]??(this.bars[n-1]={x:0,y:0,w:0,life:0,side:0})
        b.x=Math.round(v.x-w/2);b.y=Math.round(v.y);b.w=w;b.life=e.hp/e.maxHp;b.side=e.side
      }
    }
    // 同色血条合并成一个填充路径，省去每单位切换画布状态。
    for(let pass=-1;pass<2;pass++){
      c.fillStyle=pass<0?'#283d3d':pass?'#ed9372':'#88ddbe';c.beginPath()
      for(let i=0;i<n;i++){
        const b=this.bars[i]
        if(pass<0)c.rect(b.x,b.y,b.w,3.5)
        else if(pass===b.side)c.rect(b.x+.5,b.y+.5,(b.w-1)*b.life,2.4)
      }
      c.fill()
    }
  }
  dispose(){
    for(const m of this.models.values()){
      m.geometry.dispose()
      for(const v of Array.isArray(m.material)?m.material:[m.material])v.dispose()
    }
    this.models.clear();this.stamps.clear();this.pages.length=0
  }
}
