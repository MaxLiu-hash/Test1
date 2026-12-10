import * as T from 'three'
import type { Entity } from '../sim/types'
import { CARD_BY_ID } from '../data'

export type ScreenPoint={x:number;y:number}
export type Project=(x:number,h:number,z:number)=>ScreenPoint
const p0=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3()
const n=new T.Vector3(),u=new T.Vector3(),lamp=new T.Vector3(-.56,.86,.46).normalize(),camDirection=new T.Vector3()
const tint=new T.Color()
/** 正交镜头中深度可在屏幕空间线性插值。软件 Z 缓冲可正确处理巨型地面和细小塔身交叠。 */
export function paintStatic(canvas:HTMLCanvasElement,width:number,height:number,meshes:T.Mesh[],cam:T.Camera) {
  const c=canvas.getContext('2d')
  if(!c)return
  const ratio=Math.min(devicePixelRatio||1,1.5)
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

export function softwareUnits(c:CanvasRenderingContext2D,entities:Entity[],tick:number,alpha:number,project:Project,unit:number) {
  for(const e of [...entities].sort((a,b)=>a.y-b.y)) {
    if(e.hp<=0)continue
    const x=e.prevX+(e.x-e.prevX)*alpha,z=e.prevY+(e.y-e.prevY)*alpha,team=e.side?'#ed9372':'#88ddbe'
    if(e.kind!=='tower'){
      const def=CARD_BY_ID[e.cardId];if(!def)continue
      const base=project(x,.05,z),v=project(x,e.flying?1.25:0,z),s=unit*(e.kind==='building'?.95:.69)
      c.fillStyle='rgba(37,56,49,.28)';c.beginPath();c.ellipse(base.x,base.y,s*.51,s*.23,0,0,Math.PI*2);c.fill()
      const fy=v.y-Math.abs(Math.sin((tick+alpha)*.17+e.id))*(e.flying?2:.8)
      c.save();c.translate(v.x,fy);c.scale(s,s)
      c.fillStyle=e.freezeUntil>tick?'#a4ddf8':def.color;c.strokeStyle='#48594f';c.lineWidth=.07
      c.beginPath();c.moveTo(-.43,-.15);c.lineTo(-.25,-.73);c.lineTo(.2,-.8);c.lineTo(.48,-.23);c.lineTo(0,-.08);c.closePath();c.fill();c.stroke()
      if(e.flying)for(const a of [-1,1]){c.fillStyle=team;c.beginPath();c.moveTo(0,-.5);c.lineTo(a*.79,-.98);c.lineTo(a*.67,-.39);c.fill()}
      c.fillStyle=team;c.fillRect(-.35,-.38,.67,.13)
      c.fillStyle=e.kind==='building'?'#dac595':'#f1cf9a';c.beginPath();c.arc(0,-.79,.23,0,Math.PI*2);c.fill()
      c.fillStyle=def.color;c.beginPath();c.moveTo(-.31,-.83);c.lineTo(.02,-1.23);c.lineTo(.31,-.83);c.fill();c.restore()
    }
    if(e.hp<e.maxHp||e.kind==='tower') {
      const y=e.kind==='tower'?(e.tower==='main'?4.45:3.18):e.kind==='building'?1.86:e.flying?2.6:1.38
      const v=project(x,y,z),w=unit*(e.kind==='tower'?1.43:.72)
      c.fillStyle='#283d3d';c.fillRect(v.x-w/2,v.y,w,3.4)
      c.fillStyle=team;c.fillRect(v.x-w/2+.5,v.y+.5,(w-1)*e.hp/e.maxHp,2.3)
    }
  }
}
