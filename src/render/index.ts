import * as T from 'three'
import type { Card, Entity, GameEvent } from '../sim/types'
import { RULES } from '../sim/rules'
import { palettes, stream } from './geometry'
import { battleLand, lobbyLand, keepMeshes } from './scenery'
import { sky } from './sky'
import { Effects } from './effects'
import { Figures, figure } from './figures'
import { paintStatic, SoftwareFigures, type Project } from './software'

interface Frame { tick:number; entities:Entity[] }
interface Options {mode:'lobby'|'battle';arena:number;damageNumbers?:boolean;quality?:'auto'|'high'|'low'}
interface Point {x:number;y:number}
const lift=new T.Vector3(),target=new T.Vector3(),dir=new T.Vector3()
const ground=new T.Plane(new T.Vector3(0,1,0),0)
const nearPixel=new T.Vector2()

function layer(host:HTMLElement,priority:number) {
  const c=document.createElement('canvas')
  c.setAttribute('aria-hidden','true')
  Object.assign(c.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'block',pointerEvents:'none',zIndex:String(priority)})
  host.append(c);return c
}

/** 只读模拟状态。渲染抖动、粒子和镜头时间均不参加战斗判定或回放。 */
export class ArenaView {
  fps=60
  unitCount=0
  get backend(){return this.renderer?'WebGL 2 实例渲染':'Canvas 2D 软件绘制'}
  get quality(){return this.low?'节能':'标准'}
  private scene=new T.Scene()
  private camera=new T.OrthographicCamera(-1,1,1,-1,.1,140)
  private ray=new T.Raycaster()
  private canvas:HTMLCanvasElement
  private skyCanvas:HTMLCanvasElement
  private overlay:HTMLCanvasElement
  private overlayContext:CanvasRenderingContext2D
  private layerHost:HTMLDivElement
  private renderer:T.WebGLRenderer|null=null
  private observer:ResizeObserver
  private meshes:T.Mesh[]=[]
  private keeps:T.Mesh[]=[]
  private figures:Figures|null=null
  private software:SoftwareFigures|null=null
  private effects=new Effects()
  private width=0
  private height=0
  private unit=10
  private last=0
  private alive=0
  private anim=0
  private disposed=false
  private low=false
  private lowSeconds=0
  private goodSeconds=0
  private frameCount=0
  private frameTime=0
  private theme:number
  private stale=true
  private card:Card|null=null
  private previewMesh:T.InstancedMesh|null=null
  private obstacles:Entity[]=[]
  private point:Point|null=null
  private legal=false
  private ext:[boolean,boolean]=[false,false]
  private particles:{x:number;y:number;k:number}[]=[]
  private reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false
  constructor(private host:HTMLElement,private options:Options) {
    this.theme=Math.max(0,Math.min(5,options.arena|0))
    this.layerHost=document.createElement('div')
    Object.assign(this.layerHost.style,{position:'absolute',inset:'0',overflow:'hidden',pointerEvents:'none',zIndex:'0'})
    host.append(this.layerHost)
    this.skyCanvas=layer(this.layerHost,0);this.canvas=layer(this.layerHost,1);this.overlay=layer(this.layerHost,2)
    this.overlayContext=this.overlay.getContext('2d')!
    this.low=options.quality==='low'
    try {
      const context=this.canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'})
      if(context)this.renderer=new T.WebGLRenderer({canvas:this.canvas,context,alpha:true,antialias:true})
    } catch {
      this.canvas.remove();this.canvas=layer(this.layerHost,1)
    }
    const p=palettes[this.theme]
    if(this.renderer) {
      this.renderer.setClearColor(0,0)
      this.renderer.outputColorSpace=T.SRGBColorSpace
      this.scene.add(new T.HemisphereLight('#fffae5',this.theme===3?'#778bba':'#a4bcad',1.50))
      const sun=new T.DirectionalLight(p.sun,2.22)
      sun.position.set(-9,15,9);this.scene.add(sun)
    }
    const lobby=options.mode==='lobby'
    const land=lobby?lobbyLand(p,this.theme):battleLand(p,this.theme)
    this.meshes.push(land);this.scene.add(land)
    if(!lobby) {
      this.keeps=keepMeshes(p)
      for(const k of this.keeps){this.scene.add(k);this.meshes.push(k)}
      if(this.renderer)this.figures=new Figures(this.scene)
      else this.software=new SoftwareFigures()
    }
    const r=stream(4182+this.theme*19)
    for(let i=0;i<64;i++)this.particles.push({x:r(),y:r(),k:r()})
    this.observer=new ResizeObserver(()=>this.resize())
    this.observer.observe(host);this.resize()
    if(lobby) {
      const loop=(ms:number)=>{
        if(this.disposed)return
        const dt=this.advance(ms)
        // 大厅场景不需要每帧重画静态的投影。
        if(this.renderer && (this.alive<1.6||this.stale)){
          this.cameraFrame();this.renderer.render(this.scene,this.camera);this.stale=false
        }
        this.clearOverlay();this.ambient(dt,true)
        this.anim=requestAnimationFrame(loop)
      }
      this.anim=requestAnimationFrame(loop)
    }
  }
  private resize() {
    if(this.disposed)return
    const rect=this.host.getBoundingClientRect()
    this.width=Math.max(1,Math.round(rect.width));this.height=Math.max(1,Math.round(rect.height))
    const w=this.width,h=this.height
    sky(this.skyCanvas,w,h,palettes[this.theme],this.theme,this.options.mode==='lobby')
    this.pixelRatio();this.cameraFrame()
    if(this.renderer)this.renderer.render(this.scene,this.camera)
    else paintStatic(this.canvas,w,h,this.meshes,this.camera)
    this.stale=true
  }
  private pixelRatio(){
    const d=Math.min(devicePixelRatio||1,this.low?(this.renderer?1:.85):this.renderer?1.65:1.25)
    this.renderer?.setPixelRatio(d);this.renderer?.setSize(this.width,this.height,false)
    // 宽屏两侧是静态美术。仅为可能绘制兵模及飞冠的中央区域分配动态画布。
    const crop=this.options.mode==='battle'&&this.theme!==3&&this.theme!==2&&this.theme!==5
    const frustum=Math.max(33.7,(RULES.width+2.55)*this.height/this.width)
    const fieldPixels=(RULES.width+7)*this.height/frustum
    const width=crop?Math.min(this.width,Math.max(fieldPixels,this.width*.56)):this.width
    const left=(this.width-width)/2
    this.overlay.style.left=left+'px';this.overlay.style.width=width+'px'
    this.overlay.width=Math.round(width*d);this.overlay.height=Math.round(this.height*d)
    this.overlayContext.setTransform(d,0,0,d,-left*d,0)
  }
  private cameraFrame(){
    const a=this.width/this.height,lobby=this.options.mode==='lobby'
    let size=1
    if(lobby){
      const wide=Math.min(1,Math.max(0,(a-1)/1.35))
      size=Math.max(10.95,16.35/a)
      // 宽屏构图让出左侧标题区。窄屏将堡垒收回中央上方。
      const shift=size*a*(.035+wide*.17)
      target.set(-shift*.91,.22-wide*.12-(1-wide)*.63,shift*.41)
      dir.set(.45,.68,1).normalize().multiplyScalar(36)
    } else {
      size=Math.max(33.7,(RULES.width+2.55)/a)
      const intro=(this.renderer&&!this.reduced)?Math.max(0,1-this.alive/1.1):0
      size*=1+.13*intro*intro
      target.set(RULES.width/2,.19,RULES.height/2+.06)
      dir.set(.022,.93,.49+intro*.14).normalize().multiplyScalar(43)
    }
    const c=this.camera
    c.left=-size*a/2;c.right=-c.left;c.top=size/2;c.bottom=-c.top
    c.position.copy(target).add(dir);c.lookAt(target);c.updateProjectionMatrix();c.updateMatrixWorld()
    this.unit=this.height/size
  }
  private advance(ms:number){
    const real=this.last?Math.max(0,(ms-this.last)/1000):1/60
    const dt=Math.min(.12,real)
    this.last=ms;this.alive+=dt;this.frameCount++;this.frameTime+=real
    if(this.frameTime>=.65){
      this.fps=Math.round(this.frameCount/this.frameTime)
      if(this.options.quality==='auto'||!this.options.quality){
        this.lowSeconds=this.fps<45?this.lowSeconds+this.frameTime:0
        this.goodSeconds=this.fps>56?this.goodSeconds+this.frameTime:0
        if(!this.low&&this.lowSeconds>1.8){this.low=true;this.pixelRatio();this.stale=true;this.goodSeconds=0}
        else if(this.low&&this.goodSeconds>12){this.low=false;this.pixelRatio();this.stale=true;this.lowSeconds=0}
      }
      this.frameCount=this.frameTime=0
    }
    return dt
  }
  private clearOverlay() {this.overlayContext.clearRect(0,0,this.width,this.height)}
  private ambient(_dt:number,lobby:boolean){
    if(this.reduced)return
    if(!lobby&&this.theme!==3&&this.theme!==2&&this.theme!==5)return
    const c=this.overlayContext,sz=this.low?17:this.theme===3?61:31,t=this.alive
    for(let i=0;i<sz;i++){
      const a=this.particles[i],snow=this.theme===3
      const speed=snow?.043:lobby?.006:.018
      const x=((a.x+.009*t+Math.sin(t*.23+i)*.008)%1)*this.width
      const y=((a.y+(snow?t:-t)*speed+1000)%1)*this.height
      c.fillStyle=snow?'rgba(236,247,255,.71)':this.theme===2?'rgba(255,179,99,.6)':'rgba(247,229,163,.54)'
      c.beginPath();c.arc(x,y,.55+a.k*(snow?1.5:.98),0,2*Math.PI);c.fill()
    }
  }
  toWorld(clientX:number,clientY:number):Point|null {
    const b=this.host.getBoundingClientRect()
    if(!b.width||!b.height||clientX<b.left||clientX>b.right||clientY<b.top||clientY>b.bottom)return null
    this.ray.setFromCamera(nearPixel.set((clientX-b.left)/b.width*2-1,1-(clientY-b.top)/b.height*2),this.camera)
    const hit=this.ray.ray.intersectPlane(ground,lift)
    return hit&&hit.x>=0&&hit.x<=RULES.width&&hit.z>=0&&hit.z<=RULES.height?{x:hit.x,y:hit.z}:null
  }
  toScreen(x:number,y:number,elevation=0):Point {
    lift.set(x,elevation,y).project(this.camera)
    return {x:(lift.x+1)*this.width/2,y:(1-lift.y)*this.height/2}
  }
  private project:Project=(x,h,z)=>this.toScreen(x,z,h)
  preview(card:Card|null,point:Point|null,legal:boolean,extended:[boolean,boolean]=[false,false]) {
    const changed=this.card?.id!==card?.id
    if(this.previewMesh&&changed){
      this.scene.remove(this.previewMesh)
      this.previewMesh.geometry.dispose()
      ;(this.previewMesh.material as T.Material).dispose()
      this.previewMesh.dispose();this.previewMesh=null
    }
    if(this.renderer&&changed&&card&&card.kind!=='spell'){
      const model=figure(card,0),material=model.material
      material.transparent=true;material.opacity=.65;material.depthWrite=false
      this.previewMesh=new T.InstancedMesh(model.geometry,material,Math.max(1,card.count))
      this.previewMesh.frustumCulled=false;this.previewMesh.renderOrder=6;this.scene.add(this.previewMesh)
    }
    this.card=card;this.point=point;this.legal=legal;this.ext=extended
    const ghost=this.previewMesh
    if(ghost&&card){
      ghost.visible=!!point
      if(point){
        const m=new T.Matrix4().makeRotationY(Math.PI)
        const material=ghost.material as T.MeshLambertMaterial
        material.color.set(legal?'#b1ffcc':'#ff9078')
        for(let i=0;i<card.count;i++){
          const a=i*Math.PI*2/card.count,rad=card.count>1?.47:0
          m.setPosition(point.x+Math.cos(a)*rad,card.flying?1.15:.06,point.y+Math.sin(a)*rad)
          ghost.setMatrixAt(i,m)
        }
        ghost.instanceMatrix.needsUpdate=true
      }
    }
  }
  private drawPreview(){
    const card=this.card
    if(!card)return
    const c=this.overlayContext
    const polygon=(pts:Point[],fill:string)=>{
      c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fillStyle=fill;c.fill()
    }
    const W=RULES.width,H=RULES.height,R=RULES.riverY
    const rect=(x:number,y:number,xx:number,yy:number,fill:string)=>
      polygon([[x,y],[xx,y],[xx,yy],[x,yy]].map(([a,b])=>this.toScreen(a,b,.05)),fill)
    if(card.kind==='spell')rect(0,0,W,H,'rgba(91,230,176,.125)')
    else {
      const pad=card.kind==='building'?RULES.deployedBuildingRadius:RULES.troopRadius
      const bank=RULES.riverHalfWidth+pad
      rect(0,0,W,H,'rgba(104,47,49,.15)')
      rect(pad,R+bank,W-pad,H-pad,'rgba(91,230,176,.19)')
      for(let lane=0;lane<2;lane++)if(this.ext[lane]){
        rect(lane===0?pad:W/2,R-RULES.extension,lane===0?W/2:W-pad,R-bank,'rgba(91,230,176,.19)')
      }
      for(const e of this.obstacles) {
        if(e.hp<=0||e.kind==='troop'&&(e.flying||card.kind!=='building'))continue
        const circle:Point[]=[]
        for(let i=0;i<20;i++) {
          const angle=i*Math.PI/10,rad=pad+e.radius
          circle.push(this.toScreen(e.x+rad*Math.cos(angle),e.y+rad*Math.sin(angle),.08))
        }
        polygon(circle,'rgba(123,62,60,.28)')
      }
    }
    const pt=this.point;if(!pt)return
    const range=card.spell?.radius??card.range,pts:Point[]=[]
    for(let j=0;j<=48;j++){const a=j*Math.PI/24;pts.push(this.toScreen(pt.x+Math.cos(a)*range,pt.y+Math.sin(a)*range,.085))}
    c.save();c.strokeStyle=this.legal?'#adf5ce':'#ffab8a';c.lineWidth=1.55
    polygon(pts,this.legal?'rgba(102,234,171,.13)':'rgba(248,116,87,.15)')
    c.setLineDash([5,4]);c.stroke();c.setLineDash([])
    const center=this.toScreen(pt.x,pt.y,.1)
    c.beginPath();c.arc(center.x,center.y,Math.max(5,this.unit*.31),0,Math.PI*2);c.stroke()
    c.fillStyle=c.strokeStyle;c.beginPath();c.arc(center.x,center.y,2.8,0,Math.PI*2);c.fill()
    if(!this.renderer&&card.kind!=='spell') {
      const k=this.unit,xx=center.x,yy=center.y-(card.flying?k*.65:0)
      c.globalAlpha=.65
      c.beginPath();c.moveTo(xx-k*.3,yy);c.lineTo(xx-k*.19,yy-k*.56);c.lineTo(xx+k*.18,yy-k*.56);c.lineTo(xx+k*.3,yy);c.fill()
      c.beginPath();c.arc(xx,yy-k*.66,k*.2,0,Math.PI*2);c.fill()
    }
    c.restore()
  }
  update(state:Frame,alpha:number,events:GameEvent[]=[]){
    if(this.disposed||this.options.mode!=='battle')return
    const dt=this.advance(performance.now())
    if(this.alive<1.3)this.cameraFrame()
    this.unitCount=0;this.obstacles=state.entities
    for(const m of this.keeps)m.userData.present=false
    for(const e of state.entities){
      if(e.kind!=='tower'){if(e.hp>0)this.unitCount++;continue}
      const m=this.keeps.find(k=>k.userData.key===e.side+'-'+e.tower)
      if(m&&e.hp>0)m.userData.present=true
    }
    let repaint=false
    for(const m of this.keeps){
      if(m.userData.present) {
        if(!m.visible){m.visible=true;m.scale.setScalar(1);m.rotation.z=0;repaint=true}
        m.userData.age=0
      } else if(m.visible) {
        m.userData.age=(m.userData.age||0)+dt
        if(!this.renderer||m.userData.age>.69){m.visible=false;repaint=true}
        else {const k=m.userData.age/.69;m.scale.y=Math.max(.01,1-k*k);m.rotation.z=.32*k*k}
      }
    }
    this.effects.push(events,this.options.damageNumbers!==false)
    if(this.renderer) {
      this.figures?.update(state.entities,state.tick,alpha,dt,this.camera)
      this.renderer.render(this.scene,this.camera)
    } else if(repaint||this.stale) paintStatic(this.canvas,this.width,this.height,this.meshes,this.camera)
    this.stale=false;this.clearOverlay();this.drawPreview()
    this.software?.draw(this.overlayContext,state.entities,state.tick,alpha,this.project,this.unit)
    this.effects.paint(this.overlayContext,dt,this.project,this.unit,this.width,this.height,this.low)
    this.ambient(dt,false)
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true;cancelAnimationFrame(this.anim);this.observer.disconnect()
    this.scene.traverse(obj=>{
      if(obj instanceof T.Mesh){
        obj.geometry.dispose()
        const list=Array.isArray(obj.material)?obj.material:[obj.material]
        for(const m of list)m.dispose()
        if(obj instanceof T.InstancedMesh)obj.dispose()
      }
    })
    this.software?.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();this.layerHost.remove()
  }
}
